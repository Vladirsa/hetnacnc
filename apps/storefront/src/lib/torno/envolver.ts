// ENVOLVER UN DIBUJO 2D EN EL CILINDRO A SU MEDIDA REAL (fase 16).
// El dibujo se hace en Diseñar sobre el «lienzo desplegado» (el cilindro abierto como una hoja):
//   X del dibujo = posición a lo largo de la pieza (mm desde donde empieza la pieza)
//   Y del dibujo = distancia alrededor, medida sobre la superficie (mm): Y = 0 es el ángulo 0° y
//                  Y = circunferencia (diámetro × π) es la vuelta completa, 360°.
// Aquí se convierte en la «zona» que entiende el grabado del Torno (lib/torno/gcode.ts): dónde empieza,
// cuánto mide a lo largo, en qué ángulo empieza y cuántos grados abarca, con los trazos de 0 a 1.
// Como los grados salen de la medida real, nada se estira: 10 mm dibujados son 10 mm sobre la pieza.

export type TrazoPlano = { pts: [number, number][]; cerrado?: boolean }
export type ZonaEnvuelta = { trazos: [number, number][][]; yDesde: number; largo: number; arco: number; anguloInicio: number }
export type ResultadoEnvolver =
  | { ok: true; zona: ZonaEnvuelta; circunferencia: number; ancho: number; alto: number; avisos: string[] }
  | { ok: false; error: string }

/** Lo mínimo que acepta el generador para una zona. */
const LARGO_MIN = 5, ARCO_MIN = 5
const MAX_PUNTOS = 30_000

/** Grados que abarca una distancia medida sobre la superficie de un cilindro de ese radio. */
export const gradosDe = (mmSobreLaSuperficie: number, radio: number) => (mmSobreLaSuperficie / (2 * Math.PI * radio)) * 360

export function envolverDibujo(trazos: TrazoPlano[], radio: number, largoPieza: number): ResultadoEnvolver {
  const utiles = trazos.filter((t) => t.pts.length >= 2)
  if (!utiles.length) return { ok: false, error: "No hay nada dibujado en Diseñar que se pueda grabar. Dibuja sobre el lienzo desplegado y regresa." }
  if (!(radio > 0)) return { ok: false, error: "La pieza no tiene radio en esa zona." }
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, puntos = 0
  for (const t of utiles) for (const [x, y] of t.pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); puntos++ }
  if (puntos > MAX_PUNTOS) return { ok: false, error: "El dibujo tiene demasiado detalle para grabarlo. Simplifícalo." }
  const ancho = x1 - x0, alto = y1 - y0
  const circunferencia = 2 * Math.PI * radio
  const r1 = (v: number) => v.toFixed(1)
  if (x0 < -0.01 || x1 > largoPieza + 0.01)
    return { ok: false, error: `El dibujo va de ${r1(x0)} a ${r1(x1)} mm a lo largo y la pieza mide ${r1(largoPieza)} mm: se sale. Muévelo en Diseñar para que quede entre 0 y ${r1(largoPieza)} mm.` }
  if (alto > circunferencia + 0.05)
    return { ok: false, error: `El dibujo mide ${r1(alto)} mm de alto y la vuelta completa de la pieza son ${r1(circunferencia)} mm (diámetro ${r1(radio * 2)} × 3.1416): se encimaría consigo mismo. Hazlo más bajo o usa una pieza más gruesa.` }
  // La zona se agranda lo necesario para cumplir los mínimos del generador, SIN cambiar la escala del dibujo
  const largo = Math.max(LARGO_MIN, ancho)
  const yDesde = Math.min(Math.max(0, x0 - (largo - ancho) / 2), Math.max(0, largoPieza - largo))
  const arcoReal = gradosDe(alto, radio)
  const arco = Math.min(360, Math.max(ARCO_MIN, arcoReal))
  const altoZona = (arco / 360) * circunferencia
  const yZona = y0 - (altoZona - alto) / 2
  const r4 = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 1e5) / 1e5
  const salida = utiles.map((t) => {
    const pts = t.pts.map(([x, y]) => [r4((x - yDesde) / largo), r4((y - yZona) / altoZona)] as [number, number])
    if (t.cerrado) pts.push(pts[0])
    return pts
  })
  const avisos: string[] = []
  if (arcoReal > 359.5) avisos.push("El dibujo da la vuelta completa: revisa que lo que termina arriba continúe con lo que empieza abajo, porque ahí se juntan (la costura).")
  return {
    ok: true,
    zona: { trazos: salida, yDesde: Math.round(yDesde * 1000) / 1000, largo: Math.round(largo * 1000) / 1000, arco: Math.round(arco * 1e4) / 1e4, anguloInicio: Math.round(gradosDe(yZona, radio) * 1e4) / 1e4 },
    circunferencia, ancho, alto, avisos,
  }
}
