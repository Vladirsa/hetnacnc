// "Invítanos un café": donativo voluntario a HETNA con Mercado Pago Checkout Pro.
//
// Sale después de una descarga (estudios 2D/3D, Mis descargas y el correo de
// entrega digital). No es una compra: no pasa por el carrito ni genera pedido,
// no toca comisiones ni precios. Sólo se crea la preferencia de pago y el
// cliente paga en Mercado Pago; al volver ve /mx/cafe?estado=gracias.
//
// Usa la misma llave que el checkout de la tienda (MERCADOPAGO_ACCESS_TOKEN) y
// el mismo fetch a la API de Mercado Pago que lib/licitacion.ts.
import { STORE_URL } from "./licitacion"

// Montos permitidos, en pesos mexicanos. Cualquier otro se rechaza (400).
export const MONTOS_CAFE = [20, 50, 100, 200] as const
export type MontoCafe = (typeof MONTOS_CAFE)[number]

/** Devuelve el monto como número si es uno de los permitidos; si no, null. */
export function montoCafeValido(v: unknown): MontoCafe | null {
  // Acepta 50 o "50" (formularios), nada de decimales, negativos ni otros montos
  const n = typeof v === "number" ? v : typeof v === "string" && /^\d{1,4}$/.test(v.trim()) ? Number(v.trim()) : NaN
  return (MONTOS_CAFE as readonly number[]).includes(n) ? (n as MontoCafe) : null
}

// Límite ligero en memoria (el API corre en un solo proceso): cada clic crea
// una preferencia en Mercado Pago, así que un script no debe poder crear miles.
const HORA = 3600_000
const visitas = new Map<string, number[]>()

export function puedeCrearDonativo(clave: string, maxPorHora = 10, totalHora = 300, ahora = Date.now()): boolean {
  const pasa = (k: string, max: number) => {
    const lista = (visitas.get(k) || []).filter((t) => ahora - t < HORA)
    if (lista.length >= max) {
      visitas.set(k, lista)
      return false
    }
    lista.push(ahora)
    visitas.set(k, lista)
    return true
  }
  if (visitas.size > 5000) {
    for (const [k, v] of visitas) if (!v.some((t) => ahora - t < HORA)) visitas.delete(k)
  }
  return pasa(`ip:${clave}`, maxPorHora) && pasa("total", totalHora)
}

const MP_API = "https://api.mercadopago.com"
const mpToken = () => process.env.MERCADOPAGO_ACCESS_TOKEN || ""

export const donativoDisponible = () => Boolean(mpToken())

/** Crea la preferencia de Checkout Pro y devuelve la liga para pagar. */
export async function crearPreferenciaCafe(monto: MontoCafe): Promise<{ id: string; url: string }> {
  const referencia = `donativo-${Date.now()}`
  const r = await fetch(`${MP_API}/checkout/preferences`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${mpToken()}`,
      "Content-Type": "application/json",
      "X-Idempotency-Key": referencia,
    },
    body: JSON.stringify({
      items: [{ id: `cafe-${monto}`, title: "Café para HETNA CNC — donativo", quantity: 1, unit_price: monto, currency_id: "MXN" }],
      external_reference: referencia,
      back_urls: {
        success: `${STORE_URL}/mx/cafe?estado=gracias`,
        failure: `${STORE_URL}/mx/cafe?estado=error`,
        pending: `${STORE_URL}/mx/cafe?estado=error`,
      },
      auto_return: "approved",
      statement_descriptor: "HETNA CNC",
    }),
  })
  if (!r.ok) throw new Error(`Mercado Pago respondió ${r.status}: ${(await r.text()).slice(0, 300)}`)
  const d = (await r.json()) as { id: string; init_point: string; sandbox_init_point?: string }
  const prueba = mpToken().startsWith("TEST-")
  return { id: d.id, url: (prueba && d.sandbox_init_point) || d.init_point }
}
