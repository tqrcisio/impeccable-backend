# craft

`craft` is `shape` plus working code. Most backend defects are not clever; they are an honest design implemented dishonestly: validation skipped, an entity returned raw, two writes that should have been one transaction. This command keeps the design and the implementation in step, and biases hard toward matching the repo you are in over importing patterns you happen to like.

## Step 0: shape first

If `shape` was not already run, run it now, or inline a compressed version: requirement, invariants, contract, failure table, transaction boundaries, auth rule. Confirm it. Implementing an unconfirmed contract is how you build the wrong thing quickly.

## Step 1: read the neighbors before you write

Open two or three sibling handlers/services that already do something like this feature. You are reverse-engineering the local conventions: how a controller is wired, where validation lives, what the error envelope looks like, how repositories are called, how transactions are opened, how tests are structured. The new code should be indistinguishable from code that was already there. A "better" pattern that only you use is a maintenance tax on everyone else, so save novelty for when the existing way genuinely cannot express the feature, and say so when you do. Stack-specific idioms live in `reference/stacks/<key>.md`; consult them, but the repo in front of you wins.

If the feature pulls in a library you'll call by API (a queue client, an ORM method, a validation schema, an SDK), verify its current surface against context7 before you write the call, at the version the project actually depends on. See the context7 policy in SKILL.md. The neighbors show you the house style; context7 shows you whether the method you're about to type still exists in their version. Memory is the thing that ships a removed class with full confidence.

## Step 2: wire the layers honestly

Each layer has one job. Crossing them ("the controller does a database query", "the repository decides a business rule") is what makes code untestable and behavior unpredictable.

- **Controller / handler**: parse and validate input, call one service, map the result (or error) to an HTTP response. No business rules.
- **Service / use case**: the decisions. Enforce invariants, orchestrate repositories, open transactions, return a domain result or a typed error. Knows nothing about HTTP.
- **Repository / data layer**: persistence only. Parameterized queries, no business logic leaking in.

The shape of the names varies by stack; the separation does not.

## Step 3: parse, don't validate, at the edge

Turn raw input into a typed, trusted value once, at the boundary, and pass that typed value inward. Downstream code should never re-check what the edge already guaranteed.

```python
# FastAPI: the model IS the parse; the handler receives a trusted object
class PlaceOrder(BaseModel):
    sku: str
    quantity: int = Field(ge=1, le=999)
```

```typescript
// Node: parse with a schema, throw a typed validation error on failure
const input = PlaceOrderSchema.parse(req.body); // ZodError -> 422 in the error filter
```

Parameterize every query without exception; string-built SQL is the vulnerability you do not get to explain later.

## Step 4: map storage types to response DTOs

Build the response from an explicit DTO, never by returning the ORM entity or row. The entity carries columns the client must not see (`password_hash`, soft-delete flags, another tenant's foreign keys) and couples your API to your schema, so the day you rename a column you break clients you forgot existed. Map deliberately, out (`Row -> DTO`) and in (`Input -> Command`).

## Step 5: transactions around invariant-spanning writes

If keeping one invariant true requires writing more than one row or table, those writes commit or roll back together. Wrap exactly that set, no wider (a transaction that spans an HTTP call to a third party holds locks while the network dawdles).

```
begin tx
  order   = orders.insert(...)
  items   = lineItems.insertMany(order.id, ...)
  balance = inventory.decrement(sku, qty)   // raises if it would go negative
commit
```

If any step throws, the whole thing unwinds and the client sees a clean 409 or 500, never a half-written order.

## Step 6: make retriable writes idempotent

Assume the client retries on timeout, because clients do. A create that runs twice must not produce two rows. Enforce it where it cannot be raced: a unique constraint on the natural key, an idempotency key stored and checked, or an upsert. App-level "check then insert" loses to concurrency; the database is the only honest referee.

## Step 7: errors are part of the contract

Return the stable envelope the repo already uses, with the status codes from your failure table. Expected failures (not found, conflict, forbidden) are typed and mapped on purpose; unexpected ones surface as 500 and get logged with context. Never swallow an error, never return 200 with an error body, never let a raw stack trace reach the client.

## Step 8: test the behavior, add the money-path signals

Test what the contract promises, not how it is wired: the happy path, plus the failure modes from the shape (conflict returns 409, forbidden returns 403, bad input returns 422). Tests pinned to internals rot the moment you refactor. Add minimal structured logging and a metric on the path that touches money or external systems: a correlation id, the outcome, no PII. Enough to answer "what happened to this request" at 3am without a redeploy.

## Watch for the N+1 and the unbounded query

The two performance bugs that survive code review because they pass every test on a tiny dataset:

- **N+1**: a loop that issues one query per item. Load the children in a single query (a join, an `IN`, or the ORM's eager-load) and assemble in memory.
- **Unbounded results**: a list endpoint with no pagination, a query with no `LIMIT`, an external call with no timeout. Everything that can grow must be bounded, because the row count that is fine today is the outage next quarter. Index the columns you filter and join on.

## Self-review before you call it done

Walk the diff against the shape, not against your memory of writing it:

- Does every failure mode in the shape have a code path and a status code?
- Is the response a DTO, with no entity or row leaking through?
- Is every query parameterized, and authorized against the loaded object rather than a client-supplied id?
- Does the invariant-spanning write live in one transaction, scoped no wider than it needs?
- Can the write be retried safely, and is that enforced at the database, not in app code?
- Do logs carry a correlation id and no PII?

## Before you ship

Run `audit` for a correctness and security pass, then `harden` for the concurrency and failure-injection edges, before opening the PR. If the feature changed the public contract, `contract` and `document` keep the API surface and the architecture map honest.
