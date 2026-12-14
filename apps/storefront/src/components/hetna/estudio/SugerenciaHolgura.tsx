"use client"

// Holgura de partida para encastres según material y máquina (lib/generador/fabricacion).
// Va debajo del campo «Holgura» de las herramientas que encajan piezas.
import { T } from "@/components/hetna/i18n/Idioma"

import { holguraRecomendada, type Maquina2D, materialDeTexto, materialFab } from "@/lib/generador/fabricacion"

export function SugerenciaHolgura({ material, maquina, actual, usar }: { material?: string; maquina: Maquina2D; actual: string; usar: (v: string) => void }) {
  const m = materialFab(materialDeTexto(material).id)
  const [apretado, deslizante] = holguraRecomendada(m, maquina)
  const boton = (v: number, t: string) => {
    const activo = Math.abs(Number(actual) - v) < 1e-6
    return (
      <button
        type="button"
        onClick={() => usar(String(v))}
        aria-pressed={activo}
        className={`rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${activo ? "bg-[#C2560A] text-white" : "bg-[#1C2431] text-[#C9D2E0] hover:text-white"}`}
      >
        <T>{`${t} ${v} mm`}</T>
      </button>
    )
  }
  return (
    <div className="col-span-full flex flex-wrap items-center gap-1.5 text-[11.5px] text-[#8A97AB]">
      <T>{`Para ${m.nombre.toLowerCase()} con ${maquina === "router" ? "router" : "láser"}:`}</T>
      {boton(apretado, "apretado")}
      {boton(deslizante, "deslizante")}
    </div>
  )
}
