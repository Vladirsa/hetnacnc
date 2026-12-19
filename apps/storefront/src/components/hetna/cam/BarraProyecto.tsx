"use client"

// Franja del proyecto compartido (debajo de la barra del CAM): material, espesor y las medidas del área
// de trabajo se capturan aquí una vez y los usan Diseñar, Relieve y 2D. Sólo aparece en las herramientas
// que los ocupan. El botón «Configuración del material» abre el panel completo (como el de Vectric).
import { T } from "@/components/hetna/i18n/Idioma"
import { NOMBRE_TIPO_TRABAJO as NOMBRE_TIPO, TIPOS_TRABAJO, resumenMedidas, type TipoTrabajo } from "@/lib/cam/proyecto-campos"
import { useEffect, useState } from "react"

import { publicarProyecto, useProyectoCam } from "./proyecto-cam"

const MATERIALES = [
  ["mdf", "MDF"],
  ["pino", "Pino"],
  ["encino", "Encino"],
  ["acrilico", "Acrílico"],
  ["aluminio", "Aluminio"],
] as const

const NOTA_TIPO: Record<TipoTrabajo, string> = {
  un_lado: "Se corta por una cara.",
  doble_cara: "Por ahora sólo se anota en la hoja de trabajo; el G-code sigue siendo de una cara.",
  giratorio: "Por ahora sólo se anota en la hoja de trabajo; el G-code sigue siendo de 3 ejes.",
}

const MM_POR_PULGADA = 25.4

/** Campo numérico que muestra el valor en la unidad elegida y guarda siempre en mm. */
function CampoMedida({ etiqueta, mm, pulgadas, cambiar }: { etiqueta: string; mm?: number; pulgadas: boolean; cambiar: (mm: number) => void }) {
  const mostrar = (v?: number) => (v === undefined ? "" : String(pulgadas ? Math.round((v / MM_POR_PULGADA) * 1000) / 1000 : v))
  const [texto, setTexto] = useState(mostrar(mm))
  useEffect(() => setTexto(mostrar(mm)), [mm, pulgadas]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <label className="flex flex-col gap-1 text-[12px]">
      <span className="text-white/60"><T>{etiqueta}</T></span>
      <span className="flex items-center gap-1">
        <input
          inputMode="decimal"
          value={texto}
          onChange={(e) => {
            const v = e.target.value.replace(",", ".")
            setTexto(v)
            const n = Number(v)
            if (n > 0) cambiar(pulgadas ? n * MM_POR_PULGADA : n)
          }}
          className="min-h-[34px] w-24 rounded-[6px] border border-[#2B3648] bg-[#0D1015] px-2 text-white"
        />
        <span className="text-white/60">{pulgadas ? "in" : "mm"}</span>
      </span>
    </label>
  )
}

export function BarraProyecto() {
  const p = useProyectoCam()
  const [texto, setTexto] = useState("")
  const [abierto, setAbierto] = useState(false)
  useEffect(() => setTexto(p.espesor !== undefined ? String(p.espesor) : ""), [p.espesor])
  const pulgadas = p.unidades === "in"
  const tipo: TipoTrabajo = p.tipoTrabajo ?? "un_lado"
  return (
    <div className="relative border-b border-white/10 bg-[#111722] text-[12.5px] text-white/80">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-1.5 lg:px-4">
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
        <button
          type="button"
          onClick={() => setAbierto((a) => !a)}
          aria-expanded={abierto}
          className="min-h-[30px] rounded-[6px] border border-[#2B3648] bg-[#0D1015] px-2.5 text-white hover:border-[#F28A3C]"
        >
          <T>Configuración del material</T> <span className="font-mono text-white/60">· {resumenMedidas(p)}</span> {abierto ? "▴" : "▾"}
        </button>
        {/* aquí se acomodan los botones de envío del diseñador (Al CAM, Relieve 3D, Maquilar) */}
        <div id="hetna-envio-cam" className="ml-auto flex items-center gap-1" />
      </div>

      {abierto && (
        <div className="absolute left-2 top-full z-30 mt-1 w-[min(94vw,430px)] rounded-[10px] border border-[#2B3648] bg-[#151C29] p-3 shadow-2xl">
          <div className="mb-2 flex items-center justify-between">
            <b className="text-white"><T>Configuración del material</T></b>
            <button type="button" onClick={() => setAbierto(false)} className="min-h-[30px] rounded-[6px] px-2 text-white/70 hover:text-white" aria-label="Cerrar">✕</button>
          </div>

          <div className="mb-1 text-[12px] text-white/60"><T>Tipo de trabajo</T></div>
          <div className="mb-1 flex flex-wrap gap-1.5">
            {TIPOS_TRABAJO.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => publicarProyecto({ tipoTrabajo: t })}
                aria-pressed={tipo === t}
                className={`min-h-[34px] rounded-[6px] border px-2.5 ${tipo === t ? "border-[#F28A3C] bg-[#F28A3C]/15 text-white" : "border-[#2B3648] bg-[#0D1015] text-white/80"}`}
              >
                <T>{NOMBRE_TIPO[t]}</T>
              </button>
            ))}
          </div>
          <p className="mb-3 text-[11.5px] text-white/50"><T>{NOTA_TIPO[tipo]}</T></p>

          <div className="mb-1 text-[12px] text-white/60"><T>Tamaño del material</T></div>
          <div className="mb-2 flex flex-wrap gap-3">
            <CampoMedida etiqueta="Ancho (X)" mm={p.ancho} pulgadas={pulgadas} cambiar={(v) => publicarProyecto({ ancho: v })} />
            <CampoMedida etiqueta="Alto (Y)" mm={p.alto} pulgadas={pulgadas} cambiar={(v) => publicarProyecto({ alto: v })} />
            <CampoMedida etiqueta="Espesor (Z)" mm={p.espesor} pulgadas={pulgadas} cambiar={(v) => publicarProyecto({ espesor: v })} />
          </div>

          <div className="mb-1 text-[12px] text-white/60"><T>Unidades</T></div>
          <div className="mb-2 flex gap-1.5">
            {([["mm", "Milímetros"], ["in", "Pulgadas"]] as const).map(([u, nombre]) => (
              <button
                key={u}
                type="button"
                onClick={() => publicarProyecto({ unidades: u })}
                aria-pressed={(p.unidades ?? "mm") === u}
                className={`min-h-[34px] rounded-[6px] border px-2.5 ${(p.unidades ?? "mm") === u ? "border-[#F28A3C] bg-[#F28A3C]/15 text-white" : "border-[#2B3648] bg-[#0D1015] text-white/80"}`}
              >
                <T>{nombre}</T>
              </button>
            ))}
          </div>
          <p className="text-[11.5px] text-white/50"><T>Las medidas se guardan en milímetros; las pulgadas sólo cambian cómo se ven. Se comparten con Diseñar y la hoja de trabajo del CAM 2D.</T></p>
        </div>
      )}
    </div>
  )
}
