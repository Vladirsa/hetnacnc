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

const metadataEs: Metadata = {
  alternates: { canonical: "https://hetnacnc.com/mx/talleres" },
  // «taller cnc» (219 impresiones, posición 37) y «taller de maquinado cnc»: el título nombra los servicios
  title: "Talleres CNC en México: corte láser, router, maquinado y 3D",
  description:
    "Encuentra talleres de corte, grabado y maquinado CNC en México y pide cotización. ¿Tienes taller? Únete gratis a HETNA y recibe solicitudes de trabajo.",
}

export default async function TalleresPage({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  const [talleres, red, directorio, paises] = await Promise.all([listarTalleres(), redPorEstado(), directorioMexico(), contarPorPais()])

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
          <TS>Talleres CNC en todo México</TS>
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

      {/* Talleres destacados: pagan por salir hasta arriba (se compra en /anunciate) */}
      <AnunciosEspacio espacio="directorio_talleres" titulo="Talleres destacados" columnas invitar className="mb-6" />

      <DirectorioTalleres talleres={talleres} locale={locale} red={red} porUnirse={contarPorEstado(directorio)} paises={paises.map((x) => ({ ...x, ruta: rutaDePais(x.pais) }))} />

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
