// /api/pub/maquinas-plantilla?tipo=router-cnc — descarga la plantilla de Excel del catálogo de
// maquinaria (la API la sirve con la llave pública de la tienda).
const BACKEND = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"

export async function GET(req: Request) {
  const tipo = new URL(req.url).searchParams.get("tipo") || ""
  const r = await fetch(`${BACKEND}/store/maquinas/plantilla${/^[a-z0-9-]{2,30}$/.test(tipo) ? `?tipo=${tipo}` : ""}`, {
    headers: { "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY || "" },
    cache: "no-store",
  })
  if (!r.ok) return new Response("No se pudo generar la plantilla", { status: 502 })
  return new Response(await r.arrayBuffer(), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": r.headers.get("content-disposition") || 'attachment; filename="plantilla-maquinas-hetna.xlsx"',
      "Cache-Control": "public, max-age=3600",
    },
  })
}
