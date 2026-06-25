# clarify

An error response is API surface, not an afterthought, and the person on the other end is a developer trying to recover from a failure at 2am. When every endpoint invents its own error shape, leaks a stack trace, or says "invalid input" with no clue which field, integration becomes guesswork. Fix the errors and you remove a whole class of support tickets at the source.

## One error envelope everywhere

Clients should be able to handle any failure with the same parsing code, regardless of which endpoint produced it. Ad-hoc shapes per route force the client to special-case each one, and the moment you reword a prose-only error their string matching breaks.

- Machine-readable `code`: a stable, documented identifier the client branches on (`email_already_registered`, `insufficient_funds`). This is the contract; never change an existing code's meaning.
- Human-readable `message`: safe, short, aimed at a developer, free to reword anytime.
- Optional `details`: structured field-level errors for validation, or extra context the client can render.
- A correlation id (`request_id`, trace id) on every error, so a bug report maps to your logs.

```
{
  "error": {
    "code": "validation_failed",
    "message": "Some fields are invalid.",
    "details": [
      { "field": "email", "code": "required", "message": "email is required" },
      { "field": "age", "code": "out_of_range", "message": "age must be between 0 and 120" }
    ],
    "request_id": "req_9f3a1c"
  }
}
```

## Status codes that tell the truth

The status line is the first thing a client branches on, so it must classify the failure honestly. The cut that matters most: is this the caller's fault or ours?

- `400` malformed (unparseable body, wrong type, missing required) vs `422` well-formed but semantically invalid (failed a business rule). Keep the line consistent across the surface.
- `401` unauthenticated (we don't know who you are) vs `403` authenticated but not permitted (we know you, you still can't). Mixing these sends clients chasing the wrong fix.
- `404` not found, and reach for it to hide existence from callers who shouldn't even know the object is there.
- `409` conflict (version clash, duplicate, state collision), `429` rate-limited (pair with `Retry-After`).
- `5xx` only when it is genuinely our fault. A client's bad input returning 500 is a lie that pages the wrong team and hides the real cause.

## Messages aimed at the consumer

The reader is a developer integrating against you, so the message should tell them what is wrong and what to do, specifically.

- Name the field and the rule: "field `email` is required", "`amount` must be a positive integer", not "invalid input" or "something went wrong".
- Point at the fix when there is one: "use `Idempotency-Key` to retry safely", "token expired, refresh and retry".
- Keep it stable in tone and free of internal jargon. The `message` is for humans; the `code` carries the machine meaning.

## Never leak internals to the client

Anything past the boundary is attacker-visible and client-coupling. A raw exception in the response body hands out your stack layout, ORM, table names, and sometimes secrets, and it trains clients to parse text that was never meant to be stable.

- Strip stack traces, SQL fragments, driver errors, internal ids, file paths, and library names from the response.
- Map unexpected exceptions to a single generic envelope (`code: "internal_error"`, a neutral message, the correlation id) and stop there.
- The detail does not vanish; it goes to the log, keyed by the same correlation id.

## Two audiences: safe response, rich log

The client gets the minimum safe to expose; the log gets everything needed to debug. The correlation id is the thread that stitches them back together.

```
// to the client: safe, stable, opaque about internals
500 { "error": { "code": "internal_error",
      "message": "Something went wrong on our side.",
      "request_id": "req_9f3a1c" } }

// to the log: full context, same id, structured, no PII in plaintext
log.error("charge failed", {
  request_id: "req_9f3a1c", user_id: 8821, order_id: 4410,
  err: exc.class, msg: exc.message, stack: exc.stack })
```

When a developer files "request_id req_9f3a1c failed", you find the full story in one query. Keep PII out of the log fields (hash or omit emails, tokens, card numbers); the correlation id, not the personal data, is what you search on.

## Report all validation errors at once

Returning the first failure and stopping forces the caller into fix-resubmit-discover-the-next-one loop, which is miserable over the network. Collect every field problem in one pass and return them together in `details`, so the client can surface a complete form-level error state in a single round trip.

```
// hostile: one at a time
422 { "error": { "code": "required", "message": "email is required" } }

// useful: everything wrong, once
422 { "error": { "code": "validation_failed", "details": [
  { "field": "email", "code": "required" },
  { "field": "password", "code": "too_short" },
  { "field": "age", "code": "out_of_range" } ] } }
```

## Consistency across the whole surface

Pick one casing, one envelope, one code vocabulary, and hold it everywhere. If half your codes are `snake_case` and half `SCREAMING`, or one endpoint nests under `error` and another returns `{message}` flat, clients cannot write generic handling and every integration grows endpoint-specific hacks. Keep a single registry of error codes; reuse `not_found` and `validation_failed` rather than minting `userMissing` here and `no_such_user` there.

## Localization boundary

If your clients serve multiple languages, return a stable `code` (and structured `details`) and let the client localize, rather than baking one language into the `message`. The client owns the translation table keyed by your codes; your English `message` is the developer-facing fallback, not the end-user string. Send template params in `details` (`{ "field": "age", "min": 0, "max": 120 }`) so the client can build a localized sentence without parsing your prose.

## Avoid

- A different error shape per endpoint; ad-hoc `{message}` next to `{error}` next to bare strings.
- Returning 200 with an error body, or 500 for a caller's bad input.
- Stack traces, SQL, internal ids, or secrets in the response.
- "Invalid input" with no field or rule; messages that say nothing actionable.
- Stopping at the first validation error instead of returning them all.
- Baking one language into `message` when clients need to localize.

With errors made honest and actionable, hand off to `contract` (lock the codes, shapes, and status semantics into the documented API surface) or `observe` (wire the correlation id through logs, traces, and metrics so those rich server-side details are actually queryable).
