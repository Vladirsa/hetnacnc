import { ComunidadWhatsapp } from "@/components/hetna/taller/ComunidadWhatsapp"
import { Suspense } from "react"
import { RecordarTrabajos } from "@/components/hetna/trabajos/VolverTrabajos"
import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { PestanasLicitaciones } from "@/components/hetna/licitaciones/PestanasLicitaciones"
import { GobiernoEnTrabajos } from "@/components/hetna/licitaciones/GobiernoEnTrabajos"
import { TarjetaTrabajo } from "@/components/hetna/trabajos/TarjetaTrabajo"
import { ESTADOS_MX } from "@/lib/foro/tipos"
import { trabajosAbiertos } from "@/lib/trabajos/datos"
import { SERVICIOS_SOLICITUD } from "@/lib/trabajos/servicios"

export const revalidate = 120

const SITUACIONES: [string, string][] = [
  ["abiertas", "Abiertas (reciben propuestas)"],
  ["asignadas", "Ya con taller"],
  ["cerradas", "Cerradas"],
  ["todas", "Todas"],
]
const POR_PAGINA = 24

const metadataEs: Metadata = {
  alternates: { canonical: "https://hetnacnc.com/mx/trabajos" },
  title: "Trabajos de fabricación CNC abiertos en México",
  description:
    "Clientes de todo México buscan taller de corte láser, router, plasma, maquinado e impresión 3D. Manda tu propuesta o publica tu trabajo gratis.",
}

// El tablero de la licitación. Lo leen dos personas distintas, y por eso
// tiene dos salidas desde arriba: el cliente que quiere ver si esto funciona
// (y publica lo suyo) y el taller que busca trabajo (y entra a cotizar).
//
// Los filtros son un <form method="get"> normal: funcionan sin JavaScript y
// cada combinación es una URL que se puede compartir.
//
// 5 dic 2026 (Vlado): todas las licitaciones (abiertas, con taller y cerradas),
// búsqueda, material y páginas. La lista la ve cualquiera; el detalle de cada
// trabajo pide sesión de cliente o de taller (trabajos/[folio]).
export default async function TrabajosPage({
  searchParams,
}: {
  searchParams: Promise<{ servicio?: string; estado?: string; situacion?: string; material?: string; q?: string; pagina?: string }>
}) {
  const sp = await searchParams
  const servicio = SERVICIOS_SOLICITUD.includes(sp.servicio || "") ? sp.servicio : undefined
  const estado = ESTADOS_MX.includes(sp.estado || "") ? sp.estado : undefined
  const situacion = SITUACIONES.some(([k]) => k === sp.situacion) ? (sp.situacion as string) : "abiertas"
  const material = String(sp.material || "").trim().slice(0, 60) || undefined
  const q = String(sp.q || "").trim().slice(0, 80) || undefined
  const pagina = Math.max(1, Math.min(200, Number(sp.pagina) || 1))
  const { trabajos, total } = await trabajosAbiertos({ servicio, estado_mx: estado, situacion, material, q, limit: POR_PAGINA, offset: (pagina - 1) * POR_PAGINA })
  const filtrado = Boolean(servicio || estado || material || q || situacion !== "abiertas")
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA))
  const ligaPagina = (n: number) => {
    const u = new URLSearchParams()
    if (servicio) u.set("servicio", servicio)
    if (estado) u.set("estado", estado)
    if (situacion !== "abiertas") u.set("situacion", situacion)
    if (material) u.set("material", material)
    if (q) u.set("q", q)
    if (n > 1) u.set("pagina", String(n))
    const t = u.toString()
    return `/trabajos${t ? `?${t}` : ""}`
  }
  const nombreSituacion = situacion === "abiertas" ? "abierto" : situacion === "asignadas" ? "con taller" : situacion === "cerradas" ? "cerrado" : ""

  return (
    <main className="mx-auto w-full max-w-[1280px] px-4 py-8 lg:px-8">
      <Suspense fallback={null}><RecordarTrabajos /></Suspense>
      <PestanasLicitaciones actual="abiertas" />
      <header className="mb-6 overflow-hidden rounded-3xl bg-[#142033] p-6 text-white sm:p-10">
        <p className="text-xs font-bold uppercase tracking-[.2em] text-[#F2A25F]"><TS>Licitación HETNA</TS></p>
        <h1 className="mt-1 max-w-3xl text-3xl font-extrabold leading-tight sm:text-4xl">
          <TS>Licitaciones: trabajos esperando taller</TS>
        </h1>
        <p className="mt-2 max-w-2xl text-white/75">
          <TS>Clientes de todo México publican lo que necesitan fabricar y los talleres de la red mandan su precio y
          tiempo de entrega. El cliente compara, elige y paga protegido dentro de HETNA.</TS>
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <LocalizedClientLink
            href={servicio ? `/cotizar?servicio=${encodeURIComponent(servicio)}` : "/cotizar"}
            className="rounded-xl bg-[#C2560A] px-6 py-3 font-semibold text-white hover:brightness-110"
          >
            <TS>Publicar mi trabajo gratis</TS>
          </LocalizedClientLink>
          {/* Ronda 20 (gaby): el panel pedía login en blanco; primero se explica */}
          <LocalizedClientLink
            href="/trabajos/soy-taller"
            className="rounded-xl border border-white/40 px-6 py-3 font-semibold text-white hover:bg-white/10"
          >
            <TS>Soy taller: quiero cotizar</TS>
          </LocalizedClientLink>
        </div>
      </header>

      <form method="get" action="#resultados" key={JSON.stringify(sp)} className="mb-6 flex flex-wrap items-end gap-3">
        <label className="flex min-w-[220px] flex-1 flex-col gap-1 text-sm font-semibold text-[#142033]">
          <TS>Buscar</TS>
          <input name="q" defaultValue={q || ""} placeholder='Ej. "letrero", "Puebla", "HET-00009"' className="h-10 rounded-lg border border-[#D9D5C9] bg-white px-3 font-normal" />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold text-[#142033]">
          <TS>Situación</TS>
          <select name="situacion" defaultValue={situacion} className="h-10 rounded-lg border border-[#D9D5C9] bg-white px-3 font-normal">
            {SITUACIONES.map(([k, l]) => (
              <option key={k} value={k}>{l}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold text-[#142033]">
          <TS>Servicio</TS>
          <select name="servicio" defaultValue={servicio || ""} className="h-10 rounded-lg border border-[#D9D5C9] bg-white px-3 font-normal">
            <option value="">Todos</option>
            {SERVICIOS_SOLICITUD.filter((s) => s !== "Otro").map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold text-[#142033]">
          <TS>Estado</TS>
          <select name="estado" defaultValue={estado || ""} className="h-10 rounded-lg border border-[#D9D5C9] bg-white px-3 font-normal">
            <option value="">Todo México</option>
            {ESTADOS_MX.map((e) => (
              <option key={e} value={e}>{e}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold text-[#142033]">
          <TS>Material</TS>
          <input name="material" defaultValue={material || ""} placeholder="MDF, acrílico, acero…" className="h-10 w-[170px] rounded-lg border border-[#D9D5C9] bg-white px-3 font-normal" />
        </label>
        <button type="submit" className="h-10 rounded-lg bg-[#142033] px-5 font-semibold text-white">
          <TS>Filtrar</TS>
        </button>
        {filtrado && (
          <LocalizedClientLink href="/trabajos" className="h-10 content-center text-sm font-semibold text-[#C2560A]">
            <TS>Quitar filtros</TS>
          </LocalizedClientLink>
        )}
        <span className="ml-auto self-center text-sm text-[#6B675C]">
          <TS>{total === 1 ? `1 trabajo${nombreSituacion ? ` ${nombreSituacion}` : ""}` : `${total} trabajos${nombreSituacion ? ` ${nombreSituacion}s` : ""}`}</TS>
        </span>
      </form>

      <div id="resultados" className="scroll-mt-24" />
      {trabajos.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {trabajos.map((t) => (
            <TarjetaTrabajo key={t.folio} trabajo={t} />
          ))}
        </div>
      ) : null}
      {trabajos.length > 0 && paginas > 1 && (
        <nav aria-label="Páginas" className="mt-6 flex items-center justify-center gap-3 text-sm font-semibold">
          {pagina > 1 && (
            <LocalizedClientLink href={ligaPagina(pagina - 1)} className="rounded-lg border border-[#D9D5C9] bg-white px-4 py-2 text-[#142033]">
              <TS>← Anteriores</TS>
            </LocalizedClientLink>
          )}
          <span className="text-[#6B675C]"><TS>Página</TS> <TS>{pagina}</TS> <TS>de</TS> <TS>{paginas}</TS></span>
          {pagina < paginas && (
            <LocalizedClientLink href={ligaPagina(pagina + 1)} className="rounded-lg border border-[#D9D5C9] bg-white px-4 py-2 text-[#142033]">
              <TS>Siguientes →</TS>
            </LocalizedClientLink>
          )}
        </nav>
      )}
      {trabajos.length ? null : (
        <div className="rounded-2xl border border-[#E7E4DC] bg-white p-8 text-center">
          <p className="font-bold text-[#142033]">
            <TS>{filtrado ? "No hay trabajos con esos filtros." : "Ahora mismo no hay trabajos abiertos."}</TS>
          </p>
          <p className="mt-1 text-sm text-[#6B675C]">
            <TS>¿Necesitas fabricar algo? Publícalo y los talleres te mandan propuestas en días.</TS>
          </p>
          {/* Ronda 18 (gaby): el servicio filtrado pasa al formulario */}
          <LocalizedClientLink
            href={servicio ? `/cotizar?servicio=${encodeURIComponent(servicio)}` : "/cotizar"}
            className="mt-4 inline-block rounded-xl bg-[#C2560A] px-6 py-3 font-semibold text-white hover:brightness-110"
          >
            <TS>Publicar mi trabajo</TS>
          </LocalizedClientLink>
          {/* Ronda 20 (gaby): había trabajos cerrados pero nada llevaba a ellos */}
          {situacion !== "todas" && (
            <LocalizedClientLink
              href={`/trabajos?situacion=todas${q ? `&q=${encodeURIComponent(q)}` : ""}#resultados`}
              className="ml-3 mt-4 inline-block rounded-xl border border-[#D9D5C9] px-6 py-3 font-semibold text-[#142033]"
            >
              <TS>Ver trabajos cerrados</TS>
            </LocalizedClientLink>
          )}
        </div>
      )}
      <Suspense fallback={null}>
        <ComunidadWhatsapp />
      </Suspense>
      {/* Las de gobierno también se ven aquí (completas en /licitaciones-gobierno) */}
      <Suspense fallback={null}>
        <GobiernoEnTrabajos />
      </Suspense>
    </main>
  )
}

// Título y descripción en el idioma de la página (src/i18n/servidor.ts)
export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}
