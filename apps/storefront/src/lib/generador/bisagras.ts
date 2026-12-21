// Dónde van las bisagras de cazoleta de una puerta: las mismas posiciones para los barrenos
// de la pieza (componentes.ts) y para marcarlas en el dibujo del frente (PlanoEscena).

import { REGLAS_TALLER_INICIO, reglasTaller } from "./reglasTaller"

/** Bisagras de una puerta según el largo del lado donde se montan (mm). */
export const nBisagras = (largo: number) => (largo <= 900 ? 2 : largo <= 1600 ? 3 : largo <= 2000 ? 4 : 5)

/** Distancia de la cazoleta a la orilla de la puerta (mm): el valor de inicio y el del taller que está armando. */
export const ORILLA_CAZOLETA = REGLAS_TALLER_INICIO.orillaCazoleta
export const orillaCazoleta = () => reglasTaller().orillaCazoleta
export const DIAMETRO_CAZOLETA = 35

/** Posiciones a lo largo del lado de la puerta, desde su inicio: la primera y la última a 100 mm de las puntas. */
export function posicionesBisagras(largo: number): number[] {
  const n = nBisagras(largo)
  return Array.from({ length: n }, (_, i) => 100 + ((largo - 200) * i) / (n - 1))
}

export type PuertaFrente = { x0: number; x1: number; z0: number; z1: number; bisagra: "izq" | "der" | "arriba" }
export type MarcaBisagra = { x: number; z: number }

/** Centros de las cazoletas de una puerta vista de frente (x desde la izquierda del mueble, z desde su base). */
export function marcasBisagras(p: PuertaFrente): MarcaBisagra[] {
  if (p.bisagra === "arriba") return posicionesBisagras(p.x1 - p.x0).map((s) => ({ x: p.x0 + s, z: p.z1 - orillaCazoleta() }))
  const x = p.bisagra === "izq" ? p.x0 + orillaCazoleta() : p.x1 - orillaCazoleta()
  return posicionesBisagras(p.z1 - p.z0).map((s) => ({ x, z: p.z0 + s }))
}
