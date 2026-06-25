# Stack: NestJS + TypeScript

Loaded when the project is a NestJS app (Express or Fastify adapter), commonly paired with Prisma or TypeORM. Carries the NestJS-specific deltas on top of the universal laws in SKILL.md.

## Idioms to match

NestJS is opinionated; match its shape instead of inventing your own.

- **Module / controller / service / provider.** A feature is a module that declares its controllers and providers. The controller is thin: routing, DTO binding, and delegating to a service. The service holds business logic. Persistence lives behind a repository/provider, injected by the framework. Constructor injection, `private readonly`, no `new`-ing services by hand.
- **Canonical request lifecycle:** incoming request -> Guard (authz) -> Interceptor (pre) -> Pipe (validation/transform) -> Controller method -> Service -> Interceptor (post) -> Exception filter on throw. Put each concern in its layer, do not collapse them into the controller.
- **Guards for authz, Interceptors for cross-cutting, Pipes for transform/validation.** A `@UseGuards(JwtAuthGuard)` decides access; an interceptor wraps timing/logging/serialization; a pipe coerces and validates input. Reaching for one to do another's job is the smell.
- **Errors via the HttpException hierarchy.** Throw `NotFoundException`, `BadRequestException`, `ForbiddenException`, etc. A single exception filter shapes the envelope. Do not hand-roll `res.status(404).json(...)` in a controller.

```ts
@Controller('orcamentos')
export class OrcamentosController {
  constructor(private readonly orcamentos: OrcamentosService) {}

  @Post()
  create(@Body() dto: CreateOrcamentoDto): Promise<OrcamentoResponseDto> {
    return this.orcamentos.create(dto);
  }
}
```

## Traps

- **Returning Prisma/TypeORM entities straight from a controller.** This leaks the DB schema and any sensitive column (password hash, internal flags). Map to a response DTO, or use `class-transformer` `@Exclude`/`@Expose` with `ClassSerializerInterceptor`. Decide what leaves the boundary on purpose.
- **Forgetting `whitelist: true`.** Without it, unknown body properties pass through and mass-assignment sneaks in. Configure the global pipe with `whitelist`, `forbidNonWhitelisted`, `transform`:

```ts
app.useGlobalPipes(new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  transformOptions: { enableImplicitConversion: false },
}));
```

- **Business logic in controllers.** If the controller does more than bind input and call a service, the logic is in the wrong layer and is hard to test in isolation.
- **Provider scope and circular deps.** Default singleton scope is what you want; `REQUEST` scope is contagious and slow, reach for it only when truly per-request. Circular `forwardRef()` between services usually signals a missing module boundary; restructure rather than paper over.
- **Throwing inside an unawaited promise.** A rejection from a floating promise bypasses the exception filter and becomes an unhandled rejection. Always `await` (or `return`) the promise so the framework sees the error.
- **No transaction around multi-write invariants.** Two writes that must both succeed without a transaction leave half-applied state on failure. See Data layer.
- **N+1 from lazy relations.** Iterating records and touching a relation per row fans out queries. Eager-load with `include`/`select` (Prisma) or `relations`/query builder (TypeORM).
- **`any` to dodge the type system.** It disables the checks that make the rest of the stack safe. Type the DTO, the service return, and the repository row.

## Data layer

Drift-prone here: Prisma (transaction and `$extends` APIs, `migrate` semantics), `@nestjs/*` decorators across major versions, class-validator, and BullMQ if jobs are involved (`QueueScheduler` was removed in v2). Verify these against context7 at the project's pinned version before writing the calls (see the SKILL.md context7 policy).

**Prisma.**
- Wrap multi-write invariants in `$transaction`. Use the interactive form when later writes depend on earlier reads:

```ts
await this.prisma.$transaction(async (tx) => {
  const order = await tx.order.create({ data: dto });
  await tx.stock.update({ where: { sku }, data: { qty: { decrement: 1 } } });
  return order;
});
```

- Use `select`/`include` to fetch exactly what you need; do not over-fetch every column then drop most.
- Queries are parameterized by default. Stay on `$queryRaw` (tagged template, bound params); never `$queryRawUnsafe` with interpolated input.
- Migrations: `prisma migrate deploy` in prod. NEVER `prisma migrate dev` against a real database; it can reset the schema.

**TypeORM.**
- Use a `QueryRunner` for explicit transactions: `connect()`, `startTransaction()`, work, `commitTransaction()`, `rollbackTransaction()` in `catch`, `release()` in `finally`.
- Watch eager vs lazy relations. `eager: true` silently joins on every find; lazy relations return promises and trigger N+1 when iterated. Prefer explicit `relations: [...]` or query builder `leftJoinAndSelect`.
- Parameterize query builder with `:name` placeholders and `.setParameter`, never string concatenation.

## Validation & contracts

- DTO classes annotated with `class-validator` (`@IsString`, `@IsInt`, `@IsOptional`, `@ValidateNested`) validated by the global `ValidationPipe` at the edge. Validation belongs at the boundary, not deep in services.
- Keep request and response DTOs separate. The Create DTO is the write contract; the response DTO controls what is exposed. Do not reuse the entity as both.
- Secrets and config through `ConfigService` (`@nestjs/config`), validated at startup. No `process.env` reads scattered through services.

## Review checklist

- [ ] Controllers are thin: bind, delegate, return. No business logic.
- [ ] Global `ValidationPipe` with `whitelist`, `forbidNonWhitelisted`, `transform`.
- [ ] No raw entity returned to the client; response DTO or serialization interceptor in place.
- [ ] Errors thrown via `HttpException` subclasses, one exception filter shaping the envelope.
- [ ] Multi-write invariants inside `$transaction` / `QueryRunner`.
- [ ] No N+1: relations eager-loaded with `include`/`select`/`leftJoinAndSelect`.
- [ ] No `$queryRawUnsafe` / string-built SQL; prod migrations via `migrate deploy`.
- [ ] No `any` smuggling untyped data across layers.
- [ ] Config and secrets via `ConfigService`, not raw `process.env`.

Defer pure naming/comment cleanup to the `deai-code` skill.
