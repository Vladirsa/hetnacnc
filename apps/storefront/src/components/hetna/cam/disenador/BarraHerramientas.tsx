"use client"

// Barra de herramientas de Diseñar: UNA sola hilera horizontal con los botones agrupados
// (Editar · Dibujar · Texto y medidas) y filtros para ver solo un grupo.
// Se desplaza de lado en pantallas angostas; las teclas rápidas y la herramienta activa se conservan.

import { useState } from "react"
import { useT } from "@/components/hetna/i18n/Idioma"
import { gruposVisibles, type FiltroBarra, type GrupoBarra } from "@/lib/disenador/barra-herramientas"

export type HerramientaBarra<Id extends string = string> = { id: Id; nombre: string; tecla: string; icono: string }

export function BarraHerramientas<Id extends string>({
  grupos,
  herramientas,
  activa,
  ayuda,
  onElegir,
}: {
  grupos: GrupoBarra<Id>[]
  herramientas: HerramientaBarra<Id>[]
  activa: Id
  ayuda: Partial<Record<Id, string>>
  onElegir: (id: Id) => void
}) {
  const t = useT()
  const [filtro, setFiltro] = useState<FiltroBarra>("todas")
  const visibles = gruposVisibles(grupos, filtro)

  return (
    <nav aria-label={t("Herramientas de dibujo")} className="flex items-center gap-2 overflow-x-auto border-b border-[#1F2937] bg-[#111722] px-2 py-1.5">
      {/* filtros */}
      <div role="group" aria-label={t("Mostrar herramientas")} className="flex shrink-0 items-center gap-1">
        {(["todas", ...grupos.map((g) => g.nombre)] as FiltroBarra[]).map((f) => {
          const g = grupos.find((x) => x.nombre === f)
          const on = filtro === f
          return (
            <button
              key={f}
              type="button"
              aria-pressed={on}
              onClick={() => setFiltro(f)}
              className={`whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-bold ${on ? "border-transparent" : "border-white/15 text-[#8A97AB] hover:text-white"}`}
              style={on ? { backgroundColor: g?.color ?? "#F07A1A", color: "#fff" } : undefined}
            >
              {f === "todas" ? t("Todas") : t(f)}
            </button>
          )
        })}
      </div>
      <span aria-hidden="true" className="h-6 w-px shrink-0 bg-white/15" />

      {/* botones, en una sola hilera */}
      {visibles.map((g, i) => (
        <div key={g.nombre} className="flex shrink-0 items-center gap-1">
          {i > 0 && <span aria-hidden="true" className="mx-1 h-6 w-px shrink-0 bg-white/15" />}
          <span className="hidden items-center gap-1 text-[10px] font-bold uppercase tracking-[0.12em] xl:flex" style={{ color: g.color }}>
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ background: g.color }} />
            {t(g.nombre)}
          </span>
          {g.ids.map((id) => {
            const h = herramientas.find((x) => x.id === id)
            if (!h) return null
            const on = activa === h.id
            return (
              <button
                key={h.id}
                type="button"
                title={`${t(h.nombre)} (${h.tecla})${ayuda[h.id] ? ` — ${t(ayuda[h.id]!)}` : ""}`}
                aria-label={t(h.nombre)}
                aria-pressed={on}
                onClick={() => onElegir(h.id)}
                className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border-2 ${on ? "border-[#111722] shadow-[0_0_0_2px_#F07A1A]" : "border-transparent hover:brightness-110"}`}
                style={{ color: "#fff", backgroundColor: on ? "#F07A1A" : g.color }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d={h.icono} />
                </svg>
                <span aria-hidden="true" className="absolute bottom-[1px] right-[3px] text-[8px] font-bold leading-none opacity-80">{h.tecla}</span>
              </button>
            )
          })}
        </div>
      ))}
    </nav>
  )
}
