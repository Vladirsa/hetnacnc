"use client"

// Las orillas de una pieza que llevan canto: se toca cada orilla del dibujo para ponerlo o
// quitarlo. La pieza se dibuja tendida como en los planos (u a lo ancho, v a lo alto), con
// la medida de cada orilla y dónde queda en el mueble (frente, atrás, arriba…).
import { LADOS_CANTO, ladosPieza, nombreOrilla, type PiezaMueble } from "@/lib/generador/componentes"
import type { LadoCanto } from "@/lib/generador/tableros"
import { Chip, SUBTITULO } from "./controles"

export default function CantoPieza({ pieza, aMano, cambiar }: { pieza: PiezaMueble; aMano: boolean; cambiar: (c: LadoCanto[] | undefined) => void }) {
  const { a, b } = ladosPieza(pieza)
  const lados = pieza.cantoLados || []
  const metros = lados.reduce((t, l) => t + (l[0] === "u" ? b : a), 0) / 1000
  const W = 220, H = 136
  const k = Math.min((W - 70) / Math.max(1, a), (H - 50) / Math.max(1, b))
  const w = a * k, h = b * k, x0 = (W - w) / 2, y0 = (H - h) / 2
  const orillas: { l: LadoCanto; x1: number; y1: number; x2: number; y2: number; largo: number; tx: number; ty: number; rot?: boolean }[] = [
    { l: "v1", x1: x0, y1: y0, x2: x0 + w, y2: y0, largo: a, tx: x0 + w / 2, ty: y0 - 9 },
    { l: "v0", x1: x0, y1: y0 + h, x2: x0 + w, y2: y0 + h, largo: a, tx: x0 + w / 2, ty: y0 + h + 11 },
    { l: "u0", x1: x0, y1: y0, x2: x0, y2: y0 + h, largo: b, tx: x0 - 10, ty: y0 + h / 2, rot: true },
    { l: "u1", x1: x0 + w, y1: y0, x2: x0 + w, y2: y0 + h, largo: b, tx: x0 + w + 10, ty: y0 + h / 2, rot: true },
  ]
  const alternar = (l: LadoCanto) => cambiar(LADOS_CANTO.filter((x) => (x === l ? !lados.includes(l) : lados.includes(x))))
  const automatico = pieza.rol === "estructura" ? "el frente" : "todo el contorno"
  return (
    <div>
      <span className={SUBTITULO}>Canto de esta pieza</span>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-[280px]" role="group" aria-label="Orillas con canto">
        <rect x={x0} y={y0} width={w} height={h} fill="#2A3546" />
        {orillas.map((o) => {
          const con = lados.includes(o.l)
          const donde = nombreOrilla(pieza.plano, o.l)
          const alternarEsta = () => alternar(o.l)
          return (
            <g
              key={o.l}
              className="group cursor-pointer focus:outline-none"
              role="button"
              tabIndex={0}
              aria-pressed={con}
              aria-label={`Orilla ${donde}, ${Math.round(o.largo)} mm: ${con ? "con canto" : "sin canto"}`}
              onClick={alternarEsta}
              onKeyDown={(e) => {
                if (e.key !== "Enter" && e.key !== " ") return
                e.preventDefault()
                alternarEsta()
              }}
            >
              {/* zona de toque ancha (invisible) */}
              <line x1={o.x1} y1={o.y1} x2={o.x2} y2={o.y2} stroke="#000" strokeOpacity={0} strokeWidth={26} />
              <line x1={o.x1} y1={o.y1} x2={o.x2} y2={o.y2} stroke={con ? "#FF6A1A" : "#5C6B80"} strokeWidth={con ? 5 : 2} strokeDasharray={con ? undefined : "4 3"} className="group-hover:stroke-[#FFB27A] group-focus-visible:stroke-[#FFB27A]" />
              <text x={o.tx} y={o.ty} fontSize={8.5} fill={con ? "#FFB27A" : "#8A97AB"} textAnchor="middle" dominantBaseline="middle" transform={o.rot ? `rotate(-90 ${o.tx} ${o.ty})` : undefined}>
                {Math.round(o.largo)} · {donde}
              </text>
            </g>
          )
        })}
      </svg>
      <p className="text-[11px] leading-snug text-[#8A97AB]">
        Toca una orilla para ponerle o quitarle canto. {metros > 0 ? `${Math.round(metros * 100) / 100} m de canto.` : "Sin canto."} {aMano ? "" : `Ahora: el automático (${automatico}).`}
      </p>
      <div className="mt-1 flex flex-wrap gap-1.5">
        <Chip activo={lados.length === 4} onClick={() => cambiar([...LADOS_CANTO])} title="Las cuatro orillas">
          Todo el contorno
        </Chip>
        <Chip activo={aMano && lados.length === 0} onClick={() => cambiar([])} title="Ninguna orilla">
          Sin canto
        </Chip>
        <Chip activo={!aMano} onClick={() => aMano && cambiar(undefined)} title={`Como lo pone el programa: ${automatico}`}>
          Automático
        </Chip>
      </div>
      {aMano && lados.length > 0 && lados.length < 4 && <p className="mt-1 text-[11px] text-[#8A97AB]">En la lista de corte dice qué orillas van con canto.</p>}
    </div>
  )
}
