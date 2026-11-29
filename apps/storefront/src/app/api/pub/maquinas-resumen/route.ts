// GET /api/pub/maquinas-resumen -> { total, usadas, categorias: [{slug,total}] }
// Lo lee el flujo de correo a prospectos: la invitación a distribuidores de maquinaria
// sólo sale cuando el catálogo ya tiene máquinas publicadas.
import { inicioMaquinas } from "@/lib/maquinas/datos"

export const revalidate = 300

export async function GET() {
  const d = await inicioMaquinas()
  return Response.json({
    total: d?.total || 0,
    usadas: d?.usadas || 0,
    categorias: (d?.categorias || []).map((c) => ({ slug: c.slug, nombre: c.nombre, total: c.total || 0 })),
  })
}
