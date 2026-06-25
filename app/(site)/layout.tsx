import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { MobileMenu } from "@/components/layout/mobile-menu"

export default function SiteLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <>
      <Header />
      <main className="pt-14">{children}</main>
      <Footer />
      <MobileMenu />
    </>
  )
}
