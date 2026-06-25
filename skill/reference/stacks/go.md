# Stack: Go

Loaded when the project is a Go backend: `net/http` or chi/gin/echo for routing, `database/sql`/sqlx/pgx for data (sometimes GORM). Carries the Go-specific deltas on top of the universal laws in SKILL.md.

## Idioms to match

- **Explicit error returns, checked at every call.** `if err != nil { return ... }` after each fallible call. Wrap to preserve the chain, and define sentinel errors for cases callers branch on:

```go
var ErrNotFound = errors.New("not found")

order, err := repo.Find(ctx, id)
if err != nil {
    return fmt.Errorf("load order %s: %w", id, err)
}
// caller side:
if errors.Is(err, ErrNotFound) { ... }
```

  Use `errors.As` to reach a typed error. `%w` keeps the wrap chain intact; `%v` breaks `Is`/`As`.
- **`context.Context` threaded through every call** that does I/O, first parameter, for cancellation, deadlines, and request-scoped values. A function that ignores `ctx` cannot be timed out or cancelled.
- **Small interfaces defined at the consumer.** The package that uses a dependency declares the one or two methods it needs; the implementation lives elsewhere. Do not export a fat interface next to the implementation.
- **Thin handlers, logic in packages.** The HTTP handler decodes, calls a service, encodes. Separate the response struct (json tags) from the DB model; do not serialize the storage struct.

## Traps

- **Ignored errors.** `_ = doThing()` or a bare `return` that drops `err` hides failures. Check every error; if it is genuinely safe to ignore, that is rare and deserves a comment.
- **Not propagating context.** Passing `context.Background()` deep in a call chain, or dropping `ctx`, kills timeouts and cancellation. Thread the request's `ctx` through.
- **Goroutine leaks and unbounded fan-out.** A goroutine blocked on a channel nobody closes leaks forever; spawning one per item with no limit exhausts memory. Bound concurrency with a worker pool or a semaphore (`golang.org/x/sync/errgroup` with `SetLimit`), and make every goroutine cancellable via `ctx`.
- **Data races on shared state.** Concurrent map/slice access without a mutex corrupts memory. Run tests and CI with `-race`.
- **`defer Close()` in a loop.** Defers run at function return, not iteration end, so handles pile up. Close inside the loop body (extract to a function), do not defer per iteration.
- **Not checking `rows.Err()`.** After `for rows.Next()`, an error that ended iteration early is silent unless you check `rows.Err()`. Also `defer rows.Close()`.
- **Nil-map writes.** Writing to a `nil` map panics; a map read is fine. Initialize with `make` before writing.
- **Returning the DB model as JSON.** Leaks columns and couples the wire format to storage. Map to a response struct.
- **Pool misconfig.** Defaults on `sql.DB` allow unbounded connections. Set `SetMaxOpenConns`, `SetMaxIdleConns`, `SetConnMaxLifetime`.

## Data layer

Drift-prone here: pgx (v4 to v5 moved packages and changed the pool API), GORM, sqlc generation directives, and golang-migrate/goose CLI flags. Confirm the current API against context7 at the project's pinned version before writing the calls (see the SKILL.md context7 policy).

- **Parameterized placeholders always** (`$1` for pgx/lib-pq, `?` for MySQL). Never `fmt.Sprintf` user input into SQL:

```go
row := db.QueryRowContext(ctx,
    `select id, total from orders where customer_id = $1 and status = $2`,
    customerID, status)
```

- **Explicit transactions** with rollback deferred and guarded by the error:

```go
tx, err := db.BeginTx(ctx, nil)
if err != nil { return err }
defer func() {
    if err != nil { _ = tx.Rollback() }
}()
if _, err = tx.ExecContext(ctx, `update stock set qty = qty - 1 where sku = $1`, sku); err != nil {
    return err
}
if _, err = tx.ExecContext(ctx, `insert into orders(customer_id) values ($1)`, customerID); err != nil {
    return err
}
return tx.Commit()
```

- **Scanning.** `sqlx`'s `StructScan`/`Get`/`Select` map rows into structs; plain `database/sql` needs `rows.Scan(&a, &b)` in column order. Either way, watch the N+1 from querying once per row in a loop; batch with `where id = any($1)` or a join.
- **pgx** is the strong choice for Postgres (binary protocol, better types) over `lib/pq`.
- **Migrations** via `golang-migrate` or `goose`, checked in, forward-only in prod.

## Validation & contracts

- Decode with `json.NewDecoder(r.Body)` and call `dec.DisallowUnknownFields()` so unexpected keys are rejected (blocks mass assignment). Validate the decoded struct with `go-playground/validator` tags or explicit checks before using it.
- Separate request and response structs. The request struct is the write contract (validate it); the response struct controls what is exposed (json tags, no internal fields).

```go
type CreateOrderReq struct {
    CustomerID string `json:"customer_id" validate:"required,uuid4"`
    Items      []string `json:"items" validate:"min=1,dive,required"`
}
```

## Review checklist

- [ ] Every error checked; wrapped with `%w` where context helps; sentinels via `errors.Is`/`As`.
- [ ] `ctx` threaded through all I/O calls; no stray `context.Background()` deep in the chain.
- [ ] Goroutines bounded (pool/semaphore) and cancellable; tests pass with `-race`.
- [ ] No `defer Close()` inside a loop; `rows.Err()` checked, `rows.Close()` deferred.
- [ ] No `fmt.Sprintf` into SQL; placeholders only.
- [ ] Transactions commit/rollback correctly with deferred err-guarded rollback.
- [ ] Pool limits set (`SetMaxOpenConns` etc.); no N+1 per-row queries.
- [ ] Response structs separate from DB models; `DisallowUnknownFields` on decode.
- [ ] Request structs validated before use.

Defer pure naming/comment cleanup to the `deai-code` skill.
