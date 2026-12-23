"use client"

// BARRA DE ESTADO DEL CAM: la franja de abajo con los números del trabajo (medidas, tiempo, avisos).
// Es la misma en todas las herramientas para que el operador siempre busque los datos en el mismo lugar.
// También trae el «esqueleto» que se ve mientras una herramienta abre: figuras grises que laten, sin
// texto fijo que pueda parecer que la pantalla se quedó trabada.
import { T } from "@/components/hetna/i18n/Idioma"

export type DatoEstado = { rotulo: string; valor: string; /** en naranja: algo que conviene revisar */ alerta?: boolean }

export function BarraEstadoCam({ datos, nota, oscuro = false, testid = "barra-estado" }: { datos: DatoEstado[]; nota?: string; oscuro?: boolean; testid?: string }) {
  const visibles = datos.filter((d) => d.valor)
  if (!visibles.length) return null
  return (
    <div
      data-testid={testid}
      role="status"
      aria-live="polite"
      className={`flex min-h-[32px] flex-wrap items-center gap-x-4 gap-y-0.5 px-3 py-1 text-[12px] ${oscuro ? "border-t border-[#2B3648] bg-[#111722] text-[#C9D2E0]" : "border-t border-[#E7E4DC] bg-white/95 text-[#4A4943] backdrop-blur"}`}
    >
      {visibles.map((d) => (
        <span key={d.rotulo} className="whitespace-nowrap">
          <span className={oscuro ? "text-[#8A97AB]" : "text-[#8A887F]"}><T>{d.rotulo}</T></span>{" "}
          <b className={`font-mono font-semibold ${d.alerta ? "text-[#B34D07]" : oscuro ? "text-white" : "text-[#1B1B18]"}`}><T>{d.valor}</T></b>
        </span>
      ))}
      {nota && <span className={`ml-auto truncate ${oscuro ? "text-[#8A97AB]" : "text-[#8A887F]"}`}><T>{nota}</T></span>}
    </div>
  )
}

/** Lo que se ve mientras una herramienta abre: sin texto a la vista (el lector de pantalla sí lo anuncia). */
export function EsqueletoCam({ alto = "flex-1", texto = "Abriendo herramienta…" }: { alto?: string; texto?: string }) {
  return (
    <div data-testid="esqueleto-cam" role="status" aria-busy="true" className={`flex ${alto} min-h-[220px] animate-pulse gap-3 p-4`}>
      <span className="sr-only"><T>{texto}</T></span>
      <div className="hidden w-[52px] shrink-0 rounded-[10px] bg-[#8A97AB]/20 sm:block" />
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="h-9 w-2/3 rounded-[8px] bg-[#8A97AB]/20" />
        <div className="min-h-[140px] flex-1 rounded-[12px] bg-[#8A97AB]/15" />
        <div className="h-7 w-full rounded-[8px] bg-[#8A97AB]/20" />
      </div>
      <div className="hidden w-[240px] shrink-0 rounded-[10px] bg-[#8A97AB]/20 lg:block" />
    </div>
  )
}
