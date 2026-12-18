// Fase C3 (estrategia de muebles): la lista de compra del diseño se vuelve
// carrito. Cada renglón de la lista («Bisagra de cazoleta 35 mm», «Pija para
// madera 3.5 × 16 mm…») se busca en la tienda con unas palabras clave, y sólo
// cuenta un producto cuyo título las trae todas (la búsqueda de la tienda es
// amplia y no queremos agregar una bisagra cuando se pidió una corredera).
// Aquí no hay red: sólo las reglas, para poder probarlas.

export type CompraDiseno = { nombre: string; cantidad: number }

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
  q: (nombre: string) => string[]
  /** palabras que el título del producto debe traer (todas; una entrada con «|» acepta cualquiera) */
  claves: (nombre: string) => string[]
  /** se compra por metro (canto, gola): el paquete se lee como «N m» */
  metros?: boolean
  /** el renglón ya es «una caja»: se pide 1 */
  caja?: boolean
}

const medidaCorredera = (n: string) => n.match(/(\d{3})\s*mm/)?.[1] || ""

const REGLAS: Regla[] = [
  { si: /^bisagra/i, q: () => ["bisagra"], claves: () => ["bisagra"] },
  {
    si: /^corredera/i,
    q: () => ["corredera"],
    claves: (n) => ["corredera", ...(medidaCorredera(n) ? [medidaCorredera(n)] : [])],
  },
  { si: /^jaladera/i, q: () => ["jaladera", "manija"], claves: () => ["jaladera|manija|tirador"] },
  { si: /^pija/i, q: () => ["pija"], claves: () => ["pija"] },
  { si: /^minifix/i, q: () => ["minifix"], claves: () => ["minifix"] },
  { si: /^taquete/i, q: () => ["taquete"], claves: () => ["taquete"] },
  { si: /confirmat/i, q: () => ["confirmat"], claves: () => ["confirmat"] },
  { si: /rafix/i, q: () => ["rafix"], claves: () => ["rafix"] },
  { si: /^tornillo para madera/i, q: () => ["tornillo"], claves: () => ["tornillo"], caja: true },
  { si: /^canto/i, q: () => ["canto"], claves: () => ["canto|tapacanto|cubrecanto"], metros: true },
  { si: /^perfil gola/i, q: () => ["gola"], claves: () => ["gola"], metros: true },
  { si: /^pata niveladora/i, q: () => ["pata"], claves: () => ["pata"] },
  { si: /^tubo de closet/i, q: () => ["tubo"], claves: () => ["tubo"] },
  { si: /^pulsador push/i, q: () => ["push"], claves: () => ["push"] },
  { si: /^escuadra/i, q: () => ["escuadra"], claves: () => ["escuadra"] },
  { si: /^soporte/i, q: () => ["soporte"], claves: () => ["soporte"] },
  { si: /^clavo o grapa/i, q: () => ["grapa", "clavo"], claves: () => ["grapa|clavo"], caja: true },
]

export type Busqueda = { q: string[]; claves: string[]; metros: boolean; caja: boolean }

/** Cómo buscar en la tienda un renglón de la lista; null si no se vende ahí (vidrio, barrote a medida). */
export function busquedaDeCompra(nombre: string): Busqueda | null {
  const r = REGLAS.find((x) => x.si.test(nombre || ""))
  if (!r) return null
  return { q: r.q(nombre), claves: r.claves(nombre), metros: !!r.metros, caja: !!r.caja }
}

/** ¿El título del producto trae todas las palabras clave? */
export function coincide(titulo: string, claves: string[]): boolean {
  const t = normalizar(titulo)
  return claves.every((c) => c.split("|").some((o) => new RegExp(`\\b${normalizar(o)}`).test(t)))
}

/**
 * Cuántas piezas (o metros) trae un producto, leído de su título:
 * «Bisagra … paquete de 10», «Pija … 100 pzas», «Canto … rollo de 50 m».
 * Si no lo dice, 1 (se vende por pieza o por metro).
 */
export function piezasPorPaquete(titulo: string, metros = false): number {
  const t = normalizar(titulo)
  if (metros) {
    const m = t.match(/(\d{1,4})\s*(?:m|mts?|metros)\b/)
    return m ? Math.max(1, Number(m[1])) : 1
  }
  const m =
    t.match(/(?:paquete|caja|bolsa|kit|juego|set|blister)\s+(?:de|con)\s+(\d{1,4})\b/) ||
    t.match(/\b(\d{1,4})\s*(?:pzas?|piezas|pz|pcs|unidades)\b/)
  return m ? Math.max(1, Number(m[1])) : 1
}

/** Cuántos productos agregar al carrito para cubrir lo que pide el diseño. */
export function cantidadAPedir(compra: CompraDiseno, titulo: string): number {
  const b = busquedaDeCompra(compra.nombre)
  if (!b || !(compra.cantidad > 0)) return 0
  if (b.caja) return 1
  return Math.max(1, Math.ceil(compra.cantidad / piezasPorPaquete(titulo, b.metros)))
}
