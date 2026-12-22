"use client"

// Historial de «Un mueble» (computadora): deshacer, rehacer y un punto por cada cambio, para
// regresar a cualquiera. En el celular quedan sólo las dos flechas, junto a la vista 3D.

import { T, useT } from "@/components/hetna/i18n/Idioma"

export type PasoHistorial = { etiqueta: string; tipo: "inicio" | "opcion" | "medida" }
type Props = { pasos: PasoHistorial[]; pos: number; irA: (i: number) => void; children?: React.ReactNode }

export function HistorialMueble({ pasos, pos, irA, children }: Props) {
  const t = useT()
  return (
    <div className="hidden items-center gap-4 border-t border-white/[0.08] px-4 py-2.5 lg:flex">
      <span className="hidden text-[11px] font-semibold uppercase tracking-[0.18em] text-white/55 sm:block">
        <T>Historial</T>
      </span>
      <button type="button" onClick={() => irA(pos - 1)} disabled={pos === 0} title={t("Deshacer (Ctrl+Z)")} aria-label={t("Deshacer")} className="text-[16px] text-white/60 hover:text-white disabled:opacity-25">
        ↶
      </button>
      <button type="button" onClick={() => irA(pos + 1)} disabled={pos >= pasos.length - 1} title={t("Rehacer (Ctrl+Y)")} aria-label={t("Rehacer")} className="text-[16px] text-white/60 hover:text-white disabled:opacity-25">
        ↷
      </button>
      <ol className="flex min-w-0 flex-1 items-center overflow-x-auto py-1" aria-label={t("Pasos del diseño")}>
        {pasos.map((p, i) => {
          const actual = i === pos, futuro = i > pos
          return (
            <li key={i} className="flex shrink-0 items-center">
              {i > 0 && <span className={`h-px w-5 ${futuro ? "bg-white/10" : "bg-white/25"}`} />}
              <button type="button" onClick={() => irA(i)} title={`${i + 1}. ${t(p.etiqueta)}`} aria-label={`${t("Paso")} ${i + 1}: ${t(p.etiqueta)}`} aria-current={actual ? "step" : undefined} className="group relative grid h-5 w-5 place-items-center">
                <span
                  className={`block h-[9px] w-[9px] border transition group-hover:scale-125 ${p.tipo === "inicio" ? "" : p.tipo === "opcion" ? "rotate-45" : "rounded-full"} ${
                    actual ? "border-[#F07A1A] bg-[#F07A1A] shadow-[0_0_10px_#F07A1A]" : futuro ? "border-white/20" : "border-white/55"
                  }`}
                />
              </button>
            </li>
          )
        })}
      </ol>
      {children}
      <span className="shrink-0 font-mono text-[11px] tracking-wider text-white/45">
        <span className="hidden text-white/70 md:inline"><T>{pasos[pos]?.etiqueta || ""}</T> · </span>
        {String(pos + 1).padStart(2, "0")} / {String(pasos.length).padStart(2, "0")}
      </span>
    </div>
  )
}
