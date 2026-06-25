# Stack: Express / Fastify + TypeScript

Loaded when the project is a bare Express or Fastify app (TypeScript or JS) without an opinionated framework on top. Carries the deltas for a stack that gives you no structure by default.

## Idioms to match

Express imposes nothing, so you impose the layering yourself; Fastify gives a bit more but the discipline is the same.

- **Thin routes, logic in service modules.** A route handler reads validated input, calls a service function, and shapes the response. Domain logic lives in plain modules that never touch `req`/`res`. This is the line that keeps the app testable.
- **Middleware for cross-cutting concerns:** auth, request logging, body-size limits, CORS, helmet. Compose them in one place, in a deliberate order.
- **One async-error-forwarding pattern, applied everywhere.** Express 4 does not catch errors thrown in async handlers; an unhandled rejection silently hangs or 500s. Wrap every async handler, or use `express-async-errors`:

```ts
const wrap = (fn: RequestHandler): RequestHandler =>
  (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

router.post('/orders', wrap(async (req, res) => {
  const body = createOrder.parse(req.body);
  res.status(201).json(await orders.create(body));
}));
```

  Fastify handles async natively (return a value or throw); do not bolt the wrapper onto it.
- **One centralized error-handling middleware** that maps known errors to status codes and produces the stable envelope. In Express it is the 4-arg signature `(err, req, res, next)`, registered last.

## Traps

- **Unhandled async rejection in Express 4.** The classic silent 500 or hung request. Every async handler goes through the wrapper or `express-async-errors`; a forgotten `next(err)` has the same effect.
- **No input validation.** There is no DTO layer by default, so `req.body` is unchecked. Validate at the edge with zod/joi/yup before the value reaches a service.
- **Trusting `req.body` / `req.query` types.** They are `any`, and query/params are always strings. `req.query.limit` is `"10"`, not `10`. Coerce and validate; do not pass raw strings into arithmetic or SQL.
- **Missing body-size limits and timeouts.** `express.json({ limit: '100kb' })` and a server/request timeout, or a large or slow request ties up the process.
- **Leaking `error.message` / stack in the response.** The error middleware returns a generic envelope; log the detail server-side, send a safe message and a request id.
- **Callback-vs-promise mixing.** Pick promises/async throughout; mixing callback APIs with `await` produces double-`next` calls and lost errors.
- **CORS and helmet unconfigured.** Default-open CORS and missing security headers ship to prod unnoticed. Configure both explicitly.

## Data layer

Drift-prone here: Drizzle and drizzle-kit (fast-moving generate/migrate API), Knex, zod (v4 changed surface), and BullMQ for jobs. Confirm the current API against context7 at the project's pinned version before writing the calls (see the SKILL.md context7 policy).

Usually Knex, Drizzle, or raw `pg` (sometimes an ORM).

- **Parameterize, always.** Raw `pg` uses `$1` placeholders; never interpolate into the SQL string:

```ts
const { rows } = await pool.query(
  'select id, total from orders where customer_id = $1 and status = $2',
  [customerId, status],
);
```

- **Transactions via a single client from the pool**, released in `finally`:

```ts
const client = await pool.connect();
try {
  await client.query('begin');
  await client.query('update stock set qty = qty - 1 where sku = $1', [sku]);
  await client.query('insert into orders(customer_id) values ($1)', [customerId]);
  await client.query('commit');
} catch (e) {
  await client.query('rollback');
  throw e;
} finally {
  client.release();
}
```

- **Connection pool exhaustion.** A client that is not released (an early return or a throw without `finally`) leaks until the pool is empty and every request hangs. The `finally` release is non-negotiable.
- **N+1 in route loops.** Querying inside a `for`/`map` over results fans out. Batch with a single `where ... in (...)` or a join.
- **Migrations** via Knex migrations, `node-pg-migrate`, or Drizzle Kit. Keep them checked in and run forward-only in prod.

## Validation & contracts

- Parse at the boundary into a typed object; infer the type from the schema so the contract and the type cannot drift:

```ts
const createOrder = z.object({ customerId: z.string().uuid(), items: z.array(z.string()).min(1) });
type CreateOrder = z.infer<typeof createOrder>;
```

- `parse` throws into the central error middleware; `safeParse` when you want to branch. Validate query and params too, not just the body.
- Shape the response explicitly; do not spread a DB row straight to the client.

## Review checklist

- [ ] Every async handler wrapped (or `express-async-errors`); no naked `await` in a raw handler.
- [ ] One centralized error middleware; no `error.message`/stack leaked to clients.
- [ ] Input validated at the edge (zod/joi/yup); query/params coerced from strings.
- [ ] Body-size limit, request timeout, CORS, and helmet configured.
- [ ] SQL parameterized with `$1`/`?`; no template-string interpolation.
- [ ] Pool clients released in `finally`; transactions commit/rollback correctly.
- [ ] No N+1 query inside route loops.
- [ ] Routes thin; domain logic in service modules free of `req`/`res`.

Defer pure naming/comment cleanup to the `deai-code` skill.
