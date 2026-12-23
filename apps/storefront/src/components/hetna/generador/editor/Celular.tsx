"use client"

// Una sola cosa a la vez, con pestañas. En el celular el 3D se queda fijo arriba y las pestañas
// van pegadas a él; en computadora van arriba del panel izquierdo (antes todo iba seguido, ~8,500 px).
import { useEffect, useRef, useState } from "react"

import { duplicar, quitar } from "@/lib/generador/editorTableros"

import { medidaTablero } from "./base"
import type { EditorMueble } from "./useEditorMueble"

export type PestanaCel = "muebles" | "editar" | "material" | "costo" | "fabricar"

/** Lo que va en una pestaña del celular. En computadora es como si no estuviera. */
export function EnCelular({ g, en, className = "", children }: { g: EditorMueble; en: PestanaCel; className?: string; children: React.ReactNode }) {
  return <div role="tabpanel" data-pestana={en} className={`${g.pestanaCel === en ? "flex" : "hidden"} flex-col gap-4 ${className}`}>{children}</div>
}

const nombresPestanas = (g: EditorMueble): [PestanaCel, string][] => [
  ...(g.sinBiblioteca ? [] : [["muebles", g.enfoque === "imagen" ? "Foto" : "Muebles"] as [PestanaCel, string]]),
  ["editar", "Editar"],
  ["material", "Material"],
  ["costo", "Costo"],
  ["fabricar", "Fabricar"],
]

/** Computadora: las pestañas arriba del panel, con el costo siempre a la vista. */
export function PestanasEscritorio({ g }: { g: EditorMueble }) {
  const { pestanaCel, setPestanaCel, m, costo, pesos } = g
  return (
    <div className="sticky top-0 z-[3] -mx-4 -mt-1 hidden flex-col gap-2 bg-[#111722] px-4 pt-1 lg:flex" data-testid="pestanas-escritorio">
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setPestanaCel("costo")} className="min-h-[40px] rounded-[8px] bg-[#1C2431] px-3 py-2 text-left text-[13px] font-semibold text-white ring-1 ring-[#2A3546] hover:bg-[#243045]" data-testid="ver-costo-mueble">
          Ver costo{m.piezas.length ? `: ${pesos(costo.total)}` : ""}
        </button>
        <button type="button" onClick={() => document.getElementById("descargar-mueble")?.scrollIntoView({ behavior: "smooth", block: "center" })} className="min-h-[40px] rounded-[8px] bg-[#1C2431] px-3 py-2 text-left text-[13px] font-semibold text-white ring-1 ring-[#C2560A]/60 hover:bg-[#243045]">
          Ir a descargar →
        </button>
      </div>
      <div role="tablist" aria-label="Qué cambiar" className="flex border-b border-[#1F2937]">
        {nombresPestanas(g).map(([id, n]) => (
          <button key={id} type="button" role="tab" aria-selected={pestanaCel === id} onClick={() => setPestanaCel(id)} className={`min-h-[40px] flex-1 border-b-2 px-0.5 text-[12.5px] font-bold ${pestanaCel === id ? "border-[#F07A1A] text-white" : "border-transparent text-[#8A97AB] hover:text-[#C9D2E0]"}`}>
            {n}
          </button>
        ))}
      </div>
    </div>
  )
}

const B = "grid min-h-[46px] place-items-center rounded-[10px] bg-[#1C2431] px-2 text-[14px] font-bold text-[#C9D2E0] active:bg-[#243045] disabled:opacity-35"

/** Fila pegada al 3D: qué se ve abajo. */
export function PestanasCelular({ g }: { g: EditorMueble }) {
  const { pestanaCel, setPestanaCel } = g
  const lista = nombresPestanas(g)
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
