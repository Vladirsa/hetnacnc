"use client"

// Proyectos del Estudio de Muebles: guardar el diseño con su nombre en este
// navegador, abrir uno anterior, borrar, empezar uno nuevo y llevarlo a otro
// equipo con un archivo. Antes de abrir otro o empezar uno nuevo, el diseño
// actual se guarda solo si tiene cambios, así nunca se pierde.
import { useEffect, useRef, useState } from "react"

import { CAMPO } from "./controles"
import { aArchivo, deArchivo, DOC_INICIO, escribirProyectos, firma, guardarProyecto, leerProyectos, limpiarNombre, NOMBRE_NUEVO, type Doc, type Proyecto } from "./docEstudio"

const MAX_ARCHIVO = 2_000_000
const fecha = (t: number) => (t ? new Date(t).toLocaleDateString("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "")
const BOTON = "rounded-[8px] border border-[#2A3546] px-2.5 py-1.5 text-[12px] font-semibold text-[#C9D2E0] hover:border-[#FF6A1A] hover:text-white"

type Props = {
  nombre: string
  cambiarNombre: (n: string) => void
  doc: Doc
  proyectoId: string | null
  /** el proyecto abierto ahora (null: aún no se guarda) */
  marcar: (id: string | null) => void
  /** cambia todo el diseño (abrir, nuevo o archivo) */
  abrir: (p: { id: string | null; nombre: string; doc: Doc }) => void
}

export function Proyectos({ nombre, cambiarNombre, doc, proyectoId, marcar, abrir }: Props) {
  const [abierto, setAbierto] = useState(false)
  const [lista, setLista] = useState<Proyecto[]>([])
  const [borrar, setBorrar] = useState<string | null>(null)
  const [aviso, setAviso] = useState("")
  const caja = useRef<HTMLDivElement>(null)
  const archivo = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!abierto) return
    setLista(leerProyectos())
    setBorrar(null)
    setAviso("")
    const fuera = (e: PointerEvent) => caja.current && !caja.current.contains(e.target as Node) && setAbierto(false)
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && setAbierto(false)
    document.addEventListener("pointerdown", fuera)
    document.addEventListener("keydown", tecla)
    return () => {
      document.removeEventListener("pointerdown", fuera)
      document.removeEventListener("keydown", tecla)
    }
  }, [abierto])

  // ¿hay cambios que no están en ningún proyecto?
  const base = proyectoId ? lista.find((p) => p.id === proyectoId)?.doc : null
  const sinGuardar = base ? firma(base) !== firma(doc) : doc.items.length > 0 && firma(doc) !== firma(DOC_INICIO())

  // devuelve false si no se pudo guardar
  const guardar = (callado = false) => {
    const r = guardarProyecto(proyectoId, nombre, doc)
    if (!r.ok) {
      setAviso(r.error)
      return false
    }
    marcar(r.proyecto.id)
    if (r.proyecto.nombre !== nombre) cambiarNombre(r.proyecto.nombre)
    setLista(leerProyectos())
    if (!callado) setAviso(r.proyecto.nombre !== limpiarNombre(nombre) ? `Ya había uno con ese nombre: se guardó como “${r.proyecto.nombre}”.` : `“${r.proyecto.nombre}” se guardó.`)
    return true
  }
  const usar = (p: { id: string | null; nombre: string; doc: Doc }) => {
    if (sinGuardar && !guardar(true) && !window.confirm("No se pudo guardar el diseño actual y se va a perder. ¿Abrir el otro de todas formas?")) return
    abrir(p)
    setAbierto(false)
  }
  const quitar = (id: string) => {
    if (borrar !== id) return setBorrar(id)
    const l = leerProyectos().filter((p) => p.id !== id)
    if (!escribirProyectos(l)) return setAviso("No se pudo borrar: el navegador no deja escribir.")
    if (id === proyectoId) marcar(null)
    setLista(l)
    setBorrar(null)
  }
  const descargar = () => {
    const url = URL.createObjectURL(new Blob([aArchivo(nombre, doc)], { type: "application/json" }))
    const a = document.createElement("a")
    a.href = url
    a.download = `${limpiarNombre(nombre).replace(/[^\p{L}\p{N} _-]/gu, "").replace(/\s+/g, "-") || "proyecto"}.hetna.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const subir = async (f: File | undefined) => {
    if (archivo.current) archivo.current.value = ""
    if (!f) return
    if (f.size > MAX_ARCHIVO) return setAviso("Ese archivo es demasiado grande.")
    const r = deArchivo(await f.text())
    if (!r) return setAviso("Ese archivo no es un proyecto del Estudio de Muebles.")
    usar({ id: null, nombre: r.nombre, doc: r.doc })
  }

  return (
    <div ref={caja} className="relative">
      <button type="button" onClick={() => setAbierto((v) => !v)} aria-expanded={abierto} aria-haspopup="dialog" className="whitespace-nowrap rounded-[8px] px-2 py-1.5 text-[13px] font-semibold text-[#C9D2E0] hover:bg-[#1C2431]">
        <span className="hidden sm:inline">Proyectos </span>
        <svg viewBox="0 0 20 16" className="inline h-4 w-5 sm:hidden" fill="none" stroke="currentColor" strokeWidth={1.6} aria-label="Proyectos">
          <path d="M1.5 3.5v10h17v-8.5h-8l-2-2h-7z" />
        </svg>{" "}
        ▾
      </button>
      {abierto && (
        <div role="dialog" aria-label="Proyectos" className="absolute left-0 top-full z-40 mt-1 w-[min(340px,calc(100vw-24px))] rounded-[12px] border border-[#2A3546] bg-[#121821] p-3 shadow-2xl">
          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#8A97AB]">Nombre</span>
            <input value={nombre} onChange={(e) => cambiarNombre(e.target.value.slice(0, 60))} className={CAMPO} aria-label="Nombre del proyecto abierto" />
          </label>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => guardar()} className="rounded-[8px] bg-[#FF6A1A] px-3 py-1.5 text-[12px] font-bold text-black hover:bg-[#FF8A3D]">
              {proyectoId && base ? "Guardar cambios" : "Guardar"}
            </button>
            <button type="button" onClick={() => usar({ id: null, nombre: NOMBRE_NUEVO, doc: DOC_INICIO() })} className={BOTON}>Nuevo</button>
            {sinGuardar && <span className="text-[11px] text-[#FFB27A]">Cambios sin guardar</span>}
          </div>
          {aviso && <p role="status" className="mt-2 text-[12px] text-[#FFB27A]">{aviso}</p>}
          <p className="mt-3 text-[11px] font-semibold uppercase tracking-wide text-[#8A97AB]">Guardados en este navegador</p>
          {lista.length ? (
            <ul className="mt-1 max-h-[45vh] overflow-y-auto">
              {lista.map((p) => (
                <li key={p.id} className="flex items-center gap-2 border-b border-[#1F2937] py-1.5 last:border-0">
                  <button type="button" onClick={() => usar(p)} disabled={p.id === proyectoId} className="min-w-0 flex-1 rounded-[6px] px-1 py-1 text-left hover:bg-[#1C2431] disabled:hover:bg-transparent" title={p.id === proyectoId ? "Es el que tienes abierto" : `Abrir ${p.nombre}`}>
                    <span className="block truncate text-[13px] font-semibold text-white">
                      {p.nombre}
                      {p.id === proyectoId && <span className="ml-1 text-[11px] font-normal text-[#FF6A1A]">(abierto)</span>}
                    </span>
                    <span className="block text-[11px] text-[#8A97AB]">{p.doc.items.length} muebles · {fecha(p.fecha)}</span>
                  </button>
                  <button type="button" onClick={() => quitar(p.id)} className={`shrink-0 rounded-[6px] px-2 py-1 text-[11px] font-semibold ${borrar === p.id ? "bg-[#7F1D1D] text-white" : "text-[#8A97AB] hover:text-white"}`} aria-label={borrar === p.id ? `Confirmar: borrar ${p.nombre}` : `Borrar ${p.nombre}`}>
                    {borrar === p.id ? "¿Borrar?" : "Borrar"}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-[12px] text-[#8A97AB]">Aún no guardas ninguno.</p>
          )}
          <div className="mt-3 flex flex-wrap gap-2 border-t border-[#1F2937] pt-3">
            <button type="button" onClick={descargar} className={BOTON}>Descargar archivo</button>
            <button type="button" onClick={() => archivo.current?.click()} className={BOTON}>Abrir archivo…</button>
            <input ref={archivo} type="file" accept=".json,application/json" className="hidden" onChange={(e) => subir(e.target.files?.[0])} aria-label="Abrir archivo de proyecto" />
          </div>
          <p className="mt-2 text-[11px] leading-snug text-[#8A97AB]">Si abres otro o empiezas uno nuevo, lo que tengas sin guardar se guarda solo. Con el archivo lo pasas a otra computadora.</p>
        </div>
      )}
    </div>
  )
}
