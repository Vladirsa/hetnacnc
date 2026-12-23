// El trabajo abierto por el que se registró un taller (/talleres/unete?trabajo=HET-000NN).
// Se guarda en seller.metadata.trabajo_interes para llevarlo a cotizarlo cuando
// confirma su correo; antes terminaba en un panel vacío y tenía que buscarlo.
import { T_SOLICITUD, recibePropuestas } from "./licitacion"

/** "het-00013" -> "HET-00013"; null si no es un folio de trabajo */
export function folioInteres(v: unknown): string | null {
  const f = String(v ?? "").trim().toUpperCase()
  return /^HET-\d{1,8}$/.test(f) ? f : null
}

/** El folio que le interesó, sólo si ese trabajo todavía recibe propuestas. */
export async function trabajoDeInteres(knex: any, metadata: Record<string, unknown> | null | undefined): Promise<string | null> {
  const folio = folioInteres(metadata?.trabajo_interes)
  if (!folio) return null
  try {
    const s = await knex(T_SOLICITUD).where({ folio: Number(folio.slice(4)), modo: "abierta" }).whereNot({ modalidad: "privada" }).first("estado", "cierra_en")
    return s && s.estado === "abierta" && recibePropuestas(s) ? folio : null
  } catch {
    return null
  }
}
