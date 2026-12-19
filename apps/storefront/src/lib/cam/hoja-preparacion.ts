/**
 * Datos extra de la hoja de trabajo (la que se imprime y se lleva junto a la
 * máquina): nombre del programa y revisiones contra la ficha de la máquina.
 * Puro (sin React) para poder probarlo.
 */

export type FichaParaRevisar = { mesaX?: number; mesaY?: number; rpmMin?: number; rpmMax?: number; avanceMax?: number }
export type OpParaRevisar = { rpm?: string | number; avance?: string | number }

const n = (v: unknown) => {
  const x = typeof v === "number" ? v : parseFloat(String(v ?? "").replace(",", "."))
  return Number.isFinite(x) ? x : 0
}

/** Nombre del archivo que se descarga: el del dibujo con la extensión del controlador. */
export function nombreDelPrograma(archivo: string | undefined, extension: string): string {
  const base = (archivo || "pieza").replace(/\.(dxf|svg)$/i, "").trim() || "pieza"
  return `${base}.${extension}`
}

/**
 * Lo que no cuadra entre el trabajo y la máquina elegida. Devuelve avisos en
 * español (o en inglés si en = true). Solo revisa lo que la ficha tiene
 * capturado: un 0 o ausente significa "sin dato", no "cero".
 */
export function revisarContraMaquina(medidas: [number, number], ficha: FichaParaRevisar, ops: OpParaRevisar[], en = false): string[] {
  const av: string[] = []
  const [w, h] = medidas
  const x = n(ficha.mesaX)
  const y = n(ficha.mesaY)
  if (x > 0 && y > 0 && w > 0 && h > 0) {
    const derecho = w <= x && h <= y
    const girado = w <= y && h <= x
    if (!derecho && girado) {
      av.push(en ? `The job (${w} × ${h} mm) only fits on the table (${x} × ${y} mm) rotated 90°.` : `El trabajo (${w} × ${h} mm) solo cabe en la mesa (${x} × ${y} mm) girado 90°.`)
    } else if (!derecho) {
      av.push(en ? `The job (${w} × ${h} mm) does not fit in the machine travel (${x} × ${y} mm).` : `El trabajo (${w} × ${h} mm) no cabe en el recorrido de la máquina (${x} × ${y} mm).`)
    }
  }
  const rMin = n(ficha.rpmMin)
  const rMax = n(ficha.rpmMax)
  const avMax = n(ficha.avanceMax)
  ops.forEach((o, i) => {
    const rpm = n(o.rpm)
    const avance = n(o.avance)
    if (rpm > 0 && rMax > 0 && rpm > rMax) av.push(en ? `Operation ${i + 1}: ${rpm} rpm is above the machine maximum (${rMax}).` : `Operación ${i + 1}: ${rpm} rpm pasa el máximo de la máquina (${rMax}).`)
    if (rpm > 0 && rMin > 0 && rpm < rMin) av.push(en ? `Operation ${i + 1}: ${rpm} rpm is below the machine minimum (${rMin}).` : `Operación ${i + 1}: ${rpm} rpm es menos que el mínimo de la máquina (${rMin}).`)
    if (avance > 0 && avMax > 0 && avance > avMax) av.push(en ? `Operation ${i + 1}: feed ${avance} mm/min is above the machine maximum (${avMax}).` : `Operación ${i + 1}: el avance ${avance} mm/min pasa el máximo de la máquina (${avMax}).`)
  })
  return av
}
