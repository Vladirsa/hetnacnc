"use client"

// Filtros y buscador del «Catálogo de muebles» (Desde una foto), como los de los otros modos.
import { useState } from "react"

const limpio = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")

export function FiltroCatalogo<C extends { id: string; nombre: string; nota: string; categoria: string }>({ catalogo, children }: { catalogo: C[]; children: (c: C) => React.ReactNode }) {
  const [cat, setCat] = useState("todos")
  const [buscar, setBuscar] = useState("")
  const categorias = [...new Set(catalogo.map((c) => c.categoria))]
  const q = limpio(buscar.trim())
  // al buscar se busca en todo el catálogo, sin importar el filtro
  const lista = catalogo.filter((c) => (q ? limpio(`${c.nombre} ${c.nota} ${c.categoria}`).includes(q) : cat === "todos" || c.categoria === cat))
  return (
    <>
      <div className="flex flex-wrap gap-1" role="group" aria-label="Filtrar catálogo" data-testid="filtro-catalogo">
        {["todos", ...categorias].map((g) => (
          <button key={g} type="button" aria-pressed={cat === g} onClick={() => setCat(g)} className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold capitalize ${cat === g ? "bg-[#C2560A] text-white" : "bg-[#1C2431] text-[#C9D2E0] hover:bg-[#243045]"}`}>
            {g === "todos" ? "Todos" : g}
          </button>
        ))}
      </div>
      <input
        type="search"
        value={buscar}
        onChange={(e) => setBuscar(e.target.value)}
        placeholder="Buscar: librero, mesa, buró…"
        aria-label="Buscar en el catálogo"
        className="w-full rounded-[8px] border border-[#2A3546] bg-[#141B26] px-2.5 py-1.5 text-[16px] text-white placeholder:text-[#5B6880] focus:border-[#C2560A] focus:outline-none lg:text-[12.5px]"
      />
      {lista.length ? <div className="grid grid-cols-3 gap-1.5">{lista.map(children)}</div> : <span className="text-[12.5px] text-[#F6D58E]">No hay muebles con «{buscar.trim()}». Prueba con otra palabra o quita el filtro.</span>}
    </>
  )
}
