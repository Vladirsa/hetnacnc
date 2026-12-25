"use client"

// La espalda de la funda en plano: el diseño se arrastra a donde uno quiera.
import { useId, useMemo, useRef } from "react"

import { useT } from "@/components/hetna/i18n/Idioma"
import { type Celular, contornoCelular } from "@/lib/generador/celulares"
import { type Patron, celdasPatron } from "@/lib/generador/fundas3d"
import type { ParteDiseno } from "@/lib/generador/fundasDiseno"
import type { P } from "@/lib/generador/vectores"

export function EspaldaFunda({ celular: c, borde, piezas, patron, tamano, mover }: { celular: Celular; borde: number; piezas: ParteDiseno[]; patron: Patron; tamano: number; mover: (cual: ParteDiseno["id"], x: number, y: number) => void }) {
  const t = useT()
  const clip = useId()
  const svg = useRef<SVGSVGElement>(null)
  const jala = useRef<{ id: ParteDiseno["id"]; dx: number; dy: number } | null>(null)
  const W = c.ancho, L = c.largo, M = 6
  // de "y hacia arriba" a pantalla
  const ruta = (cs: P[][]) => cs.map((p) => p.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(2)} ${(L - y).toFixed(2)}`).join(" ") + " Z").join(" ")
  const contorno = useMemo(() => ruta([contornoCelular(c).map(([x, y]) => [W - x, y] as P)]), [c]) // eslint-disable-line react-hooks/exhaustive-deps
  const celdas = useMemo(() => (patron === "liso" ? "" : ruta(celdasPatron(patron, tamano, W, L))), [patron, tamano, W, L]) // eslint-disable-line react-hooks/exhaustive-deps

  const punto = (e: React.PointerEvent): P => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current!.getScreenCTM()!.inverse())
    return [p.x, L - p.y]
  }
  return (
    <svg
      ref={svg}
      viewBox={`${-M} ${-M} ${W + 2 * M} ${L + 2 * M}`}
      className="h-[27vh] w-full lg:h-[min(calc(100vh-390px),640px)] lg:min-h-[340px]"
      data-testid="espalda-funda"
    >
      <defs><clipPath id={clip}><path d={contorno} /></clipPath></defs>
      <path d={contorno} fill="#E07A35" stroke="#B95A1C" strokeWidth={borde * 2} strokeLinejoin="round" />
      <path d={contorno} fill="#E07A35" />
      {celdas && <path d={celdas} fill="#7A3A12" opacity={0.55} clipPath={`url(#${clip})`} />}
      {c.camara.map((k, i) => (
        <rect key={i} x={k.x0 - 0.6} y={k.y0 - 0.6} width={k.x1 - k.x0 + 1.2} height={k.y1 - k.y0 + 1.2} rx={k.r} fill="#10151D" clipPath={`url(#${clip})`} />
      ))}
      {piezas.map((x) => (
        <g
          key={x.id}
          className="cursor-move touch-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
          tabIndex={0}
          role="button"
          aria-label={t(x.id === "texto" ? "Texto: muévelo con las flechas" : "Imagen: muévela con las flechas")}
          onKeyDown={(e) => {
            const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] } as Record<string, P>)[e.key]
            if (!d) return
            e.preventDefault()
            const paso = e.shiftKey ? 5 : 1
            mover(x.id, Math.min(1, Math.max(0, (x.centro[0] + d[0] * paso) / W)), Math.min(1, Math.max(0, (x.centro[1] + d[1] * paso) / L)))
          }}
          onPointerDown={(e) => {
            const [px, py] = punto(e)
            e.currentTarget.setPointerCapture(e.pointerId)
            jala.current = { id: x.id, dx: x.centro[0] - px, dy: x.centro[1] - py }
          }}
          onPointerMove={(e) => {
            const j = jala.current
            if (!j || j.id !== x.id) return
            const [px, py] = punto(e)
            mover(x.id, Math.min(1, Math.max(0, (px + j.dx) / W)), Math.min(1, Math.max(0, (py + j.dy) / L)))
          }}
          onPointerUp={() => (jala.current = null)}
          onPointerCancel={() => (jala.current = null)}
          data-testid={`mover-${x.id}`}
        >
          <rect x={x.centro[0] - x.ancho / 2 - 2} y={L - x.centro[1] - x.alto / 2 - 2} width={x.ancho + 4} height={x.alto + 4} fill="transparent" stroke="#fff" strokeWidth={0.3} strokeDasharray="1.5 1.2" />
          <path d={ruta(x.contornos)} fill="#1B1B18" fillRule="evenodd" />
        </g>
      ))}
    </svg>
  )
}
