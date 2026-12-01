// Aplica «Arma tu paquete» (lib/paquetes.ts) a un carrito: recalcula el precio de
// cada renglón según cuántos productos distintos lleva el cliente.
//
// Cómo baja el precio: se le pone al renglón un precio propio (unit_price) con
// updateLineItemInCartWorkflow, que también refresca totales y el cobro. Así el
// precio rebajado es el subtotal del renglón y Mercur cobra su comisión sobre él:
// el descuento sale del vendedor, como decidió Vlado (y no de HETNA, como los
// cupones).
//
// La base SIEMPRE se vuelve a leer del precio de hoy de la oferta (módulo de
// precios, igual que /store/offers), nunca de lo que trae el renglón: si el
// vendedor cambia su precio con el paquete en el carrito, aquí se corrige.
//
// No toca renglones con precio propio que no puso el paquete (CAM, cotizaciones…).
// Parte 1 (1 dic 2026): sólo la tienda de HETNA da descuento de paquete; los
// productos de talleres todavía no cuentan ni reciben (PAQUETES_TALLERES=on en la parte 2).
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { updateLineItemInCartWorkflow } from "@medusajs/medusa/core-flows"

import { esServicio } from "./datos-faltantes"
import { ESCALONES, calcularPaquete, paquetesActivos, type LineaPaquete, type ResultadoPaquete } from "./paquetes"

export const HANDLE_CASA = () => (process.env.HETNA_SELLER_HANDLE || "hetna-cnc").toLowerCase()
const talleresActivos = () => ["on", "1", "true", "si"].includes(String(process.env.PAQUETES_TALLERES || "").toLowerCase())
const TOPE_CASA = ESCALONES[ESCALONES.length - 1].pct
const verdadero = (v: unknown) => v === true || v === "true"

/** Tope del taller para un producto (parte 2): metadata.paquete_tope, 0 a 20. */
export function topeDeProducto(meta: Record<string, any> | null | undefined): number {
  const n = Number(meta?.paquete_tope)
  return Number.isFinite(n) ? Math.max(0, Math.min(TOPE_CASA, Math.round(n))) : 0
}

type Renglon = {
  id: string
  quantity: number
  unit_price: number
  is_custom_price?: boolean
  product_id?: string | null
  metadata?: Record<string, any> | null
  product?: { metadata?: Record<string, any> | null } | null
}

async function leerCarrito(container: MedusaContainer, cartId: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "cart",
    fields: [
      "id",
      "currency_code",
      "region_id",
      "completed_at",
      "items.id",
      "items.quantity",
      "items.unit_price",
      "items.is_custom_price",
      "items.product_id",
      "items.metadata",
      "items.product.metadata",
    ],
    filters: { id: cartId },
  })
  return data?.[0] as unknown as
    | { id: string; currency_code: string; region_id?: string | null; completed_at?: string | null; items?: Renglon[] }
    | undefined
}

async function leerOfertas(container: MedusaContainer, ids: string[]) {
  if (!ids.length) return new Map<string, { seller: string; priceSet?: string }>()
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "offer",
    fields: ["id", "seller.handle", "product_variant.price_set.id"],
    filters: { id: ids },
  })
  return new Map(
    (data as any[]).map((o) => [o.id, { seller: String(o.seller?.handle || "").toLowerCase(), priceSet: o.product_variant?.price_set?.id }])
  )
}

/** Precio de hoy de una oferta para esa cantidad, y si trae rebaja. */
async function precioDeOferta(container: MedusaContainer, carrito: { currency_code: string; region_id?: string | null }, ofertaId: string, priceSet: string, cantidad: number) {
  const pricing = container.resolve(Modules.PRICING) as any
  const [c] = await pricing.calculatePrices(
    { id: [priceSet] },
    { context: { currency_code: carrito.currency_code, region_id: carrito.region_id, offer_id: [ofertaId], quantity: cantidad } }
  )
  const calc = Number(c?.calculated_amount)
  const orig = Number(c?.original_amount)
  if (!Number.isFinite(calc)) return null
  return { base: calc, rebajado: Number.isFinite(orig) && orig > calc + 0.01 }
}

/**
 * ¿Este precio propio lo puso el paquete? La marca metadata.paquete sola no
 * basta (el cliente puede mandar metadata libre): el precio tiene que ser
 * exactamente base × (1 − pct) de esa marca, y el cliente no puede poner precios.
 */
export function esPrecioDelPaquete(r: { unit_price: number; metadata?: Record<string, any> | null }): boolean {
  const m = r.metadata?.paquete
  const base = Number(m?.base)
  const pct = Number(m?.pct)
  if (!Number.isFinite(base) || !Number.isFinite(pct) || pct < 0 || pct > TOPE_CASA) return false
  return Math.abs(Math.round(base * (1 - pct / 100) * 100) / 100 - Number(r.unit_price)) < 0.005
}

export type EstadoPaquete = ResultadoPaquete & { cambios: number }

/**
 * Recalcula el paquete del carrito y corrige los precios que no cuadren.
 * Devuelve el estado (para avisos «te faltan 2») y cuántos renglones cambió.
 */
export async function reconciliarPaquete(container: MedusaContainer, cartId: string, { aplicar = true } = {}): Promise<EstadoPaquete | null> {
  const carrito = await leerCarrito(container, cartId)
  if (!carrito || carrito.completed_at) return null
  const renglones = carrito.items || []
  const ofertas = await leerOfertas(
    container,
    [...new Set(renglones.map((r) => r.metadata?.offer_id).filter((x): x is string => typeof x === "string"))]
  )

  const lineas: (LineaPaquete & { renglon: Renglon })[] = []
  for (const r of renglones) {
    const of = ofertas.get(String(r.metadata?.offer_id || ""))
    const metaP = r.product?.metadata || {}
    // Precio propio que no puso el paquete (CAM, cotización, personalización): no se toca
    const ajeno = !!r.is_custom_price && !esPrecioDelPaquete(r)
    const esCasa = of?.seller === HANDLE_CASA()
    if (!of?.priceSet || ajeno || (!esCasa && !talleresActivos())) continue
    const precio = await precioDeOferta(container, carrito, String(r.metadata!.offer_id), of.priceSet, r.quantity).catch(() => null)
    if (!precio) continue
    lineas.push({
      id: r.id,
      producto: String(r.product_id || r.id),
      base: precio.base,
      rebajado: precio.rebajado,
      excluido: esServicio(metaP) || verdadero(metaP.archivo_gratis),
      tope: esCasa ? TOPE_CASA : topeDeProducto(metaP),
      renglon: r,
    })
  }

  const resultado = calcularPaquete(lineas)
  let cambios = 0
  if (aplicar) {
    for (const l of lineas) {
      const objetivo = resultado.lineas.find((x) => x.id === l.id)!
      const r = l.renglon
      // Un renglón que nunca tuvo paquete y sigue sin él no se toca. Uno que ya lo
      // tuvo se queda marcado (pct 0) para seguirlo corrigiendo si cambia el precio.
      if (objetivo.pct === 0 && !r.metadata?.paquete && !r.is_custom_price) continue
      const yaCuadra =
        !!r.is_custom_price &&
        Math.abs(Number(r.unit_price) - objetivo.precio) < 0.005 &&
        Number(r.metadata?.paquete?.pct) === objetivo.pct
      if (yaCuadra) continue
      const metadata = { ...(r.metadata || {}), paquete: { pct: objetivo.pct, base: l.base } }
      await updateLineItemInCartWorkflow(container).run({
        input: {
          cart_id: cartId,
          item_id: r.id,
          // Sin paquete (pct 0) queda el precio de hoy de la oferta
          update: { quantity: r.quantity, unit_price: objetivo.precio, metadata },
        } as any,
      })
      cambios++
    }
  }
  return { ...resultado, cambios }
}
