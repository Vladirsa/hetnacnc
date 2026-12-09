import { metaEnIdioma } from "@/i18n/servidor"
import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"

import { ServicioPagina } from "@/components/hetna/ServicioPagina"
import { listarRecursos } from "@/lib/hetna/recursos-academia"
import { Academia } from "@/components/hetna/academia/Academia"
import { getCategoryByHandle } from "@/lib/data/categories"
import { listProducts } from "@/lib/data/products"
import { buscarServicio } from "@/components/hetna/servicios-datos"
import { CotizadorLanding } from "@/components/hetna/taller/CotizadorLanding"
import { listLearningArticles } from "@/lib/data/learning-articles"
import { listCourses } from "@/lib/data/courses"

type Props = {
  params: Promise<{ locale: string; ruta: string[] }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

async function generateMetadataEs({ params }: Props): Promise<Metadata> {
  const { ruta } = await params
  const s = buscarServicio((ruta || []).join("/"))
  if (!s) return {}
  // La dirección canónica es la de la ruta pedida (las ligas viejas redirigen antes)
  const alternates = { canonical: `https://hetnacnc.com/mx/servicios/${(ruta || []).map(encodeURIComponent).join("/")}` }
  if (s.slug === "cotizador-cnc") {
    return {
      // Versión en inglés para talleres de EE. UU. (/us/cotizador)
      alternates: {
        ...alternates,
        languages: { "es-MX": alternates.canonical, "en-US": "https://hetnacnc.com/us/cotizador", "x-default": alternates.canonical },
      },
      title: { absolute: "App HETNA CNC para talleres: cotiza, cobra y controla tu taller" },
      description: "App para talleres de router, láser, plasma e impresión 3D: cotizaciones con tus costos, clientes, avances, gastos e inventario. Web y Android, gratis.",
    }
  }
  if (s.slug === "aprendizaje-cnc") {
    return {
      alternates,
      // Ronda 15: el título prometía cursos de láser y plasma que todavía no hay
      title: "Academia CNC: cursos, libros y recursos gratis para aprender CNC",
      description: "Cursos y libros de CNC en español que publican talleres de México, y una biblioteca gratis de recursos. El catálogo va creciendo.",
    }
  }
  return { alternates, title: s.nombre, description: s.resumen }
}

export default async function ServicioRuta({ params, searchParams }: Props) {
  const { ruta, locale } = await params
  const clave = (ruta || []).join("/")
  // la antigua Calculadora CNC ahora es la Calculadora CNC profesional (/calculadora-cnc)
  if (clave === "calculadora-cnc") redirect(`/${locale}/calculadora-cnc`)
  // El Copiloto IA se retiró (costaba más de lo que aportaba); sus calculadoras
  // viven en la Calculadora CNC, así que las ligas viejas van para allá.
  if (clave === "copiloto-ia-cnc") redirect(`/${locale}/calculadora-cnc`)
  const s = buscarServicio(clave)
  if (!s) notFound()

  // La app HETNA CNC para talleres (Flutter, /cotizador/): esta página la
  // presenta, con instalación y planes; los botones abren la app real. Si un
  // generador manda un archivo (?archivo=generador) la página abre el
  // cotizador rápido embebido.
  if (s.slug === "cotizador-cnc") return <CotizadorLanding locale={locale} />

  // Los generadores gratis ya no se abren aquí: /servicios/generador-2d-3d/<herramienta>
  // redirige al espacio "Diseñar y escanear" (/disenar, ver next.config).

  if (s.slug === "aprendizaje-cnc") {
    const [{ learning_articles }, { courses }, libros, recursos] = await Promise.all([
      listLearningArticles({ limit: 9 }),
      listCourses({ limit: 60 }),
      librosAcademia(locale),
      listarRecursos(),
    ])
    return <Academia cursos={courses} articulos={learning_articles} libros={libros} recursos={recursos} />
  }

  return <ServicioPagina s={s} />
}

// Los libros y PDF que publican los talleres (categoría "Libros y PDF", ver
// packages/api/src/lib/publicar-libro.ts). Si la categoría aún no existe, nada.
async function librosAcademia(locale: string) {
  try {
    const cat = await getCategoryByHandle("libros-y-pdf")
    if (!cat?.id) return []
    const { response } = await listProducts({
      countryCode: locale,
      category_id: cat.id,
      queryParams: { limit: 12, fields: "*variants.calculated_price,+metadata,+subtitle,+thumbnail" } as never,
    })
    return response.products
  } catch {
    return []
  }
}

// Título y descripción en el idioma de la página (src/i18n/servidor.ts)
export async function generateMetadata(...args: Parameters<typeof generateMetadataEs>) {
  return metaEnIdioma(await generateMetadataEs(...args))
}
