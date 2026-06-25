import Link from "next/link"
import { ArrowRight, Check, X } from "lucide-react"

import { Container } from "@/components/ui/container"
import { Button } from "@/components/ui/button"
import { CodeBlock } from "@/components/site/code-block"
import {
  BANS,
  CATEGORY_BLURB,
  CATEGORY_ORDER,
  COMMANDS,
  FIXED_CODE,
  GITHUB_URL,
  INSTALL_STEPS,
  LAWS,
  PILLARS,
  STALE_CODE,
} from "@/lib/skill-data"

export default function Home() {
  return (
    <>
      <Hero />
      <Slop />
      <Language />
      <BeforeAfter />
      <How />
      <Laws />
      <Install />
    </>
  )
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-brand-primary">
      {children}
    </p>
  )
}

function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 grid-bg [mask-image:radial-gradient(ellipse_at_top,black,transparent_72%)]" />
      <Container className="relative px-5 pb-20 pt-20 min-[860px]:pt-28">
        <div className="mx-auto max-w-3xl text-center">
          <Link
            href={GITHUB_URL}
            target="_blank"
            className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            <span className="size-1.5 rounded-full bg-brand-primary" />
            A Claude Code skill, across any stack
          </Link>
          <h1 className="mt-6 text-balance text-4xl font-semibold tracking-tight min-[860px]:text-6xl">
            The missing engineering vocabulary for agents.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-balance text-lg text-muted-foreground">
            AI backends share the same tells: swallowed errors, leaked entities,
            two writes that should have been one transaction, an N+1 hiding in a
            loop. impeccable-backend gives your agent a senior engineer&apos;s
            judgment, on contracts, failure, concurrency, security, and speed.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button asChild size="lg">
              <Link href="/docs">
                Get started <ArrowRight />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="#commands">See the 15 commands</Link>
            </Button>
          </div>
        </div>

        <div className="mx-auto mt-14 max-w-2xl">
          <CodeBlock
            filename="claude code"
            code={`> /impeccable-backend audit src/orders/order.service.ts

detected  node-nestjs · prisma · postgres
loaded    reference/audit.md + stack reference

CRITICAL  SQL injection in listOrders ($queryRawUnsafe)
CRITICAL  placeOrder splits two writes with no transaction
HIGH      stock decrement is a lost-update race
HIGH      catch returns { ok: false }, error swallowed, 200 on failure
MEDIUM    N+1: customer loaded per order in the loop
MEDIUM    refund never checks ownership (IDOR)`}
          />
        </div>
      </Container>
    </section>
  )
}

function Slop() {
  const tells = [
    "catch {}, the error vanishes",
    "200 OK with an error body",
    "ORM entity returned straight to the client",
    "N+1 query inside a loop",
    "stringly-typed status and roles",
    "the 800-line god service",
    "secrets hardcoded in source",
    "list endpoints with no pagination",
  ]
  return (
    <section className="border-t bg-muted/30 py-20">
      <Container className="px-5">
        <div className="mx-auto max-w-2xl text-center">
          <Eyebrow>The slop</Eyebrow>
          <h2 className="text-balance text-3xl font-semibold tracking-tight">
            You can tell when an agent wrote the backend.
          </h2>
          <p className="mt-4 text-muted-foreground">
            Not from one bug, from the pattern. The same handful of shortcuts,
            in every language, that read as correct and fail under load.
          </p>
        </div>
        <ul className="mx-auto mt-10 grid max-w-3xl gap-2 min-[640px]:grid-cols-2">
          {tells.map((t) => (
            <li
              key={t}
              className="flex items-start gap-2.5 rounded-md border bg-card px-3.5 py-2.5 text-sm"
            >
              <X className="mt-0.5 size-4 shrink-0 text-destructive" />
              <span className="font-mono text-[13px]">{t}</span>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  )
}

function Language() {
  return (
    <section id="commands" className="scroll-mt-20 border-t py-20">
      <Container className="px-5">
        <div className="max-w-2xl">
          <Eyebrow>The language</Eyebrow>
          <h2 className="text-balance text-3xl font-semibold tracking-tight">
            Fifteen commands, one shared vocabulary with your agent.
          </h2>
          <p className="mt-4 text-muted-foreground">
            Each command loads a focused reference and follows it. Name the verb
            and the target; the skill handles the judgment.
          </p>
        </div>

        <div className="mt-12 space-y-12">
          {CATEGORY_ORDER.map((category) => (
            <div key={category}>
              <div className="mb-4 flex items-baseline gap-3">
                <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-foreground">
                  {category}
                </h3>
                <span className="text-sm text-muted-foreground">
                  {CATEGORY_BLURB[category]}
                </span>
              </div>
              <div className="grid gap-px overflow-hidden rounded-lg border bg-border min-[640px]:grid-cols-2 min-[1000px]:grid-cols-3">
                {COMMANDS.filter((c) => c.category === category).map((cmd) => (
                  <div key={cmd.name} className="bg-card p-4">
                    <p className="font-mono text-sm font-semibold">
                      <span className="text-brand-primary">/</span>
                      {cmd.name}
                    </p>
                    <p className="mt-1.5 text-sm text-muted-foreground">
                      {cmd.summary}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Container>
    </section>
  )
}

function BeforeAfter() {
  return (
    <section className="border-t bg-muted/30 py-20">
      <Container className="px-5">
        <div className="mx-auto max-w-2xl text-center">
          <Eyebrow>What changes</Eyebrow>
          <h2 className="text-balance text-3xl font-semibold tracking-tight">
            From plausible to correct.
          </h2>
          <p className="mt-4 text-muted-foreground">
            The same endpoint, before and after. Not prettier, safer: one query,
            parameterized, bounded, mapped to a DTO.
          </p>
        </div>
        <div className="mx-auto mt-10 grid max-w-4xl gap-4 min-[860px]:grid-cols-2">
          <CodeBlock
            tone="bad"
            filename="order.service.ts"
            caption="agent default"
            code={STALE_CODE}
          />
          <CodeBlock
            tone="good"
            filename="order.service.ts"
            caption="after /impeccable-backend"
            code={FIXED_CODE}
          />
        </div>
      </Container>
    </section>
  )
}

function How() {
  return (
    <section id="how" className="scroll-mt-20 border-t py-20">
      <Container className="px-5">
        <div className="max-w-2xl">
          <Eyebrow>How it works</Eyebrow>
          <h2 className="text-balance text-3xl font-semibold tracking-tight">
            Tuned to your stack, your project, and the current docs.
          </h2>
        </div>
        <div className="mt-12 grid gap-px overflow-hidden rounded-lg border bg-border min-[860px]:grid-cols-2">
          {PILLARS.map((p) => (
            <div key={p.title} className="bg-card p-6">
              <h3 className="text-lg font-semibold tracking-tight">{p.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {p.body}
              </p>
            </div>
          ))}
        </div>
      </Container>
    </section>
  )
}

function Laws() {
  return (
    <section className="border-t bg-muted/30 py-20">
      <Container className="px-5">
        <div className="grid gap-12 min-[860px]:grid-cols-[minmax(0,22rem)_1fr]">
          <div className="min-[860px]:sticky min-[860px]:top-24 min-[860px]:self-start">
            <Eyebrow>The laws</Eyebrow>
            <h2 className="text-balance text-3xl font-semibold tracking-tight">
              One bar, applied everywhere.
            </h2>
            <p className="mt-4 text-muted-foreground">
              Seven engineering laws sit above every command and every stack.
              They are about correctness and craft, not style.
            </p>
            <div className="mt-6 rounded-lg border bg-card p-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-destructive">
                Absolute bans
              </p>
              <ul className="space-y-1.5">
                {BANS.slice(0, 5).map((b) => (
                  <li key={b} className="flex items-start gap-2 text-[13px] text-muted-foreground">
                    <X className="mt-0.5 size-3.5 shrink-0 text-destructive" />
                    {b}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <ol className="space-y-3">
            {LAWS.map((law, i) => (
              <li key={law.title} className="rounded-lg border bg-card p-5">
                <div className="flex items-baseline gap-3">
                  <span className="font-mono text-sm text-brand-primary">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <h3 className="font-semibold tracking-tight">{law.title}</h3>
                </div>
                <p className="mt-2 pl-9 text-sm leading-relaxed text-muted-foreground">
                  {law.essence}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </Container>
    </section>
  )
}

function Install() {
  return (
    <section className="border-t py-20">
      <Container className="px-5">
        <div className="mx-auto max-w-2xl text-center">
          <Eyebrow>Get started</Eyebrow>
          <h2 className="text-balance text-3xl font-semibold tracking-tight">
            Drop it in, point it at a service.
          </h2>
        </div>
        <ol className="mx-auto mt-10 max-w-2xl space-y-4">
          {INSTALL_STEPS.map((step, i) => (
            <li key={step.command} className="flex gap-4">
              <span className="mt-1 flex size-7 shrink-0 items-center justify-center rounded-full border bg-card font-mono text-xs">
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{step.label}</p>
                <div className="mt-1.5 overflow-x-auto rounded-md border bg-card px-3.5 py-2.5">
                  <code className="font-mono text-[13px]">{step.command}</code>
                </div>
                <p className="mt-1.5 text-sm text-muted-foreground">{step.note}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="mx-auto mt-10 flex max-w-2xl flex-wrap items-center justify-center gap-3">
          <Button asChild size="lg">
            <Link href="/docs">
              Read the docs <ArrowRight />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href={GITHUB_URL} target="_blank">
              <Check /> View on GitHub
            </Link>
          </Button>
        </div>
      </Container>
    </section>
  )
}
