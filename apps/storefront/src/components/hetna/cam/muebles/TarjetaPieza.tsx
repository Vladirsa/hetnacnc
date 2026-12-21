"use client"

// Tarjeta de la pieza elegida sobre el 3D (Un mueble → Diseño): número, medida,
// material, canto, sus operaciones en la máquina (en el orden en que se hacen), abrirla en el CAM, y el botón para marcarla como dañada (volver a cortarla).
// Marcarla no cambia el diseño: sólo la apunta para el recorte que se arma en Hojas.
import { T } from "@/components/hetna/i18n/Idioma"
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
  danada: boolean
  alMarcarDanada: () => void
}

export function TarjetaPieza({ numero, nombre, medida, material, canto, operaciones, alCam, danada, alMarcarDanada }: Props) {
  return (
    <div className="absolute left-4 top-4 w-[232px] rounded-[12px] border border-[#F07A1A]/50 bg-[#0B0E13]/85 p-3 backdrop-blur">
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
      </dl>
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
  )
}
