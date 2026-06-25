# observe

A service you cannot see into is a service you debug by guessing. Production legibility (logs, metrics, traces) is what turns a 3am page from archaeology into a lookup. Build it so the next on-call can answer "what happened to request X" in one query, and do it without spilling a single secret.

## Structured logging

Emit logs as key/value pairs (JSON in prod, pretty key=value in dev), never prose sentences with interpolated values. A string like `"User " + id + " failed to checkout"` is unsearchable and unparseable; a structured record is both.

- Log decisions and outcomes, not narration. `"entering processPayment"` and `"loop iteration 3"` are noise that drowns the signal. Log the things a human would ask about: the request arrived, the charge succeeded, the retry fired, the row was rejected.
- One event per meaningful state change, with the fields that explain it: ids, amounts, statuses, durations, outcome.
- Make fields stable across the codebase. If user id is `user_id` here and `userId` there, your queries miss half the data.

```
log.info("payment.captured", {
  request_id, order_id, amount_minor: 4999, currency: "BRL",
  provider: "stripe", latency_ms: 312, outcome: "success",
})
```

## Levels that mean something

Levels are a routing decision for humans, not a verbosity dial. Pick by "who needs to act":

- `error`: an invariant broke and a human needs to look. Pages or shows up in triage. Do not log expected 4xx validation failures here; a bad client request is not your incident.
- `warn`: degraded but surviving. Fell back to cache, retried and recovered, hit a soft limit. Worth a dashboard, not a page.
- `info`: business events worth keeping. Order placed, user registered, job completed. The audit-adjacent trail of what the system did.
- `debug`: developer detail, off in prod by default. Payload shapes, branch taken, intermediate values.

If everything is `info`, nothing is. Reserve `error` for "wake someone up" and the signal stays sharp.

## Correlation id threaded everywhere

A single logical operation crosses HTTP handlers, service calls, queue jobs, and downstream APIs. Without a shared id, those logs are unrelatable. Generate (or accept) a request/correlation id at the edge, put it in a context object, and stamp every log line with it.

- Accept an inbound `X-Request-Id` / `traceparent` if present; generate one if not.
- Carry it in your request context (async-local storage, context.Context, contextvars, MDC) so loggers pick it up automatically instead of every call passing it by hand.
- Propagate it across boundaries: set it as a header on outbound HTTP calls, attach it to job payloads so the worker logs under the same id, forward it to downstream services.

```
// at the edge
ctx = withCorrelationId(ctx, header("X-Request-Id") ?? newId())
// enqueue
queue.add("send_email", { ...payload, correlation_id: correlationId(ctx) })
// worker picks it back up and logs under the same id
```

## Never log secrets or PII

A log aggregator is a long-lived, widely-readable copy of whatever you write. Treat it as hostile to secrets. Redact at the logging boundary (a serializer hook), not by remembering at each call site, because the one you forget is the leak.

- Block-list and redact: passwords, tokens, API keys, auth headers, full card numbers (PAN), CVV, raw request bodies of auth endpoints.
- Mask PII to what you actually need: `user_id` over email; if you must, `j***@d***.com`; card as last-4 only.
- Prefer logging ids and references over values. You can join to the real record under access control; the log itself stays clean.
- Add a redaction filter in the logger config so every sink inherits it. Test it: assert a known secret never appears in output.

## Metrics that map to alarms

A metric nobody alarms on is a number nobody reads. Instrument the signals that gate a page, then a few that gate a business decision.

- RED for request-driven services: Rate (throughput), Errors (error rate / ratio), Duration (latency p50/p95/p99). USE for resources: Utilization, Saturation, Errors. One line: RED watches the traffic, USE watches the machine.
- Latency as percentiles, never averages. p99 is where users feel pain; a mean hides it.
- Queue depth and consumer lag for async work; rising depth is your early warning before timeouts start.
- Saturation: pool usage, memory, file descriptors, CPU. The thing that runs out first is your next outage.
- A few business counters, especially money events: charges captured, refunds issued, signups. A flatline on "orders placed" catches outages that error rates miss.

Name and label consistently, keep label cardinality bounded (no user ids as labels; that explodes your metrics store).

## Tracing and error reporting

Distributed traces show where the time went across services; put spans on the slow and important paths (the checkout call, the report build, the fan-out), not on every trivial function. Annotate spans with the same correlation id and a few attributes (route, tenant, outcome) so a slow trace is self-explaining.

Send unexpected errors to a structured error reporter (Sentry-style) with context (route, correlation id, user ref, release) but scrubbed of PII, so you get grouped, deduplicated issues with stack traces instead of a needle in the log haystack. Expected errors (validation, 404) belong in the contract and the logs, not in your crash reporter; they will bury the real bugs.

## Audit logs for sensitive actions

Security-relevant actions (login, permission change, data export, admin override, money movement) need a durable, append-only record separate from operational logs: who did what to which object, when, from where, and the outcome. This is a compliance and forensics artifact, so retention and tamper-resistance matter more than verbosity. Keep it structured and queryable by actor and object.

## Before / after

```
// before: unsearchable, unrelatable, leaks the email
console.log("Charged user joe@acme.com $49.99 ok")

// after: structured, correlated, redacted
log.info("payment.captured", {
  request_id: "req_9f3", user_id: "u_812",
  amount_minor: 4999, currency: "USD", outcome: "success",
})
```

## Avoid

- Logging entry/exit of every function ("entering X").
- `error` level for ordinary client mistakes; `info` for everything.
- Secrets, tokens, full PANs, or raw PII in any log or trace.
- Averages instead of percentiles for latency.
- Correlation id that stops at the HTTP layer and never reaches the worker or downstream call.

Once the service is legible, hand off to `harden` (turn the new failure signals into resilience) or `optimize` (use the latency and saturation data to find the real bottleneck).
