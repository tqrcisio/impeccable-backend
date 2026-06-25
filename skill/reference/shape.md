# shape

A feature that ships without a contract ships its accidents: the status code someone picked under deadline pressure, the partial write nobody planned for, the field that leaked a database row to a public client. `shape` front-loads those decisions into a short written design you confirm before any code exists, so implementation becomes transcription instead of invention.

The deliverable is a design, not code. You end when the user agrees on the shape; `craft` takes it from there.

## Start from the requirement, not the endpoint

Restate what the feature must do in one or two sentences, in domain terms, then list the **invariants**: the things that must stay true no matter how the code runs or races. "An order total always equals the sum of its line items." "A user cannot belong to the same team twice." "Stock never goes negative." Invariants drive almost everything below: they decide your constraints, your transactions, and your conflict handling. If you cannot name the invariants, you do not understand the feature yet.

## Define the contract

Write the boundary as a small table the user can read in ten seconds.

- **Inputs**: every field, its type, whether it is required, and its accepted range. This is what you will parse at the edge, so be exact ("quantity: integer, 1..999", not "a number").
- **Outputs**: the success response shape. This is a boundary DTO, not a storage row (see below).
- **Side effects**: what changes in the world. Rows written, events emitted, money moved, mail sent. Name them; they are the part of the contract tests will pin.
- **Idempotency**: can this operation be safely retried? If it creates or moves something, say how a repeat is recognized (idempotency key, natural unique key, upsert). Assume the client will retry on timeout, because it will.

## Enumerate failure modes up front

Most backend bugs are unhandled expected failures. List them now, each mapped to a status and a stable error code, so the happy path is not the only path with a design.

| Failure | When | HTTP | Error code |
|---|---|---|---|
| Not found | Target object absent | 404 | `order_not_found` |
| Forbidden | Caller lacks rights on this object | 403 | `forbidden` |
| Conflict | Invariant or unique constraint would break | 409 | `stock_insufficient` |
| Validation | Input fails parse at the edge | 422/400 | `invalid_quantity` |
| Upstream timeout | Dependency slow or down | 502/504 | `payment_unavailable` |
| Partial write | One step of a multi-step write fails | (see transactions) | n/a |

Distinguish **expected** failures (part of the contract, returned as typed errors) from **unexpected** ones (bugs, crashes, surfaced as 500 and logged). Never return 200 with an error in the body; the status line is part of the contract.

## Data model and ownership

State which store owns which data, and stop pretending two stores can both be the source of truth. For each piece of state: who writes it, who only reads a copy, and how the copy stays fresh.

Pin the constraints that enforce your invariants at the storage layer, not just in app code:

- **Unique** constraints for "cannot exist twice" invariants (the database is the only honest arbiter under concurrency).
- **Foreign keys** for referential invariants, with the on-delete behavior chosen deliberately.
- **Check** constraints or partial indexes where the store supports them.

If an invariant can only live in app code, flag it: that is exactly where races will bite, and `harden` will want to know.

## Boundary types vs storage types

Draw the line explicitly. The storage type (ORM entity, table row, document) is an internal detail. The boundary type (request/response DTO) is the contract. They differ on purpose: the DTO omits internal columns, renames domain-hostile names, and never exposes `password_hash`, soft-delete flags, or another tenant's keys by accident. Note the mapping direction now (`Row -> DTO` on the way out, `Input -> Command` on the way in) so `craft` does not reach for "just return the entity."

## Concurrency and transaction boundaries

For each write that touches more than one row or table to keep an invariant true, mark a transaction boundary. The rule: a transaction wraps exactly the set of changes that must all commit or all roll back to preserve an invariant, and nothing more (long transactions hold locks and starve everyone else).

Then ask, for every write: what if two of these run at once? Name the contention point and pick a strategy: a unique constraint that lets one racer win with a clean 409, optimistic concurrency on a version column, or `SELECT ... FOR UPDATE` on the row you are about to mutate. "It probably won't happen" is not a strategy.

## Auth model

Say who may perform this action on which object. Two questions, both answered server-side:

- **Authentication**: who is the caller (and which tenant/org are they in)?
- **Authorization**: may *this* caller act on *this specific object*? Object-level checks (does order #42 belong to the caller's org?) catch the IDOR that role checks miss. Authorize against the loaded object, never against an id the client could have guessed.

## Worked fragment

A shaped "place order" looks like this, compressed:

```
Requirement: a customer places an order for one or more catalog items.
Invariants:  total == sum(line items); stock never < 0; one order per idempotency key.
Contract:    POST /orders
  in:  { idempotencyKey, items: [{ sku, qty: 1..999 }] }   (parsed at edge)
  out: 201 OrderDTO { id, status, total, items[] }          (DTO, not the row)
  side effects: inserts order + line items, decrements inventory, emits order.placed
Failures:    404 sku_not_found | 409 stock_insufficient | 409 duplicate_request
             | 422 invalid_quantity | 502 inventory_unavailable
Stores:      orders (owns order+items); inventory service (owns stock, decremented via its API or table)
Tx:          insert order+items+decrement commit together; the outbound event publishes after commit
Auth:        authenticated customer; order.customerId is forced to the caller, never read from body
```

That fragment is the whole point of the command: every later decision in `craft` is already made and written down.

## Common shaping mistakes

- Designing only the happy path and discovering the failure table during implementation.
- Letting the response shape default to "whatever the ORM returns," which leaks columns and couples the API to the schema.
- Naming a transaction boundary that spans an external HTTP call, so locks are held across the network.
- Putting a uniqueness invariant in app code ("check then insert") instead of a database constraint, then losing it to a race.
- Authorizing on a role ("is admin") when the real question is ownership ("is this the caller's order").

## Stop and confirm the shape

Write the design as a short markdown block: requirement, invariants, contract table, failure table, data model and constraints, transaction boundaries, auth rule. Present it and ask for confirmation or correction. Do not start coding to "save time"; a wrong contract caught here costs a paragraph, caught in `craft` it costs a rewrite, and caught in production it costs an incident.

Build for the requirement plus the one change you already know is coming (a second item type, a soft cancel), then stop. Speculative extensibility is just unshipped complexity. Delete a field from the contract before you add one you are unsure about.

Once the user agrees, hand off to **`craft`** to implement the shape end-to-end.
