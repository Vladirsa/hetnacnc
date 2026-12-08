"use client"

import { T } from "@/components/hetna/i18n/Idioma"
import { HOJA_ESTANDAR, posicionesAcomodo } from "@/lib/cotizador/hojas"

// Ronda 9 (Fernando): mini dibujo del acomodo de piezas en la hoja, con la nota de
// la orilla, para que "Caben N por hoja" se pueda comprobar a simple vista.
export default function AcomodoHoja({ pzL, pzA, matL = HOJA_ESTANDAR.largo, matA = HOJA_ESTANDAR.ancho, sep, orilla }: { pzL: number; pzA: number; matL?: number; matA?: number; sep: number; orilla: number }) {
  if (!(pzL > 0 && pzA > 0)) return null
  const rects = posicionesAcomodo({ pzL, pzA, matL, matA, sep, orilla })
  if (!rects.length) return null
  const sinOrilla = posicionesAcomodo({ pzL, pzA, matL, matA, sep: 0, orilla: 0 }).length
  return (
    <figure className="m-0 flex flex-col gap-1 rounded-[8px] bg-white px-3 py-2" data-testid="acomodo-hoja">
      <svg viewBox={`0 0 ${matL} ${matA}`} className="h-auto w-full max-w-[360px]" role="img" aria-label={`Acomodo: ${rects.length} piezas por hoja`}>
        <rect x={0} y={0} width={matL} height={matA} fill="#F3EFE6" stroke="#9A978C" strokeWidth={8} />
        <rect x={orilla} y={orilla} width={matL - 2 * orilla} height={matA - 2 * orilla} fill="none" stroke="#C5C2B8" strokeWidth={4} strokeDasharray="20 14" />
        {rects.map((r, i) => (
          <rect key={i} x={r.x} y={r.y} width={r.l} height={r.a} fill="#FFE2CC" stroke="#C2560A" strokeWidth={6} />
        ))}
      </svg>
      <figcaption className="text-[12px] text-[#6B6A63]">
        <T>{`Hoja de ${matL} × ${matA} mm: con orilla de ${orilla / 10} cm y ${sep} mm entre piezas caben ${rects.length}.`}</T>
        {sinOrilla > rects.length && <> <T>{`Sin orilla ni separación cabrían ${sinOrilla}, pero la herramienta necesita ese espacio.`}</T></>}
      </figcaption>
    </figure>
  )
}
