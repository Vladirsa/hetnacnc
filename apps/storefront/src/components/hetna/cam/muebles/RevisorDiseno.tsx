"use client"

// Panel «Revisor del diseño» (Un mueble): las sugerencias de lib/muebles/revisor.ts,
// cada una con su botón «Aplicar» (hace el cambio y queda en el historial, se puede
// deshacer) o «Revisar» (lleva a la pieza o a las hojas). Lo que sólo es una nota
// del generador se muestra como texto sencillo, sin tarjeta.
import { T, useT } from "@/components/hetna/i18n/Idioma"
import type { Accion, Nivel, Sugerencia } from "@/lib/muebles/revisor"

const COLOR: Record<Nivel, string> = { urgente: "#F25C54", atencion: "#F7B27A", info: "#7FA6D9" }
const ETIQUETA_NIVEL: Record<Nivel, string> = { urgente: "Urgente", atencion: "Conviene revisar", info: "Sugerencia" }

type Props = {
  sugerencias: Sugerencia[]
  /** true mientras se calcula si se puede ahorrar una hoja */
  buscando: boolean
  alAplicar: (accion: Accion) => void
  alRevisar: (revisar: NonNullable<Sugerencia["revisar"]>) => void
}

const esTarjeta = (s: Sugerencia) => s.nivel !== "info" || !!s.aplicar || !!s.revisar

export function RevisorDiseno({ sugerencias, buscando, alAplicar, alRevisar }: Props) {
  const t = useT()
  const tarjetas = sugerencias.filter(esTarjeta)
  const notas = sugerencias.filter((s) => !esTarjeta(s))
  const urgentes = tarjetas.filter((s) => s.nivel === "urgente").length

  return (
    <section className="flex flex-col gap-2" aria-label={t("Revisor del diseño")}>
      <h2 className="m-0 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/55">
        <T>Revisor del diseño</T>
        {tarjetas.length > 0 && (
          <span className={`rounded-full px-1.5 py-px text-[11px] font-bold tracking-normal text-[#0B0E13] ${urgentes ? "bg-[#F25C54]" : "bg-[#F07A1A]"}`} aria-label={`${tarjetas.length}`}>
            {tarjetas.length}
          </span>
        )}
      </h2>

      <div className="flex flex-col gap-2" aria-live="polite">
        {tarjetas.map((s) => (
          <div key={s.id} className="rounded-[10px] border border-white/10 bg-white/[0.03] p-2.5" style={{ borderLeft: `3px solid ${COLOR[s.nivel]}` }}>
            <p className="m-0 text-[11px] font-semibold uppercase tracking-[0.18em]" style={{ color: COLOR[s.nivel] }}>
              <T>{ETIQUETA_NIVEL[s.nivel]}</T>
            </p>
            <p className="m-0 mt-0.5 text-[12.5px] font-semibold leading-snug text-white">
              <T>{s.titulo}</T>
            </p>
            <p className="m-0 mt-1 text-[11.5px] leading-snug text-white/65">
              <T>{s.detalle}</T>
            </p>
            {(s.aplicar || s.revisar) && (
              <div className="mt-2 flex flex-wrap gap-2">
                {s.aplicar && (
                  <button type="button" onClick={() => alAplicar(s.aplicar!.accion)} className="min-h-[34px] rounded-[8px] bg-[#F07A1A] px-3 text-[12px] font-bold text-[#0B0E13] transition hover:bg-[#FF8B2E]">
                    <T>{s.aplicar.texto}</T>
                  </button>
                )}
                {s.revisar && (
                  <button type="button" onClick={() => alRevisar(s.revisar!)} className="min-h-[34px] rounded-[8px] border border-white/20 px-3 text-[12px] font-semibold text-white/85 transition hover:border-white/50">
                    <T>Revisar</T>
                  </button>
                )}
              </div>
            )}
          </div>
        ))}

        {!tarjetas.length && !buscando && (
          <p className="m-0 rounded-[10px] border border-[#19B374]/30 bg-[#19B374]/[0.07] px-2.5 py-2 text-[12px] text-[#5FE0A6]">
            ✓ <T>Todo en orden: sin sugerencias por ahora.</T>
          </p>
        )}
        {buscando && (
          <p className="m-0 text-[11px] text-white/45" role="status">
            <T>Buscando cómo ahorrar tablero…</T>
          </p>
        )}
      </div>

      {notas.map((s) => (
        <p key={s.id} className="m-0 text-[11.5px] leading-snug text-[#F7B27A]">
          <T>{s.detalle}</T>
        </p>
      ))}
    </section>
  )
}
