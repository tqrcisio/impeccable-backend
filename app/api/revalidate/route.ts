import { revalidatePath } from "next/cache"

// Webhook de revalidação sob demanda: invalida a home quando o conteúdo muda
// na fonte (CMS), sem esperar a janela do ISR. Segredo em REVALIDATE_SECRET.
export async function POST(request: Request) {
  const secret = new URL(request.url).searchParams.get("secret")
  if (!process.env.REVALIDATE_SECRET || secret !== process.env.REVALIDATE_SECRET) {
    return Response.json({ revalidated: false }, { status: 401 })
  }

  revalidatePath("/", "page")
  return Response.json({ revalidated: true })
}
