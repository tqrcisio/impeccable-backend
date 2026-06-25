"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Menu } from "lucide-react"

import { cn } from "@/lib/utils"
import { Container } from "@/components/ui/container"
import { MAIN_NAV } from "@/lib/nav"

function openMobileMenu() {
  window.dispatchEvent(new Event("open-menu"))
}

export function Header() {
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    document.addEventListener("scroll", onScroll)
    return () => document.removeEventListener("scroll", onScroll)
  }, [])

  return (
    <header
      className={cn(
        "fixed top-0 z-50 w-full border-b border-transparent bg-background/80 backdrop-blur transition-colors",
        scrolled && "border-border"
      )}
    >
      <Container className="flex items-center justify-between gap-6 px-5 py-3.5">
        <Link href="/" className="flex items-center gap-2 font-mono text-sm font-semibold tracking-tight">
          <span className="text-brand-primary">/</span>impeccable-backend
        </Link>

        <nav className="hidden items-center gap-7 min-[860px]:flex">
          {MAIN_NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              target={item.external ? "_blank" : undefined}
              className="text-sm text-foreground/70 transition-colors hover:text-foreground"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <button
          aria-label="Open menu"
          onClick={openMobileMenu}
          className="rounded-md p-2 hover:bg-black/5 min-[860px]:hidden"
        >
          <Menu className="size-5" />
        </button>
      </Container>
    </header>
  )
}
