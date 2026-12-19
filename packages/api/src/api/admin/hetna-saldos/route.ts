// Pagos a talleres: cuánto se le debe a cada uno.
//   GET /admin/hetna-saldos              -> por taller: pendiente, disponible, pagado
//   GET /admin/hetna-saldos?seller_id=…  -> los pedidos de ese taller
// "descuentos" = sobrepesos descontados que todavía no se aplican en un pago
// (ya van restados dentro de "disponible").
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { T_SALDO, asegurarTablaSaldos, diasLiberacion, filaParaRespuesta } from "../../../lib/saldos-talleres"
import { saldosPorTaller } from "../../../lib/saldos-por-taller"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  await asegurarTablaSaldos(knex)
  const sellerId = String((req.query as any)?.seller_id || "")

  if (sellerId) {
    const filas = await knex(T_SALDO).where({ seller_id: sellerId }).orderBy("creado", "desc").limit(300)
    return res.json({ movimientos: filas.map(filaParaRespuesta) })
  }

  res.json({ dias_liberacion: diasLiberacion(), talleres: await saldosPorTaller(req.scope) })
}
