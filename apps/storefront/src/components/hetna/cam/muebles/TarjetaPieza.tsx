"use client"

// Tarjeta de la pieza elegida sobre el 3D (Un mueble → Diseño): número, medida,
// material, canto y barrenos, y el botón para marcarla como dañada (volver a cortarla).
// Marcarla no cambia el diseño: sólo la apunta para el recorte que se arma en Hojas.
import { T } from "@/components/hetna/i18n/Idioma"

type Props = {
  numero: number
  nombre: string
  medida: string
  material: string
  canto: string
  barrenos: number
  danada: boolean
  alMarcarDanada: () => void
}

export function TarjetaPieza({ numero, nombre, medida, material, canto, barrenos, danada, alMarcarDanada }: Props) {
  return (
    <div className="absolute left-4 top-4 w-[220px] rounded-[12px] border border-[#F07A1A]/50 bg-[#0B0E13]/85 p-3 backdrop-blur">
      <span className="text-[10px] font-semibold uppercase tracking-[0.28em] text-[#F07A1A]">
        <T>Pieza</T> {String(numero).padStart(2, "0")}
      </span>
      <p className="m-0 mt-1 text-[14px] font-semibold text-white">
        <T>{nombre}</T>
      </p>
      <dl className="m-0 mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[12px]">
        <dt className="text-white/45"><T>Medida</T></dt>
        <dd className="m-0 text-right font-mono text-white/90">{medida}</dd>
        <dt className="text-white/45"><T>Material</T></dt>
        <dd className="m-0 truncate text-right text-white/90"><T>{material}</T></dd>
        <dt className="text-white/45"><T>Canto</T></dt>
        <dd className="m-0 text-right font-mono text-white/90">{canto}</dd>
        <dt className="text-white/45"><T>Barrenos</T></dt>
        <dd className="m-0 text-right font-mono text-white/90">{barrenos}</dd>
      </dl>
      <button type="button" onClick={alMarcarDanada} aria-pressed={danada} className={`mt-2.5 min-h-[34px] w-full rounded-[8px] border px-2 text-[11.5px] font-semibold transition ${danada ? "border-[#F25C54] bg-[#F25C54]/15 text-[#FF9A94]" : "border-white/20 text-white/75 hover:border-white/50 hover:text-white"}`}>
        <T>{danada ? "Marcada para volver a cortar" : "Se dañó: volver a cortar"}</T>
      </button>
    </div>
  )
}
