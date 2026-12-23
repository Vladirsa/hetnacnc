"use client"

// Celular: el 3D se queda fijo arriba y debajo se ve una sola cosa a la vez, con estas pestañas.
// En computadora no cambia nada: los grupos usan lg:contents y se ven todos seguidos.
import { useEffect, useRef, useState } from "react"

import { duplicar, quitar } from "@/lib/generador/editorTableros"

import { medidaTablero } from "./base"
import type { EditorMueble } from "./useEditorMueble"

export type PestanaCel = "muebles" | "editar" | "material" | "costo" | "fabricar"

/** Lo que va en una pestaña del celular. En computadora es como si no estuviera. */
export function EnCelular({ g, en, className = "", children }: { g: EditorMueble; en: PestanaCel; className?: string; children: React.ReactNode }) {
  return <div className={`${g.pestanaCel === en ? "flex" : "hidden"} flex-col gap-4 lg:contents ${className}`}>{children}</div>
}

const B = "grid min-h-[46px] place-items-center rounded-[10px] bg-[#1C2431] px-2 text-[14px] font-bold text-[#C9D2E0] active:bg-[#243045] disabled:opacity-35"

/** Fila pegada al 3D: qué se ve abajo. */
export function PestanasCelular({ g }: { g: EditorMueble }) {
  const { pestanaCel, setPestanaCel, enfoque, sinBiblioteca } = g
  const lista: [PestanaCel, string][] = [
    ...(sinBiblioteca ? [] : [["muebles", enfoque === "imagen" ? "Foto" : "Muebles"] as [PestanaCel, string]]),
    ["editar", "Editar"],
    ["material", "Material"],
    ["costo", "Costo"],
    ["fabricar", "Fabricar"],
  ]
  const fila = useRef<HTMLDivElement>(null)
  const antes = useRef(pestanaCel)
  useEffect(() => {
    if (antes.current === pestanaCel) return
    antes.current = pestanaCel
    // lo nuevo empieza justo debajo del 3D: si se había bajado, se regresa a su principio
    const f = fila.current, visor = f?.closest("[data-visor-celular]")
    const caja = (pestanaCel === "fabricar" ? visor?.nextElementSibling : visor?.previousElementSibling) as HTMLElement | null | undefined
    if (!f || !caja || !f.getClientRects().length) return
    const falta = f.getBoundingClientRect().bottom - caja.getBoundingClientRect().top
    if (falta <= 1) return
    let rueda: HTMLElement | null = f.parentElement
    while (rueda && !(rueda.scrollHeight > rueda.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(rueda).overflowY))) rueda = rueda.parentElement
    ;(rueda || window).scrollBy({ top: -falta })
  }, [pestanaCel])
  return (
    <div ref={fila} role="tablist" aria-label="Qué cambiar" data-testid="pestanas-celular" className="flex border-t border-[#1F2937] bg-[#0F141C] lg:hidden">
      {lista.map(([id, n]) => (
        <button key={id} type="button" role="tab" aria-selected={pestanaCel === id} onClick={() => setPestanaCel(id)} className={`min-h-[46px] flex-1 border-b-2 px-1 text-[13px] font-bold ${pestanaCel === id ? "border-[#F07A1A] text-white" : "border-transparent text-[#8A97AB]"}`}>
          {n}
        </button>
      ))}
    </div>
  )
}

/** Primero en «Editar»: lo que más se usa, con botones del tamaño del dedo. */
export function BarraCelular({ g }: { g: EditorMueble }) {
  const { aplicar, base, deshacer, rehacer, futuro, pasado, moverSel, sel, setSel, selT, siguen, setSiguen } = g
  const [paso, setPaso] = useState(10)
  return (
    <div className="flex flex-col gap-2 lg:hidden" data-testid="barra-celular">
      <div className="grid grid-cols-[52px_52px_1fr] gap-2">
        <button type="button" disabled={!pasado.length} onClick={deshacer} aria-label="Deshacer" className={`${B} text-[20px]`}>↶</button>
        <button type="button" disabled={!futuro.length} onClick={rehacer} aria-label="Rehacer" className={`${B} text-[20px]`}>↷</button>
        <button type="button" role="switch" aria-checked={siguen} onClick={() => setSiguen(!siguen)} className={`${B} ${siguen ? "!bg-[#C2560A] !text-white" : ""}`}>
          {siguen ? "🔗 Vecinas siguen" : "Sólo la pieza"}
        </button>
      </div>
      {selT && sel !== null ? (
        <div className="flex flex-col gap-2 rounded-[12px] border border-[#C2560A] p-2.5">
          <div className="flex items-center justify-between gap-2 text-[13.5px]">
            <span className="min-w-0">
              <b className="block truncate text-white">{selT.nombre}</b>
              <span className="text-[#8A97AB]">{medidaTablero(selT)}</span>
            </span>
            <button type="button" onClick={() => setSel(null)} aria-label="Soltar la pieza" className={`${B} w-[46px] shrink-0`}>✕</button>
          </div>
          <div className="grid grid-cols-3 gap-2" role="group" aria-label={`Mover la pieza ${paso} mm`}>
            <button type="button" onClick={() => moverSel(1, -paso)} className={B}>Al frente</button>
            <button type="button" onClick={() => moverSel(2, paso)} aria-label="Subir" className={`${B} text-[20px]`}>↑</button>
            <button type="button" onClick={() => moverSel(1, paso)} className={B}>Atrás</button>
            <button type="button" onClick={() => moverSel(0, -paso)} aria-label="A la izquierda" className={`${B} text-[20px]`}>←</button>
            <button type="button" onClick={() => moverSel(2, -paso)} aria-label="Bajar" className={`${B} text-[20px]`}>↓</button>
            <button type="button" onClick={() => moverSel(0, paso)} aria-label="A la derecha" className={`${B} text-[20px]`}>→</button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button type="button" onClick={() => setPaso((x) => (x === 10 ? 1 : x === 1 ? 50 : 10))} aria-label={`Cada toque mueve ${paso} mm. Cambiar`} className={`${B} ring-1 ring-[#2A3546]`}>{paso} mm</button>
            <button type="button" onClick={() => aplicar((ts) => duplicar(ts, sel), base().length)} className={B}>⧉ Duplicar</button>
            <button type="button" onClick={() => aplicar((ts) => quitar(ts, sel), null)} className={`${B} !bg-[#2A1C1C] !text-[#F6B8AE]`}>Quitar</button>
          </div>
        </div>
      ) : (
        <p className="m-0 rounded-[10px] bg-[#141B26] px-3 py-2.5 text-[13px] leading-snug text-[#C9D2E0]">Toca una pieza en el 3D para moverla. Tocada, jálala con el dedo para estirarla.</p>
      )}
    </div>
  )
}
