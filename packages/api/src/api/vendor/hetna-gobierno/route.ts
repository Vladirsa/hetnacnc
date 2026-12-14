// GET /vendor/hetna-gobierno -> lista de licitaciones de gobierno (giro CNC) +
// si el plan del taller le alcanza para participar + cuáles ya marcó.
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { CATEGORIAS_GOB, PAISES_GOB, esPlanPago, listarLicitacionesGobierno, misInteresesGobierno } from "../../../lib/licitaciones-gobierno"
import { DOCUMENTOS_TIPICOS } from "../../../lib/licitaciones-gobierno-avisos"

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const ctx = (req as any).seller_context as { seller_id?: string } | undefined
  const sellerId = ctx?.seller_id
  if (!sellerId) return res.status(401).json({ message: "Vuelve a iniciar sesión." })

  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const seller = await knex("seller").where({ id: sellerId }).first()
  const { q } = req.query as { q?: string }

  const [licitaciones, misIntereses] = await Promise.all([
    listarLicitacionesGobierno(knex, { q, limit: 300, pais: "todos" }),
    misInteresesGobierno(knex, sellerId),
  ])

  res.json({
    licitaciones: licitaciones.map((l: any) => ({ ...l, ya_interesado: misIntereses.has(l.id) })),
    mi_plan_alcanza: esPlanPago(seller?.metadata),
    categorias: CATEGORIAS_GOB.map(({ clave, nombre, icono }) => ({ clave, nombre, icono })),
    documentos: DOCUMENTOS_TIPICOS,
    paises: PAISES_GOB,
  })
}
