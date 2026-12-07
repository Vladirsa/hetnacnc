// Todos los días: borra los documentos de verificación (identificación y fotos)
// que ya no se necesitan, como promete el Aviso de privacidad (sección 7):
//
//   - Verificación rechazada o nunca enviada, sin cambios en 180 días:
//     se borran los archivos y el expediente queda vacío.
//   - Taller dado de baja (status "terminated") hace más de 90 días:
//     se borran los archivos y el expediente.
//   - Taller que ya no existe: se borra todo de inmediato.
//   - Taller verificado: a los 90 días de aprobado se borran los archivos. El
//     expediente se queda (estado verificado, fecha y quién lo revisó) y la
//     insignia no se toca.
//
// El taller puede pedir el borrado antes en cualquier momento.
import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { servicio } from "../lib/verificacion"
import { borrarArchivo, borrarCarpeta, listaArchivos } from "../lib/verificacion-archivos"

const DIA = 24 * 60 * 60 * 1000
export const DIAS_SIN_ENVIAR = 180
export const DIAS_TRAS_BAJA = 90
export const DIAS_TRAS_APROBAR = 90

type Fila = { estado?: string | null; updated_at?: unknown; revisado_en?: unknown }
type Taller = { status?: string; updated_at?: string | Date }

/** Qué hacer con un expediente: "eliminar" (archivos y expediente), "vaciar" (sólo archivos) o nada. */
export function accionLimpieza(
  f: Fila,
  s: Taller | undefined,
  cuantosArchivos: number,
  ahora = Date.now()
): "eliminar" | "vaciar" | null {
  const hace = (v: unknown) => ahora - new Date(v as string).getTime()
  // Taller borrado, o dado de baja hace más de 90 días: fuera todo
  if (!s || (s.status === "terminated" && hace(s.updated_at) > DIAS_TRAS_BAJA * DIA)) return "eliminar"
  if (!cuantosArchivos) return null
  // Rechazada o nunca enviada, sin movimiento en 180 días
  if ((f.estado === "rechazado" || f.estado === "borrador") && hace(f.updated_at) > DIAS_SIN_ENVIAR * DIA) return "vaciar"
  // Verificado hace más de 90 días (sin fecha de revisión no se borra)
  if (f.estado === "verificado" && f.revisado_en && hace(f.revisado_en) > DIAS_TRAS_APROBAR * DIA) return "vaciar"
  return null
}

export default async function borrarDocumentosVerificacion(container: MedusaContainer) {
  const logger = container.resolve("logger")
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const ahora = Date.now()

  try {
    const filas = await servicio(container).listVerificacionTallers({}, { take: 5000 })
    if (!filas.length) return

    const ids = [...new Set(filas.map((f) => f.seller_id))]
    const { data: sellers } = await query.graph({
      entity: "seller",
      fields: ["id", "status", "updated_at"],
      filters: { id: ids },
    })
    // Seguro: si la consulta no devuelve ningún taller, algo falló; no se borra nada
    if (!sellers?.length) {
      logger.warn(`[verificacion] limpieza omitida: no se pudieron leer los talleres`)
      return
    }
    const porId = new Map((sellers as { id: string; status?: string; updated_at?: string | Date }[]).map((s) => [s.id, s]))

    let vaciados = 0
    let eliminados = 0
    for (const f of filas) {
      const archivos = listaArchivos(f.archivos)
      const accion = accionLimpieza(f as Fila, porId.get(f.seller_id), archivos.length, ahora)
      if (accion === "eliminar") {
        await borrarCarpeta(f.seller_id)
        await servicio(container).deleteVerificacionTallers(f.id)
        eliminados++
      } else if (accion === "vaciar") {
        for (const a of archivos) await borrarArchivo(f.seller_id, a)
        // El verificado sigue verificado; rechazado o borrador vuelve a borrador
        await servicio(container).updateVerificacionTallers({
          id: f.id,
          archivos: { lista: [] },
          ...(f.estado === "verificado" ? {} : { estado: "borrador" }),
        })
        vaciados++
      }
    }

    if (vaciados || eliminados) {
      logger.info(`[verificacion] limpieza: ${vaciados} expedientes vaciados, ${eliminados} eliminados`)
    }
  } catch (e) {
    logger.error(`[verificacion] no se pudo hacer la limpieza de documentos: ${(e as Error).message}`)
  }
}

export const config = {
  name: "borrar-documentos-verificacion",
  schedule: "41 10 * * *",
}
