// POST /store/muebles/presupuesto — ¿puede abrir el PDF del presupuesto de este diseño?
// Gratis 1 diseño al mes; sin límite si ya pagó la descarga de ese diseño o tiene plan
// de pago (lib/presupuesto-cupo.ts). La misma `clave` que /store/muebles/descarga.
import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"

import { CREDIT_MODULE } from "../../../../modules/credit"
import CreditModuleService from "../../../../modules/credit/service"
import { planDePagoDelCliente } from "../../../../lib/descargas-gratis"
import { planIncluyeDescargas } from "../../../../lib/precios-diseno"
import { PRESUPUESTOS_GRATIS_MES, anotarPresupuesto, decidirPresupuesto, presupuestosDelMes } from "../../../../lib/presupuesto-cupo"

const Cuerpo = z.object({ clave: z.string().min(8).max(80).regex(/^[a-z0-9-]+$/) })

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const datos = Cuerpo.safeParse(req.body)
  if (!datos.success) return res.status(400).json({ ok: false, mensaje: "Diseño inválido." })
  const customerId = req.auth_context.actor_id
  const clave = datos.data.clave
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  const creditos = req.scope.resolve<CreditModuleService>(CREDIT_MODULE)

  const [plan, pagados, usadasMes] = await Promise.all([
    planDePagoDelCliente(req.scope, customerId).catch(() => "gratis"),
    creditos.listCreditLedgerEntries({ customer_id: customerId, reference_id: `mueble:${clave}`, type: "consumo" }, { take: 1 }),
    presupuestosDelMes(knex, customerId),
  ])
  const d = decidirPresupuesto({ planPago: planIncluyeDescargas(plan), pagado: !!pagados[0], clave, usadasMes })
  if (!d.ok) {
    return res.status(402).json({
      ok: false,
      cupo: true,
      mensaje: `Tu cuenta gratis incluye ${PRESUPUESTOS_GRATIS_MES} presupuesto al mes y ya lo usaste. Baja los archivos de este diseño ($20 un mueble suelto, $50 un proyecto) y su presupuesto queda libre, o con plan Taller, Pro o Industrial es sin límite.`,
    })
  }
  if (d.anotar) await anotarPresupuesto(knex, customerId, clave)
  res.json({ ok: true, motivo: d.motivo })
}
