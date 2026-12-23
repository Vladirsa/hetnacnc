"use client"

// Dibujo de cómo queda armada una pieza, vista de frente (calendario perpetuo, marcalugares).
import { useT } from "@/components/hetna/i18n/Idioma"
import type { VistaCalendario } from "@/lib/generador/calendario"

const MADERA = { fondo: "#D9DEE6", madera: "#B98A56", frente: "#ECD3A8", tinta: "#3A2415", metal: "#7D8794", tela: "#F4F1EA", rosa: "#C93A4E", petalo: "#8E2235" }
const LAMINA = { fondo: "#E3E7EC", madera: "#66707D", frente: "#B9C1CB", tinta: "#20262E", metal: "#3E4753", tela: "#F4F1EA", rosa: "#C93A4E", petalo: "#8E2235" }

export function VistaArmada({ v, metal, etiqueta }: { v: VistaCalendario; metal: boolean; etiqueta: string }) {
  const t = useT()
  const color = metal ? LAMINA : MADERA
  return (
    <div className="flex min-h-0 flex-1 items-start justify-center overflow-clip p-3 lg:min-h-[320px] lg:p-6">
      <svg role="img" aria-label={t(etiqueta)} viewBox={`-2 -2 ${v.ancho + 4} ${v.alto + 4}`} className="h-full max-h-full w-full max-w-full lg:sticky lg:top-44 lg:h-[60vh]">
        {v.figuras.map((f, i) => (
          <path
            key={i} fill={color[f.tono]} fillRule="evenodd" stroke={f.tono === "tinta" ? "none" : "rgba(0,0,0,.35)"} strokeWidth={v.ancho / 700}
            d={f.pts.map((p) => "M" + p.map(([x, y]) => `${x.toFixed(2)} ${(v.alto - y).toFixed(2)}`).join("L") + "Z").join("")}
          />
        ))}
      </svg>
    </div>
  )
}
