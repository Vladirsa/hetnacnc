"use server"

// Fase C3: busca en la tienda los herrajes de la lista de compra del diseño.
// Por cada renglón se toma el producto más barato que se puede comprar hoy
// y cuyo título (con el de su variante) trae las palabras clave. El precio y
// la existencia salen de las ofertas reales; la comisión de HETNA la pone el
// marketplace como en cualquier compra.
import type { HttpTypes } from "@medusajs/types"

import { listOffers } from "@/lib/data/offers"
import { searchProducts } from "@/lib/data/products"
import { getOfferAmount, getOfferStock, rankOffers, type StoreOffer } from "@/lib/helpers/buybox"
import { busquedaDeCompra, cantidadAPedir, coincide, type CompraDiseno } from "@/lib/generador/comprasTienda"

export type CompraEnTienda = {
  nombre: string
  /** lo que pide el diseño (piezas o metros) */
  cantidadDiseno: number
  /** lo que se agregaría al carrito (productos) */
  cantidad: number
  ofertaId: string
  precio: number
  titulo: string
  handle: string
  foto: string | null
}

const MAX_RENGLONES = 16

const sePuedeComprar = (o: StoreOffer) => {
  if (typeof getOfferAmount(o) !== "number" || !((getOfferAmount(o) as number) > 0)) return false
  // Sin inventario o sobre pedido también se vende
  const x = o as { manage_inventory?: boolean | null; allow_backorder?: boolean | null }
  return x.manage_inventory === false || !!x.allow_backorder || getOfferStock(o) > 0
}

async function mejorProducto(compra: CompraDiseno, countryCode: string): Promise<CompraEnTienda | null> {
  const b = busquedaDeCompra(compra.nombre)
  if (!b) return null
  const listas = await Promise.all(
    b.q.map((query) => searchProducts({ query, countryCode, limit: 20 }).then((r) => r.products).catch(() => [] as HttpTypes.StoreProduct[]))
  )
  const vistos = new Set<string>()
  const productos = listas.flat().filter((p) => !vistos.has(p.id) && !!vistos.add(p.id))
  // Primero se filtra por el título del producto (la palabra principal);
  // la medida puede venir en la variante y se revisa con la oferta.
  const principal = b.claves.slice(0, 1)
  const candidatos = productos
    .filter((p) => p.handle && !(p.metadata as Record<string, unknown> | null)?.personalizable && coincide(p.title || "", principal))
    .slice(0, 6)
  const opciones = await Promise.all(
    candidatos.map(async (p) => {
      try {
        const { offers } = await listOffers({ productId: p.id, countryCode })
        return rankOffers(offers as StoreOffer[])
          .filter(sePuedeComprar)
          .map((o) => {
            const variante = (p.variants || []).find((v) => v.id === o.variant_id)
            const titulo = [p.title, variante?.title && variante.title !== "Default variant" ? variante.title : ""].filter(Boolean).join(" · ")
            return { p, o, titulo }
          })
          .filter((x) => coincide(x.titulo, b.claves))
      } catch {
        return []
      }
    })
  )
  const todas = opciones.flat()
  if (!todas.length) return null
  // El más barato por lo que pide el diseño (un paquete de 100 pijas contra la pieza suelta)
  const conCosto = todas.map((x) => {
    const cantidad = cantidadAPedir(compra, x.titulo)
    return { ...x, cantidad, costo: cantidad * (getOfferAmount(x.o) as number) }
  })
  conCosto.sort((a, z) => a.costo - z.costo)
  const g = conCosto[0]
  if (!(g.cantidad > 0)) return null
  return {
    nombre: compra.nombre,
    cantidadDiseno: compra.cantidad,
    cantidad: g.cantidad,
    ofertaId: g.o.id,
    precio: getOfferAmount(g.o) as number,
    titulo: g.titulo,
    handle: g.p.handle || "",
    foto: g.p.thumbnail || null,
  }
}

/** Para cada renglón de la lista: el producto de la tienda que lo cubre, o null si no hay. */
export async function buscarComprasEnTienda(compras: CompraDiseno[], countryCode: string): Promise<(CompraEnTienda | null)[]> {
  const lista = (Array.isArray(compras) ? compras : [])
    .filter((c) => c && typeof c.nombre === "string" && Number.isFinite(c.cantidad))
    .slice(0, MAX_RENGLONES)
    .map((c) => ({ nombre: c.nombre.slice(0, 160), cantidad: Math.min(Math.max(0, Math.ceil(c.cantidad)), 100000) }))
  const pais = typeof countryCode === "string" && /^[a-z]{2}$/i.test(countryCode) ? countryCode.toLowerCase() : "mx"
  return Promise.all(lista.map((c) => mejorProducto(c, pais).catch(() => null)))
}
