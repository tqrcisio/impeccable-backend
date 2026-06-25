import type { Metadata } from "next"
import Link from "next/link"
import { ArrowUpRight } from "lucide-react"

import { Container } from "@/components/ui/container"
import { CodeBlock } from "@/components/site/code-block"
import {
  BANS,
  CATEGORY_ORDER,
  COMMANDS,
  GITHUB_URL,
  INSTALL_STEPS,
  LAWS,
} from "@/lib/skill-data"

export const metadata: Metadata = {
  title: "Docs",
  description:
    "How impeccable-backend works: setup, the engineering laws, library verification with context7, and the 15 commands.",
}

const TOC = [
  { href: "#getting-started", label: "Getting started" },
  { href: "#setup", label: "Setup" },
  { href: "#context7", label: "Library verification" },
  { href: "#laws", label: "Engineering laws" },
  { href: "#commands", label: "Commands" },
]

export default function DocsPage() {
  return (
    <Container className="px-5 py-12">
      <div className="grid gap-10 min-[920px]:grid-cols-[14rem_1fr]">
        <aside className="min-[920px]:sticky min-[920px]:top-20 min-[920px]:h-fit">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            On this page
          </p>
          <nav className="flex flex-col gap-1 border-l">
            {TOC.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="-ml-px border-l border-transparent py-1 pl-3 text-sm text-muted-foreground transition-colors hover:border-brand-primary hover:text-foreground"
              >
                {item.label}
              </Link>
            ))}
            <Link
              href={GITHUB_URL}
              target="_blank"
              className="-ml-px mt-2 inline-flex items-center gap-1 border-l border-transparent py-1 pl-3 text-sm text-muted-foreground hover:text-foreground"
            >
              Full references <ArrowUpRight className="size-3.5" />
            </Link>
          </nav>
        </aside>

        <article className="min-w-0 max-w-2xl">
          <header>
            <h1 className="text-3xl font-semibold tracking-tight">Docs</h1>
            <p className="mt-3 text-muted-foreground">
              impeccable-backend is a Claude Code skill. It detects your stack,
              loads project context, and applies one engineering bar across
              fifteen commands. This page covers the workflow; the full
              per-command references live in the repository.
            </p>
          </header>

          <Section id="getting-started" title="Getting started">
            <p className="text-muted-foreground">
              The skill is a directory you drop into Claude Code. Once it&apos;s
              there, invoke it by name and give it a verb and a target.
            </p>
            <ol className="mt-5 space-y-4">
              {INSTALL_STEPS.map((step, i) => (
                <li key={step.command} className="flex gap-3">
                  <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border bg-card font-mono text-xs">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{step.label}</p>
                    <div className="mt-1.5 overflow-x-auto rounded-md border bg-card px-3.5 py-2">
                      <code className="font-mono text-[13px]">{step.command}</code>
                    </div>
                    <p className="mt-1.5 text-sm text-muted-foreground">{step.note}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Section>

          <Section id="setup" title="Setup">
            <p className="text-muted-foreground">
              Before any work, the skill runs setup once per session. Skipping it
              is how an agent writes Express idioms into a Nest project or a second
              error envelope next to the one the repo already has.
            </p>
            <Sub title="Stack detection" />
            <p className="text-muted-foreground">
              It reads your manifests (<Code>package.json</Code>, <Code>go.mod</Code>,
              <Code> pyproject.toml</Code>, and more) and reports the language,
              framework, data layer, and databases, then loads the matching stack
              reference. NestJS, Express/Fastify, FastAPI, Django, Go, and Spring
              ship with their own idioms and traps.
            </p>
            <Sub title="Project context" />
            <p className="text-muted-foreground">
              Two optional files make every command match your system instead of a
              generic template:
            </p>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li>
                <Code>ARCHITECTURE.md</Code>: bounded contexts, which store owns
                which data, integrations, the invariants that must never break, the
                failure and auth models.
              </li>
              <li>
                <Code>CONVENTIONS.md</Code>: your layering, naming, error envelope,
                validation strategy, test layering, and migration policy.
              </li>
            </ul>
            <p className="mt-3 text-muted-foreground">
              When present, they are treated as ground truth and override the
              generic laws on any conflict. Run <Code>/impeccable-backend teach</Code>{" "}
              to create them, or <Code>document</Code> to generate{" "}
              <Code>ARCHITECTURE.md</Code> from the code.
            </p>
          </Section>

          <Section id="context7" title="Library verification with context7">
            <p className="text-muted-foreground">
              Training memory drifts from libraries. The API an agent
              &quot;remembers&quot; is often a major or two out of date: a class
              that was removed, a method renamed, a default flipped. Code written
              from that stale memory reads as correct and fails at runtime.
            </p>
            <p className="mt-3 text-muted-foreground">
              So before writing calls into a drifting library (ORMs, queues,
              validation and auth libraries, SDKs, migration tools), the skill
              confirms the current API against{" "}
              <Link href="https://context7.com" target="_blank" className="text-foreground underline underline-offset-4">
                context7
              </Link>{" "}
              at the version you actually depend on. It does not bother for language
              built-ins or universal concepts; those don&apos;t drift.
            </p>
            <CodeBlock
              className="mt-5"
              caption="example"
              code={`resolve-library-id  "BullMQ"        -> /taskforcesh/bullmq
query-docs          worker retry, rate limit, idempotency

note: context7 still shows QueueScheduler, but it was
removed in v2, so it writes the current API instead.`}
            />
          </Section>

          <Section id="laws" title="Engineering laws">
            <p className="text-muted-foreground">
              Seven laws sit above every command and stack. They are about
              correctness and craft; line-level style is deferred to a separate
              pass.
            </p>
            <ol className="mt-5 space-y-3">
              {LAWS.map((law, i) => (
                <li key={law.title} className="rounded-lg border bg-card p-4">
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
            <div className="mt-5 rounded-lg border border-destructive/30 bg-card p-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-destructive">
                Absolute bans
              </p>
              <ul className="space-y-1.5 text-sm text-muted-foreground">
                {BANS.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            </div>
          </Section>

          <Section id="commands" title="Commands">
            <p className="text-muted-foreground">
              Invoke any command with a target. With no argument, the skill prints
              the menu and asks what you want to do.
            </p>
            <div className="mt-5 space-y-8">
              {CATEGORY_ORDER.map((category) => (
                <div key={category}>
                  <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-foreground">
                    {category}
                  </h3>
                  <dl className="divide-y rounded-lg border bg-card">
                    {COMMANDS.filter((c) => c.category === category).map((cmd) => (
                      <div key={cmd.name} className="flex flex-col gap-1 p-4 min-[640px]:flex-row min-[640px]:gap-6">
                        <dt className="font-mono text-sm font-semibold min-[640px]:w-28 min-[640px]:shrink-0">
                          <span className="text-brand-primary">/</span>
                          {cmd.name}
                        </dt>
                        <dd className="text-sm text-muted-foreground">{cmd.summary}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>
          </Section>
        </article>
      </div>
    </Container>
  )
}

function Section({
  id,
  title,
  children,
}: {
  id: string
  title: string
  children: React.ReactNode
}) {
  return (
    <section id={id} className="scroll-mt-20 border-t pt-10 mt-10">
      <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  )
}

function Sub({ title }: { title: string }) {
  return <h3 className="mb-2 mt-6 text-base font-semibold tracking-tight">{title}</h3>
}

function Code({ children }: { children: React.ReactNode }) {
  return (
    <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.85em]">
      {children}
    </code>
  )
}
