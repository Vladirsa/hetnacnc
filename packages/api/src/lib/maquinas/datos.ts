// Datos del catálogo de maquinaria: lee los modelos (productos en las categorías
// maquinas-*) con su ficha y las ofertas de cada vendedor (ofertas de Mercur), y arma
// filtros y comparaciones. Definición de campos en ./catalogo.
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createProductCategoriesWorkflow } from "@medusajs/medusa/core-flows"

import {
  CAMPOS_OFERTA, CATEGORIAS, HANDLE_RAIZ, camposDe, categoriaPorSlug, handleCategoria, slugDeHandle,
  type Campo, type Categoria, type FichaMaquina,
} from "./catalogo"

export type OfertaMaquina = {
  id: string
  variant_id: string
  vendedor: { id: string; nombre: string; handle: string | null }
  precio: number | null // MXN
  datos: FichaMaquina // CAMPOS_OFERTA
  dias_entrega: number | null
}

export type Maquina = {
  id: string
  handle: string
  titulo: string
  descripcion: string
  categoria: string
  ficha: FichaMaquina
  etiquetas: string[]
  fabricado_mexico: boolean
  imagenes: string[]
  thumbnail: string | null
  ofertas: OfertaMaquina[]
  precio: number | null // el más bajo
  creado: string
}

// ── Categorías de Medusa (una raíz "Maquinaria CNC" y una por tipo) ──────────────
let categoriasListas = false
export async function asegurarCategoriasMaquinas(container: any) {
  if (categoriasListas) return
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const handles = [HANDLE_RAIZ, ...CATEGORIAS.map((c) => handleCategoria(c.slug))]
  const { data } = await query.graph({ entity: "product_category", fields: ["id", "handle"], filters: { handle: handles } as any })
  const por = new Map((data as any[]).map((c) => [c.handle, c.id]))
  let raiz = por.get(HANDLE_RAIZ)
  if (!raiz) {
    const { result } = await createProductCategoriesWorkflow(container).run({
      input: { product_categories: [{ name: "Maquinaria CNC", handle: HANDLE_RAIZ, is_active: true, is_internal: false, description: "Láser, router, plasma, impresoras 3D, refacciones y accesorios de distribuidores y fabricantes de México." }] },
    })
    raiz = result[0].id
  }
  const faltan = CATEGORIAS.filter((c) => !por.get(handleCategoria(c.slug)))
  if (faltan.length) {
    await createProductCategoriesWorkflow(container).run({
      input: {
        product_categories: faltan.map((c) => ({
          name: c.nombre, handle: handleCategoria(c.slug), description: c.descripcion,
          is_active: true, is_internal: false, parent_category_id: raiz, rank: CATEGORIAS.indexOf(c),
        })),
      },
    })
  }
  categoriasListas = true
}

// ── Lectura (se guarda 60 s: el catálogo cambia poco y se lee en cada página) ─────
let cache: { t: number; maquinas: Maquina[] } | null = null
export const limpiarCacheMaquinas = () => { cache = null }

const sinAcentos = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
const numero = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : null)

export async function cargarMaquinas(scope: any): Promise<Maquina[]> {
  if (cache && Date.now() - cache.t < 60_000) return cache.maquinas
  const query = scope.resolve(ContainerRegistrationKeys.QUERY)
  const handles = CATEGORIAS.map((c) => handleCategoria(c.slug))
  const { data: cats } = await query.graph({ entity: "product_category", fields: ["id", "handle"], filters: { handle: handles } as any })
  const idsCat = (cats as any[]).map((c) => c.id)
  if (!idsCat.length) { cache = { t: Date.now(), maquinas: [] }; return [] }
  const { data: productos } = await query.graph({
    entity: "product",
    fields: ["id", "title", "handle", "description", "thumbnail", "metadata", "created_at", "images.url", "categories.handle", "variants.id"],
    filters: { status: "published", categories: { id: idsCat } } as any,
  })
  const prods = (productos as any[]).filter((p) => p.metadata?.maquina?.ficha)
  const ids = prods.map((p) => p.id)
  const ofertasPor: Record<string, OfertaMaquina[]> = {}
  if (ids.length) {
    const { data: ofertas } = await query.graph({
      entity: "offer",
      fields: ["id", "product_id", "variant_id", "leadtime_to_ship", "metadata", "seller.id", "seller.name", "seller.handle", "seller.status", "prices.amount", "prices.currency_code", "prices.min_quantity"],
      filters: { product_id: ids } as any,
    })
    for (const o of ofertas as any[]) {
      if (o.seller && o.seller.status && !["open", "active", "approved"].includes(String(o.seller.status))) continue
      const mxn = (o.prices || []).filter((x: any) => String(x?.currency_code || "").toLowerCase() === "mxn" && !(Number(x?.min_quantity) > 1))
      const precio = mxn.length ? Math.min(...mxn.map((x: any) => Number(x.amount) || 0)) : null
      const datos: FichaMaquina = (o.metadata?.maquina as FichaMaquina) || {}
      ;(ofertasPor[o.product_id] ||= []).push({
        id: o.id, variant_id: o.variant_id,
        vendedor: { id: o.seller?.id || "", nombre: o.seller?.name || "Vendedor", handle: o.seller?.handle || null },
        precio: precio && precio > 0 ? precio : null, datos,
        dias_entrega: numero(datos.dias_entrega) ?? numero(o.leadtime_to_ship),
      })
    }
  }
  const maquinas: Maquina[] = prods.map((p) => {
    const m = p.metadata.maquina
    const categoria = String(m.categoria || slugDeHandle((p.categories || []).map((c: any) => c.handle).find((h: string) => slugDeHandle(h))) || "")
    const ofertas = (ofertasPor[p.id] || []).sort((a, b) => (a.precio ?? Infinity) - (b.precio ?? Infinity))
    const precios = ofertas.map((o) => o.precio).filter((x): x is number => x != null)
    const etiquetas: string[] = Array.isArray(m.etiquetas) ? m.etiquetas.map(String) : []
    const fabricado = m.fabricado_mexico_verificado === true
    return {
      id: p.id, handle: p.handle, titulo: p.title, descripcion: p.description || "", categoria,
      ficha: m.ficha || {}, etiquetas: fabricado ? ["Fabricado en México", ...etiquetas] : etiquetas, fabricado_mexico: fabricado,
      imagenes: (p.images || []).map((i: any) => i.url).filter(Boolean), thumbnail: p.thumbnail || null,
      ofertas, precio: precios.length ? Math.min(...precios) : null, creado: new Date(p.created_at).toISOString(),
    }
  }).filter((x) => categoriaPorSlug(x.categoria) && x.ofertas.length > 0)
  cache = { t: Date.now(), maquinas }
  return maquinas
}

// ── Filtros por facetas ───────────────────────────────────────────────────────────
export type Faceta =
  | { clave: string; nombre: string; tipo: "valores"; valores: { valor: string; total: number }[] }
  | { clave: string; nombre: string; tipo: "rango"; unidad?: string; min: number; max: number }

/** Valor de un campo para filtrar: de la ficha o, si es de la oferta, de cualquiera de sus ofertas. */
const valoresDe = (m: Maquina, c: Campo): unknown[] => {
  if (CAMPOS_OFERTA.some((o) => o.clave === c.clave)) return m.ofertas.map((o) => o.datos[c.clave]).filter((v) => v != null)
  const v = m.ficha[c.clave]
  return v == null ? [] : Array.isArray(v) ? v : [v]
}
const comoTexto = (c: Campo, v: unknown) => (c.tipo === "si_no" ? (v ? "Sí" : "No") : String(v))

export function camposFiltro(cat: Categoria): Campo[] {
  return [...camposDe(cat), ...CAMPOS_OFERTA].filter((c) => c.filtro)
}

export function facetas(maquinas: Maquina[], cat: Categoria): Faceta[] {
  const out: Faceta[] = []
  const precios = maquinas.map((m) => m.precio).filter((x): x is number => x != null)
  if (precios.length) out.push({ clave: "precio", nombre: "Precio", tipo: "rango", unidad: "MXN", min: Math.min(...precios), max: Math.max(...precios) })
  for (const c of camposFiltro(cat)) {
    if (c.tipo === "numero") {
      const nums = maquinas.flatMap((m) => valoresDe(m, c).map(Number)).filter(Number.isFinite)
      if (nums.length >= 2 && Math.min(...nums) !== Math.max(...nums)) out.push({ clave: c.clave, nombre: c.nombre, tipo: "rango", unidad: c.unidad, min: Math.min(...nums), max: Math.max(...nums) })
    } else {
      const cuenta = new Map<string, number>()
      for (const m of maquinas) for (const v of new Set(valoresDe(m, c).map((x) => comoTexto(c, x)))) cuenta.set(v, (cuenta.get(v) || 0) + 1)
      if (cuenta.size >= 1) out.push({ clave: c.clave, nombre: c.nombre, tipo: "valores", valores: [...cuenta.entries()].map(([valor, total]) => ({ valor, total })).sort((a, b) => b.total - a.total) })
    }
  }
  return out
}

/**
 * Aplica los filtros de la dirección: ?marca=Stanser|Otra&min_potencia_w=80&max_precio=90000
 * &q=texto&orden=precio|precio_desc|reciente. Valores de un campo se juntan con OR; campos con AND.
 */
export function filtrar(maquinas: Maquina[], cat: Categoria, q: Record<string, unknown>) {
  const campos = camposFiltro(cat)
  let r = maquinas.filter((m) => m.categoria === cat.slug)
  const texto = String(q.q || "").trim().toLowerCase()
  if (texto) r = r.filter((m) => `${m.titulo} ${m.ficha.marca || ""} ${m.ficha.modelo || ""}`.toLowerCase().includes(texto))
  const rango = (clave: string, val: (m: Maquina) => number[]) => {
    const min = Number(q[`min_${clave}`]), max = Number(q[`max_${clave}`])
    if (Number.isFinite(min) && q[`min_${clave}`] !== undefined && q[`min_${clave}`] !== "") r = r.filter((m) => val(m).some((x) => x >= min))
    if (Number.isFinite(max) && q[`max_${clave}`] !== undefined && q[`max_${clave}`] !== "") r = r.filter((m) => val(m).some((x) => x <= max))
  }
  rango("precio", (m) => (m.precio != null ? [m.precio] : []))
  for (const c of campos) {
    if (c.tipo === "numero") { rango(c.clave, (m) => valoresDe(m, c).map(Number).filter(Number.isFinite)); continue }
    const v = q[c.clave]
    if (v === undefined || v === "") continue
    // Varios valores van separados con "|" (algunas opciones llevan coma: "Mediano (1212, 1325)")
    const quiere = new Set((Array.isArray(v) ? v : String(v).split("|")).map((x) => String(x).trim()).filter(Boolean))
    if (quiere.size) r = r.filter((m) => valoresDe(m, c).some((x) => quiere.has(comoTexto(c, x))))
  }
  const etiqueta = String(q.etiqueta || "").trim()
  if (etiqueta) r = r.filter((m) => m.etiquetas.includes(etiqueta))
  // Ciudad: ?en=monterrey|nuevo leon (alias de la ciudad); una oferta que se envía desde ahí
  const en = String(q.en || "").split("|").map((x) => sinAcentos(x).trim()).filter(Boolean)
  if (en.length) r = r.filter((m) => m.ofertas.some((o) => { const c = sinAcentos(String(o.datos.ciudad_envio || "")); return en.some((a) => c.includes(a)) }))
  const orden = String(q.orden || "")
  if (orden === "precio") r.sort((a, b) => (a.precio ?? Infinity) - (b.precio ?? Infinity))
  else if (orden === "precio_desc") r.sort((a, b) => (b.precio ?? -1) - (a.precio ?? -1))
  else r.sort((a, b) => b.creado.localeCompare(a.creado))
  return r
}

/** Resumen para tarjetas y listados (sin todas las ofertas). */
export const resumen = (m: Maquina) => ({
  id: m.id, handle: m.handle, titulo: m.titulo, categoria: m.categoria, ficha: m.ficha, etiquetas: m.etiquetas,
  fabricado_mexico: m.fabricado_mexico, thumbnail: m.thumbnail || m.imagenes[0] || null, precio: m.precio,
  vendedores: m.ofertas.length, entrega_min: Math.min(...m.ofertas.map((o) => o.dias_entrega ?? Infinity)),
  ciudades: [...new Set(m.ofertas.map((o) => String(o.datos.ciudad_envio || "")).filter(Boolean))],
})
