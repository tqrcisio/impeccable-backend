# document

`document` writes `ARCHITECTURE.md` straight from the code, no interview. Reach for it when you just want the map captured: a service you inherited, a repo onboarding a new engineer, or a baseline before a refactor. The output is a mirror of what the code does today, not a statement of intent. Where the code disagrees with itself, the doc says so out loud instead of papering over it.

## Derive each section from the code

Work section by section, naming the evidence as you go so a reader can check your reading against the source. Use the repo's code intelligence (a `.codegraph/` index if present, the relevant `reference/stacks/<key>.md`) before manual grep.

Before writing anything, sweep the shape of the repo so the sections land in proportion: the folder tree, the entry point and route registration, the dependency manifest, and the migrations directory. Five minutes here tells you which contexts are large, which are thin, and where to spend the rest of your attention.

### Overview / purpose
Infer from the service name, the route surface, and the README if one exists. Two or three sentences on what this service is responsible for. If the code does not make the purpose legible, say that rather than inventing a mission statement. Resist importing a polished description from a README that the code has since outgrown; when they disagree, the code is the source of truth and the gap is worth noting.

### Bounded contexts / modules
Read the top-level folder tree. Treat cohesive feature directories (orders, billing, identity) as bounded contexts and plumbing directories (config, shared, middleware) as infrastructure. List each context and the entities it owns. Flag a context that reaches directly into another's tables; that coupling is worth recording.

### Data stores and ownership
Inspect the persistence layer: ORM models, schema, and the migrations directory are the ground truth for what exists. Map each table/collection to the module that writes it. Read foreign keys and unique constraints to recover the real relationships and invariants the schema enforces. If two modules write the same table, record it as a shared-ownership fact, not a clean boundary.

### External integrations
Grep for HTTP clients, SDK initializations, queue/cache/storage clients, and the config or env vars that point them somewhere. For each, record what it is used for and its failure posture. Specifically check whether each outbound call sets a timeout; an integration with no timeout is a finding, not a footnote.

```
# evidence to look for
grep -rE "axios|fetch|httpx|requests|http.Client|reqwest|WebClient" src/
grep -rE "new .*Client|createClient|SDK|Stripe|S3|Redis" src/
```

### Failure & error model
Find the global error handler, exception filter, or middleware. Trace how a thrown error becomes a response: which exceptions map to which status codes, what the error envelope looks like. If you find more than one envelope shape, or handlers that return 200 on failure, document each and mark the contradiction; do not pick a favorite and pretend it is universal.

### Invariants that must never break
You cannot read intent from code, but you can read what the code defends. Recover candidate invariants from the schema's unique and check constraints, foreign keys, and the validation that guards writes. A unique constraint on `(user_id, team_id)` is the invariant "no duplicate membership" made physical. List what the code actually enforces and mark which invariants live only in app code, since those are the ones a race can break.

### Auth model
Locate the guards, middleware, decorators, or policy checks that gate requests. Distinguish authentication (who the caller is) from authorization (what they may do to which object). Note where object-level checks exist and, more importantly, where a route mutates an object without one. The absence is the finding.

## Report reality, flag the seams

This document is a mirror, not an aspiration. The single most useful thing it does is surface the places the code is inconsistent with itself, so resist the urge to tidy them away:

- two error envelopes living side by side
- an integration with no timeout or retry
- a table written by two modules that each think they own it
- a mutating endpoint with a role check but no object-level authorization
- an invariant enforced in app code that the schema does not back with a constraint

Write each as a plain observation with its location. You are taking inventory, not grading; `critique` is where judgment and fixes happen.

Keep these findings in a short "Open questions / contradictions" block at the end of the doc rather than scattering caveats through every section. A reader should be able to absorb the clean map first, then see the list of seams in one place. That block is also the natural worklist for whoever picks the system up next.

## When the code resists a clean reading

Real repos are not tidy. Some patterns to expect, and how to record them honestly:

- **A god module** that owns half the tables: name it as one context and note the over-ownership, do not pretend it is three clean ones.
- **Dead routes or unused integrations**: if a client is configured but never called, say "configured, no call sites found" rather than listing it as a live dependency.
- **Mixed eras**: an old layer and a new layer coexisting. Document both and which one new code follows, since that is what the next engineer actually needs.
- **No global error handler**: if errors are handled ad hoc per route, that absence is itself the error model. Record it plainly; it is a strong signal for `critique`.

## How deep to read

You are reconstructing intent from artifacts, so weight the evidence by how hard it is to fake:

- **Migrations and schema** outrank model annotations: the schema is what the database actually enforces, the annotations are what someone hoped.
- **The global error handler** outranks individual try/catch blocks: it tells you the real contract, and the scattered catches tell you where the contract is being subverted.
- **The route-to-guard wiring** outranks a permissions table: a role defined but never checked on a route protects nothing.
- **Config and env** reveal integrations the code lazy-loads or feature-flags, which a grep of imports alone will miss.

Read enough to be accurate and stop. This is a map, not a line-by-line audit; if a module is opaque after a reasonable look, write "purpose unclear from code" rather than guessing a clean story. An honest gap is a finding the next engineer can act on; a confident invention is a trap they will fall into.

## Output

Use the same section outline as `teach.md` so the two paths produce interchangeable files: Overview / purpose; Bounded contexts / modules; Data stores and ownership; External integrations; Invariants that must never break (read these off schema constraints and validation code); Failure & error model; Auth model. Keep it short and high-signal; a faithful half-page beats an exhaustive page that blurs the contradictions.

The file is picked up automatically next session, so re-run your original command afterward to benefit from it.

If parts of the picture genuinely require human intent that the code cannot reveal (which invariants are sacred, which integration is critical-path versus best-effort), note them as open questions and point the user at `teach`, which adds the short interview on top of this same draft. `document` gets you an accurate map fast; `teach` gets you the intent behind it.

## What this command is not

`document` does not change code, does not propose fixes, and does not rank the system against best practice. It captures the present tense. The moment you find yourself writing "should" or "ideally," you have left documentation and entered review; move that thought to the contradictions block as an observation and let `critique` decide whether it is worth acting on. Keeping the two roles separate is what makes the map trustworthy: a reader knows every line describes the code as it is, not as someone wished it were.

## Handoff

Anything this surfaced as suspicious (a missing timeout, a second error envelope, an unauthorized mutation) is a lead, not a verdict. Run **`critique`** on those spots to decide what actually needs fixing, or `teach` if the missing piece is human intent rather than code structure.
