// Datos para pintar las oportunidades en el mapa (MapaTalleres): licitaciones
// de gobierno por estado de México y por país, y trabajos de clientes de HETNA
// por estado. Sólo cuántos hay por estado/país: nunca la ubicación exacta.
// 14 dic 2026 (Vlado): "agrégalas al mapa como puntos visibles".
import { estadosConLicitaciones, licitacionesDeGobierno } from "./licitaciones-gobierno"
import { trabajosAbiertos } from "@/lib/trabajos/datos"

export type Oportunidades = {
  /** Por nombre de estado (como en el mapa): todas las abiertas, las del giro y el slug de su página */
  licitaciones: Record<string, { total: number; del_giro: number; slug: string }>
  /** Por país fuera de México (nombre en minúsculas sin acentos, como CENTROS_PAIS) */
  licitacionesPais: { pais: string; clave: string; total: number }[]
  /** Trabajos de clientes abiertos en HETNA por estado */
  trabajos: Record<string, number>
}

const NOMBRE_MAPA: Record<string, string> = { us: "estados unidos", co: "colombia", cl: "chile", br: "brasil", do: "republica dominicana" }

export async function oportunidadesParaMapa(): Promise<Oportunidades> {
  const [estados, { paises }, { trabajos }] = await Promise.all([
    estadosConLicitaciones(),
    licitacionesDeGobierno(undefined, undefined, "MX"),
    trabajosAbiertos({ limit: 200 }).catch(() => ({ trabajos: [] as { estado_mx: string }[], total: 0 })),
  ])
  const licitaciones: Oportunidades["licitaciones"] = {}
  for (const e of estados) if (e.total > 0) licitaciones[e.nombre] = { total: e.total, del_giro: e.del_giro, slug: e.slug }
  const licitacionesPais = paises
    .filter((p) => p.clave !== "MX" && p.abiertas > 0 && NOMBRE_MAPA[p.clave.toLowerCase()])
    .map((p) => ({ pais: NOMBRE_MAPA[p.clave.toLowerCase()], clave: p.clave, total: p.abiertas }))
  const porEstado: Record<string, number> = {}
  for (const t of trabajos) if (t.estado_mx) porEstado[t.estado_mx] = (porEstado[t.estado_mx] || 0) + 1
  return { licitaciones, licitacionesPais, trabajos: porEstado }
}
