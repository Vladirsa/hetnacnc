"use client"

// Alta y edición de un material de la biblioteca: nombre, densidad, notas y la
// tabla de corte por diámetro de fresa (avance, bajada, pasada y rpm). Se puede
// partir de uno de fábrica y ajustarlo a lo que funciona en tu taller.
import { T } from "@/components/hetna/i18n/Idioma"
import { useState } from "react"

import { Aviso, Boton, CampoNum, numero } from "@/components/hetna/estudio3d/Controles"
import { FILA_NUEVA, MATERIALES_FABRICA, avisosDeMaterial, copiaDeFabrica } from "@/lib/cam/materiales-cam"
import type { MaterialCam, RecetaCorte } from "@/lib/data/cam-maquinas"

const campoTexto = "w-full rounded-[8px] bg-[#1C2431] px-2.5 py-2 text-[13px] text-white outline-none placeholder:text-[#8A97AB] focus:ring-1 focus:ring-[#C2560A]"

type FilaTexto = Record<keyof RecetaCorte, string>
const aTexto = (r: RecetaCorte): FilaTexto => ({ diametro: String(r.diametro), avance: String(r.avance), penetracion: String(r.penetracion), pasada: String(r.pasada), rpm: String(r.rpm) })
const aNumeros = (f: FilaTexto): RecetaCorte => ({
  diametro: numero(f.diametro) || 0,
  avance: numero(f.avance) || 0,
  penetracion: numero(f.penetracion) || 0,
  pasada: numero(f.pasada) || 0,
  rpm: Math.round(numero(f.rpm) || 0),
})

export const MATERIAL_NUEVO: MaterialCam = { id: "", nombre: "", densidad: 0, notas: "", tabla: [{ ...FILA_NUEVA }] }

export function FichaMaterial({ inicial, guardar, cancelar }: { inicial?: MaterialCam; guardar: (m: MaterialCam) => void; cancelar?: () => void }) {
  const base = inicial ?? MATERIAL_NUEVO
  const [nombre, setNombre] = useState(base.nombre)
  const [densidad, setDensidad] = useState(base.densidad > 0 ? String(base.densidad) : "")
  const [notas, setNotas] = useState(base.notas)
  const [filas, setFilas] = useState<FilaTexto[]>(base.tabla.map(aTexto))

  const armar = (): MaterialCam => ({
    id: base.id,
    nombre: nombre.trim(),
    densidad: Math.max(0, numero(densidad) || 0),
    notas: notas.trim(),
    tabla: filas.map(aNumeros).sort((a, b) => a.diametro - b.diametro),
  })
  const avisos = avisosDeMaterial(armar())
  const valida = !!nombre.trim() && filas.length > 0 && filas.every((f) => { const r = aNumeros(f); return r.diametro > 0 && r.avance > 0 && r.penetracion > 0 && r.pasada > 0 && r.rpm > 0 })
  const pon = (i: number, k: keyof FilaTexto) => (v: string) => setFilas((x) => x.map((f, j) => (j === i ? { ...f, [k]: v } : f)))
  const partirDe = (id: string) => {
    const c = copiaDeFabrica(id)
    if (!c) return
    setNombre(c.nombre)
    setDensidad(c.densidad > 0 ? String(c.densidad) : "")
    setNotas(c.notas)
    setFilas(c.tabla.map(aTexto))
  }

  return (
    <div className="flex flex-col gap-2 rounded-[8px] bg-[#1C2431] p-2.5">
      {!inicial && (
        <label className="flex min-w-0 flex-col gap-1">
          <span className="text-[12.5px] text-[#C9D2E0]"><T>Partir de un material de fábrica (opcional)</T></span>
          <select defaultValue="" onChange={(e) => partirDe(e.target.value)} className="w-full rounded-[8px] bg-[#151C27] px-2 py-2 text-[13px] text-white outline-none focus:ring-1 focus:ring-[#C2560A]">
            <option value=""><T>— Empezar en blanco —</T></option>
            {MATERIALES_FABRICA.map((m) => (
              <option key={m.id} value={m.id}>{m.nombre}</option>
            ))}
          </select>
        </label>
      )}
      <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Nombre (ej. Cedro rojo)" maxLength={40} className={campoTexto} />
      <CampoNum etiqueta="Densidad" valor={densidad} cambiar={setDensidad} sufijo="g/cm³" />
      <textarea value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Notas (ej. aspiración obligatoria)" maxLength={200} rows={2} className={campoTexto} />
      <b className="text-[12.5px]"><T>Tabla de corte por diámetro de fresa</T></b>
      <span className="text-[11.5px] leading-snug text-[#8A97AB]"><T>Si la fresa no tiene fila exacta, el CAM usa la del diámetro menor más cercano. Lo que captures en la ficha de la herramienta manda sobre esta tabla.</T></span>
      {filas.map((f, i) => (
        <div key={i} className="flex flex-col gap-1.5 rounded-[8px] bg-[#151C27] p-2">
          <div className="grid grid-cols-2 gap-2">
            <CampoNum etiqueta="Diámetro de fresa" valor={f.diametro} cambiar={pon(i, "diametro")} />
            <CampoNum etiqueta="Pasada" valor={f.pasada} cambiar={pon(i, "pasada")} />
            <CampoNum etiqueta="Avance" valor={f.avance} cambiar={pon(i, "avance")} sufijo="mm/min" />
            <CampoNum etiqueta="Bajada en Z" valor={f.penetracion} cambiar={pon(i, "penetracion")} sufijo="mm/min" />
            <CampoNum etiqueta="RPM" valor={f.rpm} cambiar={pon(i, "rpm")} sufijo="rpm" />
          </div>
          {filas.length > 1 && (
            <button type="button" onClick={() => setFilas((x) => x.filter((_, j) => j !== i))} className="self-start text-[12px] text-[#F6B8AE] underline">
              <T>Quitar esta fila</T>
            </button>
          )}
        </div>
      ))}
      {filas.length < 20 && (
        <Boton onClick={() => setFilas((x) => [...x, aTexto(FILA_NUEVA)])}>
          <T>Agregar otro diámetro</T>
        </Boton>
      )}
      {avisos.map((a) => (
        <Aviso key={a}><T>{a}</T></Aviso>
      ))}
      <div className="flex gap-2">
        <Boton tipo="primario" onClick={() => valida && guardar(armar())}>
          <T>{inicial ? "Guardar cambios" : "Agregar material"}</T>
        </Boton>
        {cancelar && (
          <Boton onClick={cancelar}>
            <T>Cancelar</T>
          </Boton>
        )}
      </div>
    </div>
  )
}
