"use client"

// Las hojas del acomodo (Un mueble → Hojas): primero lo que se corta en retazos
// guardados y luego las hojas nuevas por material, con el sobrante en verde.
// Cada pieza se pinta del color de su tablero y, si tiene veta, con sus líneas a lo largo de
// la hoja; los frentes que se cortan juntos (veta continua) van enmarcados. Tocar una pieza la selecciona.
import { useId } from "react"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import type { HojaAcomodada } from "@/lib/generador/acomodoHojas"
import type { AcomodoMueble } from "@/lib/muebles/estudio"
import type { Retazo } from "@/lib/muebles/retazos"

import { RetazosEnHoja } from "./RetazosTrabajo"

const NAR = "#F07A1A"
const VERDE = "#19B374"

type Props = {
  acomodo: AcomodoMueble
  /** sobrantes de las hojas nuevas de este trabajo */
  retazos: Retazo[]
  /** pieza seleccionada (índice de mueble.piezas) */
  sel: number | null
  alElegir: (indice: number) => void
  /** color y veta del tablero de cada pieza (índice de mueble.piezas) */
  tablero?: (indice: number) => { color: string; veta: boolean }
}

/** sin el dato del tablero (p. ej. en el recorte): un gris neutro, sin veta */
const NEUTRO = () => ({ color: "#B9C0CA", veta: false })

/** ¿el color es claro? (para escoger tinta oscura o clara encima) */
const esClaro = (hex: string) => {
  const n = parseInt(hex.replace("#", "").padEnd(6, "0").slice(0, 6), 16)
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 > 0.55
}

type PropsHoja = { h: HojaAcomodada; largo: number; ancho: number; nombre: string; borde: string; sel: number | null; alElegir: (i: number) => void; tablero: NonNullable<Props["tablero"]>; juntos: number[][]; children?: React.ReactNode }

function Hoja({ h, largo, ancho, nombre, borde, sel, alElegir, tablero, juntos, children }: PropsHoja) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "")
  const indice = (c: { id: string }) => Number(c.id.slice(1))
  // el tablero de la hoja: el de su primera pieza
  const base = h.colocadas.length ? tablero(indice(h.colocadas[0])) : null
  // los grupos de veta continua que cayeron completos en esta hoja
  const marcos = juntos
    .map((g) => g.map((i) => h.colocadas.find((c) => c.id === `p${i}`)))
    .filter((cs) => cs.every(Boolean))
    .map((cs) => {
      const x0 = Math.min(...cs.map((c) => c!.x)), y0 = Math.min(...cs.map((c) => c!.y))
      return { x: x0, y: y0, w: Math.max(...cs.map((c) => c!.x + c!.w)) - x0, h: Math.max(...cs.map((c) => c!.y + c!.h)) - y0 }
    })
  return (
    <svg viewBox={`-6 -6 ${largo + 12} ${ancho + 12}`} className="w-full rounded-[6px] bg-[#0F151E] text-[#E6ECF5]" role="img" aria-label={nombre}>
      <defs>
        {/* la veta corre a lo largo de la hoja */}
        <pattern id={`veta${id}`} width={360} height={38} patternUnits="userSpaceOnUse">
          <path d="M0 9 C 90 3, 180 15, 360 9 M0 24 C 120 30, 240 18, 360 24 M0 34 C 60 31, 300 37, 360 34" fill="none" stroke="#000" strokeOpacity={0.2} strokeWidth={2.2} />
        </pattern>
      </defs>
      {base && <rect x={0} y={0} width={largo} height={ancho} fill={base.color} fillOpacity={0.16} />}
      <rect x={0} y={0} width={largo} height={ancho} fill="none" stroke={borde} strokeOpacity={borde === VERDE ? 0.8 : 0.45} strokeWidth={3} />
      {h.colocadas.map((c) => {
        const elegida = sel !== null && c.id === `p${sel}`
        const tb = tablero(indice(c))
        const y = ancho - c.y - c.h
        return (
          <g key={`${c.id}-${c.n}`} onClick={() => alElegir(indice(c))} style={{ cursor: "pointer" }}>
            <rect x={c.x} y={y} width={c.w} height={c.h} fill={tb.color} />
            {tb.veta && <rect x={c.x} y={y} width={c.w} height={c.h} fill={`url(#veta${id})`} />}
            <rect x={c.x} y={y} width={c.w} height={c.h} fill={NAR} fillOpacity={elegida ? 0.45 : 0} stroke={elegida ? NAR : "#000"} strokeOpacity={elegida ? 1 : 0.55} strokeWidth={elegida ? 5 : 3} />
            {Math.min(c.w, c.h) > 90 && (
              <text x={c.x + c.w / 2} y={y + c.h / 2 + 16} textAnchor="middle" fontSize={46} fontFamily="ui-monospace, monospace" fill={esClaro(tb.color) ? "#1B1F26" : "#FFFFFF"} fillOpacity={0.8}>
                {c.n}
              </text>
            )}
          </g>
        )
      })}
      {marcos.map((m, k) => (
        <rect key={k} x={m.x - 5} y={ancho - m.y - m.h - 5} width={m.w + 10} height={m.h + 10} fill="none" stroke={NAR} strokeWidth={5} strokeDasharray="26 14" pointerEvents="none" />
      ))}
      {children}
    </svg>
  )
}

export function HojasAcomodadas({ acomodo, retazos, sel, alElegir, tablero = NEUTRO }: Props) {
  const t = useT()
  const enRetazo = acomodo.enRetazos.reduce((n, r) => n + r.hoja.colocadas.length, 0)
  // todo a la misma escala: la hoja más larga ocupa el ancho y las demás (y los retazos) se ven en proporción
  const largoMayor = Math.max(1, ...acomodo.grupos.map((g) => g.largo))
  const escala = (largo: number) => ({ width: `${Math.min(100, (largo / largoMayor) * 100)}%` })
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
                <div style={escala(r.largo)}>
                  <Hoja h={r.hoja} largo={r.largo} ancho={r.ancho} nombre={`${t("Retazo")} ${r.largo} × ${r.ancho}`} borde={VERDE} sel={sel} alElegir={alElegir} tablero={tablero} juntos={acomodo.vetaContinua} />
                </div>
                <figcaption className="mt-1 text-[11.5px] text-white/50">
                  <T>Retazo</T> <span className="font-mono text-white/80">{r.largo} × {r.ancho} mm</span> · <T>{r.material}</T>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      )}
      {acomodo.vetaContinua.length > 0 && (
        <p className="m-0 flex items-center gap-2 text-[11.5px] text-white/55">
          <span className="inline-block h-[10px] w-[22px] rounded-[2px] border-2 border-dashed border-[#F07A1A]" />
          <T>Veta continua: estos frentes se cortan juntos y en su orden.</T>
        </p>
      )}
      {acomodo.grupos
        .filter((g) => g.hojas.length)
        .map((g) => (
          <div key={g.clave} data-testid="grupo-hojas" data-grupo={g.clave} data-hoja={`${g.largo}x${g.ancho}`}>
            <span className="mb-2 flex items-baseline justify-between text-[12.5px] text-white/75">
              <T>{g.nombre}</T>
              <span className="font-mono text-[11.5px] text-white/45">
                {g.hojas.length} × {g.largo} × {g.ancho} · {Math.round(g.aprovechamiento * 100)}%
              </span>
            </span>
            <div className="grid gap-4 xl:grid-cols-2">
              {g.hojas.map((h, i) => (
                <div key={i} style={escala(g.largo)}>
                  <Hoja h={h} largo={g.largo} ancho={g.ancho} nombre={`${t("Hoja")} ${i + 1}`} borde="currentColor" sel={sel} alElegir={alElegir} tablero={tablero} juntos={acomodo.vetaContinua}>
                    <RetazosEnHoja retazos={retazos.filter((r) => r.material === g.nombre && r.hoja === i + 1)} altoHoja={g.ancho} />
                  </Hoja>
                </div>
              ))}
            </div>
          </div>
        ))}
    </div>
  )
}
