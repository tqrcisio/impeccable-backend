import Link from "next/link"

import { Container } from "@/components/ui/container"
import { FOOTER_NAV } from "@/lib/nav"

export function Footer() {
  return (
    <footer className="border-t bg-background">
      <Container className="flex flex-col gap-12 px-5 py-16">
        <div className="flex flex-col justify-between gap-12 min-[760px]:flex-row">
          <div className="max-w-sm">
            <p className="font-mono text-sm font-semibold tracking-tight">
              <span className="text-brand-primary">/</span>impeccable-backend
            </p>
            <p className="mt-3 text-sm text-muted-foreground">
              A Claude Code skill that holds your agent to a senior engineer&apos;s
              bar on backend code, across any stack.
            </p>
          </div>

          <div className="flex gap-16">
            {FOOTER_NAV.map((column) => (
              <div key={column.title}>
                <p className="mb-3 text-sm font-semibold">{column.title}</p>
                {column.links.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    target={link.external ? "_blank" : undefined}
                    className="mb-2 block text-sm text-muted-foreground hover:text-foreground"
                  >
                    {link.label}
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </div>

        <p className="border-t pt-8 text-sm text-muted-foreground">
          Built by Tarcisio Ferreira. A sibling to{" "}
          <Link href="https://impeccable.style" target="_blank" className="underline-offset-4 hover:underline">
            impeccable
          </Link>{" "}
          for the frontend.
        </p>
      </Container>
    </footer>
  )
}
