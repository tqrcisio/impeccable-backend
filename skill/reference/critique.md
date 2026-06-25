# Critique

A design review judges the shape of an API or service before anyone counts bugs: is the contract legible, do the layers tell the truth, does the module own one thing? Architecture decisions compound, so catching a leaky boundary or a god service here saves far more than fixing a swallowed error later. This command produces a scored report about structure and leverage, not a defect list (that is `audit`).

## Before you score

Read representative code, not the whole tree. You want enough to judge structure honestly:

- A handler or two (the HTTP/RPC edge: routing, parsing, response shaping).
- The service that holds the business logic.
- The repository or data-access layer.
- The error handler / global filter / middleware that decides what clients see on failure.
- The boundary types (request/response DTOs) and the storage types (ORM models, table rows).

If a dimension depends on something you did not read, read it before scoring it. A guess dressed as a score is worse than an honest "not assessed".

## Scoring rubric

Score each dimension 1 to 5. Anchor every score to a one-line reason and a `file:line`. Scores measure leverage, not nitpicks: a 2 means "fixing this changes how the module is used or reasoned about", not "I would have named this differently".

### Contract clarity
Can you state the endpoint's inputs, outputs, and errors in three sentences? Is the error envelope the same shape on every failure path?
- **1**: inputs implicit, response shape varies by branch, errors are bare strings or stack traces, success and failure share no contract.
- **5**: request/response typed at the boundary, one stable error envelope (code + message + optional details), every failure mode reachable from the signature.

### Boundaries & layering
Is the controller/service/repository split honest, or does business logic leak into handlers and SQL leak into services?
- **1**: handler builds queries and enforces rules; repository decides policy; layers exist in folders but not in behavior.
- **5**: handler parses and shapes only; service owns the rules and transactions; repository owns persistence and nothing else.

### Coupling & cohesion
Does the module own one responsibility? Is there hidden coupling through shared mutable state, singletons, or a god object passed everywhere?
- **1**: one module touches unrelated concerns; modules reach into each other's internals; a shared context bag carries half the app.
- **5**: one clear responsibility per module, dependencies explicit and injected, no spooky action through shared globals.

### Data ownership & modeling
Is there one source of truth for each fact? Are invariants enforced by DB constraints, or only hoped for in code? Is the boundary DTO distinct from the storage type?
- **1**: same fact stored in two places, no constraints (uniqueness/FK enforced only in app code), ORM rows serialized straight to clients.
- **5**: single owner per fact, constraints live in the schema, boundary types decouple wire shape from storage so either can change alone.

### Naming & discoverability
Do names reveal intent? Could a new dev find where a thing happens by reading names, not by grep-and-pray?
- **1**: `data`, `handle`, `process`, `manager`, `utils` everywhere; names describe mechanism, not purpose; behavior hides under generic verbs.
- **5**: names map to domain concepts; a stranger predicts a function's job from its name and finds it where they expected.

### Failure design
Are failure modes enumerated and typed, or implicit and ad hoc? Is "expected failure" (not found, conflict, forbidden) distinct from "unexpected" (bug, dependency down)?
- **1**: every error becomes a generic 500 or a swallowed null; no distinction between a validation failure and a database outage.
- **5**: expected failures are a typed, named set mapped to stable codes; unexpected failures are logged with correlation and surfaced as opaque 500s without leaking internals.

## Report format

Produce, in this order:

1. **Verdict** (one paragraph): the overall shape of this code and the single thing most worth fixing. Lead with judgment, not a summary of what you read.
2. **Scorecard** (table): one row per dimension, the 1 to 5 score, and a one-line reason with `file:line`.

   ```
   | Dimension              | Score | Reason (file:line)                                      |
   |------------------------|-------|---------------------------------------------------------|
   | Contract clarity       | 2     | error shape differs per branch (orders.handler.ts:88)   |
   | Boundaries & layering  | 4     | clean split; one SQL string leaks into service (svc:140)|
   | ...                    |       |                                                         |
   ```
3. **Top 3 highest-leverage fixes** (ranked): each names the dimension it lifts, the change in a sentence, and why it pays off. Rank by leverage, not by how easy it is.
4. **What is already good**: two or three things this code does right. A review that only criticizes is untrustworthy and gets ignored; call out the load-bearing strengths so they survive a refactor.

## Judgment guidance

- Score leverage, not taste. A consistent naming convention you mildly dislike is not a 2.
- Distinguish "wrong" from "different". The codebase may have a coherent pattern that is not yours; judge it on its own terms unless it actively misleads.
- A 5 is allowed. Do not deflate scores to look rigorous; an honest 5 makes your 2s credible.
- Tie every claim to code you read. "Probably has N+1 somewhere" is not a critique finding; either find it or leave it to `audit`.
- Keep it about shape. Concrete defects (a race, an unbounded query) belong in `audit`; note them in one line and move on.

For style-level cleanup of any code you touch, defer to the `deai-code` skill; this command owns structural judgment.

Handoff: if the verdict is "over-engineered, too many layers for what it does", run `distill`. If the verdict is "structurally fine but failure handling is thin", run `harden`.
