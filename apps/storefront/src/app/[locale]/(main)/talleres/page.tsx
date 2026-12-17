import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"

import DirectorioTalleres from "@/components/hetna/taller/DirectorioTalleres"
import AnunciosEspacio from "@/components/hetna/publicidad/AnunciosEspacio"
import ParaTalleres from "@/components/hetna/taller/ParaTalleres"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { contarPorEstado, contarPorPais, directorioMexico } from "@/lib/hetna/directorio"
import { PAISES_LATAM, rutaPais } from "@/components/hetna/latam/paises"

// Cada punto de país del mapa lleva a su página (/latinoamerica/co, /espana…) o,
// si no tiene, a la lista de proveedores de importación (/importacion#china).
const sinAc = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
const rutaDePais = (pais: string) => {
  const p = PAISES_LATAM.find((x) => sinAc(x.nombre) === sinAc(pais) || (x.en_hoja || []).some((h) => sinAc(h) === sinAc(pais)))
  return p ? rutaPais(p.clave) : `/mx/importacion#${sinAc(pais).replace(/[^a-z]+/g, "-")}`
}
import { listarTalleres } from "@/lib/hetna/talleres"
import { redPorEstado } from "@/lib/foro/red"
import { oportunidadesParaMapa } from "@/lib/licitaciones-gobierno/oportunidades"
import { ServicioNacional } from "@/components/hetna/seo/ServicioNacional"
import { estadosParaEnlaces } from "@/lib/seo/estados"

// SEO 5 dic 2026: «taller cnc» (posición 43.8) y «taller de maquinado cnc» (51.6).
// Título y encabezado con esas palabras exactas y un bloque de texto con
// preguntas frecuentes antes de la sección para dueños de taller.
const PREGUNTAS_TALLER = [
  {
    p: "¿Qué hace un taller CNC?",
    r: "Un taller CNC fabrica piezas con máquinas de control numérico: corta y graba con láser, corta madera y plásticos con router, corta metal con plasma, maquina piezas de precisión en torno y fresadora, e imprime en 3D. Tú mandas el archivo o un dibujo con medidas y el taller programa la máquina.",
  },
  {
    p: "¿Cómo encuentro un taller CNC cerca de mí?",
    r: "Busca tu estado en el mapa y la lista de esta página, o publica tu trabajo gratis con tu ciudad: los talleres de HETNA cercanos te mandan su precio y tiempo de entrega para que compares.",
  },
  {
    p: "¿Qué es un taller de maquinado CNC?",
    r: "Es un taller con centros de maquinado, tornos y fresadoras CNC que fabrica piezas de metal y plásticos de ingeniería con tolerancias cerradas: refacciones, prototipos, moldes y producción en serie. Para cotizar necesitan el plano con medidas y tolerancias y, si lo tienes, el modelo STEP.",
  },
  {
    p: "¿Cuánto cobra un taller CNC?",
    r: "Cada taller cobra según el tiempo de máquina, el material, la preparación del programa y la cantidad; muchos tienen un mínimo por trabajo. En HETNA puedes calcular un estimado al instante para corte láser, router, plasma e impresión 3D, y recibir propuestas reales de varios talleres.",
  },
  {
    p: "¿Los talleres aceptan pedidos de una pieza?",
    r: "Muchos sí. Al publicar tu trabajo en HETNA indicas la cantidad, aunque sea una pieza, y te contestan los talleres a los que les interesa.",
  },
]

const metadataEs: Metadata = {
  alternates: { canonical: "https://hetnacnc.com/mx/talleres" },
  // «taller cnc» (posición 43.8 al 5 dic 2026) y «taller de maquinado cnc» (51.6): las palabras exactas al inicio
  title: "Taller CNC cerca de ti: corte láser, router y maquinado",
  description:
    "Encuentra un taller CNC o un taller de maquinado CNC en tu estado: corte láser, router, plasma, torno y 3D. Compara precios de varios talleres y cotiza gratis.",
}

export default async function TalleresPage({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  const [talleres, red, directorio, paises, oportunidades] = await Promise.all([
    listarTalleres(),
    redPorEstado(),
    directorioMexico(),
    contarPorPais(),
    oportunidadesParaMapa().catch(() => undefined),
  ])
  const porEstado = await estadosParaEnlaces().catch(() => [])

  return (
    <main className="mx-auto w-full max-w-[1280px] px-4 py-8 lg:px-8">
      <header
        className="mb-8 overflow-hidden rounded-3xl bg-[#142033] p-8 text-white sm:p-12"
        style={{
          backgroundImage:
            "repeating-linear-gradient(0deg,rgba(255,255,255,.05) 0 1px,transparent 1px 28px),repeating-linear-gradient(90deg,rgba(255,255,255,.05) 0 1px,transparent 1px 28px)",
        }}
      >
        <p className="text-xs font-semibold uppercase tracking-[.2em] text-[#C2560A]"><TS>Directorio HETNA</TS></p>
        <h1 className="mt-2 max-w-2xl text-3xl font-extrabold leading-tight sm:text-5xl">
          <TS>Encuentra un taller CNC cerca de ti</TS>
        </h1>
        <p className="mt-3 max-w-xl text-white/70">
          <TS>Elige un taller por capacidad, máquina o material. Pide cotización directa y recibe envío con Envíos HETNA.</TS>
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <LocalizedClientLink
            href="/cotizar"
            className="rounded-xl bg-[#C2560A] px-5 py-3 font-semibold text-white hover:brightness-110"
          >
            <TS>Cotizar mi pieza</TS>
          </LocalizedClientLink>
          <a
            href="#directorio"
            className="rounded-xl border border-white/30 px-5 py-3 font-semibold text-white hover:bg-white/10"
          >
            <TS>Ver talleres</TS>
          </a>
          <LocalizedClientLink
            href="/talleres/ranking"
            className="rounded-xl border border-white/30 px-5 py-3 font-semibold text-white hover:bg-white/10"
          >
            <TS>🏆 Ranking</TS>
          </LocalizedClientLink>
          <LocalizedClientLink
            href="/talleres/directorio"
            className="rounded-xl border border-white/30 px-5 py-3 font-semibold text-white hover:bg-white/10"
          >
            <TS>Directorio CNC</TS>
          </LocalizedClientLink>
          <a
            href="#para-talleres"
            className="rounded-xl border border-[#F2A25F] px-5 py-3 font-semibold text-[#F2A25F] hover:bg-white/10"
          >
            <TS>Tengo un taller</TS>
          </a>
        </div>
      </header>

      {/* La otra mitad de quien llega aquí: dueños de taller. */}
      <a
        href="#para-talleres"
        className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-[#C2560A] bg-[#FDEEE1] p-5 transition hover:shadow-md sm:p-6"
      >
        <span>
          <span className="block text-lg font-extrabold text-[#142033]"><TS>¿Tienes un taller CNC? Lleva tu taller a más clientes</TS></span>
          <span className="block text-sm text-[#44433D]">
            <TS>Únete gratis a la red HETNA y recibe solicitudes de fabricación, corte, maquila y producción de todo México.</TS>
          </span>
        </span>
        <span className="rounded-xl bg-[#C2560A] px-5 py-3 font-semibold text-white"><TS>Registrar mi taller →</TS></span>
      </a>

      <div id="directorio" className="scroll-mt-24" />

      {/* Talleres destacados: pagan por salir hasta arriba (se compra en /anunciate).
          Ronda 15: sin anuncios pagados, el banner "Espacio disponible" salía antes
          que cualquier taller real; ahora sólo sale si hay un anuncio pagado. */}
      <AnunciosEspacio espacio="directorio_talleres" titulo="Talleres destacados" columnas className="mb-6" />

      <DirectorioTalleres talleres={talleres} locale={locale} red={red} porUnirse={contarPorEstado(directorio)} paises={paises.map((x) => ({ ...x, ruta: rutaDePais(x.pais) }))} oportunidades={oportunidades} />

      <ServicioNacional
        clave="maquinado"
        titulo="Taller CNC y taller de maquinado CNC en México"
        intro="HETNA junta talleres CNC de todo el país: corte láser, router, plasma, impresión 3D y talleres de maquinado CNC con torno y fresadora. Publicas tu trabajo una vez, recibes propuestas con precio y tiempo de entrega, y eliges el taller que más te conviene."
        preguntas={PREGUNTAS_TALLER}
      />

      {/* 17 dic 2026: «taller cnc» sigue en 36.º lugar y las páginas por estado no
          tenían liga desde aquí (la pregunta frecuente decía «busca tu estado»). */}
      {porEstado.length > 0 && (
        <nav aria-label="Talleres CNC por estado" className="mt-10 rounded-2xl border border-[#E7E4DC] bg-white p-5 sm:p-6">
          <h2 className="text-xl font-extrabold text-[#142033]"><TS>Talleres CNC por estado</TS></h2>
          <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-3 lg:grid-cols-4">
            {porEstado.map((x) => (
              <li key={x.ruta}>
                <LocalizedClientLink href={x.ruta} className="inline-flex min-h-[40px] items-center text-[15px] text-[#142033] hover:text-[#C2560A]">
                  <TS>{`Talleres CNC en ${x.nombre}`}</TS>
                  <span className="ml-1.5 text-[13px] text-[#6B675C]">({x.total})</span>
                </LocalizedClientLink>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {/* Para dueños de taller: cómo funciona, beneficios, perfiles,
          preguntas y registro, aquí mismo (la versión completa vive en
          /talleres/unete). */}
      <div id="para-talleres" className="mt-16 scroll-mt-24 border-t-4 border-[#C2560A] pt-10">
        <p className="text-xs font-bold uppercase tracking-[.2em] text-[#C2560A]"><TS>Para talleres</TS></p>
        <h2 className="mt-1 text-3xl font-extrabold text-[#142033] sm:text-4xl"><TS>Lleva tu taller a más clientes</TS></h2>
        <p className="mt-2 max-w-2xl text-[#6B675C]">
          <TS>Únete gratis a la red HETNA y recibe solicitudes de fabricación, corte, maquila y producción CNC de todo México.</TS>
        </p>
        <ParaTalleres />
      </div>
    </main>
  )
}

// Título y descripción en el idioma de la página (src/i18n/servidor.ts)
export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}
