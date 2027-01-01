// Fase 13: descarga del PDF de la cotización de un taller, hecho por HETNA.
// La liga secreta de la solicitud es la credencial del cliente (como el contrato).
const MEDUSA_BACKEND_URL = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"

export async function GET(_req: Request, { params }: { params: Promise<{ token: string; propuesta: string }> }) {
  const { token, propuesta } = await params
  if (!/^[A-Za-z0-9_-]{32,}$/.test(token) || !/^[A-Za-z0-9_-]{1,80}$/.test(propuesta)) return new Response("No encontrado", { status: 404 })
  const r = await fetch(`${MEDUSA_BACKEND_URL}/store/solicitudes-taller/${token}/propuestas/${propuesta}/pdf`, {
    headers: { "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string },
    cache: "no-store",
  }).catch(() => null)
  if (!r || !r.ok) return new Response("No se pudo generar la cotización.", { status: r?.status === 404 ? 404 : 502 })
  return new Response(await r.arrayBuffer(), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": r.headers.get("content-disposition") || `attachment; filename="cotizacion.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex",
    },
  })
}
