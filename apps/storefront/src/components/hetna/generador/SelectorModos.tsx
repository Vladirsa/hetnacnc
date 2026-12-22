"use client"

// Selector de modo de las herramientas que juntan varias (Patrones de corte,
// Letreros y placas): tarjetas con dibujo arriba del panel. Al elegir, la
// dirección cambia a la del modo (sin recargar) para que la liga compartida
// abra lo mismo.
//
// En la computadora, dentro del 2D/3D Studio, las variantes se pasan a la
// tercera fila de la barra de arriba (#fila-modos, en BarraEstudio) y el panel
// izquierdo queda sólo para las medidas. En el celular siguen en el panel.
import { T, useT } from "@/components/hetna/i18n/Idioma"
import { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { useParams } from "next/navigation"

export type Modo<T extends string> = { id: T; slug: string; nombre: string; nota: string; icono: React.ReactNode }

export function SelectorModos<T extends string>({
  titulo,
  modos,
  modo,
  cambiar,
  ruta,
}: {
  titulo: string
  modos: Modo<T>[]
  modo: T
  cambiar: (m: T) => void
  // dirección que se muestra al elegir un modo (sin el idioma); por defecto la del Estudio: /disenar/<slug>
  ruta?: (m: Modo<T>) => string
}) {
  const tr = useT()
  const { locale } = useParams<{ locale: string }>()
  const elegir = (m: Modo<T>) => {
    cambiar(m.id)
    if (typeof window !== "undefined" && locale) window.history.replaceState(null, "", `/${locale}${ruta ? ruta(m) : `/disenar/${m.slug}`}`)
  }
  const [fila, setFila] = useState<HTMLElement | null>(null)
  useEffect(() => setFila(document.getElementById("fila-modos")), [])
  const muchas = modos.length > 6
  const nota = modos.find((m) => m.id === modo)?.nota
  return (
    <>
    {fila &&
      createPortal(
        <div role="group" aria-label={tr(titulo)} className="flex min-w-0 items-center gap-3">
          <span className="shrink-0 text-[11px] font-bold uppercase tracking-wide text-[#8A97AB]"><T>{titulo}</T></span>
          {/* con muchas herramientas se acomodan en dos renglones: en una fila las últimas quedaban fuera de la vista */}
          <div className={`flex min-w-0 gap-1 ${muchas ? "flex-wrap" : "overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"}`}>
            {modos.map((m) => (
              <button
                key={m.id}
                type="button"
                aria-pressed={modo === m.id}
                onClick={() => elegir(m)}
                className={`flex shrink-0 items-center gap-1.5 rounded-[8px] px-2.5 py-1 text-[12.5px] font-semibold transition ${
                  modo === m.id ? "bg-[#C2560A]/20 text-white ring-1 ring-[#F28A3C]" : "text-white/65 hover:bg-white/10 hover:text-white"
                }`}
              >
                <svg viewBox="0 0 40 40" className="h-5 w-5" fill="none" stroke={modo === m.id ? "#F28A3C" : "#8A97AB"} strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
                  {m.icono}
                </svg>
                <T>{m.nombre}</T>
              </button>
            ))}
          </div>
          {nota && !muchas && <span className="ml-auto hidden min-w-0 truncate text-[12px] text-[#8A97AB] xl:block"><T>{nota}</T></span>}
        </div>,
        fila,
      )}
    <section className={`flex flex-col gap-2 rounded-[12px] border border-[#1F2937] bg-[#0F151E] p-3 lg:[.zona-estudio:has(#fila-modos)_&]:hidden`}>
      <span className="text-[12px] font-bold uppercase tracking-wide text-[#8A97AB]"><T>{titulo}</T></span>
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${Math.min(modos.length, 3)}, minmax(0, 1fr))` }}>
        {modos.map((m) => (
          <button
            key={m.id}
            type="button"
            aria-pressed={modo === m.id}
            onClick={() => elegir(m)}
            className={`flex flex-col items-center gap-1 rounded-[10px] px-1 py-2 text-[11.5px] font-semibold leading-tight transition ${
              modo === m.id ? "bg-[#C2560A]/20 text-white ring-2 ring-[#F28A3C]" : "bg-[#1C2431] text-[#C9D2E0] hover:bg-[#243045]"
            }`}
          >
            <svg viewBox="0 0 40 40" className="h-7 w-7" fill="none" stroke={modo === m.id ? "#F28A3C" : "#8A97AB"} strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
              {m.icono}
            </svg>
            <T>{m.nombre}</T>
          </button>
        ))}
      </div>
      <span className="text-[11.5px] leading-snug text-[#8A97AB]"><T>{nota}</T></span>
    </section>
    </>
  )
}
