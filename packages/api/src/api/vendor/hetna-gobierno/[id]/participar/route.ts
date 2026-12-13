// POST /vendor/hetna-gobierno/:id/participar { mensaje? }
// El taller avisa que le interesa una licitación de gobierno. Requiere el
// plan Taller o superior (lib/licitaciones-gobierno.ts hace la validación;
// el plan Gratis sólo puede ver la lista, no participar).
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { ErrorPlanGobierno, registrarInteresGobierno } from "../../../../../lib/licitaciones-gobierno"
import { avisarInteresGobierno } from "../../../../../lib/licitaciones-gobierno-avisos"

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const ctx = (req as any).seller_context as { seller_id?: string } | undefined
  const sellerId = ctx?.seller_id
  if (!sellerId) return res.status(401).json({ message: "Vuelve a iniciar sesión." })

  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const seller = await knex("seller").where({ id: sellerId }).first()
  const mensaje = typeof (req.body as any)?.mensaje === "string" ? (req.body as any).mensaje : undefined

  try {
    const r = await registrarInteresGobierno(knex, {
      licitacionId: String(req.params.id),
      sellerId,
      sellerMetadata: seller?.metadata,
      mensaje,
    })
    // Aviso a HETNA y confirmación al taller con la lista de documentos (en segundo plano)
    void avisarInteresGobierno(knex, String(req.params.id), sellerId, mensaje)
    res.json(r)
  } catch (e) {
    if (e instanceof ErrorPlanGobierno) {
      return res.status(402).json({ message: e.message, plan_necesario: e.plan_necesario })
    }
    res.status(400).json({ message: (e as Error).message })
  }
}
