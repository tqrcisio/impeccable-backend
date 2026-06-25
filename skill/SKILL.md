---
name: impeccable-backend
description: "Use when the user wants to design, build, review, critique, audit, harden, secure, optimize, simplify, instrument, test, or otherwise improve backend code: APIs, services, handlers, controllers, repositories, data models, schemas, migrations, background jobs, queues, integrations. Covers contract and boundary design, error handling and failure modes, transactions and concurrency, idempotency, input validation, authn/authz and security, query performance and N+1, caching, observability (logging, metrics, tracing), API versioning and pagination, and safe schema evolution. Works across stacks: Node (NestJS, Express, Fastify), Python (FastAPI, Django), Go, Rust, JVM (Spring), Ruby, PHP. Use for new feature scaffolding, production-hardening, design review of an endpoint or service, or untangling an over-engineered module. Not for frontend/UI work (use impeccable) or pure infrastructure/ops (use devops-sre)."
argument-hint: "[command] [target]"
user-invocable: true
license: Apache 2.0. Structure based on Anthropic's frontend-design skill / the impeccable skill.
---

Designs, builds, and hardens backend code to a high craft bar across any stack. Real working code, committed engineering decisions, contracts that hold under load and failure.

Scripts live in this skill's `scripts/` directory at `/Users/tarcisio/.claude/skills/impeccable-backend/scripts/`. Run them with `node`; consume their full JSON output, never pipe through `head`/`grep`/`jq`.

## Setup

Before any design, review, or edit, run setup once per session. Skipping it produces output that fights the codebase: Express idioms in a Nest project, a new error envelope next to the existing one, a fresh transaction pattern when the repo already has one.

### 1. Detect the stack

```bash
node /Users/tarcisio/.claude/skills/impeccable-backend/scripts/detect-stack.mjs
```

Returns the language, framework, data layer, databases, and a `stackKey`. If `stackKey` is non-null and `reference/stacks/<stackKey>.md` exists, load it: it carries the idioms, traps, and review checklist for that stack. If `stackKey` is null, work from the universal laws below and infer idioms by reading two or three existing handlers/services first. Polyglot repos can match more than one; load the one that owns the code you're touching.

### 2. Load project context

```bash
node /Users/tarcisio/.claude/skills/impeccable-backend/scripts/load-context.mjs
```

- **ARCHITECTURE.md**: the system shape. Bounded contexts, which store owns which data, external integrations, the invariants that must never break, the failure and auth models. Strongly recommended.
- **CONVENTIONS.md**: this team's backend conventions, the deltas from language defaults: layering, naming, error envelope, validation strategy, test layering, migration policy.

If both are present, treat them as ground truth; they override the generic laws on any conflict. If the output is already in this session's history, don't re-run (exception: you just ran `document` or `teach`, which rewrite them).

If ARCHITECTURE.md is missing and the task is anything beyond a tiny local fix, read enough of the codebase to reconstruct the boundaries yourself before designing: the module/folder layout, two or three representative handlers, the persistence layer, and how errors currently flow out. Offer `document` to capture it. Never invent an architecture that contradicts what's already there.

## Verifying library APIs (context7)

Training memory drifts from libraries. The API you "remember" is often a major or two out of date: a class that was removed (BullMQ dropped `QueueScheduler` in v2), a method that was renamed, a default that flipped, a config key that moved, a migration command whose flags changed. Code written from that stale memory is worse than no code, because it reads as correct and fails only at runtime, sometimes only under load.

So when you are about to write or change code that calls a third-party library whose surface drifts across versions, confirm the current API against context7 instead of recalling it. This covers ORMs and query builders, web frameworks, queue and job libraries, validation and serialization libraries, auth and crypto libraries, SDK clients, and migration tools. It does not cover language built-ins, the standard library, or universal concepts: a transaction, an index, SQL injection, a retry don't drift, and the engineering laws below own them. The point is to verify the call sites, not to research what you already know.

How to use it:

1. Get the version the project actually depends on. detect-stack already read the manifest; for the exact pin, check the lockfile or the dependency line (the `bullmq` version in package.json, the `sqlalchemy` line in pyproject.toml). Match that major.
2. `resolve-library-id` with the library name to get its context7 id.
3. `query-docs` with that id and a specific topic, not a bare keyword: "BullMQ v5 Worker retry backoff and rate limiting", "Prisma interactive transactions and isolation level", "Alembic autogenerate with batch operations". Pin the version in the id (`/org/project/version`) when the major matters.
4. Write against what the docs show. If the docs contradict your memory, the docs win, and it's worth a one-line note to the user that you corrected a stale API.

In this environment the context7 tools may be deferred: load them by name via tool search (`resolve-library-id`, `query-docs`) before the first call. If context7 is unavailable (not connected, offline, or it returns nothing useful after a couple of focused queries), say so once and proceed from best knowledge, explicitly flagging the specific calls you could not verify so a reviewer knows exactly where to look. Keep it proportional: one or two targeted queries on the call sites that actually drift, never a literature review.

The commands that most often touch drifting APIs (`craft`, `migrate`, `optimize`, `secure`, `contract`) point back here; the stack references name the specific libraries worth checking for each stack.

## Shared engineering laws

Apply to every task on every stack. These are about correctness and craft, not style. For code *style* (naming, comments, dead abstraction, theatrical error handling) defer to the **deai-code** skill on the lines you write; this skill owns the engineering decisions above it.

### Contracts and boundaries

- Design the contract before the implementation: the inputs, the outputs, the error cases, the side effects. A handler whose contract you can't state in three sentences is doing too much.
- The boundary type is not the storage type. Don't return ORM entities or DB rows straight from an API; map to an explicit response shape. Leaking the table structure to clients welds your schema to your wire format forever.
- One source of truth for any piece of data. Two code paths computing the same total will disagree eventually. Compute once, pass it down.
- Keep the layer honest: a controller routes and validates, a service holds the decision, the repository talks to the store. When a controller runs a query or a repository makes a business decision, the layering is decorative.

### Errors and failure modes

- Failures are part of the contract, not an afterthought. Before writing the happy path, name what can go wrong: not found, conflict, forbidden, upstream timeout, bad input, partial write.
- Distinguish *expected* failures (a domain outcome: duplicate email, insufficient balance) from *unexpected* ones (a bug, a dead dependency). Expected failures are typed/enumerated and map to deliberate status codes. Unexpected ones surface loudly with context, never get swallowed.
- Never catch-and-swallow, never catch-log-and-rethrow-as-generic-500, never `catch {}`. A catch block that doesn't add handling, recovery, or context is removing information. If you can't do something useful with the error, let it propagate.
- An error response is data. Return a stable envelope with a machine-readable code, never a raw stack trace or an internal message, and never a `200` carrying an error body.

### Data integrity and concurrency

- Wrap an invariant-spanning write in a transaction. If two rows must change together or neither should, that's one transaction, not two awaits.
- Assume two requests race. The check-then-write you wrote runs concurrently with a copy of itself. Use a unique constraint, a conditional update, or a lock; don't rely on "this won't happen twice."
- Make anything retriable idempotent. Networks retry, queues redeliver, users double-click. An idempotency key or a natural unique key turns a duplicate into a no-op instead of a double charge.
- The database enforces invariants the application can't. Reach for NOT NULL, unique, foreign keys, and check constraints before application-level guards; they hold even when a code path forgets.

### Security defaults

- Validate and parse at the edge, into a typed shape. Parse, don't validate: once past the boundary, the rest of the code works with values it can trust, not raw input it keeps re-checking.
- Never build a query, command, or path by string-concatenating input. Parameterize queries, use the driver's binding, allowlist anything that must be dynamic. This is the single highest-leverage backend security rule.
- Authorize on the server, on the object, every time. Authentication says who; authorization says whether this principal may touch this specific resource. Checking ownership in the UI or only at the route level leaves the object exposed.
- Least privilege everywhere: scope tokens, DB roles, and service permissions to what the path needs. Secrets come from config/secret manager, never from source.

### Observability

- Log decisions and outcomes, not narration. "charge rejected: insufficient funds, account=…, attempted=…" earns its line; "entering function" does not.
- Carry a correlation/request id through the call so one request's logs can be stitched together, especially across services and async jobs.
- Never log secrets, tokens, full card numbers, or PII. Redact at the logging boundary so a future careless `log(user)` can't leak.
- Instrument what pages you: error rate, latency, queue depth, the handful of business events that mean money. Metrics for the alarms, logs for the forensics, traces for the path.

### Performance

- No N+1 by default. A query inside a loop over rows is the most common backend performance bug; batch it, join it, or load it in one round trip. Watch for the `await` in a `for` over a result set.
- Index what you filter, join, and sort on. An unindexed `WHERE` on a growing table is a time bomb that looks fine in dev.
- Bound everything: paginate list endpoints, cap payload and page sizes, set timeouts on every outbound call, limit concurrency on fan-out. Unbounded anything is an outage waiting for scale.
- Measure before optimizing, but design so you *can*. Premature micro-optimization is waste; an architecture that can't be measured or that forces a rewrite to scale is the more expensive mistake.

### Simplicity and altitude

- Build for the requirement in front of you, plus the change you're sure is coming, and stop. Speculative generality, the interface with one implementation, the config flag nobody sets, all cost real complexity for imagined need.
- Delete before you add. The cheapest code to maintain is the code that isn't there. A smaller surface that does the job beats a flexible one that might.
- Every abstraction must earn its keep by removing more complexity than it introduces. A wrapper that just forwards calls, a layer that only renames, a "manager" that holds no decision: inline it.

### Absolute bans

Match-and-refuse. If you're about to write one of these, restructure instead.

- **Swallowed errors.** `catch {}`, catch-and-log-then-continue on a path that can't actually continue, or rewrapping every error as a generic 500. Handle, recover, add context, or propagate.
- **Leaking the persistence model.** Returning an ORM entity, a Prisma/Sequelize model, or a raw DB row as the API response. Map to an explicit DTO.
- **200-on-error.** Any success status carrying `{ "error": ... }`. Use the status code that tells the truth.
- **String-built queries/commands.** Concatenating or interpolating input into SQL, shell, or paths. Always parameterize.
- **Stringly-typed domains.** Free-form strings where a finite set of states, roles, or kinds belongs. Use an enum/union and let the type system close the set.
- **Unbounded reads.** A list endpoint or query with no limit/pagination, `SELECT *` returning everything, fan-out with no concurrency cap.
- **Boolean-trap parameters.** `createUser(true, false, true)`. Use an options object or named parameters so the call site is readable.
- **Hardcoded secrets.** Tokens, passwords, connection strings, API keys in source.
- **The god service.** One class/file accumulating every operation for a domain until it's untestable. Split by responsibility.

### The AI-slop test

If a senior engineer reading this diff would think "an LLM generated this," it failed. The tells: a try/catch wrapped around every few lines that only rethrows, an interface with exactly one implementation created up front, names like `data`, `result`, `handleData`, `processItem`, `manager`, `helper`, comments narrating what the next line plainly does, a README-toned docstring on a private function. When in doubt, run the lines you wrote through the **deai-code** skill. Clever-but-fragile is also a failure: prefer the boring, correct, obvious solution that the next person can change without fear.

## Commands

| Command | Category | Description | Reference |
|---|---|---|---|
| `shape [feature]` | Build | Design the contract, data model, boundaries, and failure modes before any code | [reference/shape.md](reference/shape.md) |
| `craft [feature]` | Build | Shape, then implement end-to-end: handler, service, persistence, validation, tests | [reference/craft.md](reference/craft.md) |
| `teach` | Build | Set up ARCHITECTURE.md and CONVENTIONS.md by interviewing the codebase and user | [reference/teach.md](reference/teach.md) |
| `document` | Build | Generate ARCHITECTURE.md from the existing code | [reference/document.md](reference/document.md) |
| `critique [target]` | Evaluate | Architecture and API design review with scoring: boundaries, coupling, contracts | [reference/critique.md](reference/critique.md) |
| `audit [target]` | Evaluate | Correctness sweep: concurrency, transactions, N+1, error handling, resource leaks | [reference/audit.md](reference/audit.md) |
| `harden [target]` | Refine | Production-readiness: failure modes, timeouts, retries, idempotency, edge cases | [reference/harden.md](reference/harden.md) |
| `secure [target]` | Refine | Security pass: authz, injection, secrets, input validation, OWASP API risks | [reference/secure.md](reference/secure.md) |
| `optimize [target]` | Refine | Performance: query plans, N+1, indexes, caching, pooling, concurrency | [reference/optimize.md](reference/optimize.md) |
| `distill [target]` | Refine | Strip over-engineering: dead abstraction, leaky layers, speculative generality | [reference/distill.md](reference/distill.md) |
| `observe [target]` | Enhance | Add structured logging, metrics, tracing, correlation, without leaking secrets | [reference/observe.md](reference/observe.md) |
| `test [target]` | Enhance | Add tests at the right level that pin behavior, not implementation | [reference/test.md](reference/test.md) |
| `contract [target]` | Enhance | API contract hygiene: DTOs, validation, status codes, versioning, pagination | [reference/contract.md](reference/contract.md) |
| `clarify [target]` | Fix | Fix error responses and messages: actionable, correct status, no internal leakage | [reference/clarify.md](reference/clarify.md) |
| `migrate [target]` | Fix | Safe schema evolution: expand/contract, backfill, zero-downtime, reversibility | [reference/migrate.md](reference/migrate.md) |

### Routing

1. **No argument**: render the table above as the command menu, grouped by category, and ask what they'd like to do.
2. **First word matches a command**: load its reference file and follow it. Everything after is the target.
3. **First word doesn't match**: treat the whole argument as a general backend task. Apply setup, the shared laws, and the loaded stack reference.

Setup (detection, context) runs first regardless and is not re-invoked by sub-commands. `craft` runs setup, then hands the flow to [reference/craft.md](reference/craft.md). If context is missing and `teach`/`document` is warranted, capture it, then resume the original command and target.
