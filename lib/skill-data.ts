export type Category = "Build" | "Evaluate" | "Refine" | "Enhance" | "Fix"

export type Command = {
  name: string
  category: Category
  summary: string
}

export const COMMANDS: Command[] = [
  { name: "shape", category: "Build", summary: "Design the contract, data model, boundaries, and failure modes before any code." },
  { name: "craft", category: "Build", summary: "Shape, then implement end to end: handler, service, persistence, validation, tests." },
  { name: "teach", category: "Build", summary: "Capture ARCHITECTURE.md and CONVENTIONS.md by interviewing the codebase and you." },
  { name: "document", category: "Build", summary: "Generate ARCHITECTURE.md from the code that already exists." },
  { name: "critique", category: "Evaluate", summary: "Scored design review: boundaries, coupling, contracts, data ownership." },
  { name: "audit", category: "Evaluate", summary: "Correctness sweep: concurrency, transactions, N+1, error handling, leaks." },
  { name: "harden", category: "Refine", summary: "Production-readiness: failure modes, timeouts, retries, idempotency, edge cases." },
  { name: "secure", category: "Refine", summary: "Security pass: authz, injection, secrets, validation, OWASP API risks." },
  { name: "optimize", category: "Refine", summary: "Performance: query plans, N+1, indexes, caching, pooling, concurrency." },
  { name: "distill", category: "Refine", summary: "Strip over-engineering: dead abstraction, leaky layers, speculative generality." },
  { name: "observe", category: "Enhance", summary: "Structured logging, metrics, tracing, correlation, with no secrets in the logs." },
  { name: "test", category: "Enhance", summary: "Tests at the right level that pin behavior, not implementation." },
  { name: "contract", category: "Enhance", summary: "API contract hygiene: DTOs, validation, status codes, versioning, pagination." },
  { name: "clarify", category: "Fix", summary: "Fix error responses: actionable messages, correct status, no internal leakage." },
  { name: "migrate", category: "Fix", summary: "Safe schema evolution: expand/contract, backfill, zero-downtime, reversibility." },
]

export const CATEGORY_ORDER: Category[] = ["Build", "Evaluate", "Refine", "Enhance", "Fix"]

export const CATEGORY_BLURB: Record<Category, string> = {
  Build: "Design and write new backend code.",
  Evaluate: "Review what exists, with judgment and severity.",
  Refine: "Take working code to production-grade.",
  Enhance: "Add the layers that keep it alive in production.",
  Fix: "Repair the boundary: errors, contracts, schema moves.",
}

export type Law = { title: string; essence: string }

export const LAWS: Law[] = [
  { title: "Contracts and boundaries", essence: "Design the contract before the implementation. The boundary type is never the storage type; map, don't leak the table to the wire." },
  { title: "Errors and failure modes", essence: "Failures are part of the contract. Expected failures are typed and mapped on purpose; unexpected ones surface loudly, never swallowed." },
  { title: "Data integrity and concurrency", essence: "Invariant-spanning writes share one transaction. Assume requests race; make retriable operations idempotent at the database." },
  { title: "Security defaults", essence: "Parse input at the edge, parameterize every query, authorize on the object server-side. Secrets come from config, never source." },
  { title: "Observability", essence: "Log decisions and outcomes with a correlation id, never PII. Instrument what pages you: error rate, latency, queue depth." },
  { title: "Performance", essence: "No N+1 by default. Index what you filter and join on. Bound everything: pagination, timeouts, payload and concurrency limits." },
  { title: "Simplicity and altitude", essence: "Build for the requirement plus the change you know is coming, then stop. Every abstraction must remove more complexity than it adds." },
]

export const BANS: string[] = [
  "Swallowed errors: catch {}, or rewrapping everything as a generic 500",
  "Returning an ORM entity or raw row straight from the API",
  "A 200 response carrying an error body",
  "String-built SQL, shell, or paths from user input",
  "Stringly-typed states and roles where an enum belongs",
  "A list endpoint with no pagination or limit",
  "Boolean-trap parameters: createUser(true, false, true)",
  "Secrets, tokens, and connection strings hardcoded in source",
  "The god service: one class that accumulates every operation",
]

export type Pillar = { title: string; body: string }

export const PILLARS: Pillar[] = [
  {
    title: "Agnostic by detection",
    body: "It reads your manifests and loads the idioms, traps, and review checklist for your stack: NestJS, Express, Fastify, FastAPI, Django, Go, Spring, and more. The engineering bar is the same; the dialect matches your repo.",
  },
  {
    title: "Grounded in your project",
    body: "Optional ARCHITECTURE.md and CONVENTIONS.md files make every command obey your boundaries, error envelope, and migration policy, instead of inventing a generic template that fights the codebase.",
  },
  {
    title: "Current APIs, not memory",
    body: "Before writing library calls, it verifies them against live docs through context7, at the version you actually depend on. So it never confidently ships a class that was removed two majors ago.",
  },
  {
    title: "One set of laws",
    body: "Contracts, errors, concurrency, security, observability, performance, simplicity. The same judgment a senior engineer applies on every review, written down and applied on every stack.",
  },
]

export const STALE_CODE = `async listOrders(status: string) {
  // string-built SQL, N+1 in the loop, swallowed errors
  const orders = await db.$queryRawUnsafe(
    \`SELECT * FROM orders WHERE status = '\${status}'\`,
  )
  const out = []
  for (const o of orders as any[]) {
    const customer = await db.customer.findUnique({
      where: { id: o.customer_id },
    })
    out.push({ ...o, customer })
  }
  return out
}`

export const FIXED_CODE = `async listOrders(status: OrderStatus, page: Page) {
  // parameterized, single query, bounded, mapped to a DTO
  const orders = await db.order.findMany({
    where: { status },
    include: { customer: true },
    orderBy: { createdAt: "desc" },
    take: page.size,
    skip: page.offset,
  })
  return orders.map(toOrderDto)
}`

export const INSTALL_STEPS: { label: string; command: string; note: string }[] = [
  {
    label: "Add the skill",
    command: "git clone https://github.com/tqrcisio/impeccable-backend",
    note: "Copy the skill/ folder into ~/.claude/skills/impeccable-backend.",
  },
  {
    label: "Point it at a service",
    command: "/impeccable-backend audit src/orders/order.service.ts",
    note: "It detects the stack, loads the right reference, and reviews.",
  },
  {
    label: "Or build something new",
    command: "/impeccable-backend craft a wallet transfer endpoint",
    note: "Shape the contract first, then implement it end to end.",
  },
]

export const GITHUB_URL = "https://github.com/tqrcisio/impeccable-backend"
