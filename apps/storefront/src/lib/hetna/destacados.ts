// Carruseles «Destacados» del inicio (pedido del dueño, 1 dic 2026): por
// categoría, en orden al azar que cambia en cada visita, pero con ventaja para
//   1) lo que se pagó como publicidad (sale primero y con la etiqueta
//      «Patrocinado», como lo pide la ley: la publicidad se identifica);
//   2) los productos de talleres destacados: con plan vigente, verificados,
//      fundadores o con certificaciones;
//   3) lo que invita a comprar con datos reales: rebaja, buena calificación,
//      pocas piezas, envío gratis, novedad.
// El azar es ponderado: un producto con más puntos sale adelante más seguido,
// pero ninguno se queda siempre al final.
//
// Pruebas: en apps/storefront, `npx tsx --tsconfig tsconfig.json --test src/lib/hetna/destacados.test.ts`

type Meta = Record<string, unknown> | null | undefined

const PESO_PLAN: Record<string, number> = { industrial: 3, pro: 2, taller: 1 }

// Páginas de /talleres/... que no son de un taller
const NO_SON_TALLER = ["unete", "fundadores", "ranking", "cerca", "directorio", "mundo", "en"]

/** Handles de talleres y productos a los que lleva cada liga de anuncio. */
// Sólo ligas de este sitio: un anuncio de otra marca que lleve a
// otrositio.com/products/x no debe marcar como patrocinado al producto «x».
const esDelSitio = (l: string) => {
  if (l.startsWith("/") && !l.startsWith("//")) return true
  try {
    return /(^|\.)hetnacnc\.com$/i.test(new URL(l).hostname)
  } catch {
    return false
  }
}

export function handlesDeLigas(ligas: string[]): { talleres: string[]; productos: string[] } {
  const talleres = new Set<string>()
  const productos = new Set<string>()
  for (const l of ligas.map((x) => String(x || "").trim()).filter(esDelSitio)) {
    const t = String(l || "").match(/\/(?:talleres|sellers)\/([a-z0-9][a-z0-9-]*)/i)
    if (t && !NO_SON_TALLER.includes(t[1].toLowerCase())) talleres.add(t[1].toLowerCase())
    const p = String(l || "").match(/\/products\/([a-z0-9][a-z0-9-]*)/i)
    if (p) productos.add(p[1].toLowerCase())
  }
  return { talleres: [...talleres], productos: [...productos] }
}

const fechaVigente = (v: unknown, ahora: number) => {
  const h = v && typeof v === "object" ? (v as Record<string, unknown>).hasta : v
  const t = h ? Date.parse(String(h)) : NaN
  return !Number.isNaN(t) && t > ahora
}

/** ¿El taller pagó un «destacado» que sigue vigente (planos o impresión 3D)? */
export function tallerPagoDestacado(m: Meta, ahora = Date.now()): boolean {
  if (!m) return false
  return fechaVigente(m.destacado_planos, ahora) || fechaVigente(m.destacado_impresion, ahora)
}

/**
 * Qué tan destacado es un taller (0 = ninguno). Mismo criterio que
 * packages/api/src/lib/confianza.ts (puntajePosicion) más fundador.
 * `plan_vigente` lo calcula el servidor (proteger-vendedores.ts).
 */
export function pesoTaller(m: Meta): number {
  if (!m) return 0
  const plan = PESO_PLAN[String(m.plan_vigente ?? "").toLowerCase()] ?? 0
  const certs = Array.isArray(m.certificaciones) ? Math.min(m.certificaciones.length, 3) : 0
  return plan * 3 + (m.verificado === true ? 2 : 0) + (m.empresa_verificada === true ? 1 : 0) + (m.fundador === true ? 1 : 0) + certs
}

export type Senales = {
  patrocinado: boolean
  pesoTaller: number
  rebaja: number // 0 a 1
  calificacion?: { promedio: number; total: number }
  pocas: boolean
  envioGratis: boolean
  nuevo: boolean
}

/** Puntos de un producto: sirven de peso para el orden al azar. */
export function puntos(s: Senales): number {
  let p = 1
  p += Math.min(s.pesoTaller, 14) * 0.5 // hasta +7
  if (s.rebaja > 0) p += 2 + Math.min(s.rebaja, 0.5) * 6 // hasta +5
  if (s.calificacion && s.calificacion.total > 0) p += Math.max(0, s.calificacion.promedio - 3) * Math.min(s.calificacion.total, 5) * 0.4 // hasta +4
  if (s.pocas) p += 1.5
  if (s.envioGratis) p += 1
  if (s.nuevo) p += 1
  return p
}

/**
 * Orden al azar ponderado (Efraimidis–Spirakis: llave = u^(1/peso)). Los
 * patrocinados van siempre adelante, entre ellos también al azar.
 */
export function ordenarDestacados<T>(items: T[], senales: (x: T) => Senales, azar: () => number = Math.random): T[] {
  const llave = (x: T) => {
    const s = senales(x)
    const u = Math.max(azar(), 1e-12)
    return { x, pat: s.patrocinado, k: Math.pow(u, 1 / puntos(s)) }
  }
  return items
    .map(llave)
    .sort((a, b) => (a.pat === b.pat ? b.k - a.k : a.pat ? -1 : 1))
    .map((e) => e.x)
}

// Categorías contenedor: juntan de todo y su carrusel repetiría la fila de
// diseños DXF y STL; en su lugar compiten sus subcategorías.
const GENERICAS = new Set(["tienda", "todos", "todo", "productos", "catalogo", "shop", "store"])
const esGenerica = (c: Cat) => GENERICAS.has(String(c.handle || "").toLowerCase()) || GENERICAS.has(String(c.name || "").trim().toLowerCase())

type Cat = { id: string; name?: string | null; handle?: string | null; parent_category_id?: string | null }
type ConCategorias = { id: string; categories?: Cat[] | null }

/**
 * Las categorías que de verdad tienen productos, para armar un carrusel por
 * cada una (antes eran 5 nombres fijos y casi ningún producto estaba en
 * ellas, así que no salía ninguno). Un producto cuenta en su categoría y en
 * las de arriba. Gana la que más productos tiene; se salta la que repite casi
 * los mismos productos de una ya escogida (una subcategoría que es toda su
 * categoría madre, por ejemplo).
 */
export function categoriasConProductos<P extends ConCategorias>(
  productos: P[],
  todas: Cat[],
  { min = 6, max = 6 }: { min?: number; max?: number } = {}
): { categoria: Cat; productos: P[] }[] {
  const porId = new Map(todas.map((c) => [c.id, c]))
  const grupos = new Map<string, { categoria: Cat; productos: P[] }>()
  for (const p of productos) {
    const vistas = new Set<string>()
    for (const c0 of p.categories || []) {
      let c: Cat | undefined = porId.get(c0.id) || c0
      for (let n = 0; c && n < 6 && !vistas.has(c.id); n++) {
        vistas.add(c.id)
        const g = grupos.get(c.id) || { categoria: c, productos: [] }
        g.productos.push(p)
        grupos.set(c.id, g)
        c = c.parent_category_id ? porId.get(c.parent_category_id) : undefined
      }
    }
  }
  const validas = [...grupos.values()].filter((x) => x.productos.length >= min && x.categoria.name && x.categoria.handle && !esGenerica(x.categoria))
  // Si una subcategoría ya alcanza para su propio carrusel, se usa ella y no la
  // categoría madre («Servicios» juntaba Impresión 3D y todas las piezas, y
  // dejaba sin productos a las filas de abajo).
  // Si la subcategoría es casi toda la madre (80 % o más), se queda la madre,
  // que tiene mejor nombre, y la regla de abajo salta la subcategoría.
  const madres = new Set<string>()
  for (const g of validas) {
    let c = g.categoria.parent_category_id ? porId.get(g.categoria.parent_category_id) : undefined
    for (let n = 0; c && n < 6; n++) {
      const total = grupos.get(c.id)?.productos.length || 0
      if (g.productos.length < 0.8 * total) madres.add(c.id)
      c = c.parent_category_id ? porId.get(c.parent_category_id) : undefined
    }
  }
  const elegidas: { categoria: Cat; productos: P[] }[] = []
  for (const g of validas.filter((x) => !madres.has(x.categoria.id)).sort((a, b) => b.productos.length - a.productos.length)) {
    const ids = new Set(g.productos.map((p) => p.id))
    const repetida = elegidas.some((e) => {
      const comunes = e.productos.filter((p) => ids.has(p.id)).length
      return comunes >= 0.8 * Math.min(ids.size, e.productos.length)
    })
    if (!repetida) elegidas.push(g)
    if (elegidas.length >= max) break
  }
  return elegidas
}
