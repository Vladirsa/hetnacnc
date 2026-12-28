// «Mis materiales»: los tableros que usa el taller, con su precio por medida de hoja.
// Sin pantalla ni red (lo usan components/hetna/cam/muebles/useMisMateriales.ts y MisMateriales.tsx).
//
// Los precios viven en el mapa de siempre («hetna-precios», que viaja a la cuenta); aquí sólo se
// decide con qué clave se guarda cada cosa (ver lib/generador/presupuestoMueble.ts):
//   melamina-blanca|16             la hoja de 1.22 × 2.44
//   melamina-blanca|16|2440x1830   la misma melamina en otra medida de hoja
//   c:melamina-blanca              su canto, por metro
//   t:melamina-blanca|16           está en la lista del taller aunque todavía no tenga precio
//   hoja:melamina-blanca|16        su hoja de compra: la medida con la que se cuentan sus hojas y se cobra
//
// Los tableros que no trae el programa («propios») se guardan aparte con su nombre, grosor medido,
// veta y color («hetna-mis-materiales» en el navegador y la columna `materiales` de la cuenta).
import { HOJAS_TABLERO } from "@/lib/generador/acomodoHojas"
import { MATERIALES, type Material, esIdPropio, materialDe } from "@/lib/generador/componentes"
import { HOJAS_DE_TABLERO, HOJA_BASE, claveCanto, claveHoja, claveHojaEnUso, hojaEnUso, medidaHoja, precioInicialHoja } from "@/lib/generador/presupuestoMueble"

export const TIPOS_TABLERO = [
  { id: "melamina", nombre: "Melamina", canto: true },
  { id: "mdf", nombre: "MDF", canto: false },
  { id: "triplay", nombre: "Triplay", canto: false },
  { id: "madera", nombre: "Madera", canto: false },
  { id: "otro", nombre: "Otro", canto: false },
] as const
export type TipoTablero = (typeof TIPOS_TABLERO)[number]["id"]
export type TableroPropio = { nombre: string; tipo: TipoTablero; grosor: number; veta: boolean; canto: boolean; color: string; creado?: string }
/** id («propio-…») → tablero */
export type Propios = Record<string, TableroPropio>

/** Igual que MAX_MATERIALES en packages/api/src/lib/taller-muebles.ts. */
export const MAX_PROPIOS = 60
export const LLAVE_PROPIOS = "hetna-mis-materiales"
/** Los grosores con los que hoy se arma un mueble (GROSORES_NOMINALES de estudio.ts) y cuánto puede apartarse el medido. */
const NOMINALES_MUEBLE = [15, 16, 18]
const TOLERANCIA = 1.5
/** Los del cuarto completo (GROSORES_PROYECTO de docEstudio.ts). */
const NOMINALES_PROYECTO = [12, 15, 16, 18, 19, 25]
export const GROSOR_PROPIO = { min: NOMINALES_MUEBLE[0] - TOLERANCIA, max: NOMINALES_MUEBLE[NOMINALES_MUEBLE.length - 1] + TOLERANCIA }

const cercano = (lista: number[], g: number) => lista.reduce((a, b) => (Math.abs(b - g) < Math.abs(a - g) ? b : a))
const decimas = (n: number) => Math.round(n * 10) / 10
const COLOR = /^#[0-9a-fA-F]{6}$/

/** Un tablero propio bien escrito, o null. El grosor queda en décimas y dentro de lo que el programa arma. */
export function propioValido(x: unknown): TableroPropio | null {
  if (!x || typeof x !== "object" || Array.isArray(x)) return null
  const t = x as Record<string, unknown>
  const nombre = typeof t.nombre === "string" ? t.nombre.trim().replace(/\s+/g, " ").slice(0, 60) : ""
  const grosor = typeof t.grosor === "number" && Number.isFinite(t.grosor) ? decimas(t.grosor) : NaN
  const tipo = TIPOS_TABLERO.find((y) => y.id === t.tipo)
  if (!nombre || !tipo || !(grosor >= GROSOR_PROPIO.min && grosor <= GROSOR_PROPIO.max) || typeof t.color !== "string" || !COLOR.test(t.color)) return null
  return {
    nombre,
    tipo: tipo.id,
    grosor,
    veta: t.veta === true,
    canto: typeof t.canto === "boolean" ? t.canto : tipo.canto,
    color: t.color.toUpperCase(),
    ...(typeof t.creado === "string" && /^\d{4}-\d{2}-\d{2}$/.test(t.creado) ? { creado: t.creado } : {}),
  }
}

export function propiosValidos(x: unknown): Propios {
  if (!x || typeof x !== "object" || Array.isArray(x)) return {}
  const r: Propios = {}
  for (const [id, v] of Object.entries(x)) {
    const t = esIdPropio(id) ? propioValido(v) : null
    if (t && Object.keys(r).length < MAX_PROPIOS) r[id] = t
  }
  return r
}

export const idPropioNuevo = (azar: () => number = Math.random): string => `propio-${Math.floor(azar() * 36 ** 8).toString(36).padStart(8, "0")}`

/** El tablero como lo entiende el motor (3D, acomodo, etiquetas, costo). El cuarto completo se dibuja con el grosor nominal más cercano. */
export const aMaterial = (id: string, t: TableroPropio): Material => ({ id, nombre: t.nombre, color: t.color, veta: t.veta, grosores: [cercano(NOMINALES_PROYECTO, t.grosor)], canto: t.canto, grosorReal: t.grosor, ...(t.tipo === "melamina" ? { melamina: true } : {}) })
export const aMateriales = (p: Propios): Material[] => Object.entries(p).map(([id, t]) => aMaterial(id, t))

/** Cómo queda «Un mueble» al escoger un tablero propio: el nominal más cercano y, si no es cerrado, el medido. */
export function grosorEnMueble(real: number): { grosor: number; grosorReal: number | undefined } {
  const grosor = cercano(NOMINALES_MUEBLE, real)
  return { grosor, grosorReal: decimas(real) === grosor ? undefined : decimas(real) }
}

/** La clave de precio de un tablero: material y grosor (el medido, si es propio). */
export const baseDe = (material: string, grosor: number) => `${material}|${decimas(grosor)}`
export const claveEnLista = (base: string) => `t:${base}`

export type FamiliaTablero = "melamina" | "mdf" | "triplay" | "otros"
export const FAMILIAS: { id: FamiliaTablero | "todos"; nombre: string }[] = [
  { id: "todos", nombre: "Todos" },
  { id: "melamina", nombre: "Melamina" },
  { id: "mdf", nombre: "MDF" },
  { id: "triplay", nombre: "Triplay" },
  { id: "otros", nombre: "Otros" },
]
function familiaDe(material: string, propio?: TableroPropio): FamiliaTablero {
  if (propio) return propio.tipo === "melamina" || propio.tipo === "mdf" || propio.tipo === "triplay" ? propio.tipo : "otros"
  if (material.startsWith("melamina")) return "melamina"
  if (material.startsWith("mdf") || material === "hdf") return "mdf"
  return material.startsWith("triplay") ? "triplay" : "otros"
}

const numero = (x: unknown) => {
  const n = typeof x === "number" ? x : parseFloat(String(x ?? "").replace(/[$,\s]/g, ""))
  return Number.isFinite(n) && n > 0 ? n : 0
}
/** Lo que se escribió en una casilla de precio, como se guarda: sólo el número ("1,310.50" → "1310.50"). */
export const precioEscrito = (texto: string) => texto.replace(/[^\d.,]/g, "").replace(/,(?=\d{3})/g, "").replace(",", ".").slice(0, 12)

/** Una clave del mapa de precios que habla de un tablero (o de su marca «está en mi lista»). */
function leerClave(k: string): { base: string; material: string; grosor: number; hoja: string } | null {
  const [material, g, hoja, sobra] = (k.startsWith("t:") ? k.slice(2) : k).split("|")
  const grosor = Number(g)
  if (sobra !== undefined || !material || !g || !Number.isFinite(grosor) || grosor <= 0) return null
  if (!esIdPropio(material) && !MATERIALES.some((m) => m.id === material)) return null
  if (hoja !== undefined && (k.startsWith("t:") || hoja === HOJA_BASE || !HOJAS_TABLERO.some((h) => h.id === hoja))) return null
  return { base: `${material}|${g}`, material, grosor, hoja: hoja ?? HOJA_BASE }
}

export type HojaTablero = {
  hoja: string
  /** "1.22 × 2.44 m" */
  medida: string
  clave: string
  /** tuyo: lo puso el taller · referencia: el de inicio del programa, sin confirmar · falta: no se suma al costo */
  origen: "tuyo" | "referencia" | "falta"
  precio: number
  /** es la hoja de compra del tablero: con ésta se cuentan sus hojas y se saca el costo */
  enUso: boolean
}
export type FilaTablero = {
  base: string
  material: string
  grosor: number
  nombre: string
  color: string
  veta: boolean
  familia: FamiliaTablero
  /** lo dio de alta el taller */
  propio: boolean
  enProyecto: boolean
  hojas: HojaTablero[]
  /** null: ese tablero no lleva canto */
  canto: { clave: string; precio: number } | null
}

/**
 * Los tableros del taller: los del proyecto abierto, los que ya tienen precio o se agregaron de la
 * lista y todos los propios. `enProyecto` son claves base (baseDe) de lo que usa el diseño abierto.
 */
export function tablerosDelTaller(o: { precios: Record<string, unknown>; propios: Propios; enProyecto?: string[] }): FilaTablero[] {
  const hojasDe = new Map<string, Set<string>>()
  const ver = (base: string, hoja?: string) => {
    if (!hojasDe.has(base)) hojasDe.set(base, new Set([HOJA_BASE]))
    if (hoja) hojasDe.get(base)!.add(hoja)
  }
  const proyecto = new Set(o.enProyecto || [])
  for (const b of proyecto) if (leerClave(b)) ver(b)
  for (const [id, t] of Object.entries(o.propios)) ver(baseDe(id, t.grosor))
  for (const k of Object.keys(o.precios)) {
    const c = leerClave(k)
    if (c) ver(c.base, c.hoja)
  }
  const filas: FilaTablero[] = []
  for (const [base, hojas] of hojasDe) {
    const { material, grosor } = leerClave(base)!
    // la hoja de compra siempre está en la tarjeta, tenga precio o no
    const enUso = hojaEnUso(o.precios, base)
    hojas.add(enUso)
    const propio = o.propios[material]
    // un tablero propio que ya se quitó (quedaron sus precios) o con otro grosor del que tiene hoy
    if (esIdPropio(material) && (!propio || baseDe(material, propio.grosor) !== base)) continue
    const mat = propio ? aMaterial(material, propio) : materialDe(material)
    filas.push({
      base,
      material,
      grosor,
      nombre: mat.nombre,
      color: mat.color,
      veta: mat.veta,
      familia: familiaDe(material, propio),
      propio: !!propio,
      enProyecto: proyecto.has(base),
      hojas: HOJAS_TABLERO.filter((h) => hojas.has(h.id)).map((h) => {
        const clave = claveHoja(base, h.id)
        const tuyo = numero(o.precios[clave])
        const inicio = !tuyo && h.id === HOJA_BASE && o.precios[clave] === undefined ? numero(precioInicialHoja(base)) : 0
        return { hoja: h.id, medida: medidaHoja(h.id), clave, origen: tuyo ? "tuyo" : inicio ? "referencia" : "falta", precio: tuyo || inicio, enUso: h.id === enUso }
      }),
      canto: mat.canto ? { clave: claveCanto(material), precio: numero(o.precios[claveCanto(material)]) } : null,
    })
  }
  const orden = (f: FilaTablero) => (f.enProyecto ? 0 : f.propio ? 1 : 2)
  return filas.sort((a, b) => orden(a) - orden(b) || a.nombre.localeCompare(b.nombre, "es") || a.grosor - b.grosor)
}

export function resumenTableros(filas: FilaTablero[]) {
  return { tableros: filas.length, referencia: filas.filter((f) => f.hojas.some((h) => h.origen === "referencia")).length, sinPrecio: filas.reduce((t, f) => t + f.hojas.filter((h) => h.origen === "falta").length, 0) }
}

/** Las medidas de hoja que todavía no tiene ese tablero (la de láser no es de tablero). */
export const hojasPorAgregar = (f: Pick<FilaTablero, "hojas">) => HOJAS_DE_TABLERO.filter((h) => !f.hojas.some((x) => x.hoja === h.id)).map((h) => ({ id: h.id, medida: medidaHoja(h.id) }))

/** Los tableros de la lista del programa que se pueden agregar: cada material con cada grosor que no esté ya. */
export function tablerosDeLista(filas: FilaTablero[]): { base: string; material: string; grosor: number; nombre: string; color: string; familia: FamiliaTablero }[] {
  const ya = new Set(filas.map((f) => f.base))
  return MATERIALES.flatMap((m) => m.grosores.map((g) => ({ base: baseDe(m.id, g), material: m.id, grosor: g, nombre: m.nombre, color: m.color, familia: familiaDe(m.id) }))).filter((t) => !ya.has(t.base))
}

// ---- cambios al mapa de precios (null quita la clave) ---------------------------------
export type CambiosPrecios = Record<string, string | null>

/** Poner o borrar un precio. Borrar el de 1.22 × 2.44 regresa al de referencia; el de otra medida deja el renglón vacío. */
export function ponerPrecioHoja(base: string, hoja: string, texto: string): CambiosPrecios {
  const v = precioEscrito(texto)
  const clave = claveHoja(base, hoja)
  if (numero(v)) return { [clave]: v }
  // sin su precio, la marca lo deja en la lista del taller
  return hoja === HOJA_BASE ? { [clave]: null, [claveEnLista(base)]: "1" } : { [clave]: "" }
}
export const agregarHoja = (base: string, hoja: string): CambiosPrecios => (hoja === HOJA_BASE ? {} : { [claveHoja(base, hoja)]: "" })
/** Quita una medida de hoja con su precio. Si era la hoja de compra, el tablero vuelve a la de 1.22 × 2.44. */
export const quitarHoja = (base: string, hoja: string, enUso = false): CambiosPrecios => (hoja === HOJA_BASE ? {} : { [claveHoja(base, hoja)]: null, ...(enUso ? { [claveHojaEnUso(base)]: null } : {}) })
/**
 * Marca la hoja de compra de un tablero: desde ahí se cuentan sus hojas y se saca el costo con esa
 * medida en todas las pantallas. Si la medida no estaba en su tarjeta, entra (sin precio todavía).
 */
export function usarHoja(precios: Record<string, unknown>, base: string, hoja: string): CambiosPrecios {
  if (hoja === HOJA_BASE) return { [claveHojaEnUso(base)]: null }
  if (!HOJAS_DE_TABLERO.some((h) => h.id === hoja)) return {}
  return { [claveHojaEnUso(base)]: hoja, ...(precios[claveHoja(base, hoja)] === undefined ? { [claveHoja(base, hoja)]: "" } : {}) }
}
export const agregarDeLista = (base: string): CambiosPrecios => ({ [claveEnLista(base)]: "1" })
export const ponerCanto = (material: string, texto: string): CambiosPrecios => ({ [claveCanto(material)]: numero(precioEscrito(texto)) ? precioEscrito(texto) : null })
/** Quita el tablero de la lista con todos sus precios. El precio del canto se queda: lo comparten los demás grosores de ese material. */
export function quitarTablero(f: Pick<FilaTablero, "base" | "hojas">): CambiosPrecios {
  return { [claveEnLista(f.base)]: null, [claveHojaEnUso(f.base)]: null, ...Object.fromEntries(f.hojas.map((h) => [h.clave, null])) }
}
/** Al corregir el grosor de un tablero propio, sus precios se mudan a la clave del grosor nuevo. */
export function mudarPrecios(precios: Record<string, unknown>, material: string, antes: number, despues: number): CambiosPrecios {
  const de = baseDe(material, antes), a = baseDe(material, despues)
  if (de === a) return {}
  const c: CambiosPrecios = {}
  for (const [k, v] of Object.entries(precios)) {
    // «t:» está en mi lista · «hoja:» su hoja de compra
    const marca = k.startsWith("t:") ? "t:" : k.startsWith("hoja:") ? "hoja:" : ""
    const limpia = k.slice(marca.length)
    if (limpia !== de && !limpia.startsWith(`${de}|`)) continue
    c[k] = null
    if (typeof v === "string") c[marca + a + limpia.slice(de.length)] = v
  }
  return c
}
export function aplicarCambios<T>(mapa: Record<string, T>, cambios: Record<string, T | null>): Record<string, T> {
  const n = { ...mapa }
  for (const [k, v] of Object.entries(cambios)) {
    if (v === null) delete n[k]
    else n[k] = v
  }
  return n
}

// ---- los propios, como viajan a la cuenta ---------------------------------------------
// Se comparan como texto (una clave, un tablero) para usar las mismas cuentas que los precios
// (lib/muebles/preciosCuenta.ts): diferencia, aplicar y juntarPrecios.
const ORDEN: (keyof TableroPropio)[] = ["nombre", "tipo", "grosor", "veta", "canto", "color", "creado"]
export const aTexto = (p: Propios): Record<string, string> => Object.fromEntries(Object.entries(p).map(([id, t]) => [id, JSON.stringify(Object.fromEntries(ORDEN.filter((k) => t[k] !== undefined).map((k) => [k, t[k]])))]))
export function deTexto(x: Record<string, string>): Propios {
  const r: Record<string, unknown> = {}
  for (const [id, v] of Object.entries(x)) {
    try {
      r[id] = JSON.parse(v)
    } catch {
      // un renglón dañado no tira los demás
    }
  }
  return propiosValidos(r)
}
