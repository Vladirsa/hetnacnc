// SEMITONO (foto a puntos): convierte una imagen en una rejilla de círculos. Donde la foto es oscura
// el círculo es grande; donde es clara, chico o no hay. Maquinar los convierte en piquetes de fresa en V
// (operación «Semitono: puntos con V»): cada punto baja lo que pide su diámetro.
import { circulo, type Forma } from "./geometria"

export type OpcionesSemitono = {
  /** ancho final del semitono en mm (el alto sale de la proporción de la foto) */
  ancho: number
  /** separación entre centros de punto, en mm */
  paso: number
  /** diámetro del punto más grande, en mm (no mayor que el paso: los puntos no se enciman) */
  puntoMax: number
  /** los puntos más chicos que esto no se hacen, en mm */
  puntoMin: number
  /** false = se talla lo oscuro de la foto; true = se talla lo claro (material oscuro con centro claro) */
  invertir: boolean
  /** true = renglones alternados medio paso (se ve más parejo); false = cuadrícula recta */
  tresbolillo: boolean
}

export const SEMITONO_FABRICA: OpcionesSemitono = { ancho: 300, paso: 4, puntoMax: 3.6, puntoMin: 0.4, invertir: false, tresbolillo: true }
/** Tope de puntos: más que esto vuelve lento el dibujo y eterno el maquinado. */
export const MAX_PUNTOS_SEMITONO = 5000

export type PuntoSemitono = { x: number; y: number; d: number }
export type ResultadoSemitono = { puntos: PuntoSemitono[]; ancho: number; alto: number; columnas: number; renglones: number; demasiados: boolean }

/** Cuántos puntos saldrían como máximo (rejilla completa) con estas medidas. */
export function rejillaSemitono(w: number, h: number, o: Pick<OpcionesSemitono, "ancho" | "paso" | "tresbolillo">): { columnas: number; renglones: number; alto: number; pasoY: number } {
  const alto = (o.ancho * h) / Math.max(1, w)
  const pasoY = o.tresbolillo ? (o.paso * Math.sqrt(3)) / 2 : o.paso
  return { columnas: Math.max(1, Math.floor(o.ancho / o.paso)), renglones: Math.max(1, Math.floor(alto / pasoY)), alto, pasoY }
}

/**
 * g = gris 0–255 por pixel (0 negro), renglón 0 arriba. Devuelve los puntos en mm con el origen en la
 * esquina inferior izquierda (Y hacia arriba, como el dibujo).
 */
export function semitono(g: Uint8Array, w: number, h: number, opciones: OpcionesSemitono): ResultadoSemitono {
  const o = { ...opciones, puntoMax: Math.min(opciones.puntoMax, opciones.paso) }
  const { columnas, renglones, alto, pasoY } = rejillaSemitono(w, h, o)
  const vacio = { puntos: [], ancho: o.ancho, alto, columnas, renglones }
  if (!(w > 0 && h > 0 && o.ancho > 0 && o.paso > 0 && o.puntoMax > 0) || g.length < w * h) return { ...vacio, demasiados: false }
  if (columnas * renglones > MAX_PUNTOS_SEMITONO * 4) return { ...vacio, demasiados: true }
  const pxPorMm = w / o.ancho
  // la rejilla va centrada en la foto
  const x0 = (o.ancho - (columnas - 1) * o.paso) / 2
  const y0 = (alto - (renglones - 1) * pasoY) / 2
  const mitad = Math.max(0.5, (o.paso * pxPorMm) / 2)
  const puntos: PuntoSemitono[] = []
  for (let r = 0; r < renglones; r++) {
    const corrido = o.tresbolillo && r % 2 === 1
    const yArriba = y0 + r * pasoY // medido desde arriba de la foto
    for (let c = 0; c < columnas - (corrido ? 1 : 0); c++) {
      const x = x0 + c * o.paso + (corrido ? o.paso / 2 : 0)
      // promedio de gris en la celda del punto
      const cx = x * pxPorMm, cy = yArriba * pxPorMm
      const a0 = Math.max(0, Math.floor(cx - mitad)), a1 = Math.min(w, Math.ceil(cx + mitad))
      const b0 = Math.max(0, Math.floor(cy - mitad)), b1 = Math.min(h, Math.ceil(cy + mitad))
      let suma = 0, n = 0
      for (let py = b0; py < b1; py++) for (let px = a0; px < a1; px++) { suma += g[py * w + px]; n++ }
      if (!n) continue
      const oscuro = 1 - suma / n / 255
      const tono = o.invertir ? 1 - oscuro : oscuro
      // el área del punto es proporcional al tono (así se ve el gris correcto de lejos)
      const d = o.puntoMax * Math.sqrt(Math.max(0, tono))
      if (d < o.puntoMin) continue
      puntos.push({ x: +x.toFixed(3), y: +(alto - yArriba).toFixed(3), d: +d.toFixed(3) })
    }
  }
  if (puntos.length > MAX_PUNTOS_SEMITONO) return { ...vacio, demasiados: true }
  return { puntos, ancho: o.ancho, alto, columnas, renglones, demasiados: false }
}

/** Los puntos como círculos del dibujo, movidos a (dx, dy), en la capa indicada y en un solo grupo. */
export function formasDeSemitono(puntos: PuntoSemitono[], capa: string, grupo: string, dx = 0, dy = 0): Forma[] {
  return puntos.map((p) => ({ ...circulo(p.x + dx, p.y + dy, p.d / 2, capa), grupo }))
}

/** Profundidad a la que baja una V para hacer un punto de ese diámetro (mm). */
export const profundidadDePunto = (diametro: number, anguloV: number) => diametro / 2 / Math.tan((Math.max(10, Math.min(150, anguloV)) * Math.PI) / 360)
