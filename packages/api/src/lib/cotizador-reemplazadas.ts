// Suscripciones del Cotizador que ya se reemplazaron por otra (falla 24 de la
// auditoría del 25 dic 2026).
//
// Un taller tiene a lo más UNA suscripción activa: al activarse una se cancela
// la anterior. Antes, si esa cancelación fallaba, sólo quedaba en el registro
// del servidor: el taller seguía pagando las dos y, al llegar el siguiente cobro
// de la vieja, el sistema la tomaba por buena, cancelaba la nueva y regresaba al
// plan anterior.
//
// Ahora la vieja se anota aquí ANTES de cancelarla (tabla local, no hace falta
// SQL). Lo anotado nunca vuelve a activar un plan, la cancelación se reintenta
// cada hora y, si no se logra o tardó, se avisa a HETNA para revisar si hubo un
// cobro doble.
import { container } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { suscripcionVigente } from "./cotizador-stripe"
import { esc } from "./licitacion"
import { paypal } from "./paypal-api"
import { sendEmail } from "./resend"
import { stripe } from "./stripe-api"
import { leerNegocio, mp, supa, type Bitacora, type Negocio } from "./cotizador-suscripciones"

export const T_REEMPLAZADAS = "hetna_suscripcion_reemplazada"
const INTENTOS_PARA_AVISAR = 3

type Proveedor = "mercadopago" | "paypal" | "stripe"
export type Reemplazada = {
  id: string
  negocio_id: string
  proveedor: Proveedor
  intentos: number
  error: string | null
  cancelada_en: Date | null
  avisado_en: Date | null
}

let listo = false
async function tabla() {
  const k = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  if (!listo) {
    if (!(await k.schema.hasTable(T_REEMPLAZADAS))) {
      await k.schema.createTable(T_REEMPLAZADAS, (t: any) => {
        t.text("id").primary()
        t.text("negocio_id").notNullable()
        t.text("proveedor").notNullable()
        t.integer("intentos").notNullable().defaultTo(0)
        t.text("error").nullable()
        t.timestamp("cancelada_en", { useTz: true }).nullable()
        t.timestamp("avisado_en", { useTz: true }).nullable()
        t.timestamp("created_at", { useTz: true }).notNullable().defaultTo(k.fn.now())
      })
    }
    listo = true
  }
  return k
}

const YA_TERMINO: Record<Proveedor, string[]> = {
  mercadopago: ["cancelled"],
  paypal: ["CANCELLED", "EXPIRED"],
  stripe: ["canceled", "incomplete_expired"],
}

/** Cancela en el proveedor. Si ya estaba cancelada, no hace nada. Lanza si no se logró. */
async function cancelarEnProveedor(proveedor: Proveedor, id: string) {
  const ruta = { mercadopago: `/preapproval/${id}`, paypal: `/v1/billing/subscriptions/${id}`, stripe: `/subscriptions/${id}` }[proveedor]
  let actual: any
  try {
    actual = proveedor === "mercadopago" ? await mp(ruta) : proveedor === "paypal" ? await paypal(ruta) : await stripe<any>(ruta)
  } catch (e) {
    if ((e as { statusProveedor?: number }).statusProveedor === 404) return // ya no existe: no puede cobrar
    throw e
  }
  if (YA_TERMINO[proveedor].includes(String(actual?.status))) return
  if (proveedor === "mercadopago") await mp(ruta, { method: "PUT", body: JSON.stringify({ status: "cancelled" }) })
  else if (proveedor === "paypal")
    await paypal(`${ruta}/cancel`, { method: "POST", body: JSON.stringify({ reason: "Cambio de plan o de forma de pago en el Cotizador HETNA" }) })
  else await stripe(ruta, { metodo: "DELETE" })
}

async function intentar(k: any, r: Pick<Reemplazada, "id" | "proveedor">, logger?: Bitacora): Promise<boolean> {
  try {
    await cancelarEnProveedor(r.proveedor, r.id)
    await k(T_REEMPLAZADAS).where({ id: r.id }).update({ cancelada_en: k.fn.now(), error: null, intentos: k.raw("intentos + 1") })
    return true
  } catch (e) {
    const error = (e as Error).message.slice(0, 300)
    logger?.error(`[cotizador] no se pudo cancelar la suscripción reemplazada ${r.id} (${r.proveedor}): ${error}; se reintenta cada hora`)
    await k(T_REEMPLAZADAS).where({ id: r.id }).update({ error, intentos: k.raw("intentos + 1") })
    return false
  }
}

/**
 * Anota la suscripción como reemplazada y la cancela. Si no se puede cancelar no
 * lanza (queda para reintentar); si no se puede ANOTAR sí lanza: quien llama no
 * debe seguir, o se perdería el rastro de la que se sigue cobrando.
 */
export async function reemplazarSuscripcion(negocioId: string, proveedor: Proveedor, id: string, logger?: Bitacora) {
  const k = await tabla()
  await k(T_REEMPLAZADAS).insert({ id, negocio_id: negocioId, proveedor, intentos: 0 }).onConflict("id").ignore()
  const r = await k(T_REEMPLAZADAS).where({ id }).first()
  return r?.cancelada_en ? true : intentar(k, { id, proveedor }, logger)
}

/**
 * ¿Esta suscripción ya la reemplazó otra? Entonces su aviso no cambia el plan;
 * si aún no se logra cancelar, aprovecha para reintentarlo. `vigente` es la que
 * el taller tiene activa hoy.
 *
 * También reconoce las de antes de esta tabla: se activó alguna vez, pero la que
 * se activó al último es otra y es la que el taller tiene.
 */
export async function yaReemplazada(negocio: Negocio, proveedor: Proveedor, id: string, vigente: string | null, logger?: Bitacora): Promise<boolean> {
  if (id === vigente) return false
  const k = await tabla()
  let r = (await k(T_REEMPLAZADAS).where({ id }).first()) as Reemplazada | undefined
  if (!r) {
    if (!vigente || negocio.plan_estado !== "activa") return false
    const activadas = await supa<{ preapproval_id: string }[]>(
      `/rest/v1/suscripciones_eventos?negocio_id=eq.${negocio.id}&evento=eq.activada&select=preapproval_id,creado&order=creado.desc&limit=50`
    )
    if (activadas[0]?.preapproval_id !== vigente || !activadas.some((a) => a.preapproval_id === id)) return false
    // intentos: 1 = ya se había intentado antes; al cancelarla se avisa a HETNA por el posible cobro doble
    await k(T_REEMPLAZADAS).insert({ id, negocio_id: negocio.id, proveedor, intentos: 1 }).onConflict("id").ignore()
    r = (await k(T_REEMPLAZADAS).where({ id }).first()) as Reemplazada
  }
  if (!r.cancelada_en) await intentar(k, r, logger)
  logger?.info(`[cotizador] aviso de la suscripción ${id} del taller ${negocio.id}: ya la reemplazó otra, no cambia el plan`)
  return true
}

/** Cada hora: reintenta las cancelaciones pendientes y avisa a HETNA de las que no salen o tardaron. */
export async function cancelarReemplazadas(logger?: Bitacora): Promise<number> {
  const k = await tabla()
  const pendientes = (await k(T_REEMPLAZADAS).whereNull("cancelada_en").orderBy("created_at").limit(50)) as Reemplazada[]
  let n = 0
  for (const r of pendientes) {
    // Si el cambio se quedó a medias y ésta sigue siendo la que le da su plan, no se
    // toca: se cancela cuando la nueva termine de activarse
    const taller = await leerNegocio(r.negocio_id)
    if (taller && (await suscripcionVigente(taller)) === r.id) continue
    if (await intentar(k, r, logger)) n++
  }

  const correo = process.env.HETNA_LEADS_EMAIL
  if (!correo) return n
  const porAvisar = ((await k(T_REEMPLAZADAS).whereNull("avisado_en").where("intentos", ">", 1).limit(50)) as Reemplazada[]).filter(
    (r) => r.cancelada_en || r.intentos >= INTENTOS_PARA_AVISAR
  )
  if (!porAvisar.length) return n
  const renglones: string[] = []
  for (const r of porAvisar) {
    const taller = await leerNegocio(r.negocio_id).catch(() => null)
    renglones.push(
      `<li>${esc(taller?.nombre || r.negocio_id)} · ${esc(r.proveedor)} · ${esc(r.id)}: ${
        r.cancelada_en ? "ya se canceló, pero tardó" : `<b>sigue activa</b>, cancélala a mano (${esc(r.error || "sin detalle")})`
      }</li>`
    )
  }
  const envio = await sendEmail({
    to: correo,
    subject: `Cotizador: revisa ${porAvisar.length} suscripción(es) reemplazada(s)`,
    html: `<p>Estos talleres cambiaron de plan o de forma de pago y su suscripción anterior no se canceló a la primera. Revisa si les cobró de más y, si fue así, devuélvelo:</p><ul>${renglones.join("")}</ul>`,
  }).catch(() => null)
  // Un solo aviso por suscripción
  if ((envio as any)?.sent) await k(T_REEMPLAZADAS).whereIn("id", porAvisar.map((r) => r.id)).update({ avisado_en: k.fn.now() })
  return n
}
