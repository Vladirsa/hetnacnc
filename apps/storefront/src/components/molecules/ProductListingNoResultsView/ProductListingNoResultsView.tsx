import { T } from "@/components/hetna/i18n/Idioma"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { EMPRESA } from "@/lib/hetna/empresa"

// Cuando una categoría o una búsqueda no tiene productos (auditoría de mejoras,
// tarea 1: catálogo honesto). Nunca una página en blanco: se ofrece cotizarlo,
// por la web o por WhatsApp, más las categorías que sí tienen productos.
//
// Prueba 3 (dic 2026): "No hay stock publicado" confundía en una búsqueda
// (sonaba a producto agotado). Con búsqueda ahora dice "No encontramos «x»"
// y ofrece las herramientas y la ayuda más buscadas.
type Props = {
  /** Lo que se buscó, para el mensaje de WhatsApp */
  busqueda?: string
  /** Categorías con productos (las arma el servidor con lib/hetna/catalogo) */
  sugerencias?: { nombre: string; handle: string }[]
  /** Ronda 4: arriba ya salió una página de ayuda que responde la búsqueda */
  conAyuda?: boolean
  /** Ronda 4: /cotizar con lo buscado ya escrito */
  cotizarHref?: string
}

// Si no llegan sugerencias (listado del lado del navegador), estas siempre existen
const SIEMPRE = [
  { nombre: "Diseños DXF y STL desde $30", href: "/categories" },
  { nombre: "Fabricación a la medida", href: "/fabricacion" },
]

// Lo que más se busca y no es un producto (prueba 3: envío, G-code, contacto…)
const AYUDA = [
  { nombre: "DXF a G-code", href: "/cam/subir" },
  { nombre: "Herramientas CNC", href: "/herramientas-cnc" },
  { nombre: "Envíos", href: "/servicios/envios-hetna" },
  { nombre: "Preguntas frecuentes", href: "/preguntas-frecuentes" },
  { nombre: "Contacto y WhatsApp", href: "/contacto" },
]

const ProductListingNoResultsView = ({ busqueda, sugerencias, conAyuda = false, cotizarHref }: Props) => {
  const texto = busqueda
    ? `Hola HETNA CNC, busco "${busqueda}" y no lo encontré en la tienda. ¿Me lo pueden cotizar?`
    : "Hola HETNA CNC, busco un producto que no encontré en la tienda. ¿Me lo pueden cotizar?"
  const enlaces = sugerencias?.length
    ? sugerencias.map((s) => ({ nombre: s.nombre, href: `/categories/${s.handle}` }))
    : SIEMPRE
  return (
    <div
      className="my-10 w-full rounded-2xl border border-[#E7E4DC] bg-white px-6 py-10 text-center"
      data-testid="product-listing-no-results-view"
    >
      <h2 className="text-2xl font-extrabold text-[#142033]">
        {busqueda && conAyuda ? (
          // Ronda 4 (dic 2026): buscar "devolucion" mostraba la tarjeta de
          // Devoluciones y a la vez "No encontramos «devolucion»"
          <T>No hay productos con esas palabras</T>
        ) : busqueda ? (
          <>
            <T>No encontramos</T> «{busqueda}»
          </>
        ) : (
          <T>Todavía no hay productos publicados aquí</T>
        )}
      </h2>
      <p className="mx-auto mt-3 max-w-xl text-[15px] text-[#6B675C]">
        {busqueda && conAyuda ? (
          <T>La página que buscas está arriba. Si es una pieza o un producto, pídelo y te lo cotizamos con talleres y proveedores de todo México.</T>
        ) : busqueda ? (
          <T>Prueba con otras palabras o revisa las herramientas y la ayuda de abajo. Si es una pieza o un producto, pídelo y te lo cotizamos con talleres y proveedores de todo México.</T>
        ) : (
          <T>Pídelo y te lo cotizamos con talleres y proveedores de todo México.</T>
        )}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <LocalizedClientLink
          href={cotizarHref || "/cotizar"}
          className="rounded-xl bg-[#C2560A] px-5 py-3 text-sm font-semibold text-white hover:brightness-110"
        >
          <T>Pedir cotización</T>
        </LocalizedClientLink>
        <a
          href={`https://wa.me/${EMPRESA.whatsapp}?text=${encodeURIComponent(texto)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-xl border border-[#1F9D55] px-5 py-3 text-sm font-semibold text-[#17803F] hover:bg-[#1F9D55] hover:text-white"
        >
          <T>Pedir por WhatsApp</T>
        </a>
      </div>
      {busqueda && (
        <div className="mt-8">
          <p className="text-[13px] font-semibold uppercase tracking-wide text-[#8A887F]"><T>Herramientas y ayuda</T></p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            {AYUDA.map((e) => (
              <LocalizedClientLink
                key={e.href}
                href={e.href}
                className="inline-flex min-h-[44px] items-center rounded-full border border-[#E7E4DC] bg-white px-4 py-2 text-[14px] font-semibold text-[#142033] hover:border-[#C2560A]"
              >
                <T>{e.nombre}</T>
              </LocalizedClientLink>
            ))}
          </div>
        </div>
      )}
      <div className="mt-8">
        <p className="text-[13px] font-semibold uppercase tracking-wide text-[#8A887F]"><T>Lo que sí tenemos</T></p>
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          {enlaces.map((e) => (
            <LocalizedClientLink
              key={e.href}
              href={e.href}
              className="rounded-full border border-[#E7E4DC] bg-[#FAF6EF] px-4 py-2 text-[14px] font-semibold text-[#142033] hover:border-[#C2560A]"
            >
              <T>{e.nombre}</T>
            </LocalizedClientLink>
          ))}
        </div>
      </div>
    </div>
  )
}

export default ProductListingNoResultsView
