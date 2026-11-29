// Precio que paga cada taller por el Cotizador (decidido por Vlado el 29 nov 2026).
//
// 1) Talleres fundadores: plan Taller mensual a $299 MXN (o $29 USD en PayPal)
//    congelado de por vida, aunque después suba la lista. Es lo prometido en
//    /talleres/fundadores. Se reconoce al fundador por correo: el del
//    administrador que se suscribe o el de la cuenta de la tienda ligada a ese
//    Cotizador (hetna_cotizador_vinculo), que debe ser el de un seller con
//    metadata.fundador = true.
// 2) Nadie pierde su plan si sube la lista: al revisar una suscripción se acepta
//    lo que pagaba con la lista de hoy (PISO) o el precio de fundador. Antes se
//    exigía el precio vigente y, al subirlo, se habría caído el plan de todos.
import { container } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { PLANES_COTIZADOR, precioPeriodo, type Periodo, type PlanPago } from "./cotizador-suscripciones"

export type Moneda = "mxn" | "usd"

/** Plan Taller de fundador, mensual. No depende de variables de entorno: es una promesa. */
export const PRECIO_FUNDADOR: Record<Moneda, number> = { mxn: 299, usd: 29 }

/** Lista del 29 nov 2026: las suscripciones creadas con estos precios siguen valiendo. */
export const PISO: Record<PlanPago, { mxn: number; usd: number; anual: number }> = {
  taller: { mxn: 299, usd: 29, anual: 2990 },
  pro: { mxn: 599, usd: 59, anual: 5990 },
  industrial: { mxn: 1199, usd: 99, anual: 11990 },
}

const lista = (plan: PlanPago, moneda: Moneda, periodo: Periodo) =>
  moneda === "usd" ? PLANES_COTIZADOR[plan].precioUsd : precioPeriodo(plan, periodo)

/** Lo mínimo que se acepta al revisar una suscripción ya creada. */
export function minimoAceptado(plan: PlanPago, moneda: Moneda, periodo: Periodo = "mensual") {
  const piso = moneda === "usd" ? PISO[plan].usd : periodo === "anual" ? PISO[plan].anual : PISO[plan].mxn
  const fundador = plan === "taller" && periodo === "mensual" ? PRECIO_FUNDADOR[moneda] : Infinity
  return Math.min(lista(plan, moneda, periodo), piso, fundador)
}

/** ¿Este Cotizador es de un taller fundador? */
export async function esFundador(negocioId: string, correo?: string | null): Promise<boolean> {
  try {
    const knex = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
    const correos = new Set<string>()
    if (correo) correos.add(String(correo).trim().toLowerCase())
    if (await knex.schema.hasTable("hetna_cotizador_vinculo")) {
      const filas = (await knex("hetna_cotizador_vinculo as v")
        .leftJoin("customer as c", "c.id", "v.customer_id")
        .where("v.negocio_id", negocioId)
        .select("v.correo_app", "c.email")) as { correo_app?: string; email?: string }[]
      for (const f of filas) for (const x of [f.correo_app, f.email]) if (x) correos.add(String(x).trim().toLowerCase())
    }
    if (!correos.size) return false
    const s = await knex("seller")
      .whereNull("deleted_at")
      .whereRaw(`lower(email) in (${[...correos].map(() => "?").join(",")})`, [...correos])
      .whereRaw("metadata->>'fundador' = 'true'")
      .first("id")
    return !!s
  } catch {
    return false
  }
}

/** Lo que se le cobra a este taller al suscribirse. */
export async function precioParaNegocio(negocioId: string, correo: string | null | undefined, plan: PlanPago, moneda: Moneda, periodo: Periodo = "mensual") {
  const base = lista(plan, moneda, periodo)
  if (plan === "taller" && periodo === "mensual" && (await esFundador(negocioId, correo))) return { monto: Math.min(base, PRECIO_FUNDADOR[moneda]), fundador: true }
  return { monto: base, fundador: false }
}
