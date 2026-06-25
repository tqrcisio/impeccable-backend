# migrate

A schema change runs against a live database while an old version of the app is still serving traffic, because code and schema deploy at different instants. Treat every migration as a change that must be safe for both the old and new code at once, and the scary releases (renames, NOT NULL, big backfills) stop taking the site down.

## The app and schema deploy at different moments

This is the fact every other rule follows from. During a rollout the new migration may land before the new code, or the old code may keep running for minutes against the new schema. So a single-step destructive change breaks the version that doesn't know about it.

- Rename column `email` to `email_address` in one migration: the still-running old code selects `email`, which no longer exists, and every request 500s until the new code finishes rolling out.
- Add `NOT NULL` to a new column in one step: the old code inserts rows without it and the write fails.

The fix is to never break the contract the running code depends on. Change shape in small, compatible steps.

## Expand / contract is the spine

Split any breaking change across multiple deploys so that at every moment both the old and new code work against the schema as it stands. This is parallel change: the old and new shapes coexist during the transition.

1. **Expand**: add the new shape (new column / table / index) as nullable or optional. Nothing reads it yet; old code is unaffected.
2. **Backfill**: populate the new shape from the old, in batches, until they agree.
3. **Dual-write / dual-read**: new code writes both old and new, and can read the new with the old as fallback. Both shapes stay correct.
4. **Switch reads**: once backfill is complete and verified, point reads at the new shape.
5. **Contract**: in a *later* deploy, after nothing references the old shape, drop it.

```
// rename done safely, across deploys
deploy 1: ADD COLUMN email_address (nullable)     // expand
deploy 1: app writes both email and email_address // dual-write
job:      backfill email_address = email in batches
deploy 2: app reads email_address, falls back to email
deploy 3: DROP COLUMN email                        // contract, once nothing reads it
```

Each deploy is independently safe to roll back, because the old shape is still there until the very end.

## Backfill in bounded batches, not one giant UPDATE

A single `UPDATE table SET ...` over millions of rows takes one long transaction, holds locks, bloats the undo/redo log, and can stall the table for the duration. Walk the table in chunks instead.

- Batch by primary key or a cursor (`WHERE id > :last LIMIT 5000`), commit each batch, sleep briefly to let other traffic through.
- Make the backfill resumable: track the last processed key so a crash restarts mid-table, not from zero.
- Run it as a separate job, decoupled from the schema migration step, so a slow backfill doesn't hold a migration lock or block the deploy.

```
loop:
  rows = UPDATE ... WHERE id > last AND id <= last+5000 AND new IS NULL
  commit
  if rows == 0: done
  last += 5000; sleep(50ms)
```

## Avoid long-held locks on hot tables

The danger isn't usually the change itself, it's the lock it takes and how long. On a busy table a strong lock queues every reader and writer behind it.

- Adding a column with a *volatile* or computed default can force a full table rewrite under a heavy lock on some engines; add the column nullable, backfill, then set the default and constraint separately.
- Build indexes online / `CONCURRENTLY` (Postgres) or the engine's non-blocking equivalent, so reads and writes continue during the build. A plain `CREATE INDEX` locks writes for the whole build.
- Adding `NOT NULL` or a foreign key can take a strong validating lock; add the constraint `NOT VALID` first, then validate in a separate, lighter step where the engine supports it.
- Anything that takes `ACCESS EXCLUSIVE` (most `ALTER TABLE` rewrites) on a hot table during peak is a self-inflicted outage. Schedule it, or restructure it into non-blocking steps.

## Reversible in design, forward-only in practice

You roll forward almost always, but a migration with no way back is a trap when a deploy goes wrong. Design the down path even if you rarely run it.

- Write and test a `down` for each migration, or document the exact rollback (which deploy to revert, what manual step undoes the data change).
- Expand/contract gives you this for free: until the contract step, reverting to the previous deploy just works because the old shape still exists.
- A destructive `down` (re-adding a dropped column) cannot restore the data it deleted, so the real safety is the staged rollout, not a magic reverse script.

## Separate schema migration from data migration

A DDL change (add column, add index) and a data change (transform values, move rows) have different risk, timing, and lock profiles. Bundling them makes one slow step that holds a lock while it churns data.

- Ship DDL as a fast, lock-aware step. Run the data transform as a separate batched job that can take its time without blocking the deploy.
- This also lets you re-run or resume the data part independently if it fails halfway.

## Idempotent, repeatable scripts

A migration can be retried after a partial failure, an interrupted deploy, or a replay against another environment, so it must converge to the same end state every time.

- Guard with existence checks (`ADD COLUMN IF NOT EXISTS`, check before insert) or rely on the migration tool's applied-version ledger so each step runs at most once.
- Backfills filter on "not yet done" (`WHERE new IS NULL`) so a re-run touches only the remainder, never double-applies.

## Guard destructive steps behind proof nothing reads it

Dropping a column or table is irreversible and unforgiving if anything still depends on it. Gate it: confirm zero references in current code, no recent reads in query logs or metrics, and let it sit through at least one deploy of the new code before you pull the trigger. Stage destructive removals as their own deploy, never bundled with the change that stopped using the column.

## Test against production-like data and time the lock

A migration that runs in 20ms on an empty dev table can lock a 200M-row production table for minutes. Before you ship it, rehearse on a realistic copy: a recent restore or a generated dataset of comparable size and shape. Measure the lock duration and the batch throughput, and decide whether it needs an online strategy or a maintenance window. Framework specifics (Prisma `migrate deploy`, Alembic, golang-migrate, Flyway, Rails) live in the stack reference; the dangerous part is universal: a destructive dev-reset such as `prisma migrate dev` or a drop-and-recreate against production wipes data, so production runs only forward-applying deploy commands, never a reset.

Migration tooling is exactly the kind of API that drifts: command names, flags, and the autogenerate/online story change between versions, and a confidently-typed but outdated flag is its own small outage. Before you hand the user the commands, confirm them against context7 for the project's tool at its actual version (Prisma migrate's deploy vs dev semantics, Alembic batch operations for SQLite, drizzle-kit's generate/migrate split, Flyway's repeatable migrations). See the context7 policy in SKILL.md. The expand/contract reasoning above is timeless; the exact incantation is not.

## Avoid

- Rename, drop, or `NOT NULL` in a single migration against a live system.
- One giant locking `UPDATE` to backfill instead of bounded batches.
- `CREATE INDEX` or rewriting `ALTER TABLE` on a hot table without an online/concurrent path.
- Bundling DDL and data transforms (and schema + destructive removal) into one step.
- A migration with no tested down path or documented rollback.
- Running a dev-reset / `migrate dev`-style command against production.

With the schema moved safely, hand off to `audit` (re-check indexes, constraints, and access paths against the new shape) or `observe` (watch lock waits, replication lag, and error rates through the rollout so you catch a bad step before it becomes an outage).
