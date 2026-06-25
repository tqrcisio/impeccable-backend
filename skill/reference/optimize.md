# optimize

Performance work done by guessing makes code uglier and rarely faster. Optimize the path you've measured, fix the bottleneck the profile actually points at, and prove the win with the same measurement afterward. A correct slow query beats a fast wrong one every time; never trade correctness for latency.

## Measure before you change anything

Find the real bottleneck before writing a single optimization. Intuition about "the slow part" is wrong often enough that skipping this wastes the whole effort.

- Profile or trace the slow path end to end; see where the wall-clock time actually goes (DB, serialization, an N+1 loop, a remote call, GC).
- Run `EXPLAIN ANALYZE` on the suspect query and read the plan: sequential scan on a big table, a nested loop blowing up, rows estimated vs actual far apart, sort spilling to disk.
- Record a baseline number (p50/p95 latency, query ms, rows scanned). Without it you can't tell if you helped.

```
EXPLAIN ANALYZE SELECT ... ;
# Seq Scan on orders  (rows=2.1M)  actual time=910ms   <- the cost
# vs after an index:
# Index Scan using orders_customer_idx  actual time=2.3ms
```

## Kill N+1

The classic backend latency bug: one query for the list, then one more per row. 200 items become 201 round trips.

- Check: a loop that queries (or lazy-loads a relation) per iteration.
- Fix: a single join, a batched `WHERE id IN (...)`, or a dataloader that coalesces per-request lookups into one query.

```
for o in orders:                 # N+1
    o.customer = db.get(Customer, o.customer_id)

custs = db.get_many(Customer, ids=[o.customer_id for o in orders])  # 1 query
```

## Indexes for hot filters, joins, and sorts

If the plan shows a scan on a column you filter, join, or sort by a lot, index it. Composite indexes should match the column order of the query's predicate and sort. Verify the new plan actually uses the index; an index the planner ignores is pure cost.

Indexes are not free: every write maintains them, and they take space. Add the ones the hot read paths need, not one per column. Drop indexes nothing queries.

## Don't over-fetch

- Project only the columns you use; `SELECT *` drags blobs and wide rows across the wire and defeats covering indexes.
- Don't load a 10k-row collection to count it or to use the first 20.
- Pull related data in one shaped query instead of fetching a graph and discarding most of it.

## Paginate, and seek instead of offset for deep pages

`OFFSET 100000` still scans and throws away 100k rows; deep pagination degrades linearly. Use keyset/seek pagination ordered by an indexed column.

```
# slow on deep pages
... ORDER BY created_at LIMIT 20 OFFSET 100000

# keyset: jumps straight in via the index
... WHERE created_at < $cursor ORDER BY created_at DESC LIMIT 20
```

Always bound the page size with a hard maximum.

## Cache with correct invalidation, or not at all

A cache is a second copy of the truth; the hard part is keeping it honest. Cache only what's read far more than written and tolerates slight staleness.

- Set a TTL; pick a key that includes everything that changes the value (tenant, version, locale).
- Have an invalidation story on write; a cache you can't invalidate is a correctness bug with a timer.
- Don't cache per-user-unique, rapidly-changing, or security-sensitive data where a stale read is wrong or unsafe. When in doubt, leave it uncached and make the source fast.

## Pools, concurrency, and batched outbound calls

- Size the connection pool to the DB's real capacity, not "bigger is faster"; an oversized pool just queues at the database and adds contention. Match worker concurrency to pool size.
- Independent outbound calls run concurrently (bounded), not in a serial await chain.
- Batch chatty downstream calls where the API supports it; one request for 50 ids beats 50 requests.

## Payload, serialization, and offload

- Large responses cost serialization CPU and bandwidth; trim fields, compress, stream big results instead of buffering them in memory.
- Move heavy or slow work (report generation, image processing, third-party calls that don't block the response) onto a queue; return fast and let a worker do the rest.

## Prove the win

Re-run the same measurement and compare to the baseline. State the before/after number. If it didn't move the metric you targeted, revert it; speculative complexity that doesn't pay is just complexity. Confirm correctness held: same results, same edge cases, same ordering.

## Avoid

- Optimizing before profiling; fixing the part that wasn't the bottleneck.
- Adding indexes blindly without checking the plan uses them or the write cost.
- `SELECT *` and loading collections you only count or sample.
- `OFFSET` for deep pagination; unbounded page sizes.
- Caching without an invalidation story, or caching data that must be fresh.
- Claiming a speedup you didn't measure.

When the fix reaches for a caching client, a query-builder feature, or a driver pooling option, confirm the current API and config keys against context7 before wiring it (pool-sizing flags and cache invalidation APIs move between versions). See the context7 policy in SKILL.md.

Next: run `observe` so the optimized path is monitored and a regression shows up, or `audit` to confirm correctness survived the rework.
