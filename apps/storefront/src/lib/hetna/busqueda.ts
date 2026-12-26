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
import { DISENOS_2D } from "@/lib/generador/disenos2d/catalogo"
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
  ["router", "fresadora", "ruteadora", "router cnc", "cnc router"],
  ["plasma", "oxicorte"],
  ["torno", "torneado", "torneria"],
  // Ronda 14: "cortador" mandaba "fresa" a los cortadores de galletas
  ["fresa", "fresas", "broca", "brocas", "endmill", "end mill"],
  ["mdf", "fibrofacil", "aglomerado"],
  ["triplay", "contrachapado", "plywood"],
  ["acrilico", "plexiglas", "metacrilato"],
  ["cotizar", "cotizacion", "cotizador", "presupuesto", "quote", "quotation"],
  ["gcode", "g code", "codigo g"],
  ["cam", "laboratorio cam", "trayectoria", "trayectorias", "postprocesador", "toolpath"],
  ["dxf", "svg", "vector", "vectores"],
  ["impresion 3d", "impresora 3d"],
  ["envio", "envios", "paqueteria", "entrega", "shipping", "ship", "delivery"],
  ["devolucion", "devoluciones", "devolver", "devuelvo", "regresar", "reembolso", "garantia", "refund", "return", "warranty"],
  ["pago", "pagos", "formas de pago", "tarjeta", "mercado pago", "paypal", "payment"],
  ["pedido", "pedidos", "rastrear", "rastreo", "orden", "track", "tracking", "order"],
  ["ayuda", "preguntas", "faq", "soporte", "help", "support"],
  ["contacto", "contactar", "telefono", "whatsapp", "llamar", "hablar", "persona", "asesor", "humano", "contact", "phone"],
  ["factura", "facturacion", "facturar", "cfdi", "rfc", "invoice", "billing"],
  ["credito", "creditos", "credit", "credits"],
  ["plan", "planes", "precio", "precios", "membresia", "suscripcion", "pricing", "price"],
  ["taller", "talleres", "maquila", "maquilar", "shop"],
  ["disenar", "diseno", "disenos", "plano", "planos", "design"],
  ["caja", "cajas", "box", "boxes"],
  ["generador", "generator"],
  // Ronda 4 (dic 2026): "letrero acrílico con luz" (Luis)
  ["letrero", "letreros", "anuncio", "anuncios", "senaletica", "senalizacion", "rotulo", "luminoso", "placa", "sign", "signs", "signage"],
  ["luz", "led", "leds", "iluminacion", "iluminado", "luminoso", "light", "lighted"],
  ["decoracion", "decorativo", "decorativa", "decorar", "decor", "decoration"],
  ["grabado", "grabar", "engraving", "engrave"],
  ["regalo", "regalos", "gift", "gifts"],
]

// Palabras que no aportan ("una caja de mdf" → "caja", "mdf")
const VACIAS = new Set([
  "de", "del", "la", "el", "los", "las", "un", "una", "y", "o", "para", "en", "con", "por", "mi", "a", "al", "que", "como",
  "donde", "esta", "es", "se", "me", "lo", "quiero", "busco", "necesito", "hay", "su", "sus", "mis", "tu", "tus",
  "algo", "unos", "unas", "puedo", "hacen", "venden", "tienen",
  // inglés (/us)
  "free", "the", "an", "for", "of", "to", "and", "my", "with", "in", "on", "how", "where", "is", "online",
])

// Frases que se parten mal al normalizar ("g-code" → "g code")
const FRASES: [RegExp, string][] = [
  [/\bg code\b/g, "gcode"],
  [/\bcodigo g\b/g, "gcode"],
]

/** "corte laser mdf" → [["corte"], ["laser","co2","fibra"], ["mdf","fibrofacil",…]] */
export function terminos(consulta: string): string[][] {
  let n = normalizar(consulta)
  for (const [re, por] of FRASES) n = n.replace(re, por)
  const palabras = [...new Set(n.split(" "))]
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

const tiene = (x: string, alts: string[]) => alts.some((a) => x.includes(` ${a}`))

/** Cuántas palabras de la consulta aparecen en el texto (0 = ninguna). */
export function coincidencias(texto: string, t: string[][]): number {
  const x = ` ${normalizar(texto)} `
  return t.reduce((n, alts) => n + (tiene(x, alts) ? 1 : 0), 0)
}

/**
 * Puntaje de relevancia por campos con peso (título 3, categorías y etiquetas
 * 2, descripción 1). Prueba 3 (dic 2026): "grabado laser regalo" daba 0
 * porque se exigían todas las palabras; ahora cuenta cada palabra que aparece,
 * en el campo de más peso donde aparezca.
 */
export function puntaje(campos: { texto: string; peso: number }[], t: string[][]): { n: number; puntos: number } {
  const xs = campos.map((c) => ({ x: ` ${normalizar(c.texto)} `, peso: c.peso }))
  let n = 0
  let puntos = 0
  for (const alts of t) {
    let mejor = 0
    for (const c of xs) if (c.peso > mejor && tiene(c.x, alts)) mejor = c.peso
    if (mejor) {
      n++
      puntos += mejor
    }
  }
  return { n, puntos }
}

/**
 * De una lista con puntaje, se queda con lo relevante y lo ordena:
 * - si algo tiene todas las palabras, sólo eso (más una palabra de holgura en
 *   consultas de 3 o más);
 * - si no, lo que tenga más palabras en común (nunca 0 si alguna coincide);
 * - y se quitan los que tienen menos de la mitad de los puntos del mejor
 *   (una palabra suelta en la descripción no gana a una en el título);
 * - con varias palabras, uno con menos de la mitad de ellas necesita tener
 *   alguna en el título.
 */
export function relevantes<T>(lista: T[], t: string[][], puntuar: (x: T) => { n: number; puntos: number }): T[] {
  if (!t.length) return lista
  const con = lista.map((x) => ({ x, ...puntuar(x) })).filter((r) => r.n > 0)
  if (!con.length) return []
  const maxN = Math.max(...con.map((r) => r.n))
  const minN = maxN === t.length && t.length >= 3 ? maxN - 1 : maxN
  // Ronda 4 (dic 2026): "letrero acrílico con luz" traía una calavera porque
  // "acrílico" salía en su descripción. Con varias palabras, un resultado que
  // tiene menos de la mitad de ellas sólo se queda si al menos una está en el
  // título (o sea, no es una coincidencia suelta en etiquetas o descripción).
  const mitad = Math.ceil(t.length / 2)
  const quedan = con.filter((r) => r.n >= minN && (t.length < 2 || r.n >= mitad || r.puntos >= 3))
  if (!quedan.length) return []
  const maxP = Math.max(...quedan.map((r) => r.puntos))
  return quedan
    .filter((r) => r.puntos >= maxP / 2)
    .sort((a, b) => b.n - a.n || b.puntos - a.puntos)
    .map((r) => r.x)
}

export type TipoPagina = "herramienta" | "servicio" | "ayuda"
export type PaginaBuscada = { titulo: string; detalle?: string; href: string; tipo: TipoPagina; extra?: string }

const PAGINAS_FIJAS: PaginaBuscada[] = [
  { titulo: "Cotizar un trabajo", detalle: "Sube tu archivo y recibe propuestas de talleres", href: "/cotizar", tipo: "servicio", extra: "pieza a la medida maquila" },
  { titulo: "Talleres CNC", detalle: "Directorio de talleres por estado y máquina", href: "/talleres", tipo: "servicio" },
  { titulo: "Herramientas CNC", detalle: "Todas las herramientas gratis en un lugar", href: "/herramientas-cnc", tipo: "herramienta" },
  { titulo: "Laboratorio CAM", detalle: "DXF a G-code, CAM 3 a 5 ejes y torno", href: "/laboratorio-cam", tipo: "herramienta", extra: "gcode cam" },
  { titulo: "Vender en HETNA", detalle: "Abre tu tienda o registra tu taller", href: "/talleres/unete", tipo: "ayuda", extra: "vender vendedor planes comision" },
  // Prueba 3 (dic 2026): preguntas que la gente escribe en el buscador
  { titulo: "Envíos", detalle: "Costos, tiempos y paqueterías", href: "/servicios/envios-hetna", tipo: "ayuda", extra: "envio cuanto cuesta llega shipping" },
  // Ronda 4 (dic 2026): "como devuelvo mi pedido" llevaba a Rastrear
  { titulo: "Devoluciones", detalle: "Cómo devolver un pedido y cuándo te reembolsan", href: "/devoluciones", tipo: "ayuda", extra: "devolver pedido regresar cambio reembolso garantia return refund" },
  { titulo: "Rastrear mi pedido", detalle: "Con tu número de pedido y correo, sin cuenta", href: "/rastrear", tipo: "ayuda", extra: "donde esta mi pedido rastrear track order" },
  // Decisión del dueño (dic 2026): la factura la emite cada taller
  { titulo: "Factura (CFDI)", detalle: "La emite cada taller que te vende", href: "/contacto?tema=factura", tipo: "ayuda", extra: "factura cfdi facturacion rfc invoice" },
  { titulo: "Contacto y WhatsApp", detalle: "Habla con una persona: WhatsApp, teléfono y correo", href: "/contacto", tipo: "ayuda", extra: "whatsapp telefono contacto hablar persona asesor contact phone" },
  { titulo: "Comprar créditos", detalle: "Precios: 1 crédito = $5 MXN, paquetes desde $25", href: "/creditos", tipo: "ayuda", extra: "creditos credits" },
  { titulo: "Planes de la app para talleres", detalle: "Gratis, Taller, Pro e Industrial", href: "/servicios/cotizador-cnc", tipo: "herramienta", extra: "planes precios cotizador taller pricing" },
  { titulo: "Generador de cajas", detalle: "Cajas a tu medida para láser y router", href: "/disenar/cajas", tipo: "herramienta", extra: "caja generador box generator" },
  // Ronda 14: secciones que el buscador no encontraba
  { titulo: "Máquinas CNC", detalle: "Routers, láser, plasma e impresoras 3D por tipo", href: "/maquinas", tipo: "servicio", extra: "maquina maquinas comprar router laser plasma" },
  { titulo: "Diseños gratis para router y láser", detalle: "DXF y SVG gratis con tu cuenta", href: "/categories?tipo=disenos", tipo: "herramienta", extra: "gratis disenos dxf svg archivos plantillas free" },
  { titulo: "Modelos 3D gratis", detalle: "Buscador de modelos de Sketchfab, Poly Haven y más", href: "/modelos-3d-gratis", tipo: "herramienta", extra: "modelos 3d stl gratis free" },
  { titulo: "Programas gratis para CNC", detalle: "Cocinas, muebles, molduras y G-code en el navegador", href: "/programas", tipo: "herramienta", extra: "programa programas software gratis" },
  { titulo: "Artesanos", detalle: "Piezas hechas por artesanos con CNC y láser", href: "/artesanos", tipo: "servicio", extra: "artesano artesanos artesania hecho a mano" },
  { titulo: "Trabajos publicados", detalle: "Trabajos de corte que piden los clientes", href: "/trabajos", tipo: "servicio", extra: "trabajos trabajo publicar" },
  { titulo: "Licitaciones de gobierno", detalle: "Licitaciones públicas de piezas y maquila", href: "/licitaciones-gobierno", tipo: "servicio", extra: "licitacion licitaciones gobierno compranet" },
  { titulo: "Importación", detalle: "Proveedores de fuera de México", href: "/importacion", tipo: "servicio", extra: "importacion importar china proveedores" },
  { titulo: "Distribuidores de máquinas", detalle: "Para quien revende máquinas CNC", href: "/distribuidores", tipo: "servicio", extra: "distribuidor distribuidores revendedor mayoreo" },
  { titulo: "Novedades", detalle: "Lo nuevo en HETNA CNC", href: "/novedades", tipo: "ayuda", extra: "novedades nuevo noticias" },
  { titulo: "DXF a G-code", detalle: "Genera el G-code de tu DXF o SVG", href: "/cam/subir", tipo: "herramienta", extra: "gcode generador generator cam" },
]

let cache: PaginaBuscada[] | null = null
export function indicePaginas(): PaginaBuscada[] {
  if (cache) return cache
  const out: PaginaBuscada[] = [...PAGINAS_FIJAS]
  for (const g of GRUPOS_HERRAMIENTAS)
    for (const h of g.herramientas) out.push({ titulo: h.nombre, detalle: h.texto, href: h.href, tipo: "herramienta", extra: g.titulo })
  for (const d of DISENOS_2D) out.push({ titulo: d.nombre, detalle: d.texto, href: `/disenar/disenos-2d/${d.id}`, tipo: "herramienta", extra: `${d.claves} dxf diseño` })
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
  return relevantes(indicePaginas(), t, (p) =>
    puntaje(
      [
        { texto: p.titulo, peso: 3 },
        { texto: `${p.extra || ""}`, peso: 2 },
        { texto: `${p.detalle || ""}`, peso: 1 },
      ],
      t
    )
  ).slice(0, max)
}

/**
 * Ronda 4 (dic 2026): desde cualquier búsqueda, un camino a pedirlo a la
 * medida. Pasa lo buscado como descripción a /cotizar y, si se nota el
 * proceso (láser, acrílico, router, plasma, 3D), abre la calculadora en él.
 * Sólo usa parámetros que /cotizar ya entiende (descripcion, servicio).
 */
export function enlaceCotizar(consulta: string): string {
  const q = consulta.trim().slice(0, 200)
  const out = new URLSearchParams()
  if (q) out.set("descripcion", q)
  const x = ` ${normalizar(q)} `
  const hay = (...ws: string[]) => ws.some((w) => x.includes(` ${w}`))
  const servicio = hay("plasma", "oxicorte")
    ? "Corte plasma"
    : hay("impresion 3d", "impresora 3d", "3d", "stl", "pla", "petg")
      ? "Impresión 3D"
      : hay("laser", "acrilico", "grabado", "grabar", "letrero", "anuncio", "senaletica")
        ? "Corte láser"
        : hay("router", "fresadora", "mdf", "triplay", "madera", "melamina")
          ? "Corte CNC"
          : ""
  if (servicio) out.set("servicio", servicio)
  const s = out.toString()
  return s ? `/cotizar?${s}` : "/cotizar"
}
