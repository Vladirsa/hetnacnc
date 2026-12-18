import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { CREDIT_MODULE } from "../../../../modules/credit"
import CreditModuleService from "../../../../modules/credit/service"
import { creditosDe } from "../../../../workflows/create-escaneo/steps/create-escaneo"
import { esCuentaDeLaCasa } from "../../../../lib/cuentas-casa"
import { planDePagoDelCliente } from "../../../../lib/descargas-gratis"
import { planIncluyeDescargas } from "../../../../lib/precios-diseno"

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const customerId = req.auth_context.actor_id
  const creditModuleService = req.scope.resolve<CreditModuleService>(CREDIT_MODULE)

  const [balance] = await creditModuleService.listCreditBalances({ customer_id: customerId })
  // Cuenta de la casa: créditos ilimitados (lib/cuentas-casa.ts)
  const ilimitado = await esCuentaDeLaCasa(req.scope, customerId)

  // ?resumen=1: sólo el número, para el saldo del encabezado (se pide en cada
  // página, así que no carga los movimientos).
  // &plan=1 (sólo desde las herramientas de diseño, no en cada página): si su
  // plan de taller incluye bajar los diseños sin pagar créditos.
  if (req.query.resumen) {
    if (!req.query.plan) return res.json({ saldo: balance?.balance ?? 0, ilimitado })
    const plan = ilimitado ? "industrial" : await planDePagoDelCliente(req.scope, customerId).catch(() => "gratis")
    return res.json({ saldo: balance?.balance ?? 0, ilimitado, disenos_incluidos: planIncluyeDescargas(plan) })
  }

  const movimientos = await creditModuleService.listCreditLedgerEntries(
    { customer_id: customerId },
    { order: { created_at: "DESC" }, take: 20 }
  )

  res.json({
    saldo: balance?.balance ?? 0,
    ilimitado,
    // Va aquí para que la pantalla del monedero pueda traducir el saldo a algo
    // que signifique algo ("te alcanza para 3 escaneos") con una sola llamada,
    // en vez de pedir también la lista de escaneos nomás por este número.
    creditos_por_escaneo: creditosDe("scan"),
    movimientos: movimientos.map((m) => ({
      id: m.id,
      cantidad: m.amount,
      tipo: m.type,
      descripcion: m.description,
      creado: m.created_at,
    })),
  })
}
