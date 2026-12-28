"use client"

// Pasa por ImagenSegura: estas direcciones vienen de la base o del navegador,
// y next/image TRUENA con las que no empiezan en "/" o "https://" (una vista
// previa "blob:", por ejemplo).
import { T, useT } from "@/components/hetna/i18n/Idioma"
import { ImagenSegura as Image } from '@/components/hetna/ImagenSegura'

import { useMemo, useState } from "react"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { certificadoCorto } from "@/lib/hetna/certificados"
import type { Taller } from "@/lib/hetna/talleres"
import { TIPOS_MAQUINA, nombreTipoMaquina, tieneMaquina, ubicacion } from "@/lib/hetna/talleres"

import type { RedPorEstado } from "@/lib/foro/red"
import type { EmpresasPorPais, PorUnirse } from "@/lib/hetna/directorio"

import type { Oportunidades } from "@/lib/licitaciones-gobierno/oportunidades"
import MapaTalleres from "./MapaTalleres"

const unicos = (xs: (string | undefined)[]) =>
  Array.from(new Set(xs.filter(Boolean) as string[])).sort((a, b) => a.localeCompare(b))

const SELECT =
  "h-11 rounded-xl border border-[#E7E4DC] bg-white px-3 text-sm text-[#142033] outline-none focus:border-[#C2560A]"

// Lo que pide un cliente ("letrero") -> lo que un taller pone en su perfil.
const SINONIMOS: Record<string, string[]> = {
  letrero: ["letrero", "laser", "acrilico", "grabado", "router"],
  letreros: ["letrero", "laser", "acrilico", "grabado", "router"],
  anuncio: ["anuncio", "laser", "acrilico", "router"],
  mueble: ["mueble", "router", "madera", "mdf", "carpinter"],
  muebles: ["mueble", "router", "madera", "mdf", "carpinter"],
  placa: ["placa", "grabado", "laser", "metal"],
  pieza: ["pieza", "maquinado", "fresado", "router"],
  // Ronda 18 (luis): "letrero acrilico LED" daba 0
  led: ["led", "acrilico", "laser", "letrero"],
  luminoso: ["luminoso", "acrilico", "laser", "letrero"],
  senalizacion: ["senal", "acrilico", "laser", "router", "letrero"],
}
const VACIAS = new Set(["de", "del", "la", "el", "los", "las", "para", "con", "en", "un", "una", "y", "o", "mi"])

export default function DirectorioTalleres({
  talleres,
  locale,
  red = {},
  porUnirse = {},
  paises = [],
  oportunidades,
}: {
  talleres: Taller[]
  locale: string
  red?: RedPorEstado
  porUnirse?: PorUnirse
  paises?: EmpresasPorPais
  /** Licitaciones de gobierno y trabajos de clientes (capas del mapa, apagadas al inicio) */
  oportunidades?: Oportunidades
}) {
  const tr = useT()
  const [q, setQ] = useState("")
  const [estado, setEstado] = useState("")
  const [servicio, setServicio] = useState("")
  const [material, setMaterial] = useState("")
  // Licitaciones 2.0 / Perfil CNC: buscar por máquina y tamaño de trabajo
  const [maquina, setMaquina] = useState("")
  const [areaMin, setAreaMin] = useState(0)
  const [soloVerificados, setSoloVerificados] = useState(false)
  const [conCertificados, setConCertificados] = useState(false)
  // Sin ningún taller con certificados el filtro sólo daría cero
  const hayCertificados = useMemo(() => talleres.some((t) => t.certificaciones.length > 0), [talleres])
  const [orden, setOrden] = useState<"recomendados" | "calificacion" | "nombre">("recomendados")

  const estados = useMemo(() => unicos(talleres.map((t) => t.perfil.estado)), [talleres])
  const servicios = useMemo(() => unicos(talleres.flatMap((t) => t.perfil.servicios)), [talleres])
  const materiales = useMemo(() => unicos(talleres.flatMap((t) => t.perfil.materiales)), [talleres])
  // Sólo los tipos de máquina que de verdad hay en el directorio
  const tiposPresentes = useMemo(() => new Set(talleres.flatMap((t) => t.perfil.maquinas.map((m) => m.tipo).filter(Boolean))), [talleres])

  const filtrados = useMemo(() => {
    // Ronda 16 (luis): "letrero" daba 0. Sin acentos, palabra por palabra y
    // con sinónimos de producto -> proceso/material que sí vienen en el perfil.
    const sin = (x: string) => x.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
    const palabras = sin(q.trim()).split(/\s+/).filter((w) => w.length > 1 && !VACIAS.has(w))
    return talleres.filter((t) => {
      const p = t.perfil
      if (estado && p.estado !== estado) return false
      if (servicio && !p.servicios.includes(servicio)) return false
      if (material && !p.materiales.includes(material)) return false
      if ((maquina || areaMin) && !tieneMaquina(t, maquina, areaMin)) return false
      if (soloVerificados && !t.verificado) return false
      if (conCertificados && !t.certificaciones.length) return false
      if (palabras.length) {
        const pajar = sin([
          t.nombre, p.ciudad, p.estado, ...p.servicios, ...p.materiales, ...p.capacidades,
          ...p.maquinas.flatMap((m) => [m.nombre, m.marca, m.controlador, nombreTipoMaquina(m.tipo)]),
          ...t.certificaciones.map((c) => c.nombre),
        ]
          .join(" "))
        // Ronda 18: basta con que coincida alguna palabra de la frase
        if (!palabras.some((w) => (SINONIMOS[w] || [w]).some((x) => pajar.includes(x)))) return false
      }
      return true
    })
    .sort((a, b) => {
      if (orden === "nombre") return a.nombre.localeCompare(b.nombre, "es")
      const cal = (t: Taller) => (t.perfil.calificacion ?? 0) * Math.min(1, (t.perfil.resenas ?? 0) / 3)
      if (orden === "calificacion") return cal(b) - cal(a)
      // Recomendados: verificados, embajadores, con reseñas y con perfil completo primero
      // Perfil completo (mismas casillas que el panel del taller, /panel-taller): +1
      const completo = (t: Taller) =>
        Boolean(t.logo && t.banner && t.perfil.lema && t.perfil.ciudad && t.perfil.estado && t.perfil.horario) &&
        t.perfil.servicios.length > 0 && t.perfil.materiales.length > 0 && t.perfil.maquinas.length > 0 && t.perfil.galeria.length >= 3
      const puntos = (t: Taller) =>
        (t.verificado ? 3 : 0) + cal(t) + (t.perfil.maquinas.length ? 1 : 0) + (t.perfil.galeria.length ? 1 : 0) + (completo(t) ? 1 : 0) + (t.fundador ? 0.5 : 0) + (t.embajador ? 2 : 0) + Math.min(t.certificaciones.length, 3)
      return puntos(b) - puntos(a)
    })
  }, [talleres, q, estado, servicio, material, maquina, areaMin, soloVerificados, conCertificados, orden])

  const hayFiltros = q || estado || servicio || material || maquina || areaMin || soloVerificados || conCertificados

  return (
    <div>
      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={tr("Buscar taller, ciudad o servicio")}
          className={`${SELECT} sm:col-span-2 lg:col-span-1`}
          aria-label="Buscar taller"
        />
        <select value={estado} onChange={(e) => setEstado(e.target.value)} className={SELECT} aria-label="Estado">
          <option value="">{tr("Todos los estados")}</option>
          {estados.map((x) => (
            <option key={x} value={x}>{tr(x)}</option>
          ))}
        </select>
        <select value={servicio} onChange={(e) => setServicio(e.target.value)} className={SELECT} aria-label="Servicio">
          <option value="">{tr("Todos los servicios")}</option>
          {servicios.map((x) => (
            <option key={x} value={x}>{tr(x)}</option>
          ))}
        </select>
        <select value={material} onChange={(e) => setMaterial(e.target.value)} className={SELECT} aria-label="Material">
          <option value="">{tr("Todos los materiales")}</option>
          {materiales.map((x) => (
            <option key={x} value={x}>{tr(x)}</option>
          ))}
        </select>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <select value={maquina} onChange={(e) => setMaquina(e.target.value)} className={SELECT} aria-label="Tipo de máquina">
          <option value="">{tr("Cualquier máquina")}</option>
          {TIPOS_MAQUINA.filter(([v]) => tiposPresentes.has(v)).map(([v, l]) => (
            <option key={v} value={v}>{tr(l)}</option>
          ))}
        </select>
        <select value={areaMin} onChange={(e) => setAreaMin(Number(e.target.value))} className={SELECT} aria-label="Tamaño de pieza">
          <option value={0}>{tr("Cualquier tamaño")}</option>
          <option value={300}>{tr("Piezas de 30 cm o más")}</option>
          <option value={600}>{tr("Piezas de 60 cm o más")}</option>
          <option value={1200}>{tr("Hojas de 1.22 × 2.44 m")}</option>
          <option value={1500}>{tr("1.5 m o más")}</option>
        </select>
        <select value={orden} onChange={(e) => setOrden(e.target.value as typeof orden)} className={SELECT} aria-label="Ordenar">
          <option value="recomendados">{tr("Recomendados")}</option>
          <option value="calificacion">{tr("Mejor calificados")}</option>
          <option value="nombre">{tr("Por nombre")}</option>
        </select>
        <label className="flex min-h-[44px] cursor-pointer items-center gap-2 px-1 text-sm text-[#40403A]">
          <input type="checkbox" checked={soloVerificados} onChange={(e) => setSoloVerificados(e.target.checked)} className="accent-[#C2560A]" />
          <T>Sólo verificados</T>
        </label>
        {hayCertificados && (
          <label className="flex min-h-[44px] cursor-pointer items-center gap-2 px-1 text-sm text-[#40403A]">
            <input type="checkbox" checked={conCertificados} onChange={(e) => setConCertificados(e.target.checked)} className="accent-[#C2560A]" />
            <T>Con certificados</T>
          </label>
        )}
      </div>

      <p className="mb-3 text-sm text-[#6B675C]">
        {filtrados.length} <T>{filtrados.length === 1 ? "taller" : "talleres"}</T>
        {/* Ronda 21 (luis): no se notaba si la búsqueda hacía algo */}
        {q.trim() && filtrados.length > 0 && (
          <span> · <T>coinciden por nombre, proceso, material o máquina con</T> «{q.trim()}»</span>
        )}
        {hayFiltros && (
          <button
            onClick={() => {
              setQ("")
              setEstado("")
              setServicio("")
              setMaterial("")
              setMaquina("")
              setAreaMin(0)
              setSoloVerificados(false)
              setConCertificados(false)
            }}
            className="ml-3 font-semibold text-[#C2560A] hover:underline"
          >
            <T>Limpiar filtros</T>
          </button>
        )}
      </p>

      {/* minmax(0,1fr): sin columnas explícitas la rejilla crecía al ancho del
          contenido y la página se desbordaba ~20 px en celular (prueba 2, dic 2026) */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="order-2 grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4 lg:order-1">
          {filtrados.length === 0 && (
            <div className="rounded-2xl border border-dashed border-[#E7E4DC] p-8 text-center text-[#6B675C]">
              <T>No hay talleres con esos filtros.</T>
              {q.trim() && (
                // Ronda 15: "letrero acrilico led" daba 0 sin pista; el buscador
                // busca en nombre y descripción, los filtros sí encuentran por material
                <p className="mt-2 text-[14px]"><T>Prueba con una sola palabra (por ejemplo «acrílico») o usa los filtros de Servicio y Material.</T></p>
              )}
              {/* Ronda 14: Luis (Cancún) no sabía qué hacer si no hay taller en su estado */}
              {hayFiltros && (
                <button
                  type="button"
                  onClick={() => {
                    setQ(""); setEstado(""); setServicio(""); setMaterial(""); setMaquina(""); setAreaMin(0); setSoloVerificados(false); setConCertificados(false)
                  }}
                  className="mt-3 inline-flex min-h-[44px] items-center rounded-xl border-2 border-[#142033] px-4 font-bold text-[#142033]"
                >
                  <T>Ver todos los talleres</T>
                </button>
              )}
              <p className="mt-2 text-[14px]"><T>Si no hay taller en tu estado, igual puedes cotizar: los talleres de otros estados te lo mandan por paquetería.</T></p>
              <LocalizedClientLink href="/cotizar" className="mt-3 inline-flex min-h-[44px] items-center rounded-xl bg-[#C2560A] px-4 font-bold text-white"><T>Cotizar sin importar dónde estoy</T></LocalizedClientLink>
            </div>
          )}
          {filtrados.map((t) => (
            <article
              key={t.id}
              className="flex gap-4 rounded-2xl border border-[#E7E4DC] bg-white p-4 transition hover:-translate-y-0.5 hover:shadow-lg"
            >
              <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#142033] text-xl font-bold text-white">
                {t.logo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <Image src={t.logo} alt={`Logo de ${t.nombre}`} className="h-full w-full object-cover" loading="lazy" width={300} height={300} />
                ) : (
                  t.nombre.slice(0, 2).toUpperCase()
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-3">
                  <h3 className="truncate text-base font-bold text-[#142033]">
                  {/* Ronda 19 (sofia): el nombre no abría el perfil */}
                  <LocalizedClientLink href={`/talleres/${t.handle}`} className="hover:underline">{t.nombre}</LocalizedClientLink>
                  {t.verificado && <span className="ml-1 text-[#1E7B3A]" title="Taller verificado por HETNA" aria-label="Taller verificado">✓</span>}
                </h3>
                  {t.perfil.calificacion !== undefined && t.perfil.calificacion !== null && (
                    <span className="text-sm font-semibold text-[#C2560A]">
                      ★ {t.perfil.calificacion.toFixed(1)}
                      {t.perfil.resenas ? <span className="font-normal text-[#6B675C]"> ({t.perfil.resenas})</span> : null}
                    </span>
                  )}
                </div>
                <p className="text-sm text-[#6B675C]">
                  <T>{ubicacion(t.perfil) || "Ubicación por confirmar"}</T>
                  <T>{t.perfil.entrega ? ` · Entrega ${t.perfil.entrega.replace(/\bd[ií]as\b/gi, "días")}` : ""}</T>
                </p>
                {t.perfil.maquinas.length > 0 && (
                  <p className="mt-1 truncate text-xs text-[#40403A]">
                    🛠 <T>{t.perfil.maquinas.slice(0, 3).map((m) => m.nombre).join(" · ")}</T>
                    <T>{t.perfil.maquinas.length > 3 ? ` y ${t.perfil.maquinas.length - 3} más` : ""}</T>
                  </p>
                )}
                {t.certificaciones.length > 0 && (
                  <p className="mt-1 text-xs font-semibold text-[#1E7B3A]">
                    🎖{" "}
                    {t.certificaciones.slice(0, 3).map((c, i) => (
                      <span key={c.tipo + c.nombre}>{i > 0 && " · "}<T>{certificadoCorto(c.nombre)}</T></span>
                    ))}
                    {t.certificaciones.length > 3 && ` +${t.certificaciones.length - 3}`}
                  </p>
                )}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[...t.perfil.servicios, ...t.perfil.materiales].slice(0, 5).map((x) => (
                    <span key={x} className="rounded-full bg-[#FFFFFF] px-2.5 py-0.5 text-xs text-[#40403A]">
                      {x}
                    </span>
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <LocalizedClientLink
                    href={`/talleres/${t.handle}`}
                    className="rounded-lg border border-[#142033] px-3 py-1.5 text-sm font-semibold text-[#142033] hover:bg-[#142033] hover:text-white"
                  >
                    <T>Ver taller</T>
                  </LocalizedClientLink>
                  <LocalizedClientLink
                    href={`/cotizar?taller=${t.handle}`}
                    className="rounded-lg bg-[#C2560A] px-3 py-1.5 text-sm font-semibold text-white hover:brightness-110"
                  >
                    <T>Solicitar cotización</T>
                  </LocalizedClientLink>
                </div>
              </div>
            </article>
          ))}
        </div>

        <div className="order-1 min-w-0 lg:sticky lg:top-24 lg:order-2 lg:self-start">
          <MapaTalleres
            talleres={filtrados}
            // Ronda 15: con filtros, el mapa seguía mostrando grupos de 12, 33 y 49
            // aunque la lista dijera 0 o 2; sólo los talleres filtrados
            red={hayFiltros ? {} : red}
            porUnirse={hayFiltros ? {} : porUnirse}
            paises={paises}
            locale={locale}
            altura={480}
            // 14 dic 2026: licitaciones y trabajos como capas que se prenden en la simbología
            oportunidades={hayFiltros ? undefined : oportunidades}
            ocultosIniciales={["licitacion", "trabajo"]}
            onEstado={(e) => {
              // El mapa usa el nombre oficial del estado; el filtro, el que escribió cada taller
              const norm = (x: string) => x.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim()
              setEstado(estados.find((x) => norm(x) === norm(e)) || e)
              document.getElementById("directorio")?.scrollIntoView({ behavior: "smooth" })
            }}
          />
        </div>
      </div>
    </div>
  )
}
