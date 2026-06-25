import type { Metadata, Viewport } from "next"
import { Inter, JetBrains_Mono } from "next/font/google"

import "./globals.css"
import { cn } from "@/lib/utils"

const sans = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
})

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
})

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://impeccable-backend-site.vercel.app"

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "impeccable-backend: the missing engineering vocabulary for agents",
    template: "%s · impeccable-backend",
  },
  description:
    "A Claude Code skill that holds your agent to a senior engineer's bar on backend code: contracts, errors, concurrency, security, and performance, across any stack.",
  keywords: [
    "backend",
    "Claude Code",
    "AI agent",
    "code review",
    "API design",
    "NestJS",
    "FastAPI",
    "Go",
  ],
  openGraph: {
    title: "impeccable-backend",
    description:
      "The missing engineering vocabulary for agents. Hold your agent to a senior engineer's bar on backend code, across any stack.",
    url: SITE_URL,
    siteName: "impeccable-backend",
    type: "website",
  },
  icons: { icon: "/favicon.png" },
}

export const viewport: Viewport = {
  themeColor: "#fbfaf7",
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={cn("font-sans antialiased", sans.variable, mono.variable)}
    >
      <body>{children}</body>
    </html>
  )
}
