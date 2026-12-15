// GET /store/hetna-gobierno-estados/:slug -> licitaciones abiertas de un estado
// de México: las del giro (completas) y las demás (resumen). Pública.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { CATEGORIAS_GOB, conteosPorEstado, licitacionesDeEstado } from "../../../../lib/licitaciones-gobierno"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const datos = await licitacionesDeEstado(knex, String(req.params.slug || ""))
  if (!datos) return res.status(404).json({ message: "Estado no encontrado" })
  res.json({
    ...datos,
    categorias: CATEGORIAS_GOB.map(({ clave, nombre, icono }) => ({ clave, nombre, icono })),
    estados: await conteosPorEstado(knex),
  })
}
