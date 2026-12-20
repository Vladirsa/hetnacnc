"use client"

// Las hojas del acomodo (Un mueble → Hojas): primero lo que se corta en retazos
// guardados y luego las hojas nuevas por material, con el sobrante en verde.
// Tocar una pieza la selecciona.
import { T, useT } from "@/components/hetna/i18n/Idioma"
import type { HojaAcomodada } from "@/lib/generador/acomodoHojas"
import type { AcomodoMueble } from "@/lib/muebles/estudio"
import type { Retazo } from "@/lib/muebles/retazos"

import { RetazosEnHoja } from "./RetazosTrabajo"

const NAR = "#F07A1A"
const VERDE = "#19B374"

type Props = {
  acomodo: AcomodoMueble
  hoja: { largo: number; ancho: number }
  /** sobrantes de las hojas nuevas de este trabajo */
  retazos: Retazo[]
  /** pieza seleccionada (índice de mueble.piezas) */
  sel: number | null
  alElegir: (indice: number) => void
}

function Hoja({ h, largo, ancho, nombre, borde, sel, alElegir, children }: { h: HojaAcomodada; largo: number; ancho: number; nombre: string; borde: string; sel: number | null; alElegir: (i: number) => void; children?: React.ReactNode }) {
  return (
    <svg viewBox={`-6 -6 ${largo + 12} ${ancho + 12}`} className="w-full rounded-[6px] bg-[#0F151E] text-[#E6ECF5]" role="img" aria-label={nombre}>
      <rect x={0} y={0} width={largo} height={ancho} fill="none" stroke={borde} strokeOpacity={borde === VERDE ? 0.8 : 0.45} strokeWidth={3} />
      {h.colocadas.map((c) => {
        const elegida = sel !== null && c.id === `p${sel}`
        return (
          <g key={`${c.id}-${c.n}`} onClick={() => alElegir(Number(c.id.slice(1)))} style={{ cursor: "pointer" }}>
            <rect x={c.x} y={ancho - c.y - c.h} width={c.w} height={c.h} fill={elegida ? NAR : "currentColor"} fillOpacity={elegida ? 0.3 : 0.07} stroke={elegida ? NAR : "currentColor"} strokeOpacity={elegida ? 1 : 0.6} strokeWidth={3} />
            {Math.min(c.w, c.h) > 90 && (
              <text x={c.x + c.w / 2} y={ancho - c.y - c.h / 2 + 16} textAnchor="middle" fontSize={46} fontFamily="ui-monospace, monospace" fill="currentColor" fillOpacity={0.6}>
                {c.n}
              </text>
            )}
          </g>
        )
      })}
      {children}
    </svg>
  )
}

export function HojasAcomodadas({ acomodo, hoja, retazos, sel, alElegir }: Props) {
  const t = useT()
  const enRetazo = acomodo.enRetazos.reduce((n, r) => n + r.hoja.colocadas.length, 0)
  return (
    <div className="flex flex-col gap-7">
      {acomodo.enRetazos.length > 0 && (
        <div>
          <span className="mb-2 flex items-baseline justify-between text-[12.5px] text-[#5FE0A6]">
            <T>Se cortan en tus retazos guardados</T>
            <span className="font-mono text-[11.5px] text-white/45">
              {enRetazo} {t(enRetazo === 1 ? "pieza" : "piezas")}
            </span>
          </span>
          <div className="grid gap-4 xl:grid-cols-2">
            {acomodo.enRetazos.map((r) => (
              <figure key={r.id} className="m-0">
                {/* a la misma escala que las hojas: un retazo chico se ve chico */}
                <div style={{ width: `${Math.min(100, (r.largo / hoja.largo) * 100)}%` }}>
                  <Hoja h={r.hoja} largo={r.largo} ancho={r.ancho} nombre={`${t("Retazo")} ${r.largo} × ${r.ancho}`} borde={VERDE} sel={sel} alElegir={alElegir} />
                </div>
                <figcaption className="mt-1 text-[11.5px] text-white/50">
                  <T>Retazo</T> <span className="font-mono text-white/80">{r.largo} × {r.ancho} mm</span> · <T>{r.material}</T>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      )}
      {acomodo.grupos
        .filter((g) => g.hojas.length)
        .map((g) => (
          <div key={g.nombre}>
            <span className="mb-2 flex items-baseline justify-between text-[12.5px] text-white/75">
              <T>{g.nombre}</T>
              <span className="font-mono text-[11.5px] text-white/45">
                {g.hojas.length} × {hoja.largo} × {hoja.ancho} · {Math.round(g.aprovechamiento * 100)}%
              </span>
            </span>
            <div className="grid gap-4 xl:grid-cols-2">
              {g.hojas.map((h, i) => (
                <Hoja key={i} h={h} largo={hoja.largo} ancho={hoja.ancho} nombre={`${t("Hoja")} ${i + 1}`} borde="currentColor" sel={sel} alElegir={alElegir}>
                  <RetazosEnHoja retazos={retazos.filter((r) => r.material === g.nombre && r.hoja === i + 1)} altoHoja={hoja.ancho} />
                </Hoja>
              ))}
            </div>
          </div>
        ))}
    </div>
  )
}
