# test

Tests exist to catch the bug before your users do, and to let you refactor without holding your breath. The trap is testing how the code works instead of what it promises: those tests break on every rename and pass while the contract quietly rots. Pin behavior at the right level, and the suite earns its keep.

## The pyramid, applied to backends

Shape the suite like a pyramid: a wide base of fast tests on the logic that makes decisions, a narrower band that crosses real boundaries, a thin cap on the public surface.

- Many unit tests on the decision logic: pricing rules, state transitions, validators, the function that decides whether a refund is allowed. Pure, in-memory, milliseconds each. This is where edge cases live.
- Fewer integration tests across real infrastructure: the repository against a real database, the consumer against a real queue, the migration against a real schema. These catch the lies that mocks tell.
- A thin layer of end-to-end / contract tests on the API surface: request in, status and body out, auth enforced. Enough to prove the wiring holds; not where you enumerate every branch.

Inverting this (mostly e2e, few units) gives a slow, flaky suite that points everywhere and nowhere when it breaks.

## Test the contract, not the internals

A test should assert the observable behavior of a unit: given this input and state, you get this output, this stored change, this emitted event, this error. It should not assert that a particular private method was called or that an intermediate variable held a value.

The litmus test: a refactor that preserves behavior (rename a method, extract a class, swap an algorithm) should keep every test green. If reshaping internals reddens the suite, the tests were welded to the implementation and will fight every future change.

```
// brittle: asserts the how
expect(service.discountCalculator.applyTier).toHaveBeenCalledWith("gold")

// durable: asserts the what
expect(priceFor(goldCustomer, cart)).toEqual({ total_minor: 8500, tier: "gold" })
```

Mock at the true seams (the network, the clock, the payment provider), not at every internal collaborator. Over-mocking produces tests that pass against code that cannot work.

## What deserves a test, and what does not

Spend the budget where a bug costs the most.

- Worth it: the invariants (balance never negative, no double-charge), the failure modes you enumerated during `shape` and `harden`, the money paths, the authorization decisions, and every regression you just fixed. A fixed bug without a test is a bug you will ship again.
- Skip it: trivial getters and setters, framework glue and config wiring, straight pass-throughs, and third-party libraries (test your use of them at the integration seam, not their internals).

Coverage percentage is a vanity metric. A hundred percent on getters proves nothing; the bug ships from the one uncovered branch in the refund logic. Aim at the code that would hurt if it broke, not at the dashboard number.

## Error paths and edge cases

The happy path is the easy half and rarely where production breaks. For each behavior, also test what happens when input is malformed, the dependency times out, the record is missing, the operation runs twice, the input is empty / max / negative / boundary.

- Assert the error contract: the right type or status, the machine-readable code, no partial write left behind.
- Cover the boundaries explicitly: zero, one, many, the off-by-one edges, the limit and limit-plus-one.

```
test("rejects withdrawal above balance without mutating the account") {
  acct = accountWith(balance_minor: 5000)
  expect(() => withdraw(acct, 5001)).toThrow(InsufficientFunds)
  expect(acct.balance_minor).toEqual(5000)  // no partial debit
}
```

## Table-driven tests for input matrices

When one behavior spans many input combinations, a parameterized / table test states each case as a row, so the matrix is visible and adding a case is one line. Far better than ten near-identical copy-pasted test bodies where a typo hides.

```
cases = [
  { in: "",          err: "required" },
  { in: "a@b",       err: "invalid_format" },
  { in: "a@b.com",   err: null },
  { in: "A@B.COM",   err: null, normalized: "a@b.com" },
]
for (c of cases) test(`validateEmail(${c.in})`, () => assertMatches(validateEmail(c.in), c))
```

## Deterministic by construction

A test that depends on the real clock, real network, or unseeded randomness is a flake waiting to page someone, and a flake teaches the team to ignore red. Remove the nondeterminism by injecting it.

- Inject the clock; pass a fixed `now` instead of calling the system time inside the unit.
- Inject or seed randomness and id generation so output is reproducible.
- No real network in unit tests; stub the boundary. No `sleep` to wait for async; await a signal or advance a fake timer.
- Each test sets up its own state and cleans up; order independence means no test leaks into the next.

## Integration tests against a real database

Mocks of a database encode your beliefs about it, and your beliefs are where the bug hides (the constraint you forgot, the cascade, the transaction isolation, the type coercion). Run integration tests against the real engine in a container, each test in a transaction that rolls back (or a truncate between tests) for isolation and speed.

```
withRollbackTx(db, (tx) => {
  repo = OrderRepo(tx)
  repo.save(order)
  expect(repo.findById(order.id)).toEqual(order)  // real SQL, real constraints
})  // rolled back, next test starts clean
```

This catches the unique violation, the null-on-a-not-null, and the join that returns duplicates, none of which a mock will ever surface.

## Characterization before refactoring legacy

Before changing code you do not fully understand, pin its current behavior with characterization tests: feed real inputs, capture whatever it actually returns (bugs and all), and assert that. Now the refactor has a net. You are not asserting correctness yet, only "behaves as it did"; intended fixes come after, as deliberate, separately-asserted changes.

## Test hygiene

- Arrange-act-assert, with the three phases visually distinct.
- One behavior per test; a test that asserts five unrelated things tells you little when it fails.
- Name the behavior, not the function: `rejects_withdrawal_over_balance`, not `test_withdraw_3`. The failing test name should read like a spec line.

## Avoid

- Asserting on private methods, call counts, or internal state.
- Mocking the database and trusting the result.
- Time-, network-, or random-dependent assertions.
- Chasing a coverage number instead of the risky branches.
- Only the happy path; the unhappy paths are where production lives.

With behavior pinned, hand off to `audit` (probe the suite and code for the gaps the tests still leave) or `craft` (refactor freely now that the net is in place).
