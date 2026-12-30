// Cómo se talla en router un diseño 3D: acostado, por una cara si es un relieve o
// por los cuatro lados si es una figura completa. Con eso el estimador (router_3d)
// cobra la superficie, la punta y las tablas que de verdad lleva. Lo usa el recuadro
// "Fabrícalo con un taller" de los diseños STL.
import type { MaterialRef, Pieza } from "./estimador"

export type Tallado = { areaCm2: number; cm2min: number; capas: number; prepMin: number; avisos: string[] }

const ordenar = (p: { largo: number; ancho: number; alto: number }) => [p.largo, p.ancho, p.alto].sort((a, b) => b - a) as [number, number, number]

/** Figura completa (busto, estatua, columna) y no un relieve: es casi tan gruesa como ancha. */
export function esBulto(p: { largo: number; ancho: number; alto: number }): boolean {
  const [, ancho, grueso] = ordenar(p)
  return grueso > 20 && grueso / ancho > 0.6
}

/** cm² de acabado por minuto. Desde 200 mm de ancho, bola de 6 mm (la referencia del estimador: 11).
 *  En piezas chicas el detalle pide bola de 3 mm con paso de 0.3 mm a unos 2,000 mm/min: 4.5. */
export const ritmoAcabado = (anchoMm: number) => 4.5 + (11 - 4.5) * Math.min(1, Math.max(0, (anchoMm - 80) / 120))

const GRUESO_MAX = 300
const LARGO_MAX = 2400

/** La pieza acostada y lo que lleva tallarla, o el motivo por el que no se puede dar precio al momento. */
export function tallar(pieza: Pieza, material: MaterialRef): { pieza: Pieza; tallado: Tallado } | { motivo: string } {
  const [largo, ancho, alto] = ordenar(pieza)
  if (largo > LARGO_MAX || alto > GRUESO_MAX) return { motivo: "Es muy grande para dar precio al momento. Pide propuestas y los talleres te dicen cómo hacerla." }
  const bulto = esBulto(pieza)
  const caja = (largo * ancho * alto) / 1000
  const capas = Math.max(1, Math.ceil((alto - 0.5) / material.espesor))
  const avisos: string[] = []
  if (bulto) avisos.push("Es una figura completa: se talla girándola por sus lados (4º eje o volteándola a mano).")
  if (capas > 1) avisos.push(`Mide ${Math.round(alto)} mm de grueso: el taller pega ${capas} capas de ${material.nombre}.`)
  return {
    // Sin modelo no se sabe el volumen: una pieza tallada llena más o menos la mitad de su caja
    pieza: { ...pieza, largo, ancho, alto, volumenCm3: pieza.volumenCm3 > 0 ? Math.min(pieza.volumenCm3, caja) : caja * 0.5 },
    tallado: {
      areaCm2: (bulto ? 2 * largo * (ancho + alto) : largo * ancho) / 100,
      cm2min: ritmoAcabado(ancho),
      capas,
      prepMin: bulto ? 20 : 0,
      avisos,
    },
  }
}
