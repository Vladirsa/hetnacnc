// Foto de un trabajo real PUBLICADO (packages/api/src/lib/casos-cliente.ts).
// Va dentro de /api/resena-foto porque nginx sólo manda a la tienda las carpetas
// de infra/nginx/hetna-api-tienda.conf, y ésa ya está.
// ?mini=1 → 480 px. Se guarda una hora, no más: si el cliente retira su permiso
// tiene que dejar de verse pronto.
const MEDUSA_BACKEND_URL = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^tfoto_[a-f0-9]{24}$/.test(id)) return new Response("No encontrada", { status: 404 })
  const mini = new URL(req.url).searchParams.get("mini") === "1" ? "?mini=1" : ""
  const r = await fetch(`${MEDUSA_BACKEND_URL}/store/hetna-casos/fotos/${id}${mini}`, {
    headers: { "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string },
    cache: "no-store",
  }).catch(() => null)
  if (!r || !r.ok) return new Response("No encontrada", { status: 404 })
  return new Response(await r.arrayBuffer(), {
    headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=3600", "X-Content-Type-Options": "nosniff" },
  })
}
