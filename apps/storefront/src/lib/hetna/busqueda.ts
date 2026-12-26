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
import { normalizar, terminos, puntaje, relevantes } from "./busqueda-texto"
import footerLinks from "@/data/footerLinks"
import { DISENOS_2D } from "@/lib/generador/disenos2d/catalogo"
import { GRUPOS_HERRAMIENTAS } from "./herramientas"
import { ACCESOS_RAPIDOS, AYUDA, FABRICACION, FABRICACION_EXTRA } from "./navegacion"

export * from "./busqueda-texto"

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
