# teach

Every later command in this skill gets sharper when it knows your architecture and conventions instead of re-deriving them from scratch each run. `teach` produces the two files the setup loader reads, `ARCHITECTURE.md` and `CONVENTIONS.md`, by investigating the repo first and interviewing you only about the gaps. The goal is a short, high-signal map a new senior engineer could read in five minutes, not an exhaustive wiki nobody updates.

## Investigate before you ask

Show up with a draft, not a blank questionnaire. Read the code first so your questions are about intent and tradeoffs, the things code cannot tell you, rather than facts you could have looked up.

- **Module layout**: the top-level folder tree. Which directories are bounded contexts (orders, billing, identity) versus plumbing (config, shared, middleware)?
- **Persistence**: find the ORM/query layer, the schema or migrations directory, the connection setup. Which store holds what?
- **Error flow**: locate the global error handler/filter/middleware. How does an exception become a response? Is there one envelope or several?
- **Auth**: find the guards/middleware/decorators that gate requests. Where is authentication done, where is object-level authorization?
- **External integrations**: grep for HTTP clients, SDKs, queue and cache clients, and the config/env that points at them. What does this service depend on, and does each call have a timeout?

Use whatever code intelligence the repo offers (a `.codegraph/` index, the stack reference) before falling back to manual grep. Then ask the user only what is genuinely ambiguous: which invariants must never break, which integrations are critical-path, what the migration policy really is in practice.

The split is deliberate: code answers "what is here," the user answers "what matters and why." Spend your investigation budget on the first so the interview stays short and sharp on the second.

## Write ARCHITECTURE.md

The "what and why" of the system. Keep each section to a tight paragraph or a short list; cut anything a reader could infer from a folder name.

- **Overview / purpose**: what this service is responsible for, in two or three sentences, in domain terms.
- **Bounded contexts / modules**: the real subdomains and what each owns. One line each.
- **Data stores and ownership**: every store, and which data it is the source of truth for. Name the copies and how they are kept fresh. This is the section that prevents "both services write the user's email" bugs.
- **External integrations**: each dependency, what it is called for, whether it sits on the critical path, and its failure posture (timeout, retry, fallback).
- **Invariants that must never break**: the business rules the whole system protects (totals reconcile, stock never negative, no duplicate membership). These drive transactions and conflict handling everywhere downstream.
- **Failure & error model**: how expected failures are represented and how unexpected ones surface. The canonical status/code mapping lives here.
- **Auth model**: who the callers are, how they authenticate, and how object-level authorization is enforced.

## Write CONVENTIONS.md

The "how we do it here" so generated code matches the house style instead of importing a new one.

- **Layering**: the responsibility of each layer (controller, service, repository, or the local equivalents) and what is forbidden to cross.
- **Naming**: how files, classes, DTOs, and database columns are named. Note any required mapping between domain-hostile storage names and clean boundary names.
- **Error envelope**: the exact success and error response shapes, with a real example.
- **Validation strategy**: where input is parsed into typed values, and with what tool.
- **Test layering**: what is unit-tested, what is integration-tested, where the line sits, and how tests are run.
- **Migration policy**: how schema changes are authored, reviewed, and applied. Call out anything dangerous (for example, never run a destructive dev migration against a shared database).
- **Deltas from `<language/framework>` defaults**: where this repo deliberately diverges from the framework's idioms. This is the highest-value section, because it is exactly what a model fluent in the framework would otherwise get wrong.

## What a good section looks like

Aim for density, not length. A strong "Data stores and ownership" entry reads like this:

```
- Postgres (primary): source of truth for orders, line items, customers.
- Redis: cache only, never authoritative; keys expire in 5m, miss falls back to Postgres.
- Inventory service (HTTP): owns stock levels; we hold no local copy, we call it per order.
  Critical path. 800ms timeout, no retry, 502 on failure.
```

Three lines, and every later command now knows that stock is not ours to write and that a cache miss is survivable. Compare that to "we use Postgres and Redis," which teaches nothing.

A strong "Deltas from defaults" entry names the surprise:

```
- We do NOT use the framework's default exception-to-500 behavior; all errors go through
  AppError -> { code, message } and the default handler is disabled in bootstrap.
- Repositories return domain objects, never ORM entities, even internally.
```

## The interview, kept short

Once the draft exists, you have earned the right to a few sharp questions. Ask only what code cannot answer, and batch them so the user reads one message, not ten:

- Which of these rules are true invariants (must never break) versus current behavior that could change? This separates what deserves a transaction from what does not.
- Which integrations are on the critical path, where a failure must fail the request, versus best-effort, where it should degrade quietly?
- What is the real migration policy in production, including the dangerous things to never do (for example, no destructive migration against a shared database)?
- Are there conventions enforced by review but not by tooling, the unwritten rules a newcomer trips on?

Fold the answers into the drafts. Do not turn the interview into a survey; three good questions beat a form.

## Keep it honest and short

Document what the code actually does, not what someone wishes it did. If you find two error envelopes or an integration with no timeout, write down the reality and flag it as a contradiction rather than smoothing it into a tidy fiction; `critique` and `audit` need the truth, not the brochure. Resist completeness: a half-page that is accurate beats three pages nobody trusts, and a doc that drifts from the code is worse than no doc, because it lies with authority.

## Keeping the docs alive

These files earn their keep only while they match the code. Two habits keep them honest:

- When `craft` introduces a genuinely new convention (it should be rare), add the one line to `CONVENTIONS.md` in the same change, so the next session inherits it.
- When `document` or `critique` later finds the docs disagree with the code, fix the docs in that pass. A stale architecture map is worse than none, because people trust it and act on the wrong picture.

Treat both files as small and editable, not as a one-time deliverable. The version that survives is the one short enough that updating it is cheaper than ignoring it.

## Handoff

Both files are optional, but every command after this reads them automatically, so the investment pays back fast. They are picked up at the start of the next session, so re-run your original command now to work with the new context. If you would rather generate `ARCHITECTURE.md` straight from code with no interview, use **`document`** instead.
