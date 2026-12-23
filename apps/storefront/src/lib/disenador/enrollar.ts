// Trabajo giratorio: del dibujo plano (cilindro desenrollado) a la superficie del cilindro, para la vista 3D.

/** Trabajo giratorio: la hoja es el cilindro desenrollado; se enseña el cilindro con el dibujo enrollado. */
export type Cilindro3D = { radio: number; eje: "X" | "Y" }

/** Punto de la hoja desenrollada → punto sobre el cilindro (el centro de la hoja queda arriba). */
export function enrollar(x: number, y: number, hoja: { ancho: number; alto: number }, c: Cilindro3D, extra = 0): [number, number, number] {
  const r = c.radio + extra
  if (c.eje === "Y") {
    const a = (x - hoja.ancho / 2) / c.radio
    return [hoja.ancho / 2 + r * Math.sin(a), y, c.radio + r * Math.cos(a)]
  }
  const a = (y - hoja.alto / 2) / c.radio
  return [x, hoja.alto / 2 + r * Math.sin(a), c.radio + r * Math.cos(a)]
}
