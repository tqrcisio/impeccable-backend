"use client"

import { useEffect, useState } from "react"
import Link from "next/link"

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { MAIN_NAV } from "@/lib/nav"

export function MobileMenu() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const toggle = () => setOpen((o) => !o)
    window.addEventListener("open-menu", toggle)
    return () => window.removeEventListener("open-menu", toggle)
  }, [])

  const close = () => setOpen(false)

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent side="left" className="w-[300px] p-0 sm:max-w-[300px]">
        <SheetHeader className="sr-only">
          <SheetTitle>Menu</SheetTitle>
        </SheetHeader>
        <nav className="flex h-full flex-col overflow-y-auto p-3 pt-12">
          {MAIN_NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              target={item.external ? "_blank" : undefined}
              onClick={close}
              className="mb-1 block rounded-md px-2 py-2 text-lg hover:bg-muted"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </SheetContent>
    </Sheet>
  )
}
