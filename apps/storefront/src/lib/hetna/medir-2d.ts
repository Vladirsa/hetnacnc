// Utilidades de la vista 2D del estudio: rejilla que se ajusta al zoom y
// medir entre dos puntos (pegándose a los vértices del dibujo).

const PASOS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000]

/** Paso fino y grueso de la rejilla (mm) para que las líneas finas queden a
 *  ≥ 8 px y las gruesas a ≥ 40 px con la escala dada (px por mm). */
export function pasoRejilla(pxPorMm: number) {
  const fino = PASOS.find((p) => p * pxPorMm >= 8) ?? PASOS[PASOS.length - 1]
  const grueso = PASOS.find((p) => p * pxPorMm >= 40 && p > fino && Math.abs(p / fino - Math.round(p / fino)) < 1e-9) ?? fino * 10
  return { fino, grueso }
}

/** El vértice más cercano a (x, y) a no más de `radio`, o null. */
export function verticeCercano(puntos: [number, number][], x: number, y: number, radio: number): [number, number] | null {
  let mejor: [number, number] | null = null
  let d2 = radio * radio
  for (const p of puntos) {
    const dx = p[0] - x
    const dy = p[1] - y
    const d = dx * dx + dy * dy
    if (d <= d2) {
      d2 = d
      mejor = p
    }
  }
  return mejor
}

/** Punto de la rejilla más cercano (paso en mm, origen en ox, oy). */
export function enRejilla(x: number, y: number, paso: number, ox = 0, oy = 0): [number, number] {
  return [ox + Math.round((x - ox) / paso) * paso, oy + Math.round((y - oy) / paso) * paso]
}

/** Texto de una medida en mm con 1 decimal (los talleres trabajan en mm). */
export function textoMedida(mm: number) {
  return `${(Math.round(mm * 10) / 10).toFixed(1)} mm`
}
