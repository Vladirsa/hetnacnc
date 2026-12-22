"use client"

// Tarjeta de la pieza elegida sobre el 3D (Un mueble → Diseño): número, medida,
// material, canto, sus operaciones en la máquina (en el orden en que se hacen), abrirla en el CAM, y el botón para marcarla como dañada (volver a cortarla).
// Marcarla no cambia el diseño: sólo la apunta para el recorte que se arma en Hojas.
import { useState } from "react"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import type { Operacion } from "@/lib/muebles/operaciones"

type Props = {
  numero: number
  nombre: string
  medida: string
  material: string
  canto: string
  operaciones: Operacion[]
  /** abrir sólo esta pieza en el CAM 2D; sin él (archivos de corte aún sin obtener) se explica cómo */
  alCam?: () => void
  /** si la pieza se puede mover (repisa o división): dónde está y qué tanto se corre */
  lugar?: LugarPieza
  danada: boolean
  alMarcarDanada: () => void
}

export type LugarPieza = {
  division: boolean
  valor: number
  libre: [number, number]
  /** poner la pieza en esa medida (se acomoda al pin más cercano y a sus topes) */
  alPoner: (valor: number) => void
  /** un paso arriba/derecha (+1) o abajo/izquierda (−1) */
  alPaso: (signo: 1 | -1) => void
  alQuitar: () => void
}

function Lugar({ division, valor, libre, alPoner, alPaso, alQuitar, extra }: LugarPieza & { extra: string }) {
  const t = useT()
  const [texto, setTexto] = useState<string | null>(null)
  const boton = "grid h-[36px] w-[36px] shrink-0 place-items-center rounded-[8px] border border-white/20 text-[16px] text-white/85 transition hover:border-[#F07A1A]"
  const aplicar = () => {
    if (texto === null) return
    const v = Number.parseFloat(texto.replace(",", "."))
    setTexto(null)
    if (Number.isFinite(v) && v !== valor) alPoner(v)
  }
  return (
    <div className="mt-2.5 border-t border-white/10 pt-2">
      <div className="flex items-center gap-1.5">
        <span className="mr-auto text-[12px] text-white/70"><T>{division ? "Posición" : "Altura"}</T></span>
        <button type="button" className={boton} onClick={() => alPaso(-1)} aria-label={t(division ? "Mover a la izquierda" : "Bajar la repisa")}>{division ? "←" : "↓"}</button>
        <input type="text" inputMode="decimal" value={texto ?? String(valor)} onChange={(e) => setTexto(e.target.value)} onBlur={aplicar} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} aria-label={t(division ? "Posición en milímetros" : "Altura en milímetros")} className="h-[36px] w-[62px] rounded-[8px] border border-white/15 bg-transparent px-1.5 text-center font-mono text-[12.5px] text-white outline-none focus:border-[#F07A1A]" />
        <button type="button" className={boton} onClick={() => alPaso(1)} aria-label={t(division ? "Mover a la derecha" : "Subir la repisa")}>{division ? "→" : "↑"}</button>
      </div>
      <p className="m-0 mt-1.5 flex justify-between font-mono text-[10.5px] text-white/55">
        <span><T>{division ? "Izquierda" : "Abajo"}</T> {Math.round(libre[0])}</span>
        <span><T>{division ? "Derecha" : "Arriba"}</T> {Math.round(libre[1])} mm</span>
      </p>
      <p className={`m-0 mt-1 text-[10.5px] leading-snug text-white/45 ${extra}`}><T>Jala la orilla naranja para moverla.</T></p>
      <button type="button" onClick={alQuitar} className={`mt-1.5 min-h-[36px] w-full rounded-[8px] border border-white/20 text-[11.5px] font-semibold text-white/75 transition hover:border-[#F25C54] hover:text-[#FF9A94] ${extra}`}>
        <T>{division ? "Quitar esta división" : "Quitar esta repisa"}</T>
      </button>
    </div>
  )
}

export function TarjetaPieza({ numero, nombre, medida, material, canto, operaciones, alCam, lugar, danada, alMarcarDanada }: Props) {
  // en celular la tarjeta va al pie y sólo con lo de mover: lo demás se abre con «Detalles», para no tapar el mueble
  const [detalles, setDetalles] = useState(false)
  const extra = detalles ? "" : "hidden lg:block"
  return (
    <div className="absolute inset-x-2 bottom-2 max-h-[calc(100%-1rem)] overflow-y-auto rounded-[12px] border border-[#F07A1A]/50 bg-[#0B0E13]/85 p-3 backdrop-blur lg:inset-x-auto lg:bottom-auto lg:left-4 lg:top-4 lg:max-h-[calc(100%-2rem)] lg:w-[232px]">
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="text-[10px] font-semibold uppercase tracking-[0.28em] text-[#F07A1A]">
            <T>Pieza</T> {String(numero).padStart(2, "0")}
          </span>
          <p className="m-0 mt-1 text-[14px] font-semibold text-white">
            <T>{nombre}</T>
          </p>
        </div>
        <button type="button" onClick={() => setDetalles(!detalles)} aria-expanded={detalles} className="min-h-[36px] rounded-[8px] border border-white/20 px-2.5 text-[11.5px] font-semibold text-white/80 lg:hidden">
          <T>{detalles ? "Menos" : "Detalles"}</T>
        </button>
      </div>
      <dl className={`m-0 mt-2 grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[12px] ${detalles ? "grid" : "hidden lg:grid"}`}>
        <dt className="text-white/45"><T>Medida</T></dt>
        <dd className="m-0 text-right font-mono text-white/90">{medida}</dd>
        <dt className="text-white/45"><T>Material</T></dt>
        <dd className="m-0 truncate text-right text-white/90"><T>{material}</T></dd>
        <dt className="text-white/45"><T>Canto</T></dt>
        <dd className="m-0 text-right font-mono text-white/90">{canto}</dd>
      </dl>
      {lugar && <Lugar key={`${lugar.division}`} {...lugar} extra={extra} />}
      <div className={extra}>
      <p className="m-0 mt-2.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-white/45"><T>Operaciones</T></p>
      <ol className="m-0 mt-1 max-h-[150px] list-none space-y-1 overflow-y-auto p-0 text-[11.5px]">
        {operaciones.map((o, i) => (
          <li key={i} className="flex gap-2">
            <span className="w-3 shrink-0 text-right font-mono text-white/35">{i + 1}</span>
            <span className="min-w-0">
              <span className="text-white/90"><T>{o.titulo}</T></span>
              {o.donde !== "arriba" && <span className={o.donde === "abajo" ? "text-[#F2C14E]" : "text-white/55"}> · <T>{o.donde === "abajo" ? "voltear" : "a mano"}</T></span>}
              <span className="block font-mono text-[10.5px] text-white/55">{o.detalle}</span>
            </span>
          </li>
        ))}
      </ol>
      {alCam ? (
        <button type="button" onClick={alCam} className="mt-2.5 min-h-[34px] w-full rounded-[8px] border border-[#F07A1A]/60 px-2 text-[11.5px] font-semibold text-[#F07A1A] transition hover:bg-[#F07A1A]/10">
          <T>Abrir esta pieza en el CAM</T> →
        </button>
      ) : (
        <p className="m-0 mt-2 text-[10.5px] leading-snug text-white/45"><T>Con los archivos de corte podrás abrir esta pieza en el CAM.</T></p>
      )}
      <button type="button" onClick={alMarcarDanada} aria-pressed={danada} className={`mt-2.5 min-h-[34px] w-full rounded-[8px] border px-2 text-[11.5px] font-semibold transition ${danada ? "border-[#F25C54] bg-[#F25C54]/15 text-[#FF9A94]" : "border-white/20 text-white/75 hover:border-white/50 hover:text-white"}`}>
        <T>{danada ? "Marcada para volver a cortar" : "Se dañó: volver a cortar"}</T>
      </button>
      </div>
    </div>
  )
}
