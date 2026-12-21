// Operaciones por pieza: qué se le hace a cada tablero en la máquina y en qué orden.
// Sale de la pieza ya tendida «cara arriba» (caraArriba.ts), o sea, tal como va en la hoja de
// corte: «por arriba» es lo que se maquina sin voltear; «por abajo», lo que pide voltearla.
//
// Orden del taller: primero barrenos y ranuras (la hoja completa sigue firme), al final el
// contorno; después lo que va por la otra cara y, fuera de la máquina, los barrenos de canto.

import { conCaraArriba } from "@/lib/generador/caraArriba"
import type { PiezaMueble } from "@/lib/generador/componentes"

export const REGLAS_OPERACIONES = { cazoletaMin: 26 /* mm: de este diámetro en adelante, un barreno ciego es una cazoleta de bisagra */ }

export type Operacion = {
  /** qué es (texto fijo, se traduce) */
  titulo: string
  /** cuántos y de qué medida (sólo números y unidades) */
  detalle: string
  /** dónde se hace: en la máquina sin voltear, volteando la pieza, o a mano */
  donde: "arriba" | "abajo" | "mano"
}

const num = (v: number) => String(Math.round(v * 10) / 10)

/** Agrupa por medida: «8 × Ø5 × 12 mm · 2 × Ø8 × 12 mm». */
function porMedida(lista: { d: number; prof: number }[], conProf = true) {
  const g = new Map<string, number>()
  for (const b of lista) {
    const k = conProf ? `Ø${num(b.d)} × ${num(b.prof)} mm` : `Ø${num(b.d)} mm`
    g.set(k, (g.get(k) || 0) + 1)
  }
  return [...g].map(([k, n]) => `${n} × ${k}`).join(" · ")
}

/** Las operaciones de una pieza del mueble, en el orden en que se hacen. */
export function operacionesDePieza(pieza: PiezaMueble): Operacion[] {
  const p = conCaraArriba(pieza)
  const g = p.grosor
  const pasa = (b: { prof: number }) => b.prof >= g - 0.01
  const ops: Operacion[] = []
  const deCara = (cara: 0 | 1, donde: "arriba" | "abajo") => {
    const ciegos = p.barrenos.filter((b) => b.cara === cara && !pasa(b))
    const chicos = ciegos.filter((b) => b.d < REGLAS_OPERACIONES.cazoletaMin), cazoletas = ciegos.filter((b) => b.d >= REGLAS_OPERACIONES.cazoletaMin)
    if (chicos.length) ops.push({ titulo: "Barrenos", detalle: porMedida(chicos), donde })
    if (cazoletas.length) ops.push({ titulo: "Cazoletas de bisagra", detalle: porMedida(cazoletas), donde })
    if (cara === 1) {
      const pasados = p.barrenos.filter(pasa)
      if (pasados.length) ops.push({ titulo: "Barrenos pasados", detalle: porMedida(pasados, false), donde })
    }
    const ranuras = p.ranuras.filter((r) => r.cara === cara)
    const largo = (r: { u0: number; v0: number; u1: number; v1: number }) => Math.max(Math.abs(r.u1 - r.u0), Math.abs(r.v1 - r.v0))
    for (const decor of [false, true]) {
      const rs = ranuras.filter((r) => !!r.decor === decor)
      if (!rs.length) continue
      const profs = [...new Set(rs.map((r) => num(r.prof)))].join(" / ")
      ops.push({ titulo: decor ? "Rebaje decorativo" : "Ranuras", detalle: `${rs.length} × ${num(rs.reduce((t, r) => t + largo(r), 0))} mm · ${profs} mm`, donde })
    }
  }
  deCara(1, "arriba")
  if (p.huecos.length) ops.push({ titulo: "Huecos interiores", detalle: String(p.huecos.length), donde: "arriba" })
  const perimetro = p.contorno.reduce((t, q, i) => t + Math.hypot(p.contorno[(i + 1) % p.contorno.length][0] - q[0], p.contorno[(i + 1) % p.contorno.length][1] - q[1]), 0)
  ops.push({ titulo: "Corte del contorno", detalle: `${(perimetro / 1000).toFixed(2)} m`, donde: "arriba" })
  deCara(0, "abajo")
  if (p.cantos.length) ops.push({ titulo: "Barrenos de canto", detalle: porMedida(p.cantos), donde: "mano" })
  return ops
}
