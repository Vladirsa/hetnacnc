"use client"

// Franja del proyecto compartido (debajo de la barra del CAM): material y espesor se capturan aquí
// una vez y los usan Diseñar, Relieve y 2D. Sólo aparece en las herramientas que los ocupan.
import { T } from "@/components/hetna/i18n/Idioma"
import { useEffect, useState } from "react"

import { publicarProyecto, useProyectoCam } from "./proyecto-cam"

const MATERIALES = [
  ["mdf", "MDF"],
  ["pino", "Pino"],
  ["encino", "Encino"],
  ["acrilico", "Acrílico"],
  ["aluminio", "Aluminio"],
] as const

export function BarraProyecto() {
  const p = useProyectoCam()
  const [texto, setTexto] = useState("")
  useEffect(() => setTexto(p.espesor !== undefined ? String(p.espesor) : ""), [p.espesor])
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-white/10 bg-[#111722] px-3 py-1.5 text-[12.5px] text-white/80 lg:px-4">
      <b className="text-[#F28A3C]"><T>Mi proyecto</T></b>
      <label className="flex items-center gap-1.5">
        <T>Material</T>
        <select
          value={p.material || ""}
          onChange={(e) => publicarProyecto({ material: e.target.value })}
          className="min-h-[30px] rounded-[6px] border border-[#2B3648] bg-[#0D1015] px-2 text-white"
        >
          {!p.material && <option value="">—</option>}
          {MATERIALES.map(([id, nombre]) => (
            <option key={id} value={id}>{nombre}</option>
          ))}
        </select>
      </label>
      <label className="flex items-center gap-1.5">
        <T>Espesor</T>
        <input
          inputMode="decimal"
          value={texto}
          onChange={(e) => {
            const v = e.target.value.replace(",", ".")
            setTexto(v)
            const n = Number(v)
            if (n > 0) publicarProyecto({ espesor: n })
          }}
          className="min-h-[30px] w-16 rounded-[6px] border border-[#2B3648] bg-[#0D1015] px-2 text-white"
          aria-label="Espesor en milímetros"
        />
        mm
      </label>
      <span className="hidden text-white/45 sm:inline"><T>Se usa en Diseñar, Relieve y 2D</T></span>
      {/* aquí se acomodan los botones de envío del diseñador (Al CAM, Relieve 3D, Maquilar) */}
      <div id="hetna-envio-cam" className="ml-auto flex items-center gap-1" />
    </div>
  )
}
