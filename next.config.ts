import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      // O port libera aqui os hosts de onde vêm as imagens (CMS, CDN da marca).
      // { protocol: "https", hostname: "cdn.exemplo.com.br" },
    ],
  },
  async redirects() {
    // O port preenche o mapa de URL antiga → nova do site fonte (slugs do Nuxt
    // que mudaram no Next), para não perder SEO nem links externos.
    return []
  },
}

export default nextConfig
