import { metaEnIdioma, traductor } from "@/i18n/servidor"
import { sinTraducir } from "@/i18n/traducir"
import { SECCIONES } from "@/lib/hetna/disenar-catalogo"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { BloquePublicidad } from "@/components/hetna/disenar/BloquePublicidad"
import { CarruselEstudio, type TarjetaEstudio } from "@/components/hetna/disenar/CarruselEstudio"
import { CatalogoDisenar } from "@/components/hetna/disenar/CatalogoDisenar"
import { ServicioIcono } from "@/components/hetna/ServicioIcono"
import { ESCANEAR, ESTUDIOS, HERRAMIENTAS_DISENO, buscarHerramientaDiseno, type Estudio } from "@/lib/hetna/disenar"
import { DISENO_A_LA_MEDIDA } from "@/lib/hetna/herramientas"
import { META_DISENAR, alternativas, datosEnIdioma, disenarEnIngles } from "@/lib/seo/paginas-en-ingles"

// Portada de "Diseñar": vende los dos estudios (3D y 2D) con un carrusel cada
// uno, cuenta lo demás que hace HETNA y trae el texto y las preguntas para
// Google. Sin menú lateral: la navegación entre herramientas vive dentro de
// cada estudio.
const SITIO = "https://hetnacnc.com"

const metadataEs: Metadata = {
  ...META_DISENAR,
  alternates: {
    canonical: `${SITIO}/mx/disenar`,
    languages: { "es-MX": `${SITIO}/mx/disenar` },
  },
  openGraph: {
    title: "HETNA 3D Studio y 2D Studio: diseña para CNC gratis",
    description: "De una foto a un modelo 3D, cajas para láser, letreros y vectores DXF. Sin instalar nada.",
    url: `${SITIO}/mx/disenar`,
    type: "website",
  },
}

// `t`: el traductor de la página. Las tarjetas van a componentes de cliente, que no
// tienen las traducciones que sólo están en el diccionario del servidor.
const tarjetas = (e: Estudio, t: (x: string) => string): TarjetaEstudio[] =>
  ESTUDIOS[e].herramientas.map((x) => {
    const h = buscarHerramientaDiseno(x.slug)!
    const ia = x.slug === ESCANEAR
    return {
      slug: x.slug,
      nombre: t(ia ? "Imagen a 3D con IA" : h.nombre),
      texto: t(ia ? "Sube una foto y la IA crea el modelo 3D con textura. Descarga GLB o STL." : h.texto),
      icono: ia ? "ia" : h.icono,
      gratis: h.acceso === "gratis",
    }
  })

const SERVICIOS = [
  { icono: "cotizador", t: "Cotiza tu pieza", d: "Sube tu archivo y recibe precios de talleres CNC de todo México.", href: "/cotizar" },
  { icono: "tienda", t: "Fabrícamelo", d: "¿No tienes máquina? Un taller cerca de ti corta, graba o imprime tu diseño.", href: "/fabricacion" },
  { icono: "gcode", t: "DXF a G-code", d: "Pasadas, avance y revoluciones calculados para tu router o láser.", href: "/cam/subir" },
  { icono: "aprender", t: "Aprende CNC", d: "Cursos, guías y el foro de la comunidad para resolver dudas.", href: "/servicios/aprendizaje-cnc" },
  { icono: "calculadora", t: "Calculadoras CNC", d: "Avance, velocidad de corte, costos y tiempos de maquinado.", href: "/calculadora-cnc" },
  { icono: "caja", t: "Talleres y vendedores", d: "Encuentra talleres verificados o vende tus productos y archivos.", href: "/talleres" },
]

const FAQ = [
  {
    p: "¿Cómo convierto una foto en un modelo 3D?",
    r: "Entra al 3D Studio, abre Imagen a 3D y sube una foto de la pieza con fondo liso y buena luz. La IA genera el modelo con textura en 3 a 5 minutos y lo descargas en GLB (con color) o en STL para imprimir en 3D o maquinar. El primer modelo de cada mes es gratis.",
  },
  {
    p: "¿Qué puedo diseñar gratis para corte láser?",
    r: "En el 2D Studio tienes generador de cajas con juntas de dedo, más de 40 plantillas de empaque, letreros con nombre, rompecabezas, mandalas en capas, despiece de muebles y foto para grabado. Todo se descarga en DXF, SVG o PDF.",
  },
  {
    p: "¿Cómo vectorizo una imagen a DXF para CNC?",
    r: "Abre el Vectorizador en el 2D Studio, sube tu logotipo o dibujo y ajusta el umbral. Descargas los contornos en DXF o SVG listos para router, láser o plasma.",
  },
  {
    p: "¿Qué archivos me entrega cada herramienta?",
    r: "Las herramientas 2D entregan DXF, SVG y PDF. Las 3D entregan STL para impresión 3D y CAM, y en Imagen a 3D también GLB con textura para mostrar el modelo en web o en tienda.",
  },
  {
    p: "¿Necesito instalar algún programa o crear cuenta?",
    r: "No necesitas instalar nada: todo corre en el navegador, también en el celular. Tampoco necesitas cuenta: las herramientas gratis diseñan y descargan sin registrarte. La cuenta, también gratis, sirve para guardar tus diseños y para lo que usa créditos, como la IA.",
  },
  {
    p: "No tengo máquina, ¿quién me fabrica la pieza?",
    r: "Con Fabrícamelo mandas tu diseño a talleres CNC de HETNA: los talleres te mandan su precio, eliges uno y recibes tu pieza en casa o la recoges.",
  },
]

// Cada chip abre su herramienta (antes eran texto y toda la tarjeta llevaba a
// la primera pestaña: en temporada "Imagen a 3D con IA" abría Adornos
// navideños). La tarjeta sigue entera clicable con el enlace del título
// estirado (after:inset-0); los chips van encima con z-10.
const TarjetaEstudioGrande = ({
  e,
  titulo,
  texto,
  puntos,
  acento,
  principal,
}: {
  e: Estudio
  titulo: string
  texto: string
  puntos: [string, string][]
  acento: string
  principal: string
}) => (
  <div className="group relative flex flex-col overflow-hidden rounded-[20px] border border-white/10 bg-[#141922] p-6 transition hover:-translate-y-1 hover:border-white/25 lg:p-7">
    <span
      className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full opacity-40 blur-3xl transition group-hover:opacity-60"
      style={{ background: acento }}
      aria-hidden="true"
    />
    <span className="relative text-[13px] font-extrabold uppercase tracking-[0.14em]" style={{ color: acento }}>
      <TS>HETNA</TS> <TS>{ESTUDIOS[e].nombre}</TS>
    </span>
    <LocalizedClientLink
      href={`/disenar/${principal}`}
      className="relative mt-2 text-[24px] font-extrabold leading-tight text-white after:absolute after:inset-0 after:content-[''] lg:text-[28px]"
    >
      <TS>{titulo}</TS>
    </LocalizedClientLink>
    <span className="relative mt-2 text-[14.5px] leading-relaxed text-white/65"><TS>{texto}</TS></span>
    <span className="relative z-10 mt-4 flex flex-wrap gap-1.5">
      {puntos.map(([p, slug]) => (
        <LocalizedClientLink
          key={p}
          href={`/disenar/${slug}`}
          className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-2 text-[12.5px] font-semibold text-white/80 hover:border-white/30 hover:text-white"
        >
          <TS>{p}</TS>
        </LocalizedClientLink>
      ))}
    </span>
    <span className="relative mt-6 inline-flex self-start rounded-[10px] px-5 py-3 text-[15px] font-extrabold text-white" style={{ background: acento }} aria-hidden="true">
      <TS>Abrir</TS> <TS>{ESTUDIOS[e].nombre}</TS> →
    </span>
  </div>
)

const INDICE = [...HERRAMIENTAS_DISENO].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))

type Props = { params: Promise<{ locale: string }> }

export default async function DisenarInicio({ params }: Props) {
  const { locale } = await params
  const t = await traductor()
  // El catálogo buscable (cliente) recibe sus textos ya en inglés; en español usa los suyos
  const secciones =
    t === sinTraducir
      ? undefined
      : SECCIONES.map((s) => ({
          ...s,
          titulo: t(s.titulo),
          subtitulo: t(s.subtitulo),
          ...(s.ver ? { ver: { ...s.ver, texto: t(s.ver.texto) } } : {}),
          tarjetas: s.tarjetas.map((c) => ({ ...c, nombre: t(c.nombre), texto: t(c.texto) })),
        }))
  const jsonLd = datosEnIdioma([
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: "HETNA 3D Studio y 2D Studio",
      url: `${SITIO}/mx/disenar`,
      inLanguage: "es-MX",
      isPartOf: { "@type": "WebSite", name: "HETNA CNC", url: SITIO },
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: HERRAMIENTAS_DISENO.length,
        itemListElement: HERRAMIENTAS_DISENO.map((h, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: h.nombre,
          url: `${SITIO}/mx/disenar/${h.slug}`,
        })),
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.p, acceptedAnswer: { "@type": "Answer", text: f.r } })),
    },
  ], locale, BILINGUE)

  return (
    <div className="bg-[#0D1015]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {/* Portada */}
      <section
        className="relative overflow-hidden px-4 pb-10 pt-10 lg:px-8 lg:pb-14 lg:pt-14"
        style={{
          backgroundImage:
            "radial-gradient(circle at 20% 0%, rgba(240,122,26,0.18), transparent 45%), radial-gradient(circle at 90% 10%, rgba(56,189,248,0.14), transparent 40%), radial-gradient(rgba(255,255,255,0.06) 1px, transparent 1px)",
          backgroundSize: "100% 100%, 100% 100%, 22px 22px",
        }}
      >
        <div className="mx-auto max-w-[1240px]">
          <span className="inline-block rounded-full bg-[#F07A1A]/15 px-3 py-1 text-[12px] font-extrabold uppercase tracking-wide text-[#F59A4A]">
            <TS>Gratis · en tu navegador · listo para fabricar</TS>
          </span>
          <h1 className="m-0 mt-4 max-w-[880px] text-[34px] font-extrabold leading-[1.05] text-white lg:text-[54px]">
            <TS>Diseña en 3D y 2D para tu CNC, láser o impresora 3D</TS>
          </h1>
          <p className="m-0 mt-4 max-w-[720px] text-[16.5px] leading-relaxed text-white/70">
            <TS>Convierte una foto en modelo 3D con IA, crea letras 3D y llaveros, o arma cajas, letreros y vectores DXF. Descarga el
            archivo o mándalo a fabricar con un taller de HETNA.</TS>
          </p>
          {/* Ronda 3: se avisa la cuenta. Ronda 7 (Ana): pero diseñar y ver la vista previa
              es sin cuenta; la cuenta sólo se pide al descargar */}
          <p className="m-0 mt-3 max-w-[720px] text-[14px] text-white/60">
            <TS>Las herramientas de diseño exportan sin cuenta. Los archivos gratis de la tienda, guardar tus diseños y la IA piden una cuenta gratis: un minuto, sin tarjeta.</TS>{" "}
            <LocalizedClientLink href="/register?volver=%2Fmx%2Fdisenar" className="font-semibold text-[#F59A4A] underline underline-offset-2">
              <TS>Crear mi cuenta gratis</TS>
            </LocalizedClientLink>
          </p>

          <div className="mt-8 grid gap-4 lg:grid-cols-2">
            <TarjetaEstudioGrande
              e="3d"
              titulo="De una foto a un modelo 3D"
              texto="Modelos con textura para mostrar, imprimir o maquinar. Visor 3D profesional y descarga en STL o GLB."
              puntos={[["Imagen a 3D con IA", ESCANEAR], ["Letras 3D", "letras-3d"], ["Llaveros", "llaveros"], ["Litofanías", "litofania-relieve"], ["SVG a STL", "svg-a-stl"]]}
              acento="#F07A1A"
              principal={ESCANEAR}
            />
            <TarjetaEstudioGrande
              e="2d"
              titulo="Vectores listos para cortar"
              texto="Cajas, empaques, letreros y vectorizado para láser, router y plasma. DXF, SVG o PDF en segundos."
              puntos={[["Cajas con juntas", "caja-con-juntas"], ["Vectorizador", "vectorizador"], ["Letreros", "letreros"], ["Empaques", "plantillas-empaque"], ["Anidado", "anidado-piezas"]]}
              acento="#0EA5E9"
              principal="caja-con-juntas"
            />
          </div>

          {/* Estudio de Muebles: el modo «Cuarto completo» del diseñador de muebles del CAM */}
          <LocalizedClientLink
            href="/cam/muebles"
            className="group mt-4 flex flex-col gap-3 rounded-[18px] border border-[#F07A1A]/40 bg-gradient-to-r from-[#F07A1A]/15 to-transparent p-5 hover:border-[#F07A1A] sm:flex-row sm:items-center"
          >
            <svg viewBox="0 0 48 40" className="h-12 w-14 shrink-0 text-[#F59A4A]" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
              <rect x="4" y="4" width="40" height="11" rx="1.5" />
              <path d="M24 4v11M2 22h44M4 22v15h40V22M17 22v15M31 22v15M4 27h13" />
            </svg>
            <div className="min-w-0 flex-1">
              <span className="text-[12px] font-extrabold uppercase tracking-wide text-[#F59A4A]"><TS>Nuevo · Estudio de Muebles</TS></span>
              <h2 className="m-0 mt-1 text-[20px] font-extrabold text-white"><TS>Diseña tu cocina completa en 3D</TS></h2>
              <p className="m-0 mt-1 text-[14px] text-white/65">
                <TS>Pon bajos, altos y alacenas en la pared, cambia medidas, puertas y color, ve el precio aproximado y descarga las piezas para CNC.</TS>
              </p>
            </div>
            <span className="self-start rounded-[12px] bg-[#F07A1A] px-4 py-2.5 text-[14px] font-bold text-black group-hover:bg-[#F59A4A] sm:self-auto">
              <TS>Abrir el estudio</TS> <span aria-hidden>→</span>
            </span>
          </LocalizedClientLink>

          <dl className="m-0 mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              ["15+", "herramientas de diseño"],
              ["170+", "cajas y empaques listos"],
              ["DXF · SVG · STL", "archivos para tu máquina"],
              ["3–5 min", "de foto a modelo 3D"],
            ].map(([n, t]) => (
              <div key={t} className="rounded-[14px] border border-white/10 bg-white/[0.03] px-4 py-3">
                <dt className="text-[20px] font-extrabold text-white">{n}</dt>
                <dd className="m-0 text-[13px] text-white/55"><TS>{t}</TS></dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Carruseles */}
      <div className="mx-auto max-w-[1400px]">
        <CarruselEstudio
          id="estudio-3d"
          etiqueta="HETNA 3D Studio"
          titulo="Crea en 3D: de una foto, un texto o un logotipo"
          texto="Modelos para impresión 3D, router 3D y para mostrar tus productos en línea."
          abrir={ESCANEAR}
          herramientas={tarjetas("3d", t)}
          acento="#F07A1A"
        />
        <CarruselEstudio
          id="estudio-2d"
          etiqueta="HETNA 2D Studio"
          titulo="Corta en 2D: cajas, letreros, vectores y muebles"
          texto="Archivos DXF, SVG y PDF para corte láser, router CNC y plasma, con medidas exactas."
          abrir="caja-con-juntas"
          herramientas={tarjetas("2d", t)}
          acento="#0EA5E9"
        />
      </div>

      {/* Catálogo buscable: las ~60 herramientas por nombre o por máquina (láser,
          router, 3D, papel). Antes solo se veían las de los carruseles de
          arriba; esto hace que las demás también se puedan encontrar. */}
      <section className="bg-[#FFFFFF] px-4 py-12 lg:px-8">
        <div className="mx-auto max-w-[1240px]">
          <span className="text-[12px] font-extrabold uppercase tracking-[0.14em] text-[#B34D07]"><TS>Catálogo completo</TS></span>
          <h2 className="m-0 mt-1.5 text-[26px] font-extrabold leading-tight text-[#1B1B18] lg:text-[34px]">
            <TS>¿Qué quieres diseñar hoy?</TS>
          </h2>
          <div className="mt-6">
            <CatalogoDisenar franja={null} secciones={secciones} />
          </div>
          {/* Índice completo: 14 herramientas que comparten tarjeta con otra (engranes,
              papel picado, lámpara LED…) no tenían ningún enlace en el sitio (27 dic 2026) */}
          <nav aria-label="Todas las herramientas de diseño" className="mt-10 border-t border-[#E7E4DC] pt-6">
            <h3 className="m-0 text-[17px] font-bold text-[#1B1B18]"><TS>Todas las herramientas de diseño</TS></h3>
            <ul className="m-0 mt-3 grid list-none grid-cols-2 gap-x-5 p-0 sm:grid-cols-3 lg:grid-cols-5">
              {INDICE.map((h) => (
                <li key={h.slug}>
                  <LocalizedClientLink href={`/disenar/${h.slug}`} className="inline-flex min-h-[34px] items-center text-[13.5px] text-[#40403A] hover:text-[#B34D07] hover:underline">
                    <TS>{h.nombre}</TS>
                  </LocalizedClientLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </section>

      {/* Lo que hacemos */}
      <section className="bg-[#FFFFFF] px-4 py-12 lg:px-8">
        <div className="mx-auto max-w-[1240px]">
          <span className="text-[12px] font-extrabold uppercase tracking-[0.14em] text-[#B34D07]"><TS>Todo HETNA CNC</TS></span>
          <h2 className="m-0 mt-1.5 text-[26px] font-extrabold leading-tight text-[#1B1B18] lg:text-[34px]">
            <TS>Diseñas aquí. Lo fabricas con nosotros.</TS>
          </h2>
          <p className="m-0 mt-2 max-w-[720px] text-[15px] leading-relaxed text-[#4A4943]">
            <TS>HETNA es el marketplace de CNC de México: talleres, máquinas, herramientas, archivos y cursos en un solo lugar.</TS>
          </p>
          <ul className="m-0 mt-7 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {SERVICIOS.map((s) => (
              <li key={s.t}>
                <LocalizedClientLink
                  href={s.href}
                  className="group flex h-full gap-4 rounded-[16px] border border-[#E7E4DC] bg-white p-5 transition hover:-translate-y-0.5 hover:shadow-[0_10px_30px_rgba(20,32,51,0.10)]"
                >
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[12px] bg-[#FDEEE1] text-[#B34D07]">
                    <ServicioIcono nombre={s.icono} size={26} />
                  </span>
                  <span>
                    <span className="block text-[16px] font-bold text-[#1B1B18] group-hover:text-[#B34D07]"><TS>{s.t}</TS></span>
                    <span className="mt-1 block text-[13.5px] leading-relaxed text-[#4A4943]"><TS>{s.d}</TS></span>
                  </span>
                </LocalizedClientLink>
              </li>
            ))}
          </ul>

          {/* Cómo funciona */}
          <ol className="m-0 mt-12 grid list-none gap-5 p-0 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["1", "#F07A1A", "Diseña gratis", "Pones medidas, escribes un texto o subes una foto. Lo ves en 3D al instante."],
              ["2", "#0EA5E9", "Descarga", "DXF, SVG, PDF o STL para tu máquina, sin marcas de agua."],
              ["3", "#19B374", "O fabrícalo", "Toca «Fabrícamelo» y los talleres te mandan su precio."],
              ["4", "#8B5CF6", "Recibe tu pieza", "Pagas en HETNA; el taller cobra cuando entrega."],
            ].map(([n, c, t, d]) => (
              <li key={n}>
                <span className="text-[36px] font-extrabold leading-none" style={{ color: c }}>
                  {n}
                </span>
                <p className="m-0 mt-1.5 text-[16px] font-bold text-[#1B1B18]"><TS>{t}</TS></p>
                <p className="m-0 mt-1 text-[13.5px] leading-relaxed text-[#4A4943]"><TS>{d}</TS></p>
              </li>
            ))}
          </ol>

          <div className="mt-12 grid gap-4 lg:grid-cols-2">
            <div className="rounded-[16px] bg-[#142033] p-6 text-white">
              <h2 className="m-0 text-[19px] font-bold"><TS>¿Prefieres que te hagamos el diseño?</TS></h2>
              <p className="m-0 mt-1.5 text-[14px] leading-relaxed text-white/75">
                <TS>De tu idea, foto o boceto a un archivo listo para tu máquina, hecho a la medida.</TS>
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {DISENO_A_LA_MEDIDA.map((s) => (
                  <LocalizedClientLink
                    key={s.href}
                    href={s.href}
                    className="rounded-full border border-white/30 px-3.5 py-1.5 text-[13px] font-semibold hover:bg-white hover:text-[#142033]"
                  >
                    <TS>{s.nombre}</TS>
                  </LocalizedClientLink>
                ))}
              </div>
            </div>
            <BloquePublicidad compacto />
          </div>
        </div>
      </section>

      {/* Texto para buscadores y preguntas */}
      <section className="bg-white px-4 py-12 lg:px-8">
        <div className="mx-auto grid max-w-[1240px] gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div className="text-[15px] leading-relaxed text-[#4A4943]">
            <h2 className="m-0 text-[24px] font-extrabold leading-tight text-[#1B1B18]"><TS>Diseño CNC en línea, gratis y en español</TS></h2>
            <p className="mt-3">
              <TS>Con</TS> <strong><TS>HETNA 3D Studio</TS></strong> <TS>conviertes una</TS> <strong><TS>imagen a 3D</TS></strong> <TS>con inteligencia artificial: subes la
              foto de una figura, una pieza o un producto y recibes el modelo con textura en GLB y en</TS><TS>{" "}</TS>
              <strong><TS>STL para impresión 3D</TS></strong> <TS>o router. También haces</TS> <strong><TS>letras 3D</TS></strong> <TS>para anuncios luminosos,</TS><TS>{" "}</TS>
              <strong><TS>llaveros con nombre</TS></strong>, <strong><TS>litofanías</TS></strong> <TS>y extruyes cualquier SVG o DXF a STL.</TS>
            </p>
            <p className="mt-3">
              <TS>En</TS> <strong><TS>HETNA 2D Studio</TS></strong> <TS>generas</TS> <strong><TS>cajas para corte láser</TS></strong> <TS>con juntas de dedo, plantillas de
              empaque, letreros, rompecabezas y despiece de muebles, y</TS> <strong><TS>vectorizas imágenes a DXF</TS></strong> <TS>para router CNC,
              láser y plasma. Todo con medidas exactas, el espesor de tu material y el ajuste del kerf.</TS>
            </p>
            <p className="mt-3">
              <TS>Cuando tengas tu archivo, pásalo a G-code o mándalo a fabricar con talleres CNC de todo México sin salir de HETNA.</TS>
            </p>
          </div>
          <div>
            <h2 className="m-0 text-[24px] font-extrabold leading-tight text-[#1B1B18]"><TS>Preguntas frecuentes</TS></h2>
            <div className="mt-3 divide-y divide-[#E7E4DC] rounded-[14px] border border-[#E7E4DC]">
              {FAQ.map((f) => (
                <details key={f.p} className="group px-4 py-3.5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[15px] font-bold text-[#1B1B18]">
                    <TS>{f.p}</TS>
                    <span className="text-[18px] text-[#B34D07] transition group-open:rotate-45">+</span>
                  </summary>
                  <p className="m-0 mt-2 text-[14px] leading-relaxed text-[#4A4943]"><TS>{f.r}</TS></p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}

// Título y descripción en el idioma de la página (src/i18n/servidor.ts)
// /mx y /us son cada una su página principal: el índice está en inglés (lib/seo/paginas-en-ingles.ts)
const BILINGUE = disenarEnIngles()

export async function generateMetadata({ params }: Props) {
  const alternates = alternativas("/disenar", (await params).locale, BILINGUE)
  return metaEnIdioma({ ...metadataEs, alternates, openGraph: { ...metadataEs.openGraph, url: alternates.canonical } })
}
