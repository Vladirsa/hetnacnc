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
import { mesActual } from "../../../../lib/cotizador-plan"
import { anotarActividad } from "../../../../lib/actividad-diseno"
import { PRESUPUESTOS_GRATIS_MES, T_PRESUPUESTO_USO, decidirPresupuesto, prepararCupo } from "../../../../lib/presupuesto-cupo"

const CLAVE = z.string().min(8).max(80).regex(/^[a-z0-9-]+$/)
const Cuerpo = z.object({ clave: CLAVE, alias: CLAVE.optional() })

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const datos = Cuerpo.safeParse(req.body)
  if (!datos.success) return res.status(400).json({ ok: false, mensaje: "Diseño inválido." })
  const customerId = req.auth_context.actor_id
  const { clave, alias } = datos.data
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  const creditos = req.scope.resolve<CreditModuleService>(CREDIT_MODULE)

  const referencias = [`mueble:${clave}`, ...(alias ? [`mueble:${alias}`] : [])]
  const [plan, pagados] = await Promise.all([
    planDePagoDelCliente(req.scope, customerId).catch(() => "gratis"),
    creditos.listCreditLedgerEntries({ customer_id: customerId, reference_id: referencias, type: "consumo" }, { take: 1 }),
  ])
  // Leer, decidir y anotar bajo un candado por cliente y mes: dos pestañas a la vez
  // con diseños distintos no sacan dos presupuestos gratis.
  await prepararCupo(knex)
  const mes = mesActual()
  const d = await knex.transaction(async (trx: any) => {
    await trx.raw("select pg_advisory_xact_lock(hashtext(?))", [`presupuesto:${customerId}:${mes}`])
    const usadasMes = (await trx(T_PRESUPUESTO_USO).where({ customer_id: customerId, mes }).select("clave")).map((f: { clave: string }) => f.clave)
    const dec = decidirPresupuesto({ planPago: planIncluyeDescargas(plan), pagado: !!pagados[0], clave, alias, usadasMes })
    if (dec.ok && dec.anotar) await trx(T_PRESUPUESTO_USO).insert({ customer_id: customerId, mes, clave }).onConflict(["customer_id", "mes", "clave"]).ignore()
    return dec
  })
  if (!d.ok) {
    return res.status(402).json({
      ok: false,
      cupo: true,
      mensaje: `Tu cuenta gratis incluye ${PRESUPUESTOS_GRATIS_MES} presupuesto al mes y ya lo usaste. Baja los archivos de este diseño ($20 un mueble suelto, $50 un proyecto) y su presupuesto queda libre, o con plan Taller, Pro o Industrial es sin límite.`,
    })
  }
  await anotarActividad(knex, customerId)
  res.json({ ok: true, motivo: d.motivo })
}
