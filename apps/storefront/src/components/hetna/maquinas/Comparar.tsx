"use client"

import { useEffect, useState } from "react"

import { T } from "@/components/hetna/i18n/Idioma"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"

// Comparador de máquinas: se guardan hasta 4 del MISMO tipo en el navegador. Al marcar
// una de otro tipo se empieza una comparación nueva (comparar un router con un láser no
// sirve: no tienen los mismos datos).
const CLAVE = "hetna:comparar-maquinas"
const MAX = 4
type Sel = { categoria: string; items: { handle: string; titulo: string }[] }

const leer = (): Sel => {
  try { return JSON.parse(localStorage.getItem(CLAVE) || "") as Sel } catch { return { categoria: "", items: [] } }
}
const guardar = (s: Sel) => {
  localStorage.setItem(CLAVE, JSON.stringify(s))
  window.dispatchEvent(new Event(CLAVE))
}
function useSeleccion() {
  const [sel, setSel] = useState<Sel>({ categoria: "", items: [] })
  useEffect(() => {
    const al = () => setSel(leer())
    al()
    window.addEventListener(CLAVE, al)
    window.addEventListener("storage", al)
    return () => { window.removeEventListener(CLAVE, al); window.removeEventListener("storage", al) }
  }, [])
  return sel
}

export function BotonComparar({ handle, titulo, categoria }: { handle: string; titulo: string; categoria: string }) {
  const sel = useSeleccion()
  const marcado = sel.categoria === categoria && sel.items.some((i) => i.handle === handle)
  const lleno = sel.categoria === categoria && sel.items.length >= MAX && !marcado
  const cambiar = (e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation()
    const s = leer()
    if (marcado) return guardar({ ...s, items: s.items.filter((i) => i.handle !== handle) })
    if (s.categoria !== categoria) return guardar({ categoria, items: [{ handle, titulo }] })
    if (s.items.length >= MAX) return
    guardar({ categoria, items: [...s.items, { handle, titulo }] })
  }
  return (
    <button type="button" onClick={cambiar} disabled={lleno} aria-pressed={marcado}
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[12.5px] font-semibold ${marcado ? "border-[#1F5FBF] bg-[#E8F0FC] text-[#1F5FBF]" : "border-[#D9D5CB] text-[#40403A] hover:border-[#1F5FBF]"} disabled:opacity-50`}>
      <span aria-hidden="true">{marcado ? "☑" : "☐"}</span> <T>{lleno ? "Máximo 4" : "Comparar"}</T>
    </button>
  )
}

export function BarraComparar() {
  const sel = useSeleccion()
  if (!sel.items.length) return null
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#D9D5CB] bg-white/95 px-4 py-3 shadow-[0_-6px_20px_rgba(0,0,0,0.08)] backdrop-blur">
      <div className="mx-auto flex max-w-[1180px] flex-wrap items-center gap-2">
        <span className="text-[13px] font-bold text-[#142033]"><T>Comparar</T> ({sel.items.length}/{MAX}):</span>
        {sel.items.map((i) => (
          <span key={i.handle} className="rounded-full bg-[#F1EEE7] px-2.5 py-1 text-[12.5px] text-[#40403A]">{i.titulo}</span>
        ))}
        <div className="ml-auto flex gap-2">
          <button type="button" onClick={() => guardar({ categoria: "", items: [] })} className="rounded-lg px-3 py-2 text-[13px] text-[#6B675C] hover:underline"><T>Quitar todas</T></button>
          {sel.items.length >= 2 ? (
            <LocalizedClientLink href={`/maquinas/comparar?handles=${sel.items.map((i) => i.handle).join(",")}`}
              className="rounded-lg bg-[#1F5FBF] px-4 py-2 text-[13.5px] font-bold text-white hover:bg-[#174a96]">
              <T>Comparar lado a lado</T> →
            </LocalizedClientLink>
          ) : (
            <span className="self-center text-[12.5px] text-[#6B675C]"><T>Marca otra máquina del mismo tipo</T></span>
          )}
        </div>
      </div>
    </div>
  )
}
