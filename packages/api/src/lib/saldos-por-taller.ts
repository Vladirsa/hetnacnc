// Por taller: pendiente, disponible, pagado y retenido, con los datos para pagarle.
// Lo usan "Pagos a talleres" (GET /admin/hetna-saldos) y el archivo de pagos
// (GET /admin/hetna-saldos/archivo).
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { estadoRequisitos } from "./requisitos-vendedor"
import { T_SALDO, asegurarTablaSaldos, esAjuste, netoTaller } from "./saldos-talleres"

export type SaldoTaller = {
  seller_id: string
  moneda: string
  pendiente: number
  disponible: number
  pagado: number
  retenido: number
  descuentos: number
  nombre: string
  email: string | null
  titular: string | null
  cuenta: string | null
  paypal: string | null
  pais_envio: string | null
  tarjeta_verificada: boolean
}

export async function saldosPorTaller(c: MedusaContainer): Promise<SaldoTaller[]> {
  const knex = c.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const query = c.resolve(ContainerRegistrationKeys.QUERY)
  await asegurarTablaSaldos(knex)
  const filas = await knex(T_SALDO).select("order_id", "seller_id", "estado", "moneda", "productos", "envio", "comision", "cargo_procesador", "envio_al_taller")
  type Totales = { seller_id: string; moneda: string; pendiente: number; disponible: number; pagado: number; retenido: number; descuentos: number }
  const porTaller = new Map<string, Totales>()
  const r2 = (n: number) => Math.round(n * 100) / 100
  for (const f of filas) {
    const k = `${f.seller_id}|${f.moneda}`
    const t = porTaller.get(k) || { seller_id: f.seller_id, moneda: f.moneda, pendiente: 0, disponible: 0, pagado: 0, retenido: 0, descuentos: 0 }
    ;(t as any)[f.estado] = r2((t as any)[f.estado] + netoTaller(f))
    if (esAjuste(f.order_id) && f.estado === "disponible") t.descuentos = r2(t.descuentos + netoTaller(f))
    porTaller.set(k, t)
  }
  const ids = [...new Set([...porTaller.values()].map((t) => t.seller_id))]
  const { data: sellers } = ids.length
    ? await query.graph({ entity: "seller", fields: ["id", "name", "email", "metadata", "payment_details.*"], filters: { id: ids } })
    : { data: [] as any[] }
  const info = new Map((sellers as any[]).map((s) => [s.id, s]))
  return [...porTaller.values()]
    .map((t) => {
      const s = info.get(t.seller_id) || {}
      const pd = Array.isArray(s.payment_details) ? s.payment_details[0] : s.payment_details
      return {
        ...t,
        nombre: s.name || t.seller_id,
        email: s.email || null,
        // Para hacer el SPEI: titular y cuenta/CLABE que el taller guardó en su panel
        titular: pd?.holder_name || null,
        cuenta: pd?.account_number || pd?.iban || null,
        // Proveedor extranjero: se le paga por PayPal (perfil del taller > Vendo desde otro país)
        paypal: typeof s.metadata?.cuenta_paypal === "string" && s.metadata.cuenta_paypal ? s.metadata.cuenta_paypal : null,
        pais_envio: s.metadata?.perfil?.importacion?.pais || null,
        // La tarjeta ya no se pide para publicar: se revisa antes de transferir
        tarjeta_verificada: s.id ? (() => { const e = estadoRequisitos(s); return e.exento || e.tarjeta.ok })() : false,
      }
    })
    .sort((a, b) => b.disponible - a.disponible)
}
