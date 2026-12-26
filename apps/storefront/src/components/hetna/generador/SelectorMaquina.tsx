"use client"

// En qué máquina se va a hacer y de qué grueso: láser CO₂, fibra, router, plasma
// (los metales por calibre) o impresión 3D. Lo comparten las herramientas gratis;
// las reglas de cada máquina viven en lib/generador/procesoCorte.
import { useState } from "react"

import { T } from "@/components/hetna/i18n/Idioma"
import { CampoNum, Opciones, Seccion, numero } from "@/components/hetna/estudio3d/Controles"
import { CALIBRES_ACERO, PROCESOS_CORTE, PROCESOS_DE, REGLAS_PROCESO, type ProcesoCorte, contextoProceso, esMetal, materialProceso, mmDeCalibre, precioProceso } from "@/lib/generador/procesoCorte"

const GRUESOS = ["3", "4", "6"]

/** Máquina y grueso elegidos, ya limitados a lo que la herramienta admite. */
/** `inicio`: con qué máquina y grueso arranca, y los gruesos de los botones (tablas de madera). */
/** `herramienta`: su clave en PROCESOS_DE, o la lista de máquinas. */
export function useMaquina(herramienta: string | ProcesoCorte[], inicio: { proceso?: ProcesoCorte; grueso?: string; calibre?: string; gruesos?: string[] } = {}) {
  const [elegido, setProceso] = useState<ProcesoCorte>(inicio.proceso ?? "co2")
  const [grueso, setGrueso] = useState(inicio.grueso ?? "3")
  const [calibre, setCalibre] = useState(inicio.calibre ?? "14")
  const permitidos = typeof herramienta === "string" ? PROCESOS_DE[herramienta] : herramienta
  const proceso = permitidos.includes(elegido) ? elegido : permitidos[0]
  const metal = esMetal(proceso)
  const v = numero(grueso)
  const espesor = metal ? mmDeCalibre(calibre) : v > 0 ? v : 3
  return {
    proceso, setProceso, permitidos, metal, grueso, setGrueso, calibre, setCalibre, espesor, gruesos: inicio.gruesos ?? GRUESOS,
    reglas: REGLAS_PROCESO[proceso],
    nombre: PROCESOS_CORTE.find((p) => p.id === proceso)!.nombre,
    material: materialProceso(proceso, espesor, calibre),
    cotizar: contextoProceso(proceso, espesor),
    precio: precioProceso(proceso, espesor),
  }
}

export function SelectorMaquina({ m, sinGrueso = false, children }: { m: Omit<ReturnType<typeof useMaquina>, "setProceso"> & { setProceso: (p: ProcesoCorte) => void }; sinGrueso?: boolean; children?: React.ReactNode }) {
  return (
    <Seccion titulo="¿En qué máquina?" nota={PROCESOS_CORTE.find((p) => p.id === m.proceso)?.nota}>
      <Opciones opciones={PROCESOS_CORTE.filter((p) => m.permitidos.includes(p.id)).map((p) => ({ id: p.id, nombre: <T>{p.nombre}</T> }))} valor={m.proceso} cambiar={m.setProceso} columnas={2} />
      {m.metal ? (
        <label className="flex flex-col gap-1 text-[12.5px] text-[#C9D2E0]">
          <T>Calibre de la lámina</T>
          <select value={m.calibre} onChange={(e) => m.setCalibre(e.target.value)} className="rounded-[8px] bg-[#1C2431] px-3 py-2.5 text-[14px] text-white outline-none focus:ring-1 focus:ring-[#C2560A]">
            {CALIBRES_ACERO.map((c) => (
              <option key={c.cal} value={c.cal}>
                {c.cal.includes('"') ? c.cal : `Cal. ${c.cal}`} ({c.mm} mm)
              </option>
            ))}
          </select>
        </label>
      ) : sinGrueso ? null : (
        <>
          <CampoNum etiqueta="Grueso del material" valor={m.grueso} cambiar={m.setGrueso} />
          {m.proceso !== "3d" && <Opciones opciones={m.gruesos.map((e) => ({ id: e, nombre: `${e} mm` }))} valor={m.grueso} cambiar={m.setGrueso} columnas={3} />}
        </>
      )}
      {children}
    </Seccion>
  )
}
