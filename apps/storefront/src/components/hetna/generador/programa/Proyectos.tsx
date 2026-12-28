"use client"

// Mis proyectos: con sesión, cada cambio se guarda solo en la cuenta y la lista (foto, costo y en
// qué va cada uno) se abre desde cualquier equipo. Sin sesión se guardan en este navegador, como
// siempre, y se pueden llevar a otro equipo con un archivo. Antes de abrir otro o empezar uno
// nuevo, el diseño actual se guarda solo si tiene cambios, así nunca se pierde.
import Link from "next/link"
import { useEffect, useRef, useState } from "react"

import { ligaCuenta, rutaAqui } from "@/lib/muebles/regreso"

import { CAMPO } from "./controles"
import { aArchivo, deArchivo, DOC_INICIO, firma, guardarProyecto, limpiarNombre, NOMBRE_NUEVO, type Doc } from "./docEstudio"
import { type EnLista, estadoDe } from "./nube"
import type { EstadoProyectos, ProyectosCuenta } from "./useProyectosCuenta"

const MAX_ARCHIVO = 2_000_000
const fecha = (t: number) => {
  if (!t) return ""
  const d = new Date(t), hoy = new Date()
  const hora = d.toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit" })
  if (d.toDateString() === hoy.toDateString()) return `hoy, ${hora}`
  if (d.toDateString() === new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 1).toDateString()) return `ayer, ${hora}`
  return d.toLocaleDateString("es-MX", { day: "numeric", month: "short", ...(d.getFullYear() === hoy.getFullYear() ? {} : { year: "numeric" }) })
}
const pesos = (n: number) => `$${Math.round(n).toLocaleString("es-MX")}`
const BOTON = "inline-flex min-h-[44px] items-center rounded-[8px] border border-[#2A3546] px-2.5 text-[12px] font-semibold text-[#C9D2E0] hover:border-[#FF6A1A] hover:text-white lg:min-h-[34px]"
// colores fijos: se leen igual en fondo claro y oscuro
const SENAL = { diseno: { background: "#E9E5DA", color: "#4A4943" }, cotizada: { background: "#FFE1CC", color: "#8A3B05" }, archivos: { background: "#D6F1E2", color: "#0B5E3B" } } as const
const GUARDADO: Record<EstadoProyectos, string> = {
  leyendo: "Buscando tus proyectos…",
  "sin-cuenta": "",
  guardando: "Guardando…",
  guardado: "✓ Guardado en tu cuenta",
  fallo: "Sin conexión con tu cuenta: por ahora está guardado aquí y sube solo al volver.",
  lleno: "Sin espacio para guardar este proyecto.",
}

type Props = {
  locale: string
  nombre: string
  cambiarNombre: (n: string) => void
  doc: Doc
  proyectoId: string | null
  /** el proyecto abierto ahora (null: aún no se guarda) */
  marcar: (id: string | null) => void
  /** cambia todo el diseño (abrir, nuevo o archivo) */
  abrir: (p: { id: string | null; nombre: string; doc: Doc }) => void
  cuenta: ProyectosCuenta
}

export function Proyectos({ locale, nombre, cambiarNombre, doc, proyectoId, marcar, abrir, cuenta }: Props) {
  const { conCuenta, estado, lista, aviso, setAviso } = cuenta
  const [abierto, setAbierto] = useState(false)
  const [borrar, setBorrar] = useState<string | null>(null)
  const caja = useRef<HTMLDivElement>(null)
  const archivo = useRef<HTMLInputElement>(null)
  const { releer } = cuenta

  useEffect(() => {
    if (!abierto) return
    releer()
    setBorrar(null)
    const fuera = (e: PointerEvent) => caja.current && !caja.current.contains(e.target as Node) && setAbierto(false)
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && setAbierto(false)
    document.addEventListener("pointerdown", fuera)
    document.addEventListener("keydown", tecla)
    return () => {
      document.removeEventListener("pointerdown", fuera)
      document.removeEventListener("keydown", tecla)
    }
  }, [abierto]) // eslint-disable-line react-hooks/exhaustive-deps
  // llegó por la liga de un correo sin haber entrado: aquí está cómo entrar
  useEffect(() => {
    if (estado === "sin-cuenta" && new URLSearchParams(window.location.search).has("abrir")) setAbierto(true)
  }, [estado])

  // ¿hay cambios que no están en ningún proyecto?
  const base = proyectoId ? lista.find((p) => p.local?.id === proyectoId)?.local?.doc : null
  const sinGuardar = base ? firma(base) !== firma(doc) : doc.items.length > 0 && firma(doc) !== firma(DOC_INICIO())

  // sin sesión: devuelve false si no se pudo guardar
  const guardar = async (callado = false) => {
    const r = guardarProyecto(proyectoId, nombre, doc, await cuenta.ficha())
    if (!r.ok) {
      setAviso(r.error)
      return false
    }
    marcar(r.proyecto.id)
    if (r.proyecto.nombre !== nombre) cambiarNombre(r.proyecto.nombre)
    releer()
    if (!callado) setAviso(r.proyecto.nombre !== limpiarNombre(nombre) ? `Ya había uno con ese nombre: se guardó como “${r.proyecto.nombre}”.` : `“${r.proyecto.nombre}” se guardó.`)
    return true
  }
  const dejarActual = async () => {
    if (conCuenta) await cuenta.guardarAhora()
    else if (sinGuardar && !(await guardar(true)) && !window.confirm("No se pudo guardar el diseño actual y se va a perder. ¿Abrir el otro de todas formas?")) return false
    return true
  }
  const empezar = async (p: { id: string | null; nombre: string; doc: Doc }) => {
    if (!(await dejarActual())) return
    abrir(p)
    setAbierto(false)
  }
  const usar = async (x: EnLista) => {
    if (!conCuenta && !(await dejarActual())) return
    if (await cuenta.abrirDeLista(x)) setAbierto(false)
  }
  const quitar = (x: EnLista) => {
    if (borrar !== x.clave) return setBorrar(x.clave)
    setBorrar(null)
    void cuenta.quitar(x)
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
    void empezar({ id: null, nombre: r.nombre, doc: r.doc })
  }
  const aqui = abierto ? rutaAqui() : ""

  return (
    <div ref={caja} className="relative">
      <button type="button" onClick={() => setAbierto((v) => !v)} aria-expanded={abierto} aria-haspopup="dialog" data-testid="abrir-proyectos" className="whitespace-nowrap rounded-[8px] px-2 py-1.5 text-[13px] font-semibold text-[#C9D2E0] hover:bg-[#1C2431] max-sm:min-h-[44px]">
        <span className="hidden sm:inline">Proyectos </span>
        <svg viewBox="0 0 20 16" className="inline h-4 w-5 sm:hidden" fill="none" stroke="currentColor" strokeWidth={1.6} aria-label="Proyectos">
          <path d="M1.5 3.5v10h17v-8.5h-8l-2-2h-7z" />
        </svg>{" "}
        ▾
      </button>
      {abierto && (
        <div role="dialog" aria-label="Mis proyectos" data-testid="mis-proyectos" className="z-[70] flex flex-col gap-2 border border-[#2A3546] bg-[#121821] p-3 shadow-2xl max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:max-h-[78dvh] max-sm:rounded-t-[16px] max-sm:pb-[max(12px,env(safe-area-inset-bottom))] sm:absolute sm:left-0 sm:top-full sm:mt-1 sm:max-h-[calc(100dvh-130px)] sm:w-[372px] sm:rounded-[12px]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="m-0 text-[16px] font-bold text-white">Mis proyectos</h3>
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => void empezar({ id: null, nombre: NOMBRE_NUEVO, doc: DOC_INICIO() })} data-testid="proyecto-nuevo" className="min-h-[44px] rounded-[10px] bg-[#FF6A1A] px-3.5 text-[13px] font-bold text-black hover:bg-[#FF8A3D] lg:min-h-[38px]">+ Nuevo</button>
              <button type="button" onClick={() => setAbierto(false)} aria-label="Cerrar" className="h-[44px] w-[44px] text-[16px] text-[#C9D2E0] sm:hidden">✕</button>
            </div>
          </div>
          {conCuenta || estado === "leyendo" ? (
            <p role="status" data-testid="estado-proyectos" className={`m-0 text-[12.5px] font-semibold leading-snug ${estado === "guardado" ? "text-[#5FE0A6]" : estado === "fallo" || estado === "lleno" ? "text-[#FFB27A]" : "text-[#8A97AB]"}`}>
              {estado === "guardado" && !proyectoId ? "Se guarda solo en cuanto cambies algo." : GUARDADO[estado]}
              {estado === "fallo" && <button type="button" onClick={cuenta.reintentar} className="ml-1.5 min-h-[32px] underline underline-offset-2">Reintentar</button>}
            </p>
          ) : (
            <div className="rounded-[10px] bg-[#2A1A0E] px-3 py-2.5 text-[12.5px] leading-snug text-[#FFCF9E]" data-testid="proyectos-sin-cuenta">
              <b className="block text-[13px]">Que no se te pierda este diseño</b>
              Con tu cuenta gratis se guarda solo y lo abres en tu celular o en otra computadora.
              <span className="mt-1.5 flex flex-wrap items-center gap-x-4">
                <Link href={ligaCuenta(locale, "register", aqui)} className="inline-flex min-h-[44px] items-center font-bold underline underline-offset-2 lg:min-h-[30px]" data-testid="proyectos-crear-cuenta">Crear cuenta gratis</Link>
                <Link href={ligaCuenta(locale, "login", aqui)} className="inline-flex min-h-[44px] items-center underline underline-offset-2 lg:min-h-[30px]">Ya tengo cuenta</Link>
              </span>
            </div>
          )}
          {aviso && <p role="status" data-testid="aviso-proyectos" className="m-0 text-[12px] leading-snug text-[#FFB27A]">{aviso}</p>}
          <div className="flex items-end gap-2">
            <label className="block min-w-0 flex-1">
              <span className="mb-1 block text-[11px] font-semibold text-[#8A97AB]">Nombre del proyecto abierto</span>
              <input value={nombre} onChange={(e) => cambiarNombre(e.target.value.slice(0, 60))} className={`${CAMPO} max-sm:min-h-[44px] max-sm:text-[16px]`} aria-label="Nombre del proyecto abierto" />
            </label>
            {!conCuenta && estado !== "leyendo" && <button type="button" onClick={() => void guardar()} className={BOTON}>{proyectoId && base ? "Guardar cambios" : "Guardar aquí"}</button>}
          </div>
          {lista.length ? (
            <ul className="m-0 flex min-h-0 flex-1 list-none flex-col gap-2 overflow-y-auto overscroll-contain p-0">
              {lista.map((x) => {
                const esActual = !!x.local && x.local.id === proyectoId
                const e = estadoDe(x.ficha)
                return (
                  <li key={x.clave} data-testid="proyecto" className={`flex shrink-0 items-stretch rounded-[12px] border ${esActual ? "border-[#FF6A1A] bg-[#FF6A1A]/15" : "border-[#2A3546]"}`}>
                    <button type="button" onClick={() => void usar(x)} disabled={esActual || !!cuenta.abriendo} aria-current={esActual || undefined} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-[12px] p-1.5 text-left hover:bg-[#1C2431] disabled:hover:bg-transparent">
                      {x.ficha?.foto ? (
                        <img src={x.ficha.foto} alt="" className="h-[76px] w-[96px] shrink-0 rounded-[8px] object-cover" />
                      ) : (
                        <span className="grid h-[76px] w-[96px] shrink-0 place-items-center rounded-[8px] text-[11px]" style={{ background: "#E9E5DA", color: "#4A4943" }}>Sin foto</span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13.5px] font-bold text-white">{x.nombre}</span>
                        <span className="block text-[11.5px] text-[#8A97AB]">{cuenta.abriendo === x.clave ? "Abriendo…" : `${x.muebles} ${x.muebles === 1 ? "mueble" : "muebles"} · ${esActual ? "abierto ahora" : fecha(x.fecha)}`}</span>
                        <span className="mt-1 flex flex-wrap items-center justify-between gap-1">
                          <b className="text-[13.5px] text-white">{x.ficha?.costo ? `${pesos(x.ficha.costo)}${x.ficha.faltan ? "+" : ""}` : ""}</b>
                          {x.ficha && <span className="whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold" style={SENAL[e.tipo]}>{e.texto}</span>}
                        </span>
                      </span>
                    </button>
                    <button type="button" onClick={() => quitar(x)} style={borrar === x.clave ? { background: "#B42318", color: "#FFFFFF" } : undefined} className="min-w-[44px] shrink-0 rounded-r-[11px] px-1.5 text-[11px] font-semibold text-[#8A97AB] hover:text-white" aria-label={borrar === x.clave ? `Confirmar: borrar ${x.nombre}` : `Borrar ${x.nombre}`}>
                      {borrar === x.clave ? "¿Borrar?" : "✕"}
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="m-0 text-[12px] text-[#8A97AB]">Aún no tienes proyectos guardados.</p>
          )}
          <div className="flex flex-wrap gap-2 border-t border-[#1F2937] pt-2">
            <button type="button" onClick={descargar} className={BOTON}>Descargar archivo</button>
            <button type="button" onClick={() => archivo.current?.click()} className={BOTON}>Abrir archivo…</button>
            <input ref={archivo} type="file" accept=".json,application/json" className="hidden" onChange={(e) => subir(e.target.files?.[0])} aria-label="Abrir archivo de proyecto" />
          </div>
        </div>
      )}
    </div>
  )
}
