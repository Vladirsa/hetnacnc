import { T } from "@/components/hetna/i18n/Idioma"

// Decisión del dueño (ronda 10 de pruebas, dic 2026): las herramientas que
// todavía están en prueba (IA, 4/5 ejes) se marcan "Beta" para que quien
// entra sepa que pueden fallar y nos lo cuente.

/** Herramientas de /disenar en prueba (por slug). */
export const HERRAMIENTAS_BETA = new Set(["imagen-a-3d", "muebles-desde-imagen"])

export function InsigniaBeta({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border border-[#C9B8F0] bg-[#F3EEFF] px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wide text-[#5B3FA8] ${className}`}
      title="En prueba"
    >
      Beta
    </span>
  )
}

/** Línea corta debajo del título de una herramienta en prueba. */
export function AvisoBeta({ className = "" }: { className?: string }) {
  return (
    <p className={`flex flex-wrap items-center gap-2 text-[12.5px] leading-snug text-[#5B3FA8] ${className}`}>
      <InsigniaBeta />
      <span><T>En prueba: puede tener fallas, cuéntanos.</T></span>
    </p>
  )
}
