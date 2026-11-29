// Panel del vendedor › Mis máquinas: lo que el vendedor ve y cambia de sus máquinas.
//   - misMaquinas: sus ofertas en el catálogo con el estado del modelo (en revisión o
//     publicado), su precio y sus datos de venta.
//   - buscarModelos: modelos que ya existen, para agregar sólo su oferta.
//   - actualizarOferta: cambia precio, entrega, garantía… sólo de SUS ofertas.
//   - avisarRevision: aviso a HETNA (n8n → Telegram) de un modelo nuevo por revisar.
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { updateOffersWorkflow } from "@mercurjs/core/workflows"

import { STORE_URL } from "../licitacion"
import { CATEGORIAS, handleCategoria, slugDeHandle, validarOferta } from "./catalogo"
import { limpiarCacheMaquinas } from "./datos"

const norm = (s: unknown) => String(s ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()

export async function misMaquinas(scope: any, sellerId: string) {
  const query = scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: ofertas } = await query.graph({
    entity: "offer",
    fields: ["id", "product_id", "leadtime_to_ship", "metadata", "created_at", "prices.amount", "prices.currency_code", "product.id", "product.title", "product.handle", "product.status", "product.thumbnail", "product.metadata", "product.categories.handle"],
    filters: { seller_id: sellerId } as any,
  })
  return (ofertas as any[])
    .filter((o) => o.product?.metadata?.maquina)
    .map((o) => {
      const p = o.product
      const categoria = String(p.metadata.maquina.categoria || slugDeHandle((p.categories || []).map((c: any) => c.handle).find((h: string) => slugDeHandle(h))) || "")
      const mxn = (o.prices || []).find((x: any) => String(x.currency_code).toLowerCase() === "mxn")
      return {
        offer_id: o.id,
        product_id: p.id,
        titulo: p.title,
        handle: p.handle,
        categoria,
        estado: p.status === "published" ? "publicada" : p.status === "rejected" ? "rechazada" : "en_revision",
        thumbnail: p.thumbnail || null,
        precio: mxn ? Number(mxn.amount) : null,
        datos: o.metadata?.maquina || {},
        liga: p.status === "published" ? `${STORE_URL}/mx/maquinas/${categoria}/${p.handle}` : null,
        creado: o.created_at,
      }
    })
    .sort((a, b) => String(b.creado).localeCompare(String(a.creado)))
}

/** Modelos del catálogo (publicados) de un tipo que coinciden con lo escrito: marca o modelo. */
export async function buscarModelos(scope: any, categoria: string, texto: string) {
  if (!CATEGORIAS.some((c) => c.slug === categoria)) return []
  const q = norm(texto).trim()
  if (q.length < 2) return []
  const query = scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: cats } = await query.graph({ entity: "product_category", fields: ["id"], filters: { handle: handleCategoria(categoria) } as any })
  const catId = (cats as any[])[0]?.id
  if (!catId) return []
  const { data } = await query.graph({
    entity: "product",
    fields: ["id", "title", "handle", "thumbnail", "metadata"],
    filters: { status: "published", categories: { id: [catId] } } as any,
  })
  return (data as any[])
    .filter((p) => p.metadata?.maquina && norm(`${p.title} ${p.metadata.maquina.ficha?.marca} ${p.metadata.maquina.ficha?.modelo}`).includes(q))
    .slice(0, 12)
    .map((p) => ({ product_id: p.id, titulo: p.title, handle: p.handle, thumbnail: p.thumbnail, ficha: p.metadata.maquina.ficha }))
}

export class ErrorVendedorMaquina extends Error {
  constructor(public status: number, mensaje: string, public problemas: string[] = []) { super(mensaje) }
}

/** Cambia precio y datos de venta de una oferta del vendedor (nunca de otro). */
export async function actualizarOferta(container: MedusaContainer, sellerId: string, offerId: string, d: { precio_mxn?: unknown; datos?: Record<string, unknown> }) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "offer", fields: ["id", "seller_id", "metadata", "prices.id", "prices.currency_code", "product.metadata"], filters: { id: offerId } as any })
  const o = (data as any[])[0]
  if (!o || o.seller_id !== sellerId || !o.product?.metadata?.maquina) throw new ErrorVendedorMaquina(404, "No encontramos esa máquina en tu tienda.")
  const v = validarOferta({ ...(o.metadata?.maquina || {}), ...(d.datos || {}) })
  if (!v.ok) throw new ErrorVendedorMaquina(400, "Revisa los datos de venta.", v.problemas)
  const precio = d.precio_mxn === undefined ? null : Number(String(d.precio_mxn).replace(/[^\d.]/g, ""))
  if (precio !== null && !(precio > 0)) throw new ErrorVendedorMaquina(400, "Escribe el precio en pesos.")
  const mxn = (o.prices || []).find((x: any) => String(x.currency_code).toLowerCase() === "mxn")
  await updateOffersWorkflow(container).run({
    input: {
      offers: [{
        id: o.id,
        leadtime_to_ship: Number(v.oferta.dias_entrega) || null,
        metadata: { ...(o.metadata || {}), maquina: v.oferta },
        ...(precio !== null ? { prices: [{ ...(mxn?.id ? { id: mxn.id } : {}), currency_code: "mxn", amount: precio }] as any } : {}),
      }],
    },
  })
  limpiarCacheMaquinas()
  return { ok: true }
}

/** Aviso a HETNA de una máquina nueva por revisar (n8n → Telegram). */
export async function avisarRevision(logger: any, d: { titulo: string; vendedor: string; categoria: string; product_id: string }) {
  const url = process.env.N8N_LEAD_MAQUINA_URL || "https://n8n.hetnacnc.com/webhook/hetna-lead-maquina"
  const token = process.env.N8N_LEAD_MAQUINA_TOKEN || process.env.N8N_REDES_TOKEN || ""
  try {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { "x-hetna-token": token } : {}) },
      body: JSON.stringify({ tipo: "maquina_revision", ...d, liga: `${STORE_URL}/mx/maquinas` }),
      signal: AbortSignal.timeout(8000),
    })
  } catch (e) {
    logger.warn(`[maquinas] aviso de revisión falló: ${(e as Error).message}`)
  }
}

// Freno: altas por vendedor por hora (en memoria: el API corre en un solo proceso)
const altas = new Map<string, number[]>()
export const ALTAS_POR_HORA = 30
export function puedeDarDeAlta(sellerId: string, n = 1) {
  const ahora = Date.now()
  const r = (altas.get(sellerId) || []).filter((t) => ahora - t < 3_600_000)
  if (r.length + n > ALTAS_POR_HORA) return false
  altas.set(sellerId, [...r, ...Array(n).fill(ahora)])
  return true
}
