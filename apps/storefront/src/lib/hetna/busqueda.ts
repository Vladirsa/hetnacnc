// Búsqueda de la tienda (/categories?query=…): normalización sin acentos,
// sinónimos y un índice fijo de páginas (herramientas, servicios y ayuda).
//
// Prueba 2 con 20 celulares (dic 2026): "laser" no encontraba "láser",
// "fresadora" no encontraba el router y buscar "CAM", "devoluciones" o
// "envíos" no daba nada porque sólo se buscaba en productos. Aquí se arma un
// solo criterio de coincidencia que usan los productos, los talleres y las
// páginas. Las páginas salen de las mismas listas del menú y del pie, así que
// una herramienta nueva aparece sola en la búsqueda.
//
// Pruebas: en apps/storefront, `npx tsx --tsconfig tsconfig.json --test src/lib/hetna/busqueda.test.ts`
import footerLinks from "@/data/footerLinks"
import { GRUPOS_HERRAMIENTAS } from "./herramientas"
import { ACCESOS_RAPIDOS, AYUDA, FABRICACION, FABRICACION_EXTRA } from "./navegacion"

export const normalizar = (t: string) =>
  (t || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9ñ]+/g, " ")
    .trim()

// Cada fila: palabras que significan lo mismo para quien busca (ya normalizadas).
const SINONIMOS: string[][] = [
  ["laser", "lasser"],
  ["router", "fresadora", "ruteadora", "router cnc"],
  ["plasma", "oxicorte"],
  ["torno", "torneado", "torneria"],
  ["fresa", "fresas", "cortador", "cortadores", "broca", "brocas"],
  ["mdf", "fibrofacil", "aglomerado"],
  ["triplay", "contrachapado", "plywood"],
  ["acrilico", "plexiglas", "metacrilato"],
  ["cotizar", "cotizacion", "cotizador", "presupuesto"],
  ["gcode", "g code", "codigo g"],
  ["cam", "laboratorio cam", "trayectoria", "postprocesador"],
  ["dxf", "svg", "vector", "vectores"],
  ["impresion 3d", "impresora 3d"],
  ["envio", "envios", "paqueteria", "entrega"],
  ["devolucion", "devoluciones", "reembolso", "garantia"],
  ["pago", "pagos", "formas de pago", "tarjeta", "mercado pago", "paypal"],
  ["pedido", "pedidos", "rastrear", "rastreo", "orden"],
  ["ayuda", "preguntas", "faq", "soporte", "contacto"],
  ["taller", "talleres", "maquila", "maquilar"],
  ["disenar", "diseno", "disenos", "plano", "planos"],
]

// Palabras que no aportan ("una caja de mdf" → "caja", "mdf")
const VACIAS = new Set(["de", "del", "la", "el", "los", "las", "un", "una", "y", "o", "para", "en", "con", "por", "mi", "a"])

/** "corte laser mdf" → [["corte"], ["laser","co2","fibra"], ["mdf","fibrofacil",…]] */
export function terminos(consulta: string): string[][] {
  const palabras = normalizar(consulta)
    .split(" ")
    .filter((w) => w.length >= 2 && !VACIAS.has(w))
  return palabras.map((w) => {
    // singular simple: "fresas" también encuentra "fresa"
    const base = w.length > 4 && w.endsWith("es") ? w.slice(0, -2) : w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w
    const alternativas = new Set([w, base])
    for (const fila of SINONIMOS) if (fila.some((s) => s === w || s === base)) fila.forEach((s) => alternativas.add(s))
    return [...alternativas]
  })
}

/** ¿El texto tiene todas las palabras de la consulta (o un sinónimo de cada una)? */
export function coincide(texto: string, consulta: string | string[][]): boolean {
  const t = typeof consulta === "string" ? terminos(consulta) : consulta
  if (!t.length) return false
  const x = ` ${normalizar(texto)} `
  return t.every((alts) => alts.some((a) => x.includes(` ${a}`)))
}

export type TipoPagina = "herramienta" | "servicio" | "ayuda"
export type PaginaBuscada = { titulo: string; detalle?: string; href: string; tipo: TipoPagina; extra?: string }

const PAGINAS_FIJAS: PaginaBuscada[] = [
  { titulo: "Cotizar un trabajo", detalle: "Sube tu archivo y recibe propuestas de talleres", href: "/cotizar", tipo: "servicio", extra: "pieza a la medida maquila" },
  { titulo: "Talleres CNC", detalle: "Directorio de talleres por estado y máquina", href: "/talleres", tipo: "servicio" },
  { titulo: "Herramientas CNC", detalle: "Todas las herramientas gratis en un lugar", href: "/herramientas-cnc", tipo: "herramienta" },
  { titulo: "Laboratorio CAM", detalle: "DXF a G-code, CAM 3 a 5 ejes y torno", href: "/laboratorio-cam", tipo: "herramienta", extra: "gcode cam" },
  { titulo: "Vender en HETNA", detalle: "Abre tu tienda o registra tu taller", href: "/talleres/unete", tipo: "ayuda", extra: "vender vendedor" },
]

let cache: PaginaBuscada[] | null = null
export function indicePaginas(): PaginaBuscada[] {
  if (cache) return cache
  const out: PaginaBuscada[] = [...PAGINAS_FIJAS]
  for (const g of GRUPOS_HERRAMIENTAS)
    for (const h of g.herramientas) out.push({ titulo: h.nombre, detalle: h.texto, href: h.href, tipo: "herramienta", extra: g.titulo })
  for (const g of FABRICACION) for (const e of g.enlaces) out.push({ titulo: e.texto, detalle: g.titulo, href: e.href, tipo: "servicio" })
  for (const e of [...FABRICACION_EXTRA, ...ACCESOS_RAPIDOS]) out.push({ titulo: e.texto, detalle: e.detalle, href: e.href, tipo: e.href.startsWith("/calculadora") ? "herramienta" : "servicio" })
  for (const e of AYUDA) out.push({ titulo: e.texto, href: e.href, tipo: "ayuda" })
  for (const l of [...footerLinks.customerServices, ...footerLinks.about])
    if (l.path.startsWith("/")) out.push({ titulo: l.label, href: l.path, tipo: "ayuda" })
  // Sin repetidos (la misma ruta sale en el menú y en el pie)
  const vistas = new Set<string>()
  cache = out.filter((p) => (vistas.has(p.href) ? false : (vistas.add(p.href), true)))
  return cache
}

/** Páginas que responden a la consulta: primero las que coinciden en el título. */
export function paginasPara(consulta: string, max = 8): PaginaBuscada[] {
  const t = terminos(consulta)
  if (!t.length) return []
  const res: { p: PaginaBuscada; peso: number }[] = []
  for (const p of indicePaginas()) {
    if (coincide(p.titulo, t)) res.push({ p, peso: 2 })
    else if (coincide(`${p.titulo} ${p.detalle || ""} ${p.extra || ""}`, t)) res.push({ p, peso: 1 })
  }
  return res
    .sort((a, b) => b.peso - a.peso)
    .slice(0, max)
    .map((r) => r.p)
}
