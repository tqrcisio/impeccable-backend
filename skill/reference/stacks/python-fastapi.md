# Stack: FastAPI + Python

Loaded when the project is a FastAPI app, commonly with SQLAlchemy and Pydantic v2. Carries the FastAPI-specific deltas on top of the universal laws in SKILL.md.

## Idioms to match

- **Pydantic models for request and response.** Declare `response_model` on the path operation so output is shaped and whitelisted by the schema, not by whatever the ORM object happens to hold.
- **Dependency injection via `Depends`.** DB sessions, the current user, and auth come in as dependencies, not globals. This is what makes handlers testable and overridable.

```python
def get_db() -> Iterator[Session]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

@router.post("/orders", response_model=OrderRead, status_code=201)
def create_order(payload: OrderCreate, db: Session = Depends(get_db),
                 user: User = Depends(current_user)) -> Order:
    return orders.create(db, payload, user)
```

- **Routers per domain**, included into the app with a prefix and tags. Path operations stay thin and call a service layer; the route function is not the place for business rules.
- **Async vs sync, chosen deliberately.** An `async def` route must not make a blocking call (sync DB driver, `requests`, heavy CPU); it stalls the event loop for every request. Either go fully async (async SQLAlchemy + `asyncpg`) or keep the route `def` so FastAPI runs it in a threadpool. Do not mix a blocking driver into an `async def`.

## Traps

- **Returning a SQLAlchemy object without a `response_model`.** It leaks every column, including ones you forgot are sensitive. Define a Pydantic read schema with `model_config = ConfigDict(from_attributes=True)` (v2; `orm_mode` in v1) and let `response_model` serialize it.
- **Session lifecycle leaks.** A session that is not closed leaks connections; one that is never committed or rolled back leaves work in limbo. Use a `Depends` dependency with `try/finally` (above) or a context manager, and commit/rollback explicitly.
- **N+1 on lazy relationships.** Accessing `order.items` per row triggers a query each time. Eager-load:

```python
stmt = select(Order).options(selectinload(Order.items)).where(Order.customer_id == cid)
```

  `selectinload` for collections, `joinedload` for many-to-one.
- **Blocking I/O in an async route.** Covered above; this is the single most common FastAPI performance bug. Audit every `async def` for sync calls.
- **Mutable default arguments.** `def f(items: list = [])` shares one list across calls. Use `None` and build inside, or `Field(default_factory=list)` in a schema.
- **Mass assignment from a raw dict.** `Order(**payload.dict())` writes whatever keys arrived. Drive the model from a validated schema and assign only the fields you intend; keep separate Create/Update schemas so clients cannot set server-owned fields.
- **Missing pagination.** A list endpoint that returns the whole table falls over as data grows. Take `limit`/`offset` (or keyset) and cap the max.

## Data layer

Drift-prone here: SQLAlchemy 2.0 (the `select()` / `Session` API changed substantially from 1.x), Pydantic v2 (validators and config renamed from v1), and Alembic batch operations. Verify these against context7 at the project's pinned version before writing the calls (see the SKILL.md context7 policy).

- **Session and transactions.** Prefer `with session.begin():` so commit/rollback is automatic, or commit/rollback by hand and close in `finally`:

```python
with Session(engine) as session, session.begin():
    session.add(order)
    stock = session.get(Stock, sku, with_for_update=True)
    stock.qty -= 1
```

- **Parameterized queries always.** The ORM binds parameters for you. For raw SQL use `text()` with bound params, never an f-string:

```python
db.execute(text("select * from orders where id = :id"), {"id": order_id})
```

- **Alembic for migrations.** `--autogenerate` is a draft, not the answer: it misses server defaults, enum changes, index renames, and data migrations. Read every generated migration before applying, and run `alembic upgrade head` in prod (never reset).

## Validation & contracts

- Pydantic v2 validation at the edge; the request schema is the contract. Use `field_validator`/`model_validator` for cross-field rules.
- Separate `Create`, `Update`, and `Read` schemas. Update fields are `Optional`; Read controls output; none of them is the ORM model.
- Settings and secrets via `pydantic-settings` (`BaseSettings`) loaded from env, validated at startup. No bare `os.environ` reads scattered around.

## Review checklist

- [ ] Every endpoint that returns ORM data has an explicit `response_model`.
- [ ] DB session comes from a `Depends` with `try/finally`; commit/rollback explicit.
- [ ] No blocking call inside any `async def` route.
- [ ] Relationships eager-loaded (`selectinload`/`joinedload`) where iterated; no N+1.
- [ ] Separate Create/Update/Read schemas; model not built from a raw client dict.
- [ ] Raw SQL uses `text()` with bound params; no f-string SQL.
- [ ] List endpoints paginated and capped.
- [ ] Alembic migration reviewed by hand, not just autogenerated; prod uses `upgrade head`.
- [ ] Secrets via `pydantic-settings`, no mutable default args.

Defer pure naming/comment cleanup to the `deai-code` skill.
