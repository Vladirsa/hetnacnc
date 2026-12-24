// Trabajos que hoy reciben propuestas, con lo mismo que ya se ve sin cuenta en
// /trabajos: ni la descripción, ni medidas, cantidad o presupuesto del cliente.
// La usan el aviso de /talleres/unete?trabajo=<folio> y el flujo de n8n que
// invita talleres (scripts/prospectos/n8n/invitaciones). Va dentro de /api/taller
// porque nginx sólo manda a la tienda las carpetas de infra/nginx/hetna-api-tienda.conf.
import type { TrabajoPublico } from "@/lib/trabajos/datos"

const BACKEND = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"
const PK = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY || ""

export async function GET() {
  try {
    const r = await fetch(`${BACKEND}/store/trabajos-abiertos?situacion=abiertas&limit=60`, {
      headers: { "x-publishable-api-key": PK },
      next: { revalidate: 120 },
    })
    if (!r.ok) throw new Error(String(r.status))
    const { trabajos } = (await r.json()) as { trabajos: TrabajoPublico[] }
    return Response.json(
      {
        trabajos: trabajos.map((t) => ({
          folio: t.folio,
          estado: t.estado,
          tipo: t.tipo,
          servicio: t.servicio,
          material: t.material,
          ciudad: t.ciudad,
          estado_mx: t.estado_mx,
          acepta_envio: t.acepta_envio,
          cierra_en: t.cierra_en,
          propuestas: t.propuestas,
        })),
      },
      { headers: { "Cache-Control": "public, max-age=60" } }
    )
  } catch {
    // Con error y no con lista vacía: «no hay trabajos» y «no contestó» son cosas distintas
    return Response.json({ error: "sin_datos" }, { status: 503, headers: { "Cache-Control": "no-store" } })
  }
}
