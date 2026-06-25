import type { Metadata } from "next"
import Link from "next/link"

import { Container } from "@/components/ui/container"
import { Button } from "@/components/ui/button"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { MobileMenu } from "@/components/layout/mobile-menu"

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: false },
}

export default function NotFound() {
  return (
    <>
      <Header />
      <main className="pt-14">
        <Container className="px-5 py-28 text-center">
          <p className="font-mono text-sm text-brand-primary">404</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight min-[860px]:text-6xl">
            Page not found
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-lg text-muted-foreground">
            That route doesn&apos;t exist, or it moved. Like a good API, this page
            returns the right status instead of pretending everything is fine.
          </p>
          <Button asChild size="lg" className="mt-8">
            <Link href="/">Back home</Link>
          </Button>
        </Container>
      </main>
      <Footer />
      <MobileMenu />
    </>
  )
}
