import { GITHUB_URL } from "@/lib/skill-data"

export type NavLink = {
  href: string
  label: string
  external?: boolean
}

export const MAIN_NAV: NavLink[] = [
  { href: "/#commands", label: "Commands" },
  { href: "/#how", label: "How it works" },
  { href: "/docs", label: "Docs" },
  { href: GITHUB_URL, label: "GitHub", external: true },
]

export const FOOTER_NAV: { title: string; links: NavLink[] }[] = [
  {
    title: "Product",
    links: [
      { href: "/#commands", label: "Commands" },
      { href: "/#how", label: "How it works" },
      { href: "/docs", label: "Docs" },
    ],
  },
  {
    title: "More",
    links: [
      { href: GITHUB_URL, label: "GitHub", external: true },
      { href: "https://impeccable.style", label: "impeccable (frontend)", external: true },
    ],
  },
]
