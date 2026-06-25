# distill

Accidental complexity is the tax you pay forever: the interface with one implementation, the manager that only forwards calls, the generic plugin system for the one case that exists. Distilling strips that away while keeping behavior identical, so the next reader meets the actual problem instead of the scaffolding someone built for problems that never arrived. This file owns engineering altitude; for line-level naming, comments, and tutorial-tone cleanup, run `deai-code` on the lines you touch instead of repeating that work here.

## Find abstractions that don't earn their keep

An abstraction earns its place by hiding a decision or a variation that actually exists. If it hides nothing, it's just a layer to read through.

- Interface / protocol with exactly one implementation and no second one on the horizon: inline it, keep the concrete type. Add the interface back the day the second impl shows up.
- Wrapper, adapter, or "service" that only forwards to another call with no added logic: delete it, call the inner thing.
- `Manager`, `Helper`, `Util`, `Processor` that holds no state and makes no decision: its methods belong on the type they operate on, or as plain functions.
- Config flag, strategy, or hook that nobody sets to anything but the default: remove the flag and the dead branch.
- Premature generic / plugin / registry system built for one concrete case: collapse it to the one case. Generality you can't point at a second user for is speculation.

```
# wrapper that only forwards
class UserRepo:
    def __init__(self, db): self.db = db
    def find(self, id): return self.db.find(User, id)   # adds nothing

# -> call db.find(User, id) directly; delete the class
```

## Collapse indirection and layer-hopping

Trace one request through the code. If it bounces controller -> service -> manager -> helper -> repository where three of those just pass the call along, the layers are ceremony. Flatten to the layers that each do real work. A value that's read in layer 1 and used in layer 5, threaded through three signatures untouched, is a smell that the boundary is in the wrong place.

## Remove the dead

- Unreachable branches, conditions that are always true/false, code after an unconditional return.
- Unused parameters, fields, exports, and whole functions nothing calls. Confirm with a reference search, including dynamic/reflective callers, before deleting.
- Commented-out blocks: delete them; version control is the archive.
- Feature-flag code for a flag fully rolled out (or fully dead): pick the live branch, delete the other.

## One source of truth

Duplicated logic drifts: someone fixes the bug in one copy. When the same rule (a tax calc, a validation, a status transition) lives in three places, extract it to one and call it from each. This is the legitimate face of abstraction: deduplicating real, identical logic, not inventing a layer for hypothetical variation. Inline the opposite case too, a constant or helper used in exactly one place and adding no clarity folds back into its caller.

## Prefer boring and obvious over clever and fragile

A dense one-liner, a metaprogramming trick, or a too-smart generic that takes ten minutes to understand and breaks when poked is worse than three plain lines. Replace clever-but-fragile with boring-and-obvious unless the cleverness buys a measured, necessary win.

## Guardrails: behavior must not move

Distilling is refactoring, and refactoring that changes behavior is a bug you introduced on purpose.

- Preserve observable behavior exactly: same outputs, same errors, same side effects, same ordering.
- Work in small, verifiable steps. One deletion or one collapse per commit, so a regression is easy to localize and revert.
- Lean on tests. Run them after each step. If the code you're about to simplify has no test pinning its behavior, write a characterization test first that captures what it does now (not what it should do), then refactor against it.
- Never delete what you haven't understood. A guard clause, a constraint, an early return, or a workaround with a non-obvious reason may be load-bearing. If you can't explain why a line exists, find out before removing it; "looks redundant" plus an unexplained comment about some edge case is a signal to stop, not delete. The odd-looking line is often the one holding back a bug.

## Avoid

- Deleting an interface, guard, or branch whose purpose you haven't confirmed.
- "Simplifying" in one giant commit that also quietly changes behavior.
- Refactoring untested code with no characterization test to catch drift.
- Trading a clear three-line block for a clever unreadable one.
- Treating dedup as license to build a new speculative abstraction.

Next: run `test` to lock the now-simpler behavior in place, or `critique` for a fresh read of whether the design is at the right altitude.
