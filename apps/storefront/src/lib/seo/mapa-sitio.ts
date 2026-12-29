// Mapa del sitio separado por tipo (auditoría SEO del 13 nov 2026):
//   /sitemap.xml                → índice
//   /sitemaps/paginas.xml       → portada, herramientas, cotizadores, empresa
//   /sitemaps/servicios.xml     → servicios de fabricación y diseño
//   /sitemaps/categorias.xml    → categorías de la tienda
//   /sitemaps/productos.xml     → productos
//   /sitemaps/talleres.xml      → perfiles de talleres
//   /sitemaps/articulos.xml     → blog, cursos y trabajos abiertos
//   /sitemaps/foro.xml          → Foro CNC México
//   /sitemaps/maquinas.xml      → catálogo de maquinaria CNC
//
// Sólo URLs de /mx: las versiones por país sirven el mismo contenido y su
// canónica es /mx (lib/helpers/hreflang.ts). La única excepción es la portada
// de /us, que tiene título y descripción propios en inglés.
import { SERVICIOS } from "@/components/hetna/servicios-datos"
import { HERRAMIENTAS_DISENO } from "@/lib/hetna/disenar"
import { DISENOS_2D } from "@/lib/generador/disenos2d/catalogo"
import { MODELOS } from "@/lib/generador/modelos3d"
import { CAJAS_DEL_MAPA } from "@/lib/seo/cajas"
import { disenarEnIngles, disenoEnIngles, entradasConIngles, herramientaEnIngles, modeloEnIngles } from "@/lib/seo/paginas-en-ingles"
import { MIN_DIRECTORIO, directorioDeGuia } from "@/lib/seo/directorio-guia"
import { sdk } from "@/lib/client"
import { categoriasConProductos, tieneContenido } from "@/lib/hetna/catalogo"
import { secciones, temasParaMapa } from "@/lib/foro/consultas"
import { directorioMexico, exigirDirectorio, nombreVisible } from "@/lib/hetna/directorio"
import { sinAcentos } from "@/lib/hetna/estados-mx"
import { esSlugDirectorio } from "@/lib/hetna/slug-directorio"
import { listarTalleres } from "@/lib/hetna/talleres"
import { casosReales } from "@/lib/hetna/casos-reales"
import { estadosIndexables, rutaEstado, rutaServicioEstado, serviciosEstadoIndexables } from "@/lib/seo/estados"
import { listLearningArticles } from "@/lib/data/learning-articles"
import { todosLosPlanos } from "@/lib/planos/fuente"
import { planoDeProducto } from "@/lib/planos/tienda"
import { listCourses } from "@/lib/data/courses"
import { trabajosAbiertos } from "@/lib/trabajos/datos"
import { leerDirectorio } from "@/lib/cotizador/taller-publico"
import { ESTADOS_LICITACION } from "@/lib/licitaciones-gobierno/estados"
import { SITIO_CANONICO } from "@/lib/helpers/hreflang"
import { CIUDADES, GUIAS, enCiudad, tallerDeGuia } from "@/lib/seo/guias"
import { PROGRAMAS } from "@/lib/seo/programas"
import { MIN_INDEXAR, categoriaMaquinas, inicioMaquinas, landingsDe, rutaModelo } from "@/lib/maquinas/datos"

type Frecuencia = "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never"
export type Entrada = {
  url: string
  lastModified?: Date
  changeFrequency?: Frecuencia
  priority?: number
  alternates?: Record<string, string>
}

const MX = `${SITIO_CANONICO}/mx`
const US = `${SITIO_CANONICO}/us`

// `lastModified` sólo cuando se sabe de verdad (producto, artículo, tema del foro):
// antes las 1,700 páginas decían "cambió hoy" en cada lectura, y Google ignora esa
// fecha en todo el mapa cuando ve que no es cierta (27 dic 2026).
const pagina = (ruta: string, changeFrequency: Frecuencia, priority: number, lastModified?: Date): Entrada => ({
  url: `${MX}${ruta}`,
  lastModified,
  changeFrequency,
  priority,
})

// Página que también se indexa en inglés (lib/seo/paginas-en-ingles.ts): la de /mx
// y la de /us, cada una con sus pares (hreflang). Si no está traducida, sólo la de /mx.
const paginaConIngles = (ruta: string, bilingue: boolean, changeFrequency: Frecuencia, priority: number): Entrada[] =>
  entradasConIngles(ruta, bilingue, priority).map((e) => ({ ...e, changeFrequency }))

// Rutas fijas que existen y se pueden indexar (las de cuenta, carrito y
// formularios de "gracias" quedan fuera a propósito)
const FIJAS: [string, Frecuencia, number][] = [
  ["", "daily", 1],
  ["/categories", "daily", 0.9],
  ["/servicios", "weekly", 0.8],
  ["/cotizar", "weekly", 0.8],
  ["/cotizar/router-cnc", "weekly", 0.8],
  ["/cotizar/corte-laser", "weekly", 0.8],
  ["/cotizar/corte-plasma", "weekly", 0.8],
  ["/cotizar/laser-fibra", "weekly", 0.8],
  ["/cotizar/impresion-3d", "weekly", 0.8],
  ["/cotizar/suministro", "weekly", 0.7], // faltaba en el mapa (auditoría 25 nov 2026)
  ["/fabricacion", "weekly", 0.9],
  ["/herramientas-cnc", "weekly", 0.9],
  ["/muebles-para-carpinteros", "monthly", 0.8],
  // Estaban fuera del mapa aunque se indexan (revisión del 25 nov 2026)
  ["/calculadora-cnc", "weekly", 0.9],
  ["/tienda", "daily", 0.8],
  ["/distribuidores", "monthly", 0.5],
  ["/laboratorio-cam", "weekly", 0.8],
  // páginas para buscadores de las herramientas de diseño y CAM (lib/seo/programas.ts)
  ...PROGRAMAS.map((x) => [`/programas/${x.slug}`, "weekly", 0.8] as [string, Frecuencia, number]),
  ["/disenar", "weekly", 0.9],
  ["/cam/disenar", "weekly", 0.6],
  ["/cam/muebles", "weekly", 0.8],
  ["/cam/accesorios", "weekly", 0.7],
  ["/cam/subir", "weekly", 0.6],
  ["/cam/lab", "weekly", 0.6],
  ["/cam/torno", "weekly", 0.6],
  ["/cam/simulador", "weekly", 0.7],
  ["/talleres", "weekly", 0.8],
  ["/sell-in-mexico", "monthly", 0.5],
  ["/importacion", "weekly", 0.5],
  ["/creadores", "monthly", 0.5],
  ["/latinoamerica", "weekly", 0.6],
  ...(["co", "cl", "pe", "ar", "gt", "ec", "cr", "bo", "do", "uy", "py", "sv"].map((c) => [`/latinoamerica/${c}`, "weekly", 0.5]) as [string, Frecuencia, number][]),
  ["/espana", "weekly", 0.5],
  ["/estados-unidos", "weekly", 0.5],
  ["/talleres/unete", "weekly", 0.8],
  ["/talleres/directorio", "weekly", 0.6],
  ["/foro-cnc/blog", "weekly", 0.7],
  ["/foro-cnc/empleos", "weekly", 0.6],
  ["/foro-cnc/profesionales", "weekly", 0.6],
  ["/foro-cnc/eventos", "weekly", 0.6],
  ["/talleres/fundadores", "weekly", 0.7],
  ["/talleres/ranking", "daily", 0.7],
  // Públicas e indexables que no estaban en el mapa (revisión del 21 dic 2026: se compararon todas las
  // páginas del sitio contra este archivo)
  ["/artesanos", "weekly", 0.6],
  ["/novedades", "daily", 0.7],
  ["/paquetes", "weekly", 0.6],
  ["/talleres/sello", "monthly", 0.5],
  ["/t", "weekly", 0.7], // directorio de talleres que cotizan en línea
  ["/rastrear", "yearly", 0.2],
  ["/servicios/envios-hetna", "monthly", 0.6],
  ["/servicios/envios-hetna/condiciones", "yearly", 0.3],
  ["/planos", "weekly", 0.7],
  ["/modelos-3d-gratis", "monthly", 0.6],
  ["/anunciate", "monthly", 0.6],
  ["/quienes-somos", "monthly", 0.5],
  ["/contacto", "monthly", 0.5],
  ["/preguntas-frecuentes", "monthly", 0.5],
  ["/formas-de-pago", "monthly", 0.4],
  ["/devoluciones", "monthly", 0.3],
  ["/reclamaciones", "monthly", 0.3],
  ["/licencias-disenos", "monthly", 0.4],
  ["/terminos-y-condiciones", "yearly", 0.2],
  ["/terminos-vendedores", "yearly", 0.2],
  ["/aviso-de-privacidad", "yearly", 0.2],
  ["/eliminar-cuenta", "yearly", 0.1],
]

// Categorías cuya página redirige a otra (categories/[category]/page.tsx).
// Google marca como error una URL del sitemap que redirige; la página de
// destino ya está en la lista estática de arriba.
const CATEGORIAS_QUE_REDIRIGEN = new Set(["servicios"]) // → /fabricacion

const categorias = async (): Promise<string[]> => {
  try {
    const [r, conProductos] = await Promise.all([
      sdk.store.productCategories.query({
        fields: "id,handle,*category_children",
        include_descendants_tree: true,
        limit: 200,
        fetchOptions: { next: { revalidate: 3600 } },
      } as never) as unknown as Promise<{ product_categories: { id: string; handle: string; category_children?: any[] | null }[] }>,
      categoriasConProductos(),
    ])
    // Catálogo honesto: una categoría vacía no se manda a Google (su página queda noindex)
    return (r.product_categories ?? [])
      .filter((c) => tieneContenido(c, conProductos))
      .map((c) => c.handle)
      .filter((h): h is string => !!h && !CATEGORIAS_QUE_REDIRIGEN.has(h))
  } catch {
    return []
  }
}

const productos = async (): Promise<{ handle: string; fecha?: Date }[]> => {
  try {
    const r = (await sdk.store.products.query({
      fields: "handle,updated_at,metadata",
      limit: 500,
      fetchOptions: { next: { revalidate: 3600 } },
    } as never)) as unknown as {
      products: { handle?: string | null; updated_at?: string | null; metadata?: Record<string, unknown> | null }[]
    }
    return (r.products ?? [])
      // Los paquetes de créditos 3D no se compran desde su ficha (se pagan en
      // /user/creditos) y llevan noindex (lib/helpers/seo.ts): fuera del mapa.
      // Los de un plano apuntan a /planos/<slug>, que ya está en el mapa.
      .filter((p) => p.handle && p.metadata?.producto_creditos_3d !== true && !planoDeProducto(p.metadata))
      .map((p) => ({ handle: p.handle as string, fecha: p.updated_at ? new Date(p.updated_at) : undefined }))
  } catch {
    return []
  }
}


async function ciudadesIndexables(): Promise<string[]> {
  const talleres = await listarTalleres().catch(() => [])
  const rutas: string[] = []
  for (const g of GUIAS.filter((x) => x.ciudades)) {
    const delServicio = talleres.filter((t) => tallerDeGuia(g, t))
    for (const c of CIUDADES) {
      // Misma regla que la página (noindex si no): talleres de la red o empresas del directorio
      if (
        delServicio.some((t) => enCiudad(c, t.perfil.estado, t.perfil.ciudad)) ||
        (await directorioDeGuia(g, c)).length >= MIN_DIRECTORIO
      )
        rutas.push(`/cnc/${g.slug}/${c.slug}`)
    }
  }
  return rutas
}

export const ARCHIVOS_MAPA = ["paginas", "servicios", "categorias", "productos", "talleres", "articulos", "foro", "maquinas"] as const
export type ArchivoMapa = (typeof ARCHIVOS_MAPA)[number]

export async function entradasMapa(archivo: ArchivoMapa): Promise<Entrada[]> {
  switch (archivo) {
    case "paginas": {
      const portada = { "es-MX": MX, "en-US": US, "x-default": MX }
      return [
        { url: MX, changeFrequency: "daily", priority: 1, alternates: portada },
        { url: US, changeFrequency: "daily", priority: 0.6, alternates: portada },
        // La app para talleres en inglés (/us/cotizador) y su par en español
        ...(() => {
          const app = { "es-MX": `${MX}/servicios/cotizador-cnc`, "en-US": `${US}/cotizador`, "x-default": `${MX}/servicios/cotizador-cnc` }
          return [{ url: `${US}/cotizador`, changeFrequency: "weekly" as Frecuencia, priority: 0.7, alternates: app }]
        })(),
        ...FIJAS.filter(([r]) => r !== "").flatMap(([r, f, p]) => (r === "/disenar" ? paginaConIngles(r, disenarEnIngles(), f, p) : [pagina(r, f, p)])),
        ...HERRAMIENTAS_DISENO.flatMap((h) => paginaConIngles(`/disenar/${h.slug}`, herramientaEnIngles(h), "weekly", 0.8)),
        // Planos de muebles: los del código y los publicados desde el panel
        ...(await todosLosPlanos()).map((p) => pagina(`/planos/${p.slug}`, "monthly", 0.6)),
        // Una página por diseño 2D (DXF gratis a la medida)
        ...DISENOS_2D.flatMap((d) => paginaConIngles(`/disenar/disenos-2d/${d.id}`, disenoEnIngles(d), "monthly", 0.7)),
        // El catálogo de cajas y una página por caja (DXF y SVG gratis a la medida)
        ...paginaConIngles("/disenar/cajas", true, "weekly", 0.9),
        ...CAJAS_DEL_MAPA.flatMap((id) => paginaConIngles(`/disenar/cajas/${id}`, true, "monthly", 0.7)),
        // Una página por modelo 3D paramétrico (STL gratis a la medida)
        ...MODELOS.flatMap((m) => paginaConIngles(`/disenar/modelos-3d/${m.id}`, modeloEnIngles(m), "monthly", 0.7)),
        // Guías CNC; de las ciudades sólo las que tienen talleres de ese
        // servicio en su estado (las demás llevan noindex: cnc/[guia]/[ciudad])
        pagina("/cnc", "weekly", 0.8),
        // Galería de trabajos reales: sin ninguno publicado lleva noindex
        ...((await casosReales()).length ? [pagina("/trabajos-reales", "weekly", 0.6)] : []),
        ...GUIAS.map((g) => pagina(`/cnc/${g.slug}`, "weekly", 0.8)),
        ...(await ciudadesIndexables()).map((r) => pagina(r, "weekly", 0.7)),
      ]
    }
    case "servicios":
      // Redirigen y quedan fuera del mapa: generador-2d-3d y sus generadores (a
      // /disenar) y laboratorio-cam (a /fabricacion)
      return SERVICIOS.filter(
        (s) =>
          s.slug !== "generador-2d-3d" &&
          s.slug !== "generador-2d-3d/despiece-muebles" && // → /cam/muebles
          !HERRAMIENTAS_DISENO.some((h) => s.slug === `generador-2d-3d/${h.slug}`) &&
          !s.slug.startsWith("laboratorio-cam")
      ).map((s) => pagina(`/servicios/${s.slug}`, "weekly", s.padre ? 0.7 : 0.8))
    case "categorias":
      return (await categorias()).map((h) => pagina(`/categories/${h}`, "daily", 0.8))
    case "productos":
      return (await productos()).map((p) => pagina(`/products/${p.handle}`, "weekly", 0.7, p.fecha))
    case "talleres":
      // Sin la lista el mapa perdería cientos de perfiles: se sigue sirviendo el anterior
      await exigirDirectorio()
      return [
        ...(await listarTalleres().catch(() => [])).map((t) => pagina(`/talleres/${encodeURIComponent(t.handle)}`, "weekly", 0.6)),
        // Cada taller con cotizador en línea tiene su página /t/<slug> (sube tu archivo y pide cotización): faltaban en el mapa
        ...(await leerDirectorio()).filter((t) => /^[a-z0-9-]{1,60}$/.test(t.slug)).map((t) => pagina(`/t/${t.slug}`, "weekly", 0.6)),
        // "Talleres CNC en <estado>": sólo los estados con suficientes empresas (lib/seo/estados.ts)
        ...(await estadosIndexables()).map((x) => pagina(rutaEstado(x.ciudad), "weekly", 0.7)),
        // "Corte láser en <estado>", "Router CNC en <estado>"…: sólo con suficientes talleres de ese servicio
        ...(await serviciosEstadoIndexables()).map((x) => pagina(rutaServicioEstado(x.ciudad, x.clave), "weekly", 0.7)),
        // Perfiles no reclamados: sólo los que tienen descripción (los demás son
        // noindex) y cuyo slug la ruta [slug] puede servir tal cual: uno con
        // diagonales o acentos daba 404 (24 nov 2026)
        ...(await (async () => {
          // Una sola URL por empresa: las repetidas (4atools.com y 4atools.mx) apuntan a su canónica
          const todas = (await directorioMexico()).filter((e) => e.servicios && esSlugDirectorio(e.slug))
          const vistas = new Set<string>()
          return todas
            .sort((a, b) => a.slug.localeCompare(b.slug))
            .filter((e) => {
              const k = `${sinAcentos(nombreVisible(e))}|${sinAcentos(e.ciudad || "")}`
              if (vistas.has(k)) return false
              vistas.add(k)
              return true
            })
            .map((e) => pagina(`/talleres/directorio/${e.slug}`, "monthly", 0.3))
        })()),
      ]
    case "articulos": {
      const [{ learning_articles }, { courses }, { trabajos }] = await Promise.all([
        listLearningArticles({ limit: 200 }).catch(() => ({ learning_articles: [] as { slug: string; published_at: string | null }[] })),
        listCourses({ limit: 200 }).catch(() => ({ courses: [] as { slug: string; published_at: string | null }[] })),
        trabajosAbiertos({ limit: 60 }),
      ])
      // De los trabajos sólo van los abiertos: uno cerrado sale del índice (noindex).
      return [
        ...learning_articles.map((a) => pagina(`/foro-cnc/blog/${a.slug}`, "monthly", 0.6, a.published_at ? new Date(a.published_at) : undefined)),
        ...courses.map((c) => pagina(`/aprendizaje-cnc/cursos/${c.slug}`, "weekly", 0.7, c.published_at ? new Date(c.published_at) : undefined)),
        pagina("/trabajos", "daily", 0.8),
        // Licitaciones de gobierno: la página general y una por estado (14 dic 2026)
        pagina("/licitaciones-gobierno", "daily", 0.8),
        ...ESTADOS_LICITACION.map((e) => pagina(`/licitaciones-gobierno/${e.slug}`, "daily", 0.7)),
        ...trabajos.map((t) => pagina(`/trabajos/${t.folio}`, "daily", 0.6, new Date(t.creada))),
      ]
    }
    case "maquinas": {
      // Catálogo de maquinaria: la portada, los tipos con máquinas y cada modelo
      const ini = await inicioMaquinas()
      if (!ini) {
        // Con un error, Next conserva el mapa anterior; uno casi vacío se quedaba 1 h
        if (process.env.NEXT_PHASE !== "phase-production-build") throw new Error("El API no contestó: se conserva el mapa anterior")
        return [pagina("/maquinas", "daily", 0.8)]
      }
      const conMaquinas = ini.categorias.filter((c) => (c.total || 0) > 0)
      const listas = (await Promise.all(conMaquinas.map((c) => categoriaMaquinas(c.slug)))).filter(Boolean) as NonNullable<Awaited<ReturnType<typeof categoriaMaquinas>>>[]
      const modelos = listas.flatMap((d) => d.maquinas)
      // "para <uso>" y "en <ciudad>" sólo con suficientes máquinas (las demás llevan noindex)
      const landings = listas.flatMap((d) => {
        const l = landingsDe(d.maquinas, CIUDADES)
        return [
          ...l.etiquetas.filter((e) => e.total >= MIN_INDEXAR).map((e) => `/maquinas/${d.categoria.slug}/para/${e.slug}`),
          ...l.ciudades.filter((c) => c.total >= MIN_INDEXAR).map((c) => `/maquinas/${d.categoria.slug}/en/${c.slug}`),
        ]
      })
      return [
        pagina("/maquinas", "daily", 0.8),
        pagina("/maquinas/vender", "monthly", 0.6),
        ...conMaquinas.map((c) => pagina(`/maquinas/${c.slug}`, "daily", 0.8)),
        ...modelos.map((m) => pagina(rutaModelo(m), "weekly", 0.7)),
        ...landings.map((r) => pagina(r, "weekly", 0.6)),
      ]
    }
    case "foro": {
      const [secs, temas] = await Promise.all([secciones().catch(() => null), temasParaMapa().catch(() => [])])
      if (!secs) return []
      const fijas = new Set(FIJAS.map(([r]) => r))
      return [
        pagina("/foro-cnc", "daily", 0.8),
        ...secs.filter((s) => !fijas.has(`/foro-cnc/${s.slug}`)).map((s) => pagina(`/foro-cnc/${s.slug}`, "daily", 0.7, s.ultima ? new Date(s.ultima) : undefined)),
        ...temas.map((t) => pagina(t.url, "weekly", 0.6, new Date(t.fecha))),
      ]
    }
  }
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

export function xmlUrlset(lista: Entrada[]): string {
  const vistas = new Set<string>()
  const filas = lista
    .filter((e) => (vistas.has(e.url) ? false : (vistas.add(e.url), true)))
    .map(
      (e) =>
        "<url>" +
        `<loc>${esc(e.url)}</loc>` +
        Object.entries(e.alternates || {})
          .map(([l, h]) => `<xhtml:link rel="alternate" hreflang="${l}" href="${esc(h)}"/>`)
          .join("") +
        (e.lastModified && !isNaN(e.lastModified.getTime()) ? `<lastmod>${e.lastModified.toISOString()}</lastmod>` : "") +
        (e.changeFrequency ? `<changefreq>${e.changeFrequency}</changefreq>` : "") +
        (e.priority != null ? `<priority>${e.priority}</priority>` : "") +
        "</url>"
    )
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${filas.join("\n")}\n</urlset>\n`
}

export function xmlIndice(): string {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${ARCHIVOS_MAPA.map(
    (a) => `<sitemap><loc>${SITIO_CANONICO}/sitemaps/${a}.xml</loc></sitemap>`
  ).join("\n")}\n</sitemapindex>\n`
}
