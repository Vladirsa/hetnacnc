"use server"

// Fase C3: busca en la tienda los herrajes de la lista de compra del diseño.
// Por cada renglón se toma el producto que se puede comprar hoy cuyo título
// (con el de su variante) trae las palabras clave; entre ésos gana el que trae
// la medida preferida y, a igualdad, el más barato por lo que pide el diseño.
// El precio y la existencia salen de las ofertas reales; la comisión de HETNA
// la pone el marketplace como en cualquier compra.
import type { HttpTypes } from "@medusajs/types"

import { listOffers } from "@/lib/data/offers"
import { searchProducts } from "@/lib/data/products"
import { productoPersonalizable } from "@/lib/personalizacion"
import { getOfferAmount, getOfferStock, rankOffers, type StoreOffer } from "@/lib/helpers/buybox"
import { agruparCompras, busquedaDeCompra, cantidadAPedir, coincide, fichaSirve, puntaje, type CompraDiseno, type FichaHerraje } from "@/lib/generador/comprasTienda"

// Productos que el carrito no deja agregar sin pasar por «Personalizar»
const noSeAgregaDirecto = (metadata: unknown) => !!(metadata as Record<string, unknown> | null)?.personalizable || productoPersonalizable(metadata)

const MEDUSA_BACKEND_URL = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"

export type CompraEnTienda = {
  nombre: string
  /** lo que pide el diseño (piezas o metros) */
  cantidadDiseno: number
  /** lo que se agregaría al carrito (productos) */
  cantidad: number
  /** piezas o metros que trae uno; 0 si el título no lo dice */
  paquete: number
  ofertaId: string
  precio: number
  titulo: string
  handle: string
  foto: string | null
  /** el taller marcó este producto con su ficha de herraje (C1) */
  conFicha: boolean
}

export type RenglonTienda = { nombre: string; cantidadDiseno: number; producto: CompraEnTienda | null }

const sePuedeComprar = (o: StoreOffer) => {
  const precio = getOfferAmount(o)
  if (!(typeof precio === "number" && precio > 0)) return false
  // Sin inventario o sobre pedido también se vende
  const x = o as { manage_inventory?: boolean | null; allow_backorder?: boolean | null }
  return x.manage_inventory === false || !!x.allow_backorder || getOfferStock(o) > 0
}

type Memo = { busquedas: Map<string, Promise<HttpTypes.StoreProduct[]>>; ofertas: Map<string, Promise<StoreOffer[]>> }

// Dentro de una llamada, la misma palabra y el mismo producto se piden una sola vez
const buscar = (memo: Memo, query: string, countryCode: string) => {
  if (!memo.busquedas.has(query))
    memo.busquedas.set(query, searchProducts({ query, countryCode, limit: 20 }).then((r) => r.products).catch(() => []))
  return memo.busquedas.get(query)!
}
const ofertasDe = (memo: Memo, productId: string, countryCode: string) => {
  if (!memo.ofertas.has(productId))
    memo.ofertas.set(
      productId,
      listOffers({ productId, countryCode })
        .then(({ offers }) => rankOffers(offers as StoreOffer[]).filter(sePuedeComprar))
        .catch(() => [])
    )
  return memo.ofertas.get(productId)!
}

type Opcion = { o: StoreOffer; titulo: string; handle: string; foto: string | null; ficha: FichaHerraje | null }

// Fase C1: las ofertas que su taller marcó con ficha de herraje (GET /store/herrajes-diseno)
type FichaPublica = FichaHerraje & { offer_id: string; product_id: string }
async function fichasPublicas(): Promise<FichaPublica[]> {
  try {
    const r = await fetch(`${MEDUSA_BACKEND_URL}/store/herrajes-diseno`, {
      headers: { "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string },
      next: { revalidate: 120 },
    })
    if (!r.ok) return []
    const j = (await r.json()) as { fichas?: FichaPublica[] }
    return Array.isArray(j.fichas) ? j.fichas : []
  } catch {
    return []
  }
}

/** Las ofertas con ficha que sirven para el renglón, se pueden comprar y cuyo producto
 *  sí parece ese herraje (la ficha la pone el taller: no basta por sí sola). */
async function porFicha(memo: Memo, fichas: FichaPublica[], compra: CompraDiseno, countryCode: string): Promise<Opcion[]> {
  const b = busquedaDeCompra(compra.nombre)!
  const porProducto = new Map<string, FichaPublica[]>()
  for (const f of fichas.filter((f) => fichaSirve(compra.nombre, f))) porProducto.set(f.product_id, [...(porProducto.get(f.product_id) || []), f])
  const listas = await Promise.all(
    [...porProducto.entries()].slice(0, 24).map(async ([productId, fs]) =>
      (await ofertasDe(memo, productId, countryCode)).flatMap((o) => {
        const ficha = fs.find((f) => f.offer_id === o.id)
        const p = (o as { product?: { title?: string; handle?: string; thumbnail?: string | null; metadata?: Record<string, unknown> | null } }).product
        if (!ficha || !p?.handle || noSeAgregaDirecto(p.metadata) || !coincide(p.title || "", b.claves.slice(0, 1), b.excluye)) return []
        // la medida de la ficha a la vista (el título de la oferta no trae la presentación)
        const titulo = ficha.medida && !new RegExp(`\\b${ficha.medida}\\b`).test(p.title || "") ? `${p.title} · ${ficha.medida} mm` : p.title || ""
        return [{ o, titulo, handle: p.handle, foto: p.thumbnail || null, ficha }]
      })
    )
  )
  return listas.flat()
}

/** Las ofertas cuyo título (con el de su variante) trae las palabras clave. */
async function porTitulo(memo: Memo, compra: CompraDiseno, countryCode: string): Promise<Opcion[]> {
  const b = busquedaDeCompra(compra.nombre)!
  const listas = await Promise.all(b.q.map((q) => buscar(memo, q, countryCode)))
  const vistos = new Set<string>()
  const productos = listas.flat().filter((p) => !vistos.has(p.id) && !!vistos.add(p.id))
  // Primero se filtra por el título del producto (la palabra principal y las
  // excluidas); la medida puede venir en la variante y se revisa con la oferta.
  const candidatos = productos
    .filter((p) => p.handle && !noSeAgregaDirecto(p.metadata) && coincide(p.title || "", b.claves.slice(0, 1), b.excluye))
    .slice(0, 6)
  const opciones = await Promise.all(
    candidatos.map(async (p) =>
      (await ofertasDe(memo, p.id, countryCode))
        .map((o) => {
          const variante = (p.variants || []).find((v) => v.id === o.variant_id)
          const titulo = [p.title, variante?.title && variante.title !== "Default variant" ? variante.title : ""].filter(Boolean).join(" · ")
          return { o, titulo, handle: p.handle || "", foto: p.thumbnail || null, ficha: null }
        })
        .filter((x) => coincide(x.titulo, b.claves, b.excluye))
    )
  )
  return opciones.flat()
}

async function mejorProducto(memo: Memo, fichas: FichaPublica[], compra: CompraDiseno, countryCode: string): Promise<CompraEnTienda | null> {
  const b = busquedaDeCompra(compra.nombre)
  if (!b) return null
  // Con ficha y por título compiten juntos; la ficha (tipo y medida exactos) suma más que
  // adivinar la medida por el título, pero no deja fuera a los demás.
  const [conFicha, deTitulo] = await Promise.all([porFicha(memo, fichas, compra, countryCode), porTitulo(memo, compra, countryCode)])
  const ya = new Set(conFicha.map((x) => x.o.id))
  const opciones = [...conFicha, ...deTitulo.filter((x) => !ya.has(x.o.id))]
  const elegibles = opciones
    .map((x) => {
      const pedido = cantidadAPedir(compra, x.titulo, x.ficha)
      return { ...x, ...pedido, puntos: x.ficha ? 2 : puntaje(x.titulo, b.prefiere), costo: pedido.cantidad * (getOfferAmount(x.o) as number) }
    })
    .filter((x) => x.cantidad > 0)
  if (!elegibles.length) return null
  elegibles.sort((a, z) => z.puntos - a.puntos || a.costo - z.costo)
  const g = elegibles[0]
  return {
    nombre: compra.nombre,
    cantidadDiseno: compra.cantidad,
    cantidad: g.cantidad,
    paquete: g.paquete,
    ofertaId: g.o.id,
    precio: getOfferAmount(g.o) as number,
    titulo: g.titulo,
    handle: g.handle,
    foto: g.foto,
    conFicha: !!g.ficha,
  }
}

/** Para cada renglón de la lista (juntos los del mismo nombre): el producto de la tienda que lo cubre, o null si no hay. */
export async function buscarComprasEnTienda(compras: CompraDiseno[], countryCode: string): Promise<RenglonTienda[]> {
  const lista = agruparCompras(Array.isArray(compras) ? compras : [])
  const pais = typeof countryCode === "string" && /^[a-z]{2}$/i.test(countryCode) ? countryCode.toLowerCase() : "mx"
  const memo: Memo = { busquedas: new Map(), ofertas: new Map() }
  const fichas = lista.length ? await fichasPublicas() : []
  return Promise.all(
    lista.map(async (c) => ({ nombre: c.nombre, cantidadDiseno: c.cantidad, producto: await mejorProducto(memo, fichas, c, pais).catch(() => null) }))
  )
}
