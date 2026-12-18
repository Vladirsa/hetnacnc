// Fase C3 (estrategia de muebles): la lista de compra del diseño se vuelve
// carrito. Cada renglón de la lista («Bisagra de cazoleta 35 mm», «Pija para
// madera 3.5 × 16 mm…») se busca en la tienda con unas palabras clave, y sólo
// cuenta un producto cuyo título las trae todas y ninguna de las excluidas (la
// búsqueda de la tienda es amplia y no queremos agregar una bisagra de piano
// cuando se pidió una de cazoleta). Aquí no hay red: sólo las reglas, para
// poder probarlas. Mientras los proveedores no marquen a qué herraje
// corresponde su producto (C1), esto es una sugerencia que la persona revisa.

export type CompraDiseno = { nombre: string; cantidad: number }

/** Renglones que se buscan por llamada (cliente y servidor usan el mismo). */
export const MAX_RENGLONES_TIENDA = 16
/** Tope de productos por renglón al carrito. */
export const MAX_POR_RENGLON = 999

/** Quita acentos y pasa a minúsculas, para comparar títulos. */
export const normalizar = (s: string) =>
  (s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()

type Regla = {
  /** el nombre de la compra empieza o trae esto */
  si: RegExp
  /** lo que se escribe en el buscador de la tienda: una palabra por búsqueda
   *  (la tienda busca la frase completa y «bisagra cazoleta» no hallaría
   *  «Bisagra recta de cazoleta») */
  q: string[]
  /** palabras que el título del producto debe traer (todas; una entrada con «|» acepta cualquiera) */
  claves: (nombre: string) => string[]
  /** si el título trae alguna de éstas, no es el herraje */
  excluye?: string[]
  /** a igualdad, gana el que trae más de éstas (la medida de la pija, el Ø del pin) */
  prefiere?: (nombre: string) => string[]
  /** se compra por metro (canto, gola): el paquete se lee como «N m» */
  metros?: boolean
  /** el diseño cuenta pares (correderas): «juego de 2» o «par» es uno */
  pares?: boolean
  /** un renglón de cantidad 1 es «una caja» y se pide 1 */
  caja?: boolean
}

const medidaMm = (n: string) => n.match(/(\d{3,4})\s*mm/)?.[1] || ""
const medidaPija = (n: string) => {
  const m = n.match(/(\d+(?:\.\d+)?)\s*×\s*(\d+)\s*mm/)
  return m ? [`${m[1]} x ${m[2]}|${m[1]}x${m[2]}|${m[1]} × ${m[2]}`] : []
}

const REGLAS: Regla[] = [
  { si: /^bisagra/i, q: ["bisagra"], claves: () => ["bisagra", "cazoleta|35"], excluye: ["piano", "libro", "puerta de madera"] },
  { si: /^corredera/i, q: ["corredera"], claves: (n) => ["corredera", ...(medidaMm(n) ? [medidaMm(n)] : [])], pares: true },
  { si: /^jaladera/i, q: ["jaladera", "manija"], claves: () => ["jaladera|manija|tirador"], excluye: ["puerta de entrada", "auto", "refrigerador"] },
  { si: /^pija/i, q: ["pija"], claves: () => ["pija"], excluye: ["tablaroca", "lamina", "concreto", "autoperforante"], prefiere: medidaPija },
  { si: /^minifix/i, q: ["minifix"], claves: () => ["minifix"] },
  { si: /^taquete/i, q: ["taquete"], claves: () => ["taquete", "madera"] },
  { si: /confirmat/i, q: ["confirmat"], claves: () => ["confirmat"] },
  { si: /rafix/i, q: ["rafix"], claves: () => ["rafix"] },
  { si: /^tornillo para madera/i, q: ["tornillo"], claves: () => ["tornillo", "madera"], caja: true, prefiere: () => ["4 x 40|4x40"] },
  { si: /^canto/i, q: ["canto"], claves: () => ["canto|tapacanto|cubrecanto"], excluye: ["cantonera"], metros: true },
  { si: /^perfil gola/i, q: ["gola"], claves: () => ["gola"], metros: true },
  { si: /^pata niveladora/i, q: ["pata"], claves: () => ["pata", "nivel"], excluye: ["mesa", "cama", "silla"] },
  { si: /^tubo de closet/i, q: ["tubo"], claves: () => ["tubo", "closet|colgar|ropero"] },
  { si: /^pulsador push/i, q: ["push"], claves: () => ["push|pulsador"], excluye: ["corredera", "boton de"] },
  { si: /^escuadra/i, q: ["escuadra"], claves: () => ["escuadra"], excluye: ["carpintero", "medir", "falsa", "combinacion", "dibujo"] },
  { si: /^soporte/i, q: ["soporte"], claves: () => ["soporte", "repisa|entrepano|pin"], excluye: ["tv", "television", "monitor", "pared para"], prefiere: () => ["5 mm|5mm"] },
  { si: /^clavo o grapa/i, q: ["grapa", "clavo"], claves: () => ["grapa|clavo"], caja: true },
]

export type Busqueda = { q: string[]; claves: string[]; excluye: string[]; prefiere: string[]; metros: boolean; pares: boolean; caja: boolean }

/** Cómo buscar en la tienda un renglón de la lista; null si no se vende ahí (vidrio, barrote a medida). */
export function busquedaDeCompra(nombre: string): Busqueda | null {
  const r = REGLAS.find((x) => x.si.test(nombre || ""))
  if (!r) return null
  return {
    q: r.q,
    claves: r.claves(nombre),
    excluye: r.excluye || [],
    prefiere: r.prefiere ? r.prefiere(nombre) : [],
    metros: !!r.metros,
    pares: !!r.pares,
    caja: !!r.caja,
  }
}

const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
// La palabra empieza en orilla; un número además no puede seguir con otro dígito («450» no es «4500»)
const trae = (t: string, palabra: string) => {
  const w = normalizar(palabra)
  return new RegExp(`(^|[^a-z0-9])${escapar(w)}${/\d$/.test(w) ? "(?![\\d.])" : ""}`).test(t)
}
const traeAlguna = (t: string, opciones: string) => opciones.split("|").some((o) => trae(t, o))

/** ¿El título del producto trae todas las palabras clave? */
export function coincide(titulo: string, claves: string[], excluye: string[] = []): boolean {
  const t = normalizar(titulo)
  return claves.every((c) => traeAlguna(t, c)) && !excluye.some((e) => traeAlguna(t, e))
}

/** Cuántas de las palabras preferidas trae el título (para desempatar). */
export function puntaje(titulo: string, prefiere: string[]): number {
  const t = normalizar(titulo)
  return prefiere.filter((p) => traeAlguna(t, p)).length
}

// «1,000» y «1 000» son mil; «2.5» y «2,5» son dos y medio
const NUM = String.raw`(\d{1,3}(?:[, ]\d{3})+(?![\d.,])|\d+(?:[.,]\d+)?)`
const leer = (s: string) => {
  const limpio = /^\d{1,3}([, ]\d{3})+$/.test(s) ? s.replace(/[, ]/g, "") : s.replace(",", ".")
  const n = Number(limpio)
  return Number.isFinite(n) && n > 0 ? n : 0
}

/**
 * Cuántas piezas (o metros) trae un producto, leído de su título:
 * «Bisagra … paquete de 10», «Pija … 1,000 pzas», «Canto … rollo de 50 m».
 * Si no lo dice, 0 (no se sabe: se vende por pieza o por metro).
 */
export function piezasPorPaquete(titulo: string, metros = false): number {
  const t = normalizar(titulo)
  if (metros) {
    const m = t.match(new RegExp(`${NUM}\\s*(?:m|mts?|metros)\\b`))
    return m ? leer(m[1]) : 0
  }
  const m =
    t.match(new RegExp(`(?:paquete|caja|bolsa|kit|juego|set|blister)\\s+(?:de|con)\\s+${NUM}\\b`)) ||
    t.match(new RegExp(`(?:^|[^\\d.,])${NUM}\\s*(?:pzas?|piezas|pz|pcs|unidades)\\b`))
  return m ? Math.floor(leer(m[1])) : 0
}

export type Pedido = {
  /** productos a agregar al carrito */
  cantidad: number
  /** piezas o metros que trae uno; 0 si el título no lo dice */
  paquete: number
}

/** Cuántos productos agregar al carrito para cubrir lo que pide el diseño. */
export function cantidadAPedir(compra: CompraDiseno, titulo: string): Pedido {
  const b = busquedaDeCompra(compra.nombre)
  if (!b || !(compra.cantidad > 0)) return { cantidad: 0, paquete: 0 }
  let paquete = piezasPorPaquete(titulo, b.metros)
  if (b.pares) {
    // el diseño cuenta pares: «par» o «juego de 2» es uno; «juego de 4» son dos
    paquete = /\bpar\b/.test(normalizar(titulo)) ? 1 : paquete >= 2 ? Math.floor(paquete / 2) : paquete
  }
  if (b.caja && compra.cantidad <= 1) return { cantidad: 1, paquete }
  const cantidad = Math.ceil(compra.cantidad / (paquete || 1))
  return { cantidad: Math.min(MAX_POR_RENGLON, Math.max(1, cantidad)), paquete }
}

/** Junta los renglones con el mismo nombre (sumando) y deja sólo los que se venden en la tienda. */
export function agruparCompras(compras: CompraDiseno[]): CompraDiseno[] {
  const por = new Map<string, number>()
  for (const c of compras || []) {
    if (!c || typeof c.nombre !== "string" || !(Number(c.cantidad) > 0) || !busquedaDeCompra(c.nombre)) continue
    const nombre = c.nombre.slice(0, 160)
    por.set(nombre, (por.get(nombre) || 0) + Math.min(Math.ceil(Number(c.cantidad)), 100000))
  }
  return [...por.entries()].map(([nombre, cantidad]) => ({ nombre, cantidad })).slice(0, MAX_RENGLONES_TIENDA)
}
