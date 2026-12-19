// Origen X/Y medido sobre el TABLERO completo (como en Vectric), no sobre la pieza dibujada.
// El tablero tiene su esquina de abajo a la izquierda en (0,0) «de tablero». La pieza está puesta a
// (piezaX, piezaY) mm de esa esquina. El (0,0) de la máquina es el punto de 9 posibles del TABLERO que se elija.
// Lógica pura (sin pantalla) para poder probarla.
import { fraccionOrigen, type OrigenXY, type ProyectoCam } from "./proyecto-campos"

export type CajaPieza = { x0: number; y0: number; ancho: number; alto: number }

export type ConfigOrigen = {
  origenXY?: OrigenXY
  origenSobre?: ProyectoCam["origenSobre"]
  /** medidas del tablero, en mm */
  ancho?: number
  alto?: number
  /** distancia de la esquina de abajo a la izquierda del tablero a la de la pieza, en mm */
  piezaX?: number
  piezaY?: number
}

/** ¿Se mide sobre el tablero? Sólo si así se pidió y hay medidas válidas del tablero. */
export function mideSobreTablero(c: ConfigOrigen): boolean {
  return c.origenSobre === "tablero" && Number(c.ancho) > 0 && Number(c.alto) > 0
}

/**
 * Punto del dibujo original que debe quedar en (0,0): a cada coordenada se le resta [rx, ry].
 * Sobre la pieza: el punto elegido de la pieza. Sobre el tablero: el punto elegido del tablero,
 * llevado a las coordenadas del dibujo.
 */
export function referenciaAbsoluta(caja: CajaPieza, c: ConfigOrigen): [number, number] {
  const [fx, fy] = fraccionOrigen(c.origenXY)
  if (!mideSobreTablero(c)) return [caja.x0 + fx * caja.ancho, caja.y0 + fy * caja.alto]
  const px = Number(c.piezaX) || 0
  const py = Number(c.piezaY) || 0
  return [caja.x0 - px + fx * Number(c.ancho), caja.y0 - py + fy * Number(c.alto)]
}

/** Avisos (en español) si la pieza no cabe donde se puso sobre el tablero. Vacío si todo está bien. */
export function avisosTablero(caja: CajaPieza, c: ConfigOrigen): string[] {
  if (!mideSobreTablero(c)) return []
  const px = Number(c.piezaX) || 0
  const py = Number(c.piezaY) || 0
  const W = Number(c.ancho)
  const H = Number(c.alto)
  const eps = 0.01
  const r: string[] = []
  const finX = px + caja.ancho
  const finY = py + caja.alto
  if (finX > W + eps) r.push(`La pieza se sale del tablero por la derecha (${(finX - W).toFixed(1)} mm). Reduce la posición X o usa un tablero más ancho.`)
  if (finY > H + eps) r.push(`La pieza se sale del tablero por arriba (${(finY - H).toFixed(1)} mm). Reduce la posición Y o usa un tablero más alto.`)
  return r
}
