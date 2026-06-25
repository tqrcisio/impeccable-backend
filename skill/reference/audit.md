# Audit

An audit hunts for real defects: the race that corrupts a balance, the unbounded query that takes down the list endpoint at 10k rows, the swallowed error that turns a failed write into a silent 200. This is correctness, not taste; architecture judgment lives in `critique`, style in `deai-code`. Work failure class by failure class, confirm each finding against the surrounding code, and rank by severity then blast radius.

## How to hunt

For each class below: grep for the smell, then read the surrounding code before you write it up. Many smells are fine in context (an `await` in a loop over three config keys is not an N+1). Pattern-matching without reading produces false positives that destroy the report's credibility. When you cannot confirm something (no access to the schema, can't tell if a column is nullable), say so explicitly rather than asserting it.

### Concurrency & races
Two requests interleave and one of them is wrong.
- Look for: check-then-act (`SELECT` then `INSERT`/`UPDATE` based on the result), read-modify-write on a counter or balance, "find or create", in-memory dedupe that resets per process.
- Why it bites: uniqueness enforced in app code (not a DB constraint) lets two concurrent requests both pass the check; lost updates silently drop one writer's change. Counters that do `x = read(); write(x+1)` lose increments under load.
- Fix shape: push the invariant into the DB (unique constraint, `INSERT ... ON CONFLICT`, atomic `UPDATE ... SET n = n + 1`), or take a row lock / optimistic version.

### Transactions
A write that spans an invariant is not atomic.
- Look for: two or more writes that must both happen (debit + credit, order + line items, status + audit row) without a surrounding transaction; a transaction that wraps a network or queue call; partial writes left behind on a thrown error.
- Why it bites: a crash between writes leaves the system in a state the invariants forbid. A transaction held open across a slow HTTP call pins a connection and can deadlock under load.
- Fix shape: wrap invariant-spanning writes in one transaction; move network/queue calls outside the transaction (or use an outbox); ensure errors roll back, not commit-half.

### N+1 and unbounded queries
The query count or row count grows with data you do not control.
- Look for: `await` inside a loop over rows, an ORM relation accessed per item, a list endpoint with no `limit`/pagination, `SELECT *` on a wide or growing table, a filter or join column with no index.
- Why it bites: fine at 10 rows in dev, a timeout at 100k in prod. The classic N+1 turns one request into thousands of round trips. Unpaginated lists eventually OOM the process or the client.
- Fix shape: batch (one `IN` query or a join), paginate with a bounded default, select only needed columns, add the index on the hot filter/join.

### Error handling
Failures get hidden, mislabeled, or leaked.
- Look for: empty `catch`, `catch` that logs and continues as if nothing failed, catch-and-rethrow that flattens everything to 500, returning 200 with an error body, raw stack traces or DB messages in the response, unhandled promise rejections, missing `defer`/`finally` cleanup.
- Why it bites: a swallowed write error makes the client believe success; a 200-on-error breaks every caller's retry logic; leaked stack traces hand attackers your internals; an unhandled rejection can crash the worker.
- Fix shape: let expected failures map to typed codes (404/409/422), let unexpected ones log with correlation and return an opaque 500; never swallow, never 200-on-failure.

### Resource leaks
Something acquired is never released.
- Look for: DB connections/clients/cursors/file handles opened without a guaranteed close (no `finally`/`defer`/`using`/context manager), outbound HTTP/DB calls with no timeout, fan-out (`Promise.all` / goroutines) over an unbounded list, in-memory caches or maps that only ever grow.
- Why it bites: leaked connections exhaust the pool and the whole service stalls; a missing timeout lets one slow dependency hang every request behind it; unbounded fan-out spawns thousands of concurrent calls and tips over the downstream; a growing cache is a slow OOM.
- Fix shape: guarantee release in `finally`/`defer`; set timeouts on every outbound call; bound concurrency (worker pool, semaphore, batch); cap caches (LRU + size limit + TTL).

### Input handling
The edge trusts data it should not.
- Look for: queries/commands/paths built by string concatenation, request bodies used without validation/parsing, trusting client-supplied ids, amounts, roles, or `userId` instead of deriving them from the authenticated principal.
- Why it bites: string-built SQL/shell/path is injection and traversal; unvalidated bodies crash deeper code or store garbage; trusting a client `userId` or `amount` is how one user reads or charges another (IDOR, price tampering).
- Fix shape: parameterize every query, parse-and-validate at the boundary (reject unknown shapes), derive identity and authorization from the session, re-check amounts server-side.

### Data integrity
The schema permits states the domain forbids.
- Look for: nullable columns that should be `NOT NULL`, missing foreign keys, status/type as a free string with no enum or check constraint, money stored as float/double.
- Why it bites: a missing FK leaves orphan rows no query expects; a nullable-by-accident column means every reader must handle a null that "can't happen"; enum drift accumulates typo'd statuses; float money loses cents and never reconciles.
- Fix shape: tighten constraints (`NOT NULL`, FK, check/enum), store money as integer minor units or fixed decimal, backfill before constraining.

## Finding format

One block per confirmed finding:

```
[CRITICAL] orders.service.ts:142
Inventory decrement and order insert run in separate transactions.
Why: a crash between them sells stock that no order paid for; reconciliation can't tell.
Fix: wrap both writes in one transaction so they commit or roll back together.
```

Fields: **severity** (critical / high / medium / low), **file:line**, one-line description, why it bites (the real-world consequence), the fix in a sentence.

Rank the list by severity, then by blast radius within a severity (a race on the payments path outranks a race on a feature flag). Group nothing; a flat ranked list is easier to act on.

Severity guide:
- **Critical**: data loss/corruption, money wrong, auth bypass, or a defect that takes the service down under normal load.
- **High**: wrong results, silent failures, or degradation that hits real traffic but not instantly fatal.
- **Medium**: defect that needs an edge case or scale to trigger.
- **Low**: latent risk, correct today but fragile.

## Discipline

- Confirm before you list. Read the surrounding code; many smells are safe in context.
- Mark what you could not verify. "Likely missing index on `orders.customer_id`, could not see the migration" is honest and useful; a fabricated certainty is not.
- Stay on correctness. "I'd structure this differently" is `critique`; "this drops writes" is here.

For code-style cleanup of anything you touch, defer to `deai-code`.

Handoff: if findings are mostly resilience gaps (timeouts, retries, partial-failure handling), run `harden`. If security-class findings dominate (injection, IDOR, leaked secrets, authz holes), run `secure`.
