/**
 * Pone 2 fotos de referencia a cada fresa de la tienda HETNA (las familias que
 * se importaron con sólo el dibujo de medidas). La portada pasa a ser la
 * primera foto y el dibujo queda al final.
 *
 * Corre una sola vez, sola, en el `medusa db:migrate` del despliegue. No toca
 * precio, existencias ni estado (borrador/publicado). Si alguien ya le puso otra
 * foto desde el panel, respeta ese producto.
 */
import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows"

import { FOTOS_FRESAS, imagenesConFotos } from "../lib/fotos-fresas"

export default async function fotosFresasV2({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "thumbnail", "images.url"],
    filters: { handle: Object.keys(FOTOS_FRESAS) },
  })
  const cambios: { id: string; thumbnail: string; images: { url: string }[] }[] = []
  for (const p of data as { id: string; handle: string; thumbnail?: string | null; images?: { url: string }[] }[]) {
    // Sólo las que siguen con una sola imagen (el dibujo de la importación). Si ya tienen
    // más, se respeta. (v2: la primera versión exigía un nombre de archivo que el proveedor
    // de archivos cambia con un prefijo de fecha, y no ponía nada.)
    if ((p.images || []).length > 1) continue
    const urls = imagenesConFotos(p.handle, (p.images || []).map((i) => i.url))
    if (urls) cambios.push({ id: p.id, thumbnail: urls[0], images: urls.map((url) => ({ url })) })
  }
  if (!cambios.length) {
    logger.info("[fotos-fresas] Nada que cambiar (ya tienen fotos o no existen aquí).")
    return
  }
  let n = 0
  for (const c of cambios) {
    try {
      await updateProductsWorkflow(container).run({ input: { products: [c] } as any })
      n++
    } catch (e) {
      logger.warn(`[fotos-fresas] ${c.id}: ${e instanceof Error ? e.message : e}`)
    }
  }
  logger.info(`[fotos-fresas] Fotos puestas a ${n} de ${cambios.length} fresas.`)
}
