# contract

The API contract is the promise every client codes against, and breaking it silently breaks them in production with no warning. Treat the wire shape as a deliberate, versioned artifact distinct from your storage, and most integration pain (leaked fields, mystery 500s, off-by-one pagination) disappears at the source.

## DTOs separate from storage models

The shape you persist and the shape you expose are different things with different reasons to change. Returning your ORM entity straight from a handler couples clients to your column names and leaks fields you never meant to publish (password hashes, internal flags, soft-delete timestamps).

- Define explicit request and response DTOs. Map storage to DTO at the boundary; whitelist the fields you expose, never blanket-serialize the entity.
- A new internal column should not silently appear in the API, and a renamed column should not break clients. The mapping layer absorbs that.
- Inbound, bind into a request DTO too, so a client cannot set fields they have no business setting (mass-assignment).

```
// leaked: ships the whole row, hash and all
return res.json(user)

// contained: explicit projection
return res.json({ id: user.id, email: user.email, created_at: iso(user.createdAt) })
```

## Validate at the edge into a typed shape

Parse incoming data once, at the boundary, into a typed structure (schema validator, DTO with constraints), and reject early with a clear error. Past that line the rest of the code trusts the type instead of re-checking strings everywhere. This is the right and only place for input validation; do not scatter ad-hoc `if (!x)` checks through the service layer.

- Coerce and constrain at parse time: types, ranges, lengths, enums, required vs optional.
- Reject with one clear error listing what failed, not a stack trace and not a silent default.

## Status codes that mean what they say

Codes are part of the contract; clients branch on them. Use them precisely:

- `200` ok with body, `201` created (return the resource or its location), `202` accepted (async, not done yet), `204` no content.
- `400` malformed request (unparseable, wrong type) vs `422` well-formed but semantically invalid (failed business validation). Keep the distinction consistent.
- `401` unauthenticated (who are you) vs `403` authenticated but not allowed (you cannot do this). Never use one for the other.
- `404` not found (and use it to hide existence from unauthorized callers), `409` conflict (version clash, duplicate, state collision), `429` rate-limited (with `Retry-After`).
- `5xx` only for your faults; a client's bad input is never a 500.

## A stable error envelope

Every error should return the same machine-readable shape so clients can handle failures programmatically instead of regex-matching prose. A human string alone forces clients to parse English, which breaks the moment you reword it.

```
// ad-hoc: unparseable, inconsistent
{ "error": "that email is taken" }

// stable envelope: code drives client logic, message is for humans
{
  "error": {
    "code": "email_already_registered",
    "message": "That email is already registered.",
    "field": "email",
    "request_id": "req_9f3"
  }
}
```

Keep the `code` set stable and documented; the `message` can change freely. Include the correlation id so a client report maps to your logs.

## Consistent naming and verbs

Pick REST or RPC and stay consistent across the whole surface; mixing them makes the API unlearnable. For REST: plural noun collections (`/orders`, `/orders/{id}/items`), verbs carried by the HTTP method (GET/POST/PUT/PATCH/DELETE), no actions buried in paths (`/createOrder`). Same casing everywhere (`snake_case` or `camelCase`, just one). The goal is that a client can guess the next endpoint from the last.

## Pagination, filtering, sorting contracts

Any list that can grow must be paginated, and the shape must be documented and capped.

- Prefer cursor / keyset pagination over offset: it stays correct and fast when rows are inserted mid-scan and does not degrade on deep pages. Offset is acceptable for small, stable sets.
- Return a stable envelope: the items plus a `next_cursor` (null when done). Cap page size server-side; clamp anything over the max instead of trusting the client.
- Define the filter and sort grammar explicitly (which fields are filterable, which sortable, allowed operators) and validate against that allow-list. Free-form filter strings become an injection and performance hole.

```
GET /orders?status=paid&sort=-created_at&limit=50&cursor=eyJpZCI6...
{ "items": [ ... ], "next_cursor": "eyJpZCI6..." }  // null when exhausted
```

## Idempotency for unsafe-but-retriable endpoints

Networks retry; a client that times out on `POST /payments` will resend it. Without protection you double-charge. Accept an `Idempotency-Key` header on create/charge-style endpoints, store the first result against that key, and return the stored result on replay instead of re-executing.

```
POST /payments
Idempotency-Key: 3f8c-...
// first call performs the charge and records it under the key;
// any retry with the same key returns the same response, no second charge
```

GET, PUT, and DELETE are naturally idempotent; the work is around POST and money-moving operations.

## Versioning and backward compatibility

Decide a versioning strategy up front (URL prefix `/v1/` or a header) and apply it uniformly. Then hold the line on what is safe:

- Additive is safe: new optional request fields, new response fields, new endpoints. Clients ignore what they do not know.
- Breaking: removing or renaming a field, tightening validation, changing a type, repurposing a code or status. These require a new version, not an edit to the live one.
- Tolerant readers help: clients should ignore unknown fields so you can add freely.

## Formats: dates and money

Inconsistent formats are a quiet source of bugs across clients and locales.

- Dates and times in ISO-8601 with an explicit offset (`2026-06-25T14:03:00Z`), never an ambiguous locale string or a bare epoch without units.
- Money as integer minor units (`amount_minor: 4999`, `currency: "BRL"`) or a decimal string, never a float. Floats lose cents to rounding, and a money bug is the bug that gets noticed.
- Be consistent on null vs omitted, and document which one means "unset".

## Partial responses and field selection

For heavy resources, an optional field-selection parameter (`?fields=id,status,total`) or sparse representation lets clients fetch only what they render and cuts payload size. Add it when payloads are genuinely large; do not build the machinery speculatively for small, stable responses.

## Avoid

- Returning ORM entities directly from handlers.
- 200 with an error body, or 500 for a client's bad input.
- Mixing 401 and 403, or 400 and 422, case by case.
- Unbounded lists with no pagination or no page-size cap.
- Floats for money; ambiguous or locale-specific date strings.
- Breaking changes shipped onto the live version in place.

When the contract is expressed through a validation or serialization library (DTO decorators, a schema builder, an OpenAPI generator), verify its current API against context7 before writing it; these libraries rev their surface often (a validator that became async, a schema method that was renamed). See the context7 policy in SKILL.md.

With the contract solid, hand off to `clarify` (make the error messages and codes genuinely useful to the human reading them) or `harden` (defend the boundary against abuse, overload, and malformed input).
