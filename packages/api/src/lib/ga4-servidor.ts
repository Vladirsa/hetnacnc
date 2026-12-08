// Pagos reales a Google Analytics 4 desde el servidor (Measurement Protocol).
//
// Por qué: los anticipos del cotizador (Mercado Pago, PayPal, comprobante que
// confirma el taller) y los planes de los talleres se cobran en el servidor o en
// la página del proveedor de pago. El navegador del cliente nunca ve una
// "página de gracias" de HETNA, y si no aceptó cookies GA4 tampoco lo atribuye.
// Resultado: GA4 marcaba 0 compras aunque sí entraba dinero.
//
// Se activa sólo con las dos variables en el .env:
//   GA4_ID          (o NEXT_PUBLIC_GA4_ID, el mismo G-XXXX del sitio)
//   GA4_API_SECRET  (GA4 → Administrar → Flujos de datos → web →
//                    Secretos de la API de Measurement Protocol)
// Sin ellas no hace nada. Nunca rompe un cobro: cualquier error se ignora.
//
// No manda datos personales: el client_id es un número derivado (hash) del
// taller o de la cotización, no el correo ni el teléfono.
import { createHash } from "crypto"

export type CompraServidor = {
  /** Id único del cobro (pago de Mercado Pago, captura de PayPal, comprobante, suscripción) */
  transaccion: string
  valor: number
  moneda: string
  /** anticipo_cotizador | plan_taller */
  tipo: "anticipo_cotizador" | "plan_taller"
  /** Para el client_id estable (cotización o taller) */
  semilla: string
  articulo: { id: string; nombre: string; categoria?: string }
  /** Mercado Pago, PayPal, comprobante, Stripe */
  metodo?: string
  /** Comisión de HETNA incluida en el valor, si se conoce */
  comision?: number
}

const URL_GA4 = "https://www.google-analytics.com/mp/collect"

function credenciales() {
  const id = (process.env.GA4_ID || process.env.NEXT_PUBLIC_GA4_ID || "").trim()
  const secreto = (process.env.GA4_API_SECRET || "").trim()
  return id && secreto ? { id, secreto } : null
}

export function ga4ServidorListo() {
  return !!credenciales()
}

/** client_id con el formato de GA4 (dos números separados por punto), estable por semilla. */
export function clientIdDe(semilla: string) {
  const h = createHash("sha256").update(`hetna:${semilla}`).digest()
  return `${h.readUInt32BE(0)}.${h.readUInt32BE(4)}`
}

export function cuerpoCompra(c: CompraServidor) {
  const valor = Math.round(Number(c.valor || 0) * 100) / 100
  return {
    client_id: clientIdDe(c.semilla),
    non_personalized_ads: true,
    events: [
      {
        name: "purchase",
        params: {
          transaction_id: c.transaccion,
          value: valor,
          currency: String(c.moneda || "MXN").toUpperCase(),
          affiliation: c.tipo === "plan_taller" ? "HETNA planes" : "HETNA cotizador",
          tipo_venta: c.tipo,
          ...(c.metodo ? { payment_type: c.metodo } : {}),
          ...(c.comision != null ? { comision_hetna: Math.round(c.comision * 100) / 100 } : {}),
          // engagement_time_msec hace que GA4 cuente la sesión como activa
          engagement_time_msec: 1,
          items: [
            {
              item_id: c.articulo.id,
              item_name: c.articulo.nombre,
              item_category: c.articulo.categoria || c.tipo,
              price: valor,
              quantity: 1,
            },
          ],
        },
      },
    ],
  }
}

/** Manda la compra a GA4. No lanza nunca. */
export async function reportarCompraGA4(c: CompraServidor, logger?: { warn?: (m: string) => void; info?: (m: string) => void }) {
  const cred = credenciales()
  if (!cred || !(Number(c.valor) > 0) || !c.transaccion) return false
  try {
    const url = `${URL_GA4}?measurement_id=${encodeURIComponent(cred.id)}&api_secret=${encodeURIComponent(cred.secreto)}`
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cuerpoCompra(c)),
      signal: AbortSignal.timeout(5000),
    })
    if (!r.ok) {
      logger?.warn?.(`[ga4] compra ${c.transaccion}: HTTP ${r.status}`)
      return false
    }
    logger?.info?.(`[ga4] compra ${c.tipo} ${c.transaccion} de ${c.valor} ${c.moneda}`)
    return true
  } catch (e) {
    logger?.warn?.(`[ga4] compra ${c.transaccion}: ${(e as Error).message}`)
    return false
  }
}
