// Cara de arriba: en el router todo lo que se pueda se maquina por una sola cara, sin voltear
// la pieza. Una pieza cuyos barrenos ciegos y ranuras están TODOS en una cara se acomoda con
// esa cara hacia arriba. Sólo las que traen trabajo en las dos caras se voltean de verdad.
//
// Se trabaja sobre la pieza tendida (contorno en u, v); el mueble en 3D no cambia.

type Punto = [number, number]
export type PiezaConCaras = {
  plano?: string
  grosor: number
  contorno: Punto[]
  huecos: Punto[][]
  barrenos?: { u: number; v: number; d: number; prof: number; cara: 0 | 1; tipo?: string; capa?: string }[]
  ranuras?: { u0: number; v0: number; u1: number; v1: number; prof: number; cara: 0 | 1; decor?: boolean }[]
  cantos?: { u: number; v: number; du: number; dv: number; d: number; prof: number; tipo?: string; capa?: string }[]
  cantoLados?: string[]
}

/** Un barreno pasado se hace igual desde cualquier cara: no obliga a voltear. */
const pasado = (p: PiezaConCaras, b: { prof: number }) => b.prof <= 0 || b.prof >= p.grosor - 0.01

/** En qué caras hay trabajo que sólo se puede hacer desde esa cara (barrenos ciegos y ranuras). */
export function carasConTrabajo(p: PiezaConCaras): { arriba: boolean; abajo: boolean } {
  const caras = [...(p.barrenos || []).filter((b) => !pasado(p, b)).map((b) => b.cara), ...(p.ranuras || []).map((r) => r.cara)]
  return { arriba: caras.includes(1), abajo: caras.includes(0) }
}

/** ¿Hay que voltear la pieza en la máquina? Sólo si trae trabajo por las dos caras. */
export const seVoltea = (p: PiezaConCaras): boolean => {
  const c = carasConTrabajo(p)
  return c.arriba && c.abajo
}

/**
 * Cómo se tiende la pieza en la hoja: qué cara queda arriba y si el dibujo va en espejo.
 *
 * El dibujo (u, v) de una pieza lateral u horizontal es su vista desde la cara 1; el de una
 * pieza frontal (puertas, zoclos, faldones) es su vista desde la cara 0, porque su grosor
 * corre al revés (ver `aMueble`). Visto desde arriba en la hoja, el dibujo tal cual enseña
 * esa cara; para dejar arriba la otra hay que ponerlo en espejo. Si no, lo que sale de la
 * máquina es la pieza «de la otra mano» y los barrenos no coinciden al armar.
 */
export function orientacion(p: PiezaConCaras): { arriba: 0 | 1; espejo: boolean } {
  const c = carasConTrabajo(p)
  const arriba: 0 | 1 = c.abajo && !c.arriba ? 0 : 1
  const caraDelDibujo = p.plano === "frontal" ? 0 : 1
  return { arriba, espejo: arriba !== caraDelDibujo }
}

/**
 * La pieza como va en la hoja (se aplica una sola vez, sobre la pieza del mueble):
 * - con trabajo sólo en una cara, esa cara queda arriba y no hay que voltear;
 * - los barrenos pasados van siempre desde arriba;
 * - con trabajo en las dos caras, lo de la cara 0 sigue marcado para voltear.
 * Al terminar, `cara: 1` quiere decir «desde arriba» y `cara: 0` «desde abajo».
 */
export function conCaraArriba<T extends PiezaConCaras>(p: T): T {
  const { arriba, espejo } = orientacion(p)
  const cara = (k: 0 | 1, pasa = false): 0 | 1 => (pasa || arriba === 0 || k === 1 ? 1 : 0)
  const sinCambio = !espejo && !p.barrenos?.some((b) => cara(b.cara, pasado(p, b)) !== b.cara) && !p.ranuras?.some((r) => cara(r.cara) !== r.cara)
  if (sinCambio) return p
  const us = p.contorno.map((q) => q[0])
  const eje = Math.min(...us) + Math.max(...us)
  const x = (u: number) => (espejo ? eje - u : u)
  // el espejo invierte el sentido del contorno: se recorre al revés para dejarlo como estaba
  const pts = (l: Punto[]) => (espejo ? l.map(([u, v]) => [x(u), v] as Punto).reverse() : l)
  const lado: Record<string, string> = espejo ? { u0: "u1", u1: "u0" } : {}
  return {
    ...p,
    contorno: pts(p.contorno),
    huecos: p.huecos.map(pts),
    barrenos: p.barrenos?.map((b) => ({ ...b, u: x(b.u), cara: cara(b.cara, pasado(p, b)) })),
    ranuras: p.ranuras?.map((r) => ({ ...r, u0: Math.min(x(r.u0), x(r.u1)), u1: Math.max(x(r.u0), x(r.u1)), cara: cara(r.cara) })),
    cantos: p.cantos?.map((k) => ({ ...k, u: x(k.u), du: espejo ? -k.du : k.du })),
    cantoLados: p.cantoLados?.map((l) => lado[l] || l),
  }
}
