// Piezas de un mueble tendidas en renglones (para la vista 2D, el acomodo en hojas y el DXF)
// y la clave corta de un diseño. Salieron de GeneradorEnsamble.tsx para usarse sin pantalla.
import type { PiezaEnsamble } from "@/lib/generador/ensamble"
import type { Trazo } from "@/lib/generador/geo2d"

import { conCaraArriba } from "./caraArriba"

// piezas tendidas en renglones para la vista 2D (Y hacia arriba)
// barrenos de herraje (si la pieza los trae): de cara en capas BARRENO_D{diámetro}_P{profundidad}_{ARRIBA|ABAJO}
// (ABAJO = en la cara de abajo: se voltea la pieza) y de canto como marca en la orilla (capa CANTO_D{d}_P{prof})
type ConBarrenos = PiezaEnsamble & { ranuras?: { u0: number; v0: number; u1: number; v1: number; prof: number; cara: 0 | 1 }[]; barrenos?: { u: number; v: number; d: number; prof: number; cara: 0 | 1; capa?: string }[]; cantos?: { u: number; v: number; du: number; dv: number; d: number; prof: number; capa?: string }[] }
const fmt = (n: number) => String(Math.round(n * 10) / 10).replace(".", "_")
/**
 * Las piezas con herrajes (las de un mueble) se tienden con su cara de trabajo hacia arriba y, si hace
 * falta, en espejo (caraArriba.ts): así no se voltean de más ni salen «de la otra mano».
 * `caraArriba: false` las deja tal cual vienen. Las piezas sin herrajes (ensambles) no cambian.
 */
export function piezasTendidas(piezas0: ConBarrenos[], o: { caraArriba?: boolean } = {}): Trazo[] {
  const piezas = o.caraArriba === false ? piezas0 : piezas0.map((p) => (p.barrenos ? conCaraArriba(p) : p))
  const trazos: Trazo[] = []
  let x = 0
  let y = 0
  let altoRenglon = 0
  const maxAncho = 3000
  for (const p of piezas) {
    const us = p.contorno.map((q) => q[0]), vs = p.contorno.map((q) => q[1])
    const u0 = Math.min(...us), v0 = Math.min(...vs)
    const w = Math.max(...us) - u0, h = Math.max(...vs) - v0
    if (x > 0 && x + w > maxAncho) {
      x = 0
      y -= altoRenglon + 40
      altoRenglon = 0
    }
    const mover = (pts: [number, number][]) => pts.map(([u, v]) => [x + u - u0, y + v - v0 - h] as [number, number])
    trazos.push({ pts: mover(p.contorno), cerrado: true, capa: "corte" })
    for (const hh of p.huecos) trazos.push({ pts: mover(hh), cerrado: true, capa: "corte" })
    for (const b of p.barrenos || []) {
      const circ = Array.from({ length: 20 }, (_, k) => [b.u + (b.d / 2) * Math.cos((k * Math.PI) / 10), b.v + (b.d / 2) * Math.sin((k * Math.PI) / 10)] as [number, number])
      trazos.push({ pts: mover(circ), cerrado: true, capa: `BARRENO_D${fmt(b.d)}_P${fmt(b.prof)}_${b.cara === 1 ? "ARRIBA" : "ABAJO"}${b.capa ? `@${b.capa}` : ""}` })
    }
    for (const r of p.ranuras || []) trazos.push({ pts: mover([[r.u0, r.v0], [r.u1, r.v0], [r.u1, r.v1], [r.u0, r.v1]]), cerrado: true, capa: `RANURA_P${fmt(r.prof)}_${r.cara === 1 ? "ARRIBA" : "ABAJO"}` })
    for (const c of p.cantos || []) trazos.push({ pts: mover([[c.u, c.v], [c.u + c.du * c.prof, c.v + c.dv * c.prof]]), cerrado: false, capa: `CANTO_D${fmt(c.d)}_P${fmt(c.prof)}${c.capa ? `@${c.capa}` : ""}` })
    x += w + 40
    altoRenglon = Math.max(altoRenglon, h)
  }
  return trazos
}

// Clave corta de un diseño (para no cobrar dos veces el mismo mueble)
export function claveDiseno(texto: string) {
  let h1 = 0x811c9dc5, h2 = 0x01000193
  for (let i = 0; i < texto.length; i++) {
    const c = texto.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 16777619) >>> 0
    h2 = Math.imul(h2 ^ c, 2246822519) >>> 0
  }
  return `exh-${h1.toString(16).padStart(8, "0")}${h2.toString(16).padStart(8, "0")}`
}
