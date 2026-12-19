// Biblioteca de accesorios: objetos del cuarto que NO se fabrican (refri, mesa, silla, isla suelta,
// lámpara…). Sirven para ver el diseño amueblado y para respetar sus medidas; no llevan tableros
// ni precio. Cada uno se dibuja en el 3D con una forma sencilla y se le puede cambiar medida y color.

import type { ModeloCocina } from "./bibliotecaCocina"

export type CategoriaAcc = "Electrodomésticos" | "Mesas y sillas" | "Sala" | "Iluminación"
export const CATEGORIAS_ACC: CategoriaAcc[] = ["Electrodomésticos", "Mesas y sillas", "Sala", "Iluminación"]

export type Accesorio = {
  id: string
  nombre: string
  categoria: CategoriaAcc
  /** forma con la que se dibuja en el 3D */
  dibujo: "refri" | "lavadora" | "mesa" | "silla" | "sillon" | "isla" | "lampara"
  medidas: { ancho: number; alto: number; fondo: number } // mm
  /** color de inicio (hex) */
  color: string
}

export const ACCESORIOS: Accesorio[] = [
  { id: "acc-refri", nombre: "Refrigerador 2 puertas", categoria: "Electrodomésticos", dibujo: "refri", medidas: { ancho: 700, alto: 1750, fondo: 700 }, color: "#C9CED4" },
  { id: "acc-refri-lateral", nombre: "Refrigerador lado a lado", categoria: "Electrodomésticos", dibujo: "refri", medidas: { ancho: 910, alto: 1780, fondo: 750 }, color: "#C9CED4" },
  { id: "acc-lavadora", nombre: "Lavadora / secadora", categoria: "Electrodomésticos", dibujo: "lavadora", medidas: { ancho: 600, alto: 850, fondo: 600 }, color: "#F2F2F0" },
  { id: "acc-mesa-comedor", nombre: "Mesa de comedor", categoria: "Mesas y sillas", dibujo: "mesa", medidas: { ancho: 1600, alto: 760, fondo: 900 }, color: "#8B6B4A" },
  { id: "acc-mesa-chica", nombre: "Mesa chica", categoria: "Mesas y sillas", dibujo: "mesa", medidas: { ancho: 800, alto: 740, fondo: 800 }, color: "#8B6B4A" },
  { id: "acc-silla", nombre: "Silla", categoria: "Mesas y sillas", dibujo: "silla", medidas: { ancho: 450, alto: 900, fondo: 450 }, color: "#26292D" },
  { id: "acc-banco", nombre: "Banco alto", categoria: "Mesas y sillas", dibujo: "silla", medidas: { ancho: 380, alto: 750, fondo: 380 }, color: "#26292D" },
  { id: "acc-isla", nombre: "Isla suelta con barra", categoria: "Mesas y sillas", dibujo: "isla", medidas: { ancho: 1400, alto: 900, fondo: 700 }, color: "#B5A58E" },
  { id: "acc-sillon", nombre: "Sillón", categoria: "Sala", dibujo: "sillon", medidas: { ancho: 900, alto: 850, fondo: 850 }, color: "#4F6D8F" },
  { id: "acc-sofa", nombre: "Sofá de 3 plazas", categoria: "Sala", dibujo: "sillon", medidas: { ancho: 2000, alto: 850, fondo: 900 }, color: "#4F6D8F" },
  { id: "acc-lampara-pie", nombre: "Lámpara de pie", categoria: "Iluminación", dibujo: "lampara", medidas: { ancho: 350, alto: 1600, fondo: 350 }, color: "#F2F2F0" },
]

/** Colores para elegir (los mismos para todos los accesorios). */
export const COLORES_ACC: { id: string; nombre: string; hex: string }[] = [
  { id: "blanco", nombre: "Blanco", hex: "#F2F2F0" },
  { id: "gris", nombre: "Gris", hex: "#9AA0A8" },
  { id: "acero", nombre: "Acero", hex: "#C9CED4" },
  { id: "negro", nombre: "Negro", hex: "#26292D" },
  { id: "madera", nombre: "Madera", hex: "#8B6B4A" },
  { id: "arena", nombre: "Arena", hex: "#B5A58E" },
  { id: "azul", nombre: "Azul", hex: "#4F6D8F" },
  { id: "verde", nombre: "Verde", hex: "#5F7F63" },
  { id: "rojo", nombre: "Rojo", hex: "#A8463C" },
]

const MODELOS = new Map<string, ModeloCocina>(
  ACCESORIOS.map((a) => [a.id, { id: a.id, nombre: a.nombre, grupo: "Accesorios", base: "bajo", medidas: a.medidas, receta: {} } as unknown as ModeloCocina]),
)
const POR_ID = new Map(ACCESORIOS.map((a) => [a.id, a]))

export const esAccesorio = (id: string) => POR_ID.has(id)
export const accesorioDe = (id: string) => POR_ID.get(id)
export const modeloAccesorio = (id: string) => MODELOS.get(id)

export type TamanoAcc = "chico" | "mediano" | "grande"
/** Tamaño por el lado más largo: chico < 600, mediano < 1200, grande el resto. */
export const tamanoDe = (a: Pick<Accesorio, "medidas">): TamanoAcc => {
  const m = Math.max(a.medidas.ancho, a.medidas.alto, a.medidas.fondo)
  return m < 900 ? "chico" : m < 1700 ? "mediano" : "grande"
}

/** Color más cercano (por nombre del catálogo) al hex de inicio. */
export const colorDe = (a: Accesorio) => COLORES_ACC.find((c) => c.hex.toLowerCase() === a.color.toLowerCase())?.id

export type FiltroAcc = { texto: string; categoria: CategoriaAcc | ""; tamano: TamanoAcc | ""; color: string }
export const FILTRO_ACC_VACIO: FiltroAcc = { texto: "", categoria: "", tamano: "", color: "" }

const sinAcentos = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
/** Accesorios que cumplen todos los filtros puestos. */
export function filtrarAccesorios(f: FiltroAcc, lista: Accesorio[] = ACCESORIOS): Accesorio[] {
  const q = sinAcentos(f.texto.trim())
  return lista.filter(
    (a) =>
      (!q || sinAcentos(`${a.nombre} ${a.categoria}`).includes(q)) &&
      (!f.categoria || a.categoria === f.categoria) &&
      (!f.tamano || tamanoDe(a) === f.tamano) &&
      (!f.color || colorDe(a) === f.color),
  )
}

/** Hex válido (#rrggbb) o undefined: el color viene de un diseño guardado. */
export const hexValido = (s: unknown): string | undefined => (typeof s === "string" && /^#[0-9a-fA-F]{6}$/.test(s) ? s : undefined)

// ---- accesorios de proveedores: su ficha dibuja uno de los accesorios de arriba con sus medidas ----

/** Qué accesorio base se usa para cada forma de la ficha del proveedor. */
export const BASE_DE_DIBUJO: Record<Accesorio["dibujo"], string> = {
  refri: "acc-refri",
  lavadora: "acc-lavadora",
  mesa: "acc-mesa-chica",
  silla: "acc-silla",
  sillon: "acc-sillon",
  isla: "acc-isla",
  lampara: "acc-lampara-pie",
}

/** Producto de un proveedor con su ficha de accesorio y su precio de hoy. */
export type AccesorioProveedor = {
  ofertaId: string
  productoId: string
  titulo: string
  handle: string
  foto: string | null
  marca?: string
  dibujo: Accesorio["dibujo"]
  ancho: number
  alto: number
  fondo: number
  color?: string
  precio: number
}

/** Producto de proveedor que se pone en el diseño: lo mínimo para mostrarlo y comprarlo. */
export type OfertaItem = { id: string; titulo: string; handle: string; marca?: string }

const texto = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, max) : "")
/** Los mismos rangos que el editor del diseñador y que la ficha del proveedor. */
export const LIMITES_MEDIDA = { ancho: [150, 3000], alto: [200, 2600], fondo: [150, 900] } as const
const medidaOk = (v: unknown, eje: keyof typeof LIMITES_MEDIDA) => (typeof v === "number" && Number.isFinite(v) && v >= LIMITES_MEDIDA[eje][0] && v <= LIMITES_MEDIDA[eje][1] ? Math.round(v) : null)

/** Lee una ficha pública del servidor (sin precio: lo pone la oferta); null si no sirve. */
export function leerAccesorioProveedor(c: unknown): Omit<AccesorioProveedor, "precio"> | null {
  if (!c || typeof c !== "object") return null
  const x = c as Record<string, unknown>
  const dibujo = ACCESORIOS.find((a) => a.dibujo === x.dibujo)?.dibujo
  const ancho = medidaOk(x.ancho, "ancho"), alto = medidaOk(x.alto, "alto"), fondo = medidaOk(x.fondo, "fondo")
  const ofertaId = texto(x.offer_id, 60), productoId = texto(x.product_id, 60), handle = texto(x.handle, 200), titulo = texto(x.titulo, 120)
  if (!dibujo || ancho === null || alto === null || fondo === null || !/^offer_\w+$/.test(ofertaId) || !/^[\w-]+$/.test(handle) || !productoId || !titulo) return null
  const marca = texto(x.marca, 40)
  return {
    ofertaId, productoId, titulo, handle, dibujo, ancho, alto, fondo,
    foto: typeof x.foto === "string" && /^https?:\/\//.test(x.foto) ? x.foto : null,
    ...(marca ? { marca } : {}),
    ...(hexValido(x.color) ? { color: hexValido(x.color) } : {}),
  }
}

/** Lee la oferta guardada en un mueble de un diseño; undefined si no es válida. */
export function leerOfertaItem(c: unknown): OfertaItem | undefined {
  if (!c || typeof c !== "object") return undefined
  const x = c as Record<string, unknown>
  const id = texto(x.id, 60), handle = texto(x.handle, 200), titulo = texto(x.titulo, 120), marca = texto(x.marca, 40)
  return /^offer_\w+$/.test(id) && /^[\w-]+$/.test(handle) && titulo ? { id, handle, titulo, ...(marca ? { marca } : {}) } : undefined
}

export type FiltroProveedor = { marca: string; precioMax: number | null }
/** Productos de proveedores que cumplen los filtros comunes (texto, categoría, tamaño, color) y los de marca y precio. */
export function filtrarProveedores(lista: AccesorioProveedor[], f: FiltroAcc, p: FiltroProveedor): AccesorioProveedor[] {
  const q = sinAcentos(f.texto.trim())
  return lista.filter((a) => {
    const base = ACCESORIOS.find((b) => b.id === BASE_DE_DIBUJO[a.dibujo])!
    const ficha = { ...base, medidas: { ancho: a.ancho, alto: a.alto, fondo: a.fondo }, color: a.color || base.color }
    return (
      (!q || sinAcentos(`${a.titulo} ${a.marca || ""} ${base.categoria}`).includes(q)) &&
      (!f.categoria || base.categoria === f.categoria) &&
      (!f.tamano || tamanoDe(ficha) === f.tamano) &&
      (!f.color || colorDe(ficha) === f.color) &&
      (!p.marca || a.marca === p.marca) &&
      (p.precioMax === null || a.precio <= p.precioMax)
    )
  })
}
