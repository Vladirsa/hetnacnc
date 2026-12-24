"use client"

// Catálogo de «Un mueble»: buscador, pestañas por lugar (Cocina, Recámara…), filtro por tipo
// (Ropero, Cama…) y una sola lista con el mueble en blanco y sus diseños ya armados.
import { useEffect, useMemo, useState } from "react"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import { materialDe } from "@/lib/generador/componentes"
import { TIPOS_MODELO } from "@/lib/generador/tiposModelo"
import { type Entrada, type Filtro, filtrar, filtroPara } from "@/lib/muebles/catalogo"
import { CATEGORIAS, PLANTILLAS, plantillaDe } from "@/lib/muebles/estudio"

import { Titulo } from "./PiezasUi"

type Props = {
  /** el mueble que está abierto: su tipo y su nombre */
  plantilla: string
  nombre: string
  alBlanco: (plantilla: string) => void
  alDiseno: (id: string) => void
}

const NAR = "#F07A1A"
const ficha = (activa: boolean) =>
  `min-h-[36px] shrink-0 whitespace-nowrap border px-3 text-[12px] font-semibold transition lg:min-h-[27px] lg:px-2 lg:text-[11px] ${activa ? "border-[#F07A1A] bg-[#F07A1A]/[0.12] text-white" : "border-white/15 text-white/60 hover:border-white/35 hover:text-white"}`

export function CatalogoMuebles({ plantilla, nombre, alBlanco, alDiseno }: Props) {
  const t = useT()
  const [filtro, setFiltro] = useState<Filtro>(() => ({ lugar: plantillaDe(plantilla).categoria, tipo: plantilla }))
  const [texto, setTexto] = useState("")
  // el mueble puede cambiar desde otro lado (IA, guardados, deshacer): la pestaña lo sigue
  useEffect(() => setFiltro((f) => filtroPara(f, plantilla)), [plantilla])
  const buscando = !!texto.trim()
  const lista = useMemo(() => filtrar({ ...filtro, texto }, t), [filtro, texto, t])
  const tipos = filtro.lugar ? PLANTILLAS.filter((p) => p.categoria === filtro.lugar) : []
  // los filtros de forma que sí tienen muebles en ese lugar
  const formas = useMemo(() => {
    const hay = new Set(filtrar({ lugar: filtro.lugar, tipo: null }).flatMap((x) => x.formas))
    return TIPOS_MODELO.filter((x) => hay.has(x.id))
  }, [filtro.lugar])
  const cual = (x: Entrada) => plantilla === x.plantilla && nombre === x.nombre
  const fila = "-mx-4 mb-2 flex gap-1.5 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:gap-1 lg:overflow-visible lg:px-0 lg:pb-0"
  return (
    <section>
      <Titulo>Mueble</Titulo>
      <input
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        placeholder={t("Buscar: cocina, cama, mostrador…")}
        aria-label={t("Buscar muebles")}
        className="mb-2.5 min-h-[38px] w-full rounded-[8px] border border-white/10 bg-white/[0.04] px-2.5 text-[16px] text-white outline-none placeholder:text-[13px] placeholder:text-white/35 lg:text-[12.5px] focus:border-[#F07A1A]"
      />
      {!buscando && (
        <>
          <div role="tablist" aria-label={t("Categorías")} className={fila}>
            {[{ id: null, nombre: "Todos" }, ...CATEGORIAS].map((c) => (
              <button key={c.id || "todos"} type="button" role="tab" aria-selected={filtro.lugar === c.id} onClick={() => setFiltro({ lugar: c.id, tipo: null, forma: null })} className={`${ficha(filtro.lugar === c.id)} rounded-full`}>
                <T>{c.nombre}</T>
              </button>
            ))}
          </div>
          {tipos.length > 0 && (
            <div role="group" aria-label={t("Tipo de mueble")} className={`${fila} border-t border-white/[0.08] pt-2`}>
              {tipos.map((p) => {
                const activo = filtro.tipo === p.id
                return (
                  <button key={p.id} type="button" aria-pressed={activo} onClick={() => setFiltro((f) => ({ ...f, tipo: activo ? null : p.id, forma: null }))} className={`${ficha(activo)} rounded-[7px]`}>
                    <T>{p.nombre}</T>
                  </button>
                )
              })}
            </div>
          )}
          {formas.length > 1 && (
            <div role="group" aria-label={t("Cómo es el mueble")} data-testid="filtro-forma" className={`${fila} border-t border-white/[0.08] pt-2`}>
              {[{ id: null, nombre: "Todos" }, ...formas].map((x) => (
                <button key={x.id || "todos"} type="button" aria-pressed={(filtro.forma ?? null) === x.id} onClick={() => setFiltro((f) => ({ ...f, tipo: x.id ? null : f.tipo, forma: x.id }))} className={`${ficha((filtro.forma ?? null) === x.id)} rounded-full`}>
                  <T>{x.nombre}</T>
                </button>
              ))}
            </div>
          )}
        </>
      )}
      {lista.length ? (
        <div className="grid max-h-[420px] grid-cols-3 gap-1.5 overflow-y-auto pr-1 lg:grid-cols-2">
          {lista.map((x) => {
            const activa = cual(x)
            return (
              <button
                key={x.clave}
                type="button"
                aria-pressed={activa}
                title={x.blanco ? t(plantillaDe(x.plantilla).nota) : undefined}
                onClick={() => (x.blanco ? alBlanco(x.id) : alDiseno(x.id))}
                className={`flex min-w-0 flex-col items-center gap-1 rounded-[10px] border px-1.5 py-2 text-center transition ${activa ? "border-[#F07A1A] bg-[#F07A1A]/[0.08] text-white" : `${x.blanco ? "border-dashed border-white/25" : "border-white/[0.08]"} text-white/65 hover:border-white/35 hover:text-white`}`}
              >
                <span className="relative">
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke={activa ? NAR : "currentColor"} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d={plantillaDe(x.plantilla).icono} />
                  </svg>
                  {/* el color del tablero, para distinguir un diseño de otro */}
                  {!x.blanco && <span className="absolute -bottom-0.5 -right-2 h-[10px] w-[10px] rounded-full border border-black/30" style={{ background: materialDe(x.material).color }} />}
                </span>
                <span className="text-[11.5px] font-medium leading-tight">
                  <T>{x.nombre}</T>
                </span>
                <span className="text-[11px] leading-tight text-white/45">{x.blanco ? <T>A tu medida</T> : `${Math.round(x.ancho / 10)} × ${Math.round(x.alto / 10)} cm`}</span>
              </button>
            )
          })}
        </div>
      ) : (
        <p className="m-0 text-[12px] leading-snug text-white/55">
          <T>{buscando ? "No hay un mueble con ese nombre. Prueba con otra palabra o descríbelo en «Diseña con IA»." : "Ningún mueble cumple esos filtros. Quita uno."}</T>
        </p>
      )}
    </section>
  )
}
