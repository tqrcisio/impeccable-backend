# harden

Working code handles the happy path. Production handles the day the upstream is down, the same webhook arrives twice, the payload is 40MB of nulls, and the pool is exhausted at 2am. Hardening is the deliberate pass where you walk every outbound call and every write, ask "what happens when this fails halfway," and close the gap.

## Start by enumerating failure modes

Before touching code, list how this specific path breaks. For a request that calls a payment provider and writes an order, the list is roughly:

- Upstream down, or worse, slow (hangs your worker, not a clean error).
- Partial write: order row committed, payment row not, or vice versa.
- Duplicate delivery: client double-clicks, proxy retries, queue redelivers.
- Bad input: huge body, null where you assumed a value, negative amount, unicode that breaks downstream length limits, a date in the year 9999.
- Exhausted resources: connection pool empty, memory blown by an unbounded result set, file handles leaked.

You fix what you can name. Write the list in the PR description so the reviewer checks the same surface.

## Timeout every outbound call

A call with no timeout is a call that can hang forever and take a worker with it. Every network boundary (HTTP, DB, cache, queue, RPC) gets an explicit deadline. Default library timeouts are usually "none" or "minutes"; set yours to the budget the caller actually has.

```
# before
resp = http.get(url)                      # hangs forever if upstream stalls

# after
resp = http.get(url, timeout=2s)          # connect + read budget, fail fast
```

Propagate a deadline through the call chain so a 5s request budget isn't spent as 5s + 5s + 5s across three hops.

## Retry only idempotent ops, with backoff, jitter, and a cap

Retries turn a blip into success, or a struggling dependency into a thundering herd. Retry only operations that are safe to repeat (GET, a PUT keyed by id, a write guarded by an idempotency key). Never blind-retry a raw "create" or "charge"; you risk doubling the effect.

- Exponential backoff so you back off as the dependency struggles.
- Jitter so N clients don't retry in lockstep and resynchronize the spike.
- A hard cap on attempts and total elapsed time; then surface the failure.
- Distinguish retriable (timeout, 503, connection reset) from terminal (400, 422); never retry a request the server already rejected on its merits.

```
# naive fetch -> fetch with timeout + bounded retry on idempotent op
for attempt in 0..3:
    try:
        return http.get(url, timeout=2s)        # GET: safe to repeat
    except (Timeout, ConnReset, Status5xx):
        sleep(min(cap, base * 2**attempt) + rand_jitter())
raise UpstreamUnavailable
```

## Idempotency so retries and double-clicks are no-ops

The fix for "retries are dangerous" is making the write safe to repeat. Two tools:

- Natural unique key: a uniqueness constraint the data already implies (one membership per (user, org), one ledger entry per (account, external_txn_id)). Let the database reject the duplicate.
- Idempotency key: client (or you) sends a key per logical operation; you record it and short-circuit on replay.

```
# check-then-insert (races: two requests both pass the check) ...
if not db.exists(email):
    db.insert(user)

# ... -> upsert / let the unique constraint decide
db.insert(user).on_conflict(email).do_nothing()   # second caller is a no-op
```

The unique-constraint version is correct under concurrency; the check-then-insert is a TOCTOU bug waiting for two requests to interleave.

## Transactions so a mid-write failure leaves no half state

Any operation that mutates more than one row to satisfy one invariant belongs in a single transaction. If the order row and the inventory decrement must both hold or neither, wrap them; a crash between them must roll back, not leave inventory short.

- Keep the transaction tight: no network calls to a slow upstream while holding row locks.
- For "write here, then call there" patterns, prefer commit-then-publish with an outbox, or compensate on failure. Don't pretend a remote call is transactional.
- Decide isolation deliberately when you read-then-write on the same rows; the default may allow the anomaly you're guarding against.

## Validate the ugly inputs at the edge

Parse input into a typed shape at the boundary, and reject what your core can't mean. The interesting cases are the ugly ones: oversized payloads, null/missing fields, empty strings vs absent, negative or zero amounts, integer overflow, far-future and far-past dates, unicode and normalization, duplicate keys in a list. Cap collection sizes and string lengths. An amount of `0` or `-5`, or a `quantity` of two billion, should fail at the door, not three services deep.

## Degrade gracefully and circuit-break a dead dependency

When a dependency is down, decide the product behavior on purpose: serve stale cache, return a partial result with a flag, queue the work for later, or fail with a clear typed error. Hammering a dead dependency on every request just spreads the outage.

- Circuit breaker: after N consecutive failures, open the circuit and fail fast for a cooldown instead of waiting on every timeout. Probe with a trickle before closing it again.
- Make the fallback explicit in the response contract so callers can tell "real" from "degraded."

## Backpressure and concurrency caps on fan-out

Unbounded concurrency is how one slow dependency becomes an out-of-memory crash. Any fan-out (processing a batch, calling per-item) runs through a bounded worker pool or semaphore. Bound the queue too; when it's full, shed load or reject with a clear signal rather than buffering without limit. Pagination, batch sizes, and result sets all get ceilings.

## Clean teardown on every error path

The error path leaks what the happy path closes. Use the language's scope-bound cleanup (`defer`, `with`, `try/finally`, RAII) so connections, file handles, locks, and temp files are released even when the middle throws. A handler that returns a connection to the pool only on success will exhaust the pool the first time the dependency errors.

## Avoid

- Outbound calls with no timeout; "it's usually fast" is not a deadline.
- Retrying non-idempotent writes, or retrying 4xx the server already refused.
- check-then-act across a concurrency boundary instead of a unique constraint or upsert.
- Multi-row invariants written outside a transaction.
- Unbounded fan-out, result sets, queues, or payload sizes.
- Cleanup only on the success path.

Next: run `secure` to close the authorization and injection surface, and `observe` so these failure modes are visible in metrics and logs when they fire.
