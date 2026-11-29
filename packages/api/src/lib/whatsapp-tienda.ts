// @ts-nocheck
// La tienda dentro del WhatsApp (pedido de Vlado, 29 nov 2026):
//   - el Agente ve qué productos de la lista hay y cuáles están agotados;
//   - arma el carrito con lo que el cliente pidió y le manda la liga para pagar
//     (/mx/cart/recuperar?id=…, la misma del carrito olvidado);
//   - cotización formal en PDF de esos productos (precios reales de la tienda,
//     vigencia de 7 días) para empresas que la piden para su trámite;
//   - «Avísame cuando haya» por WhatsApp para lo agotado.
// La IA sólo elige de la lista por número y la cantidad; ofertas, precios y
// ligas los pone el código. El carrito no lleva datos del cliente: quien abre
// la liga paga con su propia cuenta o como invitado.
import { randomBytes } from "crypto"

import { STORE_URL } from "./licitacion"

export const T_WA_EXISTENCIA = "hetna_wa_aviso_existencia"
const BACKEND = () => (process.env.MEDUSA_BACKEND_URL_INTERNA || `http://localhost:${process.env.PORT || 9000}`).replace(/\/$/, "")
const MAX_RENGLONES = 10
const MAX_CANTIDAD = 500

export type ProductoChat = { n: number; id: string; nombre: string; liga: string; oferta_id: string | null; disponible: boolean; varias: boolean }

/** Le pone a cada producto su oferta (renglón de Mercur) y si hay existencias. */
export async function productosConOferta(contenedor: any, productos: { id: string; nombre: string; liga: string }[]): Promise<ProductoChat[]> {
  const base = productos.map((p, i) => ({ n: i + 1, ...p, oferta_id: null, disponible: true, varias: false }))
  if (!contenedor || !productos.length) return base
  try {
    const { ContainerRegistrationKeys } = require("@medusajs/framework/utils")
    const { disponiblesOferta } = require("./aviso-existencia")
    const query = contenedor.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "offer",
      fields: [
        "id", "variant_id", "manage_inventory", "allow_backorder", "deleted_at", "product.id", "product.status",
        "inventory_item_link.required_quantity",
        "inventory_item_link.inventory_item.location_levels.stocked_quantity",
        "inventory_item_link.inventory_item.location_levels.reserved_quantity",
      ],
      filters: { product_id: productos.map((p) => p.id) },
    })
    const porProducto = new Map<string, any[]>()
    for (const o of (data || []) as any[]) {
      if (o.deleted_at || !o.product?.id) continue
      if (!porProducto.has(o.product.id)) porProducto.set(o.product.id, [])
      porProducto.get(o.product.id)!.push(o)
    }
    return base.map((p) => {
      const ofertas = porProducto.get(p.id) || []
      const con = ofertas.find((o) => disponiblesOferta(o) > 0)
      return { ...p, oferta_id: (con || ofertas[0])?.id || null, disponible: !!con, varias: ofertas.length > 1 }
    })
  } catch {
    return base
  }
}

/** La lista que ve el Agente (con número para elegir). */
export function textoProductosChat(ps: ProductoChat[]) {
  if (!ps.length) return "(ninguno)"
  return ps
    .map((p) => `${p.n}. ${p.nombre}${p.disponible ? "" : " (AGOTADO)"}${p.varias ? " (tiene varias opciones; la que no sea la principal se elige en la liga)" : ""}: ${p.liga}`)
    .join("\n")
}

// ---------------------------------------------------------------------
// Carrito
// ---------------------------------------------------------------------

async function llaveTienda(knex: any) {
  if (process.env.MEDUSA_PUBLISHABLE_KEY) return process.env.MEDUSA_PUBLISHABLE_KEY
  const k = await knex("api_key").where({ type: "publishable" }).whereNull("revoked_at").whereNull("deleted_at").orderBy("created_at", "asc").first("token")
  return k?.token || null
}

async function regionMexico(knex: any) {
  const r = await knex("region_country as rc").join("region as r", "r.id", "rc.region_id").where("rc.iso_2", "mx").whereNull("r.deleted_at").first("r.id")
  return r?.id || null
}

async function tienda(llave: string, ruta: string, cuerpo?: any) {
  const r = await fetch(`${BACKEND()}${ruta}`, {
    method: cuerpo ? "POST" : "GET",
    headers: { "Content-Type": "application/json", "x-publishable-api-key": llave },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    signal: AbortSignal.timeout(30_000),
  })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(`tienda ${r.status}: ${String(d?.message || "").slice(0, 200)}`)
  return d
}

/**
 * Carrito nuevo con esos renglones. Devuelve la liga para pagar y el carrito
 * (con precios y totales calculados por la tienda), o null si no se pudo.
 */
export async function armarCarrito(knex: any, renglones: { oferta_id: string; cantidad: number }[], logger?: any) {
  const items = renglones
    .filter((r) => r.oferta_id && /^[a-z]+_[A-Za-z0-9]{6,60}$/.test(r.oferta_id))
    .slice(0, MAX_RENGLONES)
    .map((r) => ({ oferta_id: r.oferta_id, cantidad: Math.min(MAX_CANTIDAD, Math.max(1, Math.round(Number(r.cantidad) || 1))) }))
  if (!items.length) return null
  try {
    const llave = await llaveTienda(knex)
    const region = await regionMexico(knex)
    if (!llave || !region) throw new Error(!llave ? "no hay llave publicable" : "no hay región de México")
    const { cart } = await tienda(llave, "/store/carts", { region_id: region, metadata: { origen: "whatsapp_agente" } })
    for (const it of items) await tienda(llave, `/store/carts/${cart.id}/line-items`, { offer_id: it.oferta_id, quantity: it.cantidad })
    const { cart: final } = await tienda(llave, `/store/carts/${cart.id}`)
    return { id: cart.id, liga: `${STORE_URL}/mx/cart/recuperar?id=${cart.id}`, carrito: final }
  } catch (e) {
    logger?.warn?.(`[whatsapp-tienda] no se armó el carrito: ${(e as Error).message}`)
    return null
  }
}

const pesos = (n: number, moneda = "mxn") => Number(n || 0).toLocaleString("es-MX", { style: "currency", currency: String(moneda || "mxn").toUpperCase() })

/** Resumen del carrito para el texto del chat (lo arma el código, no la IA). */
export function textoCarrito(c: any) {
  const items = (c?.items || []) as any[]
  const l = items.map((i) => `• ${i.quantity} × ${i.product_title || i.title} — ${pesos(Number(i.unit_price) * Number(i.quantity), c.currency_code)}`)
  return `${l.join("\n")}\nSubtotal: ${pesos(c?.item_subtotal ?? c?.subtotal ?? 0, c?.currency_code)} (el envío se calcula al poner la dirección)`
}

// ---------------------------------------------------------------------
// Cotización formal en PDF (sólo productos de la tienda)
// ---------------------------------------------------------------------

export async function pdfCotizacion(c: any, d: { folio: string; nombre?: string | null; liga: string }) {
  const { PDFDocument, StandardFonts, rgb } = require("pdf-lib")
  const { textoSeguro } = require("./pdf-entrega")
  const pdf = await PDFDocument.create()
  const pag = pdf.addPage([612, 792])
  const f = await pdf.embedFont(StandardFonts.Helvetica)
  const fb = await pdf.embedFont(StandardFonts.HelveticaBold)
  const NARANJA = rgb(0.761, 0.337, 0.039)
  const TINTA = rgb(0.106, 0.106, 0.094)
  const GRIS = rgb(0.42, 0.416, 0.388)
  const t = (s: string, x: number, y: number, o: any = {}) => pag.drawText(textoSeguro(s), { x, y, size: o.size || 10, font: o.bold ? fb : f, color: o.color || TINTA })
  const hoy = new Date()
  const vence = new Date(Date.now() + 7 * 864e5)
  const fecha = (x: Date) => x.toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Mexico_City" })
  t("HETNA", 50, 735, { size: 22, bold: true, color: NARANJA })
  t("CNC", 128, 735, { size: 22, bold: true })
  t("Cotización", 400, 740, { size: 16, bold: true })
  t(`Folio ${d.folio}`, 400, 722, { color: GRIS })
  t(`Fecha: ${fecha(hoy)}`, 50, 700)
  t(`Vigencia: hasta el ${fecha(vence)} (precios y existencias sujetos a la tienda al pagar)`, 50, 686, { color: GRIS, size: 9 })
  if (d.nombre) t(`Para: ${d.nombre}`, 50, 668)
  let y = 640
  t("Cant.", 50, y, { bold: true })
  t("Producto", 95, y, { bold: true })
  t("Precio unitario", 380, y, { bold: true })
  t("Importe", 490, y, { bold: true })
  y -= 8
  pag.drawLine({ start: { x: 50, y }, end: { x: 562, y }, thickness: 0.8, color: GRIS })
  y -= 16
  for (const i of (c?.items || []) as any[]) {
    const nombre = textoSeguro(String(i.product_title || i.title || "")).slice(0, 60)
    t(String(i.quantity), 50, y)
    t(nombre, 95, y)
    t(pesos(i.unit_price, c.currency_code), 380, y)
    t(pesos(Number(i.unit_price) * Number(i.quantity), c.currency_code), 490, y)
    y -= 18
    if (y < 140) break
  }
  y -= 4
  pag.drawLine({ start: { x: 340, y }, end: { x: 562, y }, thickness: 0.8, color: GRIS })
  y -= 16
  t("Subtotal", 380, y, { bold: true })
  t(pesos(c?.item_subtotal ?? c?.subtotal ?? 0, c?.currency_code), 490, y, { bold: true })
  y -= 14
  t("Precios con IVA incluido cuando aplica. El envío se calcula al poner la dirección de entrega.", 50, y - 10, { size: 9, color: GRIS })
  t("Para comprar, abra esta liga (el carrito ya va lleno):", 50, y - 34, { size: 10 })
  t(d.liga, 50, y - 48, { size: 9, color: NARANJA })
  t("Pago protegido con Mercado Pago o PayPal dentro de HETNA CNC · hetnacnc.com", 50, 60, { size: 9, color: GRIS })
  return Buffer.from(await pdf.save())
}

/** Folio de la cotización: HC-AAMMDD-XXXX. */
export const folioCotizacion = () => {
  const d = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Mexico_City" }))
  return `HC-${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}-${randomBytes(2).toString("hex").toUpperCase()}`
}

// ---------------------------------------------------------------------
// Avísame cuando haya (por WhatsApp)
// ---------------------------------------------------------------------

let tablaLista = false
async function asegurarTabla(knex: any) {
  if (tablaLista) return
  if (!(await knex.schema.hasTable(T_WA_EXISTENCIA)))
    await knex.schema.createTable(T_WA_EXISTENCIA, (t: any) => {
      t.increments("id").primary()
      t.text("numero").notNullable().index()
      t.text("product_id").notNullable().index()
      t.timestamp("created_at", { useTz: true }).defaultTo(knex.fn.now())
      t.timestamp("avisado_en", { useTz: true })
    })
  tablaLista = true
}

export async function pedirAvisoExistencia(knex: any, numero: string, productId: string) {
  if (!/^prod_[A-Za-z0-9]{6,60}$/.test(productId)) return false
  await asegurarTabla(knex)
  const pendientes = await knex(T_WA_EXISTENCIA).where({ numero }).whereNull("avisado_en").count({ n: "*" }).first()
  if (Number(pendientes?.n || 0) >= 10) return false
  const ya = await knex(T_WA_EXISTENCIA).where({ numero, product_id: productId }).whereNull("avisado_en").first("id")
  if (!ya) await knex(T_WA_EXISTENCIA).insert({ numero, product_id: productId })
  return true
}

/** Lo corre el job avisos-existencia: avisa por WhatsApp a quien lo pidió en el chat. */
export async function revisarAvisosWhatsapp(knex: any, query: any, logger?: any) {
  await asegurarTabla(knex)
  await knex(T_WA_EXISTENCIA).whereNull("avisado_en").where("created_at", "<", knex.raw("now() - interval '90 days'")).update({ avisado_en: knex.fn.now() })
  const pendientes = (await knex(T_WA_EXISTENCIA).whereNull("avisado_en").limit(300).select("*")) as any[]
  if (!pendientes.length) return 0
  const { conExistencias } = require("./aviso-existencia")
  const hay = await conExistencias(query, [...new Set(pendientes.map((p) => p.product_id))])
  if (!hay.size) return 0
  const { data: productos } = await query.graph({ entity: "product", fields: ["id", "title", "handle"], filters: { id: [...hay].filter((x: string) => !x.includes("|")) } })
  const porId = new Map((productos || []).map((p: any) => [p.id, p]))
  const { T_WA, enviarTexto } = require("./whatsapp")
  const { asegurar, guardarMsg } = require("./whatsapp-bot")
  await asegurar(knex)
  let n = 0
  for (const a of pendientes) {
    const p: any = porId.get(a.product_id)
    if (!p || !hay.has(a.product_id)) continue
    const baja = await knex(T_WA).where({ numero: a.numero }).first("avisos").catch(() => null)
    const marcado = await knex(T_WA_EXISTENCIA).where({ id: a.id }).whereNull("avisado_en").update({ avisado_en: knex.fn.now() })
    if (!marcado || (baja && baja.avisos === false)) continue
    const texto = `¡Ya hay! El producto que nos pidió avisarle ya está disponible: *${p.title}*. Las piezas son limitadas.\n\n${STORE_URL}/mx/products/${p.handle}`
    try {
      await enviarTexto(a.numero, texto)
      await guardarMsg(knex, a.numero, "aviso", texto)
      await require("./whatsapp-promo").anotarProactivo(knex, a.numero, "existencia")
      n++
    } catch (e) {
      logger?.warn?.(`[aviso-existencia] WhatsApp: ${(e as Error).message}`)
    }
  }
  return n
}
