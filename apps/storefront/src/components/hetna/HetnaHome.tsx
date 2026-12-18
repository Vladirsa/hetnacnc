import { Suspense } from "react"
// Pasa por ImagenSegura: estas direcciones vienen de la base o del
// navegador, y next/image TRUENA con las que no empiezan en "/" o
// "https://" (una vista previa "blob:", por ejemplo).
import { AvisosNovedades } from "@/components/hetna/push/AvisosNovedades"
import { TS } from "@/i18n/TS"
import { ImagenSegura as Image } from '@/components/hetna/ImagenSegura'
import fs from "fs"
import path from "path"

import { HttpTypes } from "@medusajs/types"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import HeroFijo, { VenderConNosotros } from "@/components/hetna/HeroFijo"
import CasosReales from "@/components/hetna/CasosReales"
import BarraConfianza from "@/components/hetna/BarraConfianza"
import ProcesoClienteTaller from "./ProcesoClienteTaller"
import CarruselColeccion from "./CarruselColeccion"
import CategoriasVisuales from "./CategoriasVisuales"
import EstadisticasConfianza from "@/components/hetna/EstadisticasConfianza"
import { CifrasHetna } from "@/components/hetna/CifrasHetna"
import { FilasProductos } from "@/components/hetna/FilasProductos"
import BannersInicio from "./BannersInicio"
import CarruselTalleres from "./CarruselTalleres"
import ResenasInicio from "./ResenasInicio"
import VistosRecientemente from "./VistosRecientemente"
import { listCategories } from "@/lib/data/categories"
import { categoriasConProductos, podarArbol } from "@/lib/hetna/catalogo"
import { listLearningArticles } from "@/lib/data/learning-articles"

const WHATSAPP_NUMERO =
  process.env.NEXT_PUBLIC_WHATSAPP_DEFAULT || "522217076014"

const whatsappLink = (mensaje: string) =>
  `https://wa.me/${WHATSAPP_NUMERO}?text=${encodeURIComponent(mensaje)}`

// Fotos del carrusel: van en apps/storefront/public/images/hero/.
// Si una foto no existe en el servidor, esa diapositiva usa el fondo industrial dibujado con CSS.
const fotoHero = (archivo: string) => {
  try {
    return fs.existsSync(path.join(process.cwd(), "public", "images", "hero", archivo))
      ? `/images/hero/${archivo}`
      : null
  } catch {
    return null
  }
}

const Icono = ({ nombre, size = 28 }: { nombre: string; size?: number }) => {
  const p = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.5,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  }
  switch (nombre) {
    case "diseno":
      return (
        <svg {...p}>
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <line x1="3" y1="9" x2="21" y2="9" />
          <line x1="9" y1="21" x2="9" y2="9" />
          <circle cx="15" cy="15" r="2.4" />
        </svg>
      )
    case "lapiz":
      return (
        <svg {...p}>
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
        </svg>
      )
    case "maquila":
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="3" />
          <path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" />
        </svg>
      )
    case "tienda":
      return (
        <svg {...p}>
          <path d="M3 9l1.5-5h15L21 9" />
          <path d="M4 9v11h16V9" />
          <path d="M9 20v-6h6v6" />
        </svg>
      )
    case "servicios":
      return (
        <svg {...p}>
          <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.1-.4-.4-2.1z" />
        </svg>
      )
    case "recursos":
      return (
        <svg {...p}>
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </svg>
      )
    case "marketplace":
      return (
        <svg {...p}>
          <circle cx="9" cy="8" r="3" />
          <circle cx="17" cy="9" r="2.5" />
          <path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" />
          <path d="M15 14.5c.6-.3 1.3-.5 2-.5 2.5 0 4 1.8 4 4.5" />
        </svg>
      )
    case "cotizador":
      return (
        <svg {...p}>
          <rect x="3" y="4" width="18" height="14" rx="2" />
          <line x1="7" y1="9" x2="17" y2="9" />
          <line x1="7" y1="13" x2="13" y2="13" />
        </svg>
      )
    case "calculadora":
      return (
        <svg {...p}>
          <rect x="4" y="2" width="16" height="20" rx="2" />
          <line x1="8" y1="6" x2="16" y2="6" />
          <line x1="8" y1="11" x2="8" y2="11.01" />
          <line x1="12" y1="11" x2="12" y2="11.01" />
          <line x1="16" y1="11" x2="16" y2="11.01" />
          <line x1="8" y1="15" x2="8" y2="15.01" />
          <line x1="12" y1="15" x2="12" y2="15.01" />
          <line x1="16" y1="15" x2="16" y2="15.01" />
        </svg>
      )
    case "visor":
      return (
        <svg {...p}>
          <path d="M2 12l10-7 10 7-10 7z" />
          <path d="M2 12v5l10 7 10-7v-5" />
        </svg>
      )
    case "torno":
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="8" />
          <circle cx="12" cy="12" r="3.2" />
        </svg>
      )
    case "envio":
      return (
        <svg {...p}>
          <rect x="1" y="6" width="14" height="11" rx="1" />
          <path d="M15 10h4l3 3v4h-7z" />
          <circle cx="6" cy="18.5" r="1.5" />
          <circle cx="18" cy="18.5" r="1.5" />
        </svg>
      )
    case "pago":
      return (
        <svg {...p}>
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <line x1="2" y1="10" x2="22" y2="10" />
          <line x1="6" y1="15" x2="10" y2="15" />
        </svg>
      )
    case "whatsapp":
      return (
        <svg {...p}>
          <path d="M21 11.5a8.5 8.5 0 0 1-12.4 7.6L3 20l1-5.4A8.5 8.5 0 1 1 21 11.5z" />
        </svg>
      )
    case "check":
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="9" />
          <path d="M8.5 12.5l2.5 2.5 4.5-5" />
        </svg>
      )
    case "mexico":
      return (
        <svg {...p}>
          <path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z" />
          <circle cx="12" cy="10" r="2.5" />
        </svg>
      )
    default:
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="9" />
        </svg>
      )
  }
}

const normaliza = (t?: string | null) =>
  (t || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()

const iconoGrupo = (nombre: string) => {
  const n = normaliza(nombre)
  if (n.includes("tienda")) return "tienda"
  if (n.includes("servicio")) return "servicios"
  if (n.includes("recurso")) return "recursos"
  if (n.includes("marketplace")) return "marketplace"
  return "diseno"
}

const herramientas = [
  { nombre: "Cotizador CNC", icono: "cotizador" },
  { nombre: "Calculadora de corte", icono: "calculadora" },
  { nombre: "Visor de archivos", icono: "visor" },
  { nombre: "Calculadora de torno", icono: "torno" },
]

const confianza = [
  { texto: "Envíos a toda la República", icono: "envio" },
  { texto: "Paga con tarjeta o Mercado Pago", icono: "pago" },
  { texto: "Atención directa por WhatsApp", icono: "whatsapp" },
  { texto: "Hecho en México", icono: "mexico" },
]

// Cada sección de abajo llega por su cuenta (streaming): antes la portada no
// mandaba nada hasta que terminaba la más lenta (talleres, ofertas, reseñas…).
async function CategoriasConProductos({ parentCategories }: { parentCategories: HttpTypes.StoreProductCategory[] }) {
  return <CategoriasVisuales categorias={podarArbol(parentCategories, await categoriasConProductos())} />
}

export const HetnaHome = async ({ locale }: { locale: string }) => {
  // Categorías y artículos no dependen entre sí: se piden a la vez
  const [cats, { learning_articles: articulosAprendizaje }] = await Promise.all([
    listCategories({ query: { include_ancestors_tree: true } }).catch(() => ({ categories: [], parentCategories: [] })),
    listLearningArticles({ limit: 3 }),
  ])
  const { categories, parentCategories } = cats as {
    categories: HttpTypes.StoreProductCategory[]
    parentCategories: HttpTypes.StoreProductCategory[]
  }

  // Busca una categoria por nombre para ligar las tarjetas de "Asi trabajamos"
  const ligaCategoria = (nombre: string) => {
    const buscado = normaliza(nombre)
    const c = [...categories, ...parentCategories].find(
      (x) => normaliza(x.name) === buscado
    )
    return c ? `/categories/${c.handle}` : "/categories"
  }

  const hijosDe = (padre: HttpTypes.StoreProductCategory) => {
    const hijos = categories.filter((c) => c.parent_category_id === padre.id)
    return hijos.length ? hijos : padre.category_children || []
  }

  const formas = [
    {
      icono: "diseno",
      titulo: "Compra el diseño",
      texto:
        "¿Ya tienes máquina? Descarga archivos DXF, SVG y STL listos para cortar.",
      accion: "Ver diseños",
      href: ligaCategoria("Diseños CNC"),
    },
    {
      icono: "lapiz",
      titulo: "Te lo diseñamos",
      texto:
        "¿Tienes la idea pero no el archivo? Lo diseñamos en CAD/CAM a tu medida.",
      accion: "Diseño a la medida",
      href: ligaCategoria("Software CAD/CAM"),
    },
    {
      icono: "maquila",
      titulo: "Te lo maquilamos",
      texto:
        "¿No tienes cómo cortarlo? Lo fabricamos en router, láser o plasma.",
      accion: "Servicio de maquila",
      href: ligaCategoria("Maquinado CNC"),
    },
  ]

  const slides: unknown[] = [
    {
      etiqueta: "Marketplace CNC de México",
      titulo: "Todo lo que tu taller CNC necesita, en un solo lugar",
      texto:
        "Diseños listos para cortar y fabricación a la medida con talleres de todo México. Máquinas, herramientas y materiales, bajo cotización.",
      foto: fotoHero("hetna-hero.jpg"),
      alt: "Router CNC cortando madera en un taller",
      botones: [
        { texto: "Explorar tienda", href: "/categories" },
        { texto: "Cotizar proyecto", href: "/servicios/cotizador-cnc" },
      ],
    },
    {
      etiqueta: "Muebles a tu medida",
      titulo: "Diseña tu cocina o clóset y mándalo a cortar en CNC",
      texto:
        "Arma gabinetes, roperos y libreros por módulos. Saca el despiece, las hojas y el DXF, y cotízalo con talleres cerca. Diseñar y cotizar es gratis.",
      foto: fotoHero("hero-muebles.jpg") ?? fotoHero("hetna-hero.jpg"),
      alt: "Mueble de melamina diseñado por módulos",
      botones: [
        { texto: "Diseñar mueble", href: "/cam/muebles?modo=guiado" },
        { texto: "Cotizar con talleres", href: "/cotizar" },
      ],
    },
    {
      etiqueta: "Corte y grabado láser",
      titulo: "Corte láser en madera, MDF y acrílico",
      texto:
        "Envía tu archivo y te cotizamos el corte, o compra diseños listos para tu máquina láser.",
      foto: fotoHero("hero-laser.jpg"),
      alt: "Láser CO2 cortando triplay",
      botones: [
        { texto: "Cotizar corte láser", href: "/servicios/cotizador-cnc?servicio=laser" },
        { texto: "Ver diseños", href: ligaCategoria("Diseños CNC") },
      ],
    },
    {
      etiqueta: "Corte por plasma",
      titulo: "Plasma CNC para lámina y placa de acero",
      texto:
        "Rejas, letreros, piezas y estructuras metálicas cortadas a la medida.",
      foto: fotoHero("hero-plasma.jpg"),
      alt: "Mesa de plasma CNC cortando placa de acero",
      botones: [
        { texto: "Cotizar corte plasma", href: "/servicios/cotizador-cnc?servicio=plasma" },
        { texto: "Ver plasma", href: ligaCategoria("Plasma CNC") },
      ],
    },
    {
      etiqueta: "Impresión 3D y prototipos",
      titulo: "De tu idea a la pieza en 3D",
      texto:
        "Modelamos tu pieza, la imprimimos o te entregamos el archivo listo para fabricar.",
      foto: fotoHero("hero-3d.jpg"),
      alt: "Impresora 3D fabricando una pieza",
      botones: [
        {
          texto: "Cotizar impresión 3D",
          href: whatsappLink("Hola HETNA CNC, quiero cotizar una impresión 3D"),
          externo: true,
        },
        { texto: "Diseño 2D / 3D", href: "/servicios/generador-2d-3d" },
      ],
    },
    {
      etiqueta: "Grabado en metal",
      titulo: "Grabado láser de fibra en acero y aluminio",
      texto:
        "Placas, herramientas, piezas industriales y marcaje permanente.",
      foto: fotoHero("hero-fibra.jpg"),
      alt: "Láser de fibra grabando una placa de acero",
      botones: [
        {
          texto: "Cotizar grabado",
          href: whatsappLink("Hola HETNA CNC, quiero cotizar un grabado láser en metal"),
          externo: true,
        },
        { texto: "Ver máquinas láser", href: ligaCategoria("Láser CNC") },
      ],
    },
  ]

  return (
    <div className="w-full bg-[#FFFFFF] text-[#1B1B18]">
      {/* Tarea 3 de la auditoría de mejoras: héroe fijo con una sola acción y,
          justo debajo, productos reales con precio */}
      {/* Jerarquía (auditoría del 19 nov 2026), de lo que vende a lo que informa:
          1. Héroe con una sola acción
          2. Confianza en una franja corta (pago protegido, talleres verificados)
          3. Productos: cada uno UNA sola vez, agrupados por tipo
          4. Cómo funciona y categorías
          5. Casos reales, aprendizaje y vender con nosotros */}
      <HeroFijo />
      {/* Diseño parte 2 (1 dic 2026): categorías y la primera fila de productos
          en la primera pantalla; los 2 banners del mes (lib/hetna/banners-mes.ts o
          Publicidad → inicio_banners) y la franja de confianza, después de la primera fila */}
      <FilasProductos
        locale={locale}
        despuesDePrimera={
          <>
            <BannersInicio locale={locale} />
            <BarraConfianza />
          </>
        }
      />
      <VistosRecientemente />
      <div className="cv-auto"><Suspense fallback={<div className="min-h-[420px]" aria-hidden="true" />}><CarruselTalleres /></Suspense></div>
      {/* Aviso de productos nuevos en el celular, sin cuenta (28 nov 2026) */}
      <div className="px-4 pb-2 lg:px-16">
        <AvisosNovedades compacto />
      </div>
      {/* Lo de abajo no se acomoda ni se pinta hasta que el cliente se acerca (.cv-auto) */}
      <div className="cv-auto"><Suspense fallback={<div className="min-h-[420px]" aria-hidden="true" />}><CarruselColeccion locale={locale} handle="de-talleres" titulo="Productos de nuestros talleres" subtitulo="Fabricados y vendidos por talleres y proveedores de México" /></Suspense></div>
      <div className="cv-auto"><Suspense fallback={<div className="min-h-[420px]" aria-hidden="true" />}><CarruselColeccion locale={locale} handle="mejor-calificados" titulo="Los mejor calificados" subtitulo="Lo que más recomiendan nuestros clientes" fondo /></Suspense></div>
      <div className="cv-auto"><Suspense fallback={<div className="min-h-[420px]" aria-hidden="true" />}><ResenasInicio /></Suspense></div>
      <div className="cv-auto"><ProcesoClienteTaller /></div>

      <div className="cv-auto"><Suspense fallback={<div className="min-h-[420px]" aria-hidden="true" />}><CategoriasConProductos parentCategories={parentCategories} /></Suspense></div>
      <div className="cv-auto"><Suspense fallback={<div className="min-h-[420px]" aria-hidden="true" />}><CasosReales /></Suspense></div>

      {/* Aprendizaje CNC: artículos reales, solo si ya hay contenido publicado */}
      {articulosAprendizaje.length > 0 && (
        <section className="cv-auto px-4 lg:px-16 pb-10">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-[20px] font-semibold m-0">
              <TS>Aprendizaje CNC</TS>
            </h2>
            <LocalizedClientLink
              href="/servicios/aprendizaje-cnc"
              className="text-[13.5px] font-semibold text-[#B34D07] hover:underline"
            >
              <TS>Ver todo</TS>
            </LocalizedClientLink>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {articulosAprendizaje.map((a) => (
              <LocalizedClientLink
                key={a.id}
                href={`/foro-cnc/blog/${a.slug}`}
                className="group bg-white border border-[#E7E4DC] rounded-[14px] overflow-hidden flex flex-col hover:border-[#C2560A] hover:shadow-[0_8px_24px_rgba(27,27,24,0.08)] transition"
              >
                {a.cover_image_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <Image                     src={a.cover_image_url}
                    alt={a.title}
                    className="w-full aspect-video object-cover"
                  width={300} height={300} />
                )}
                <div className="p-4 flex flex-col gap-2">
                  <h3 className="font-display text-[15.5px] font-bold m-0 text-[#1B1B18] line-clamp-2">
                    <TS>{a.title}</TS>
                  </h3>
                  <p className="m-0 text-[13px] text-[#6B6A63] leading-relaxed line-clamp-2">
                    <TS>{a.excerpt}</TS>
                  </p>
                </div>
              </LocalizedClientLink>
            ))}
          </div>
        </section>
      )}

      {/* <EstadisticasConfianza /> oculto: datos de relleno hasta tener cifras reales */}
      {/* Cifras reales: sólo aparece con 10 talleres o más */}
      <div className="cv-auto"><Suspense fallback={<div className="min-h-[420px]" aria-hidden="true" />}><CifrasHetna /></Suspense></div>
      <div className="cv-auto"><VenderConNosotros /></div>
    </div>
  )
}
