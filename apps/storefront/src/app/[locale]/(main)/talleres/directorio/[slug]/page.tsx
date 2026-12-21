import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { QuitarPerfil, SolicitudDirectorio } from "@/components/hetna/taller/SolicitudDirectorio"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { descripcionCorta } from "@/lib/helpers/seo"
import { NOMBRE_TIPO, empresaPorSlug, nombreVisible, slugCanonico } from "@/lib/hetna/directorio"
import { listarTalleres } from "@/lib/hetna/talleres"
import { CIUDADES, guiaPorSlug, h1EnCiudad } from "@/lib/seo/guias"
import { PAGINAS_SERVICIO, SERVICIOS_ESTADO, lugarSeo, rutaEstado, rutaServicioEstado } from "@/lib/seo/estados"
import { listaServicios, schemaPerfil } from "@/lib/seo/perfil-directorio"
import { JsonLd } from "@/components/hetna/JsonLd"

// Perfil NO RECLAMADO de una empresa del directorio (lib/hetna/directorio.ts).
// Confianza ante todo: dice claramente que la empresa no es parte de HETNA, de
// dónde salen los datos, qué pasa con la solicitud del cliente y cómo la empresa
// puede reclamar o quitar su perfil.

export const revalidate = 3600

type Props = { params: Promise<{ slug: string; locale: string }> }

async function generateMetadataEs({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const e = await empresaPorSlug(slug)
  if (!e) return { robots: { index: false } }
  const donde = [e.ciudad, e.estado].filter(Boolean).join(", ")
  // Nombre limpio ("Inicio" del sitio fuera) y título corto: Google corta en ~60 caracteres
  const nombre = nombreVisible(e)
  // SEO 5 dic 2026: la gente busca la empresa por nombre + ciudad ("maqma celaya")
  // y quiere saber dónde está, qué hace y cómo pedirle precio. Salíamos en 5.º-9.º
  // lugar con 0 clics: el título ahora dice eso. Google corta en ~60 caracteres.
  const lugarCorto = e.ciudad || e.estado || ""
  const conLugar = `${nombre}${lugarCorto ? ` en ${lugarCorto}` : ""}`
  const titulo =
    conLugar.length <= 30 ? `${conLugar}: servicios, ubicación y cotización`
    : conLugar.length <= 42 ? `${conLugar}: servicios y cotización`
    : conLugar.length <= 60 ? conLugar
    : nombre
  const canonico = await slugCanonico(e)
  const queHace = (e.servicios || NOMBRE_TIPO[e.tipo] || "").replace(/\s+/g, " ").trim()
  return {
    title: { absolute: titulo.length <= 52 ? `${titulo} | HETNA` : titulo },
    description: descripcionCorta(
      `${nombre}${donde ? ` (${donde})` : ""}: ${queHace}. Ve sus servicios y zona, y pide cotización gratis; compárala con otros talleres CNC cercanos en HETNA.`
    ),
    alternates: { canonical: `https://hetnacnc.com/mx/talleres/directorio/${canonico}` },
    // Perfil vacío fuera de Google (plan SEO del 27 nov 2026, riesgo 1): se indexa
    // con servicios y lugar, o con una descripción de servicios con sustancia. La
    // regla «servicios y ciudad» a secas sacaba 105 perfiles con 545 impresiones
    // en 3 meses (perfiles con buena descripción y sin ciudad en la hoja); ésta
    // saca sólo los de verdad vacíos (19 perfiles, 14 impresiones).
    robots: perfilIndexable(e) ? undefined : { index: false, follow: true },
  }
}

const CAJA = "rounded-2xl border border-[#E7E4DC] bg-white p-6 sm:p-8"

// Calculadora de precio al instante que corresponde a lo que hace la empresa
function calculadoraDe(texto: string): { href: string; nombre: string } {
  const t = texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
  if (/plasma|oxicorte/.test(t)) return { href: "/cotizar/corte-plasma", nombre: "corte plasma" }
  if (/laser/.test(t)) return { href: "/cotizar/corte-laser", nombre: "corte láser" }
  if (/impresion 3d|impresora 3d|3d print/.test(t)) return { href: "/cotizar/impresion-3d", nombre: "impresión 3D" }
  return { href: "/cotizar/router-cnc", nombre: "router CNC" }
}

function perfilIndexable(e: { servicios?: string; ciudad?: string; estado?: string; region?: string; largoOriginal?: number }) {
  const servicios = (e.servicios || "").trim()
  // Largo como venía en la hoja: limpiar el texto (dic 2026) no cambia qué perfiles
  // indexa Google; sólo salen los que quedaron sin texto (sólo teléfono y dirección)
  return !!servicios && (!!(e.ciudad || e.estado || e.region) || Math.max(servicios.length, e.largoOriginal || 0) >= 80)
}

// Guía de la ciudad que corresponde al estado y al servicio de la empresa
// (/cnc/<guía>/<ciudad>). Los perfiles del directorio son las páginas que Google
// más visita: enlazar desde aquí ayuda a que encuentre las páginas de ciudad
// (el reporte de Search Console del 27 nov mostró «cnc router puebla» llevando a
// la página nacional en vez de la de Puebla).
function guiaDeCiudad(estado: string | undefined, texto: string): { href: string; texto: string; ciudad: string } | null {
  const ciudad = estado ? CIUDADES.find((c) => c.estado === estado) : undefined
  if (!ciudad) return null
  const t = texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
  const slug = /plasma|oxicorte/.test(t) ? "corte-plasma" : /laser/.test(t) ? "corte-laser-mdf" : /impresion 3d|impresora 3d|3d print/.test(t) ? "impresion-3d" : "taller-router-cnc-mexico"
  const guia = guiaPorSlug(slug)
  return guia ? { href: `/cnc/${slug}/${ciudad.slug}`, texto: h1EnCiudad(guia, ciudad), ciudad: ciudad.nombre } : null
}

// Página "<servicio> en <estado>" para la que este perfil es relevante (SEO, 30 nov
// 2026): los perfiles salen en Google para "router cnc monterrey" y similares; el
// enlace lleva esa relevancia a la página de la ciudad, que compara varios talleres.
function paginasDeEstado(estado: string | undefined, texto: string, esTaller: boolean) {
  const ciudad = estado ? CIUDADES.find((c) => c.estado === estado) : undefined
  if (!ciudad) return null
  // Sólo talleres: la página de servicio cuenta talleres (un proveedor no la abre)
  const servicios = esTaller ? SERVICIOS_ESTADO.filter((s) => s.patron.test(texto)).slice(0, 2) : []
  return {
    estado: { href: rutaEstado(ciudad), texto: `Talleres CNC en ${lugarSeo(ciudad)}` },
    servicios: servicios.map((s) => ({ href: rutaServicioEstado(ciudad, s.clave), texto: `${PAGINAS_SERVICIO[s.clave].nombre} en ${lugarSeo(ciudad)}` })),
  }
}

export default async function PerfilDirectorioPage({ params }: Props) {
  const { slug } = await params
  const e = await empresaPorSlug(slug)
  if (!e) notFound()
  const donde = [e.ciudad, e.estado].filter(Boolean).join(", ")
  const calculadora = calculadoraDe(`${e.empresa} ${e.servicios || ""} ${e.segmento || ""}`)
  const guiaCiudad = guiaDeCiudad(e.estado, `${e.empresa} ${e.servicios || ""} ${e.segmento || ""}`)
  const enEstado = paginasDeEstado(e.estado, `${e.empresa} ${e.servicios || ""}`, e.tipo === "taller")
  const cercanos = e.estado
    ? (await listarTalleres().catch(() => [])).filter((t) => t.perfil.estado === e.estado).slice(0, 4)
    : []
  const canonico = await slugCanonico(e)
  const lista = listaServicios(e.servicios)
  // Tipos de trabajo que se reconocen en lo que dice la empresa (los mismos de las
  // páginas por estado), para la lista de «Qué hace»
  const tipos = SERVICIOS_ESTADO.filter((s) => s.patron.test(`${e.empresa} ${e.servicios || ""}`)).map((s) => s.nombre)
  // Reclamar llena el registro con lo que ya sabemos de la empresa (17 dic 2026):
  // Google muestra estos perfiles cuando alguien busca el nombre del negocio, y
  // muchas veces quien busca es el dueño.
  const reclamar = `/talleres/unete?${new URLSearchParams({
    perfil: e.slug,
    nombre: nombreVisible(e),
    ...(e.ciudad ? { ciudad: e.ciudad } : {}),
    ...(e.estado ? { estado: e.estado } : {}),
    ...(e.tipo === "proveedor" ? { tipo: "proveedor" } : {}),
  })}#registro`

  return (
    <main className="mx-auto w-full max-w-[1000px] px-4 py-8 lg:px-8">
      {/* Datos estructurados sólo en perfiles que Google indexa (perfilIndexable) */}
      {perfilIndexable(e) && <JsonLd datos={schemaPerfil(e, canonico, enEstado?.estado)} />}
      <nav className="mb-4 text-sm text-[#6B675C]">
        <LocalizedClientLink href="/talleres" className="hover:text-[#C2560A]"><TS>Talleres</TS></LocalizedClientLink> ›<TS>{" "}</TS>
        {enEstado ? (
          <LocalizedClientLink href={enEstado.estado.href} className="hover:text-[#C2560A]">
            <TS>{enEstado.estado.texto}</TS>
          </LocalizedClientLink>
        ) : (
          <LocalizedClientLink href={e.estado ? `/talleres/directorio?estado=${encodeURIComponent(e.estado)}` : "/talleres/directorio"} className="hover:text-[#C2560A]">
            <TS>Directorio</TS><TS>{e.estado ? ` · ${e.estado}` : ""}</TS>
          </LocalizedClientLink>
        )}
      </nav>

      <header className={CAJA}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-block rounded-full bg-[#FFFFFF] px-3 py-1 text-xs font-bold uppercase tracking-wide text-[#6B675C]">
            <TS>Perfil no reclamado</TS>
          </span>
          <LocalizedClientLink
            href={reclamar}
            data-evento="clic_reclamar_perfil"
            data-evento-detalle="arriba"
            className="inline-flex min-h-[44px] items-center text-sm font-semibold text-[#B34D07] underline underline-offset-2 sm:min-h-0"
          >
            <TS>¿Es tu empresa? Reclámala gratis</TS> →
          </LocalizedClientLink>
        </div>
        <h1 className="mt-3 text-3xl font-extrabold text-[#142033]"><TS>{e.empresa}</TS></h1>
        <p className="mt-1 text-[#6B675C]">
          <TS>{NOMBRE_TIPO[e.tipo]}</TS>
          <TS>{donde ? ` · ${donde}` : ""}</TS>
          <TS>{e.tamano ? ` · Empresa ${e.tamano.toLowerCase()}` : ""}</TS>
        </p>
        {e.servicios && lista.length === 0 && <p className="mt-4 text-[#1B1B18]"><TS>{e.servicios}</TS></p>}
        {/* Quien llega desde Google ve aquí mismo qué hacer (antes el formulario quedaba
            fuera de la pantalla del celular y no había ningún botón arriba). */}
        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <a href="#cotizar" className="inline-flex justify-center rounded-xl bg-[#C2560A] px-5 py-3 text-center font-bold text-white hover:brightness-110">
            <TS>Pide cotización a</TS> <TS>{e.empresa.length > 28 ? "esta empresa" : e.empresa}</TS>
          </a>
          {/* Con ciudad: la guía de esa ciudad (talleres de la zona y precio al
              instante); sin ciudad, la calculadora del servicio. */}
          <LocalizedClientLink
            href={guiaCiudad ? guiaCiudad.href : calculadora.href}
            className="inline-flex justify-center rounded-xl border-2 border-[#142033] px-5 py-3 text-center font-bold text-[#142033] hover:bg-[#142033] hover:text-white"
          >
            {guiaCiudad ? (
              <><TS>Cotiza con talleres en</TS> <TS>{guiaCiudad.ciudad}</TS></>
            ) : (
              <><TS>Pide propuestas de</TS> <TS>{calculadora.nombre}</TS></>
            )}
          </LocalizedClientLink>
        </div>
        <p className="mt-4 text-[13px] text-[#6B675C]">
          <TS>Esta empresa todavía no es parte de HETNA. La información es pública y viene de su propio sitio web; no la ha
          revisado la empresa ni HETNA la verificó.</TS>
        </p>
      </header>

      {/* ¿Es tu empresa? Pegado al encabezado: quien llega buscando el nombre del negocio
          suele ser el dueño y antes esto quedaba al final (a ~75% de la página). */}
      <section className="mt-6 rounded-2xl border-2 border-[#C2560A] bg-[#FDEEE1] p-6">
        <h2 className="text-lg font-extrabold text-[#142033]"><TS>¿Es tu empresa?</TS></h2>
        <p className="mt-1 text-sm text-[#40403A]">
          <TS>Reclama tu perfil gratis: recibe las solicitudes de clientes que te buscan, cotiza sólo lo que te conviene, publica
          tus productos y cobra seguro dentro de HETNA. Pon tus propias fotos, máquinas y servicios.</TS>{" "}
          <strong><TS>Al reclamarlo tienes 14 días del plan Pro gratis: propuestas sin límite.</TS></strong>
        </p>
        <LocalizedClientLink
          href={reclamar}
          data-evento="clic_reclamar_perfil"
          data-evento-detalle="caja"
          className="mt-3 inline-flex min-h-[44px] items-center rounded-xl bg-[#C2560A] px-5 py-3 font-semibold text-white hover:brightness-110"
        >
          <TS>Reclamar mi perfil</TS>
        </LocalizedClientLink>
      </section>

      {(lista.length > 0 || tipos.length > 0) && (
        <section className={`${CAJA} mt-6`}>
          <h2 className="text-xl font-extrabold text-[#142033]"><TS>Qué hace</TS> <TS>{e.empresa}</TS></h2>
          {lista.length > 0 && (
            <ul className="mt-3 grid list-disc gap-1 pl-5 text-[#1B1B18] sm:grid-cols-2">
              {lista.map((x) => (
                <li key={x}><TS>{x}</TS></li>
              ))}
            </ul>
          )}
          {tipos.length > 0 && (
            <p className="mt-3 flex flex-wrap gap-2">
              {tipos.map((t) => (
                <span key={t} className="rounded-full bg-[#FFFFFF] px-3 py-1 text-[13px] font-semibold text-[#40403A]"><TS>{t}</TS></span>
              ))}
            </p>
          )}
          {donde && (
            <p className="mt-3 text-sm text-[#40403A]">
              <TS>Zona:</TS> <TS>{donde}</TS><TS>. Según la información pública de la empresa; confirma la dirección con ella antes de visitarla.</TS>
            </p>
          )}
        </section>
      )}

      <section className={`${CAJA} mt-6 scroll-mt-28`} id="cotizar">
        <h2 className="text-xl font-extrabold text-[#142033]"><TS>Pide una cotización</TS></h2>
        <ol className="mt-3 grid gap-2 text-sm text-[#40403A] sm:grid-cols-3">
          <li className="rounded-xl bg-[#FAF8F3] p-3">
            <b className="text-[#142033]"><TS>1. Te responde la red HETNA.</TS></b> <TS>Tu solicitud llega a los talleres registrados que hacen ese trabajo, para que no te quedes sin propuestas.</TS>
          </li>
          <li className="rounded-xl bg-[#FAF8F3] p-3">
            <b className="text-[#142033]"><TS>2. Invitamos a</TS> <TS>{e.empresa}</TS>.</b> <TS>Le avisamos qué necesitas y dónde para que se una y te cotice. No le damos tu nombre ni tu contacto.</TS>
          </li>
          <li className="rounded-xl bg-[#FAF8F3] p-3">
            <b className="text-[#142033]"><TS>3. Tú eliges.</TS></b> <TS>Comparas propuestas, pagas dentro de HETNA y el taller empieza a producir.</TS>
          </li>
        </ol>
        <div className="mt-6">
          <SolicitudDirectorio slug={e.slug} />
        </div>
      </section>

      {cercanos.length > 0 && (
        <section className="mt-6">
          <h2 className="text-xl font-extrabold text-[#142033]"><TS>Talleres de HETNA en</TS> <TS>{e.estado}</TS></h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {cercanos.map((t) => (
              <li key={t.id} className="rounded-2xl border border-[#E7E4DC] bg-white p-4">
                <LocalizedClientLink href={`/talleres/${t.handle}`} className="font-bold text-[#142033] hover:text-[#C2560A]">
                  <TS>{t.nombre}</TS>
                </LocalizedClientLink>
                <p className="text-[13px] text-[#6B675C]">
                  <TS>{[t.perfil.ciudad, t.perfil.estado].filter(Boolean).join(", ")}</TS>
                  <TS>{t.verificado ? " · ✓ Verificado" : ""}</TS>
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(guiaCiudad || enEstado?.servicios.length) && (
        <p className="mt-6 text-sm text-[#40403A]">
          <TS>Compara con otras opciones:</TS>{" "}
          {enEstado?.servicios.map((s) => (
            <span key={s.href}>
              <LocalizedClientLink href={s.href} className="font-semibold text-[#C2560A] hover:underline">
                <TS>{s.texto}</TS>
              </LocalizedClientLink>
              {" · "}
            </span>
          ))}
          {guiaCiudad && (
            <LocalizedClientLink href={guiaCiudad.href} className="font-semibold text-[#C2560A] hover:underline">
              <TS>{guiaCiudad.texto}</TS>
            </LocalizedClientLink>
          )}
        </p>
      )}

      <div className="mt-6">
        <QuitarPerfil slug={e.slug} />
      </div>
    </main>
  )
}

// Título y descripción en el idioma de la página (src/i18n/servidor.ts)
export async function generateMetadata(...args: Parameters<typeof generateMetadataEs>) {
  return metaEnIdioma(await generateMetadataEs(...args))
}
