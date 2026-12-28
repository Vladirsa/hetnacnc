// Lo que se necesita para INSTALAR el mueble, no sólo para armarlo: con qué se cuelga en la pared,
// con qué se une al de junto y con qué se detiene para que no se voltee. Sale de dónde quedaron los
// tableros, así que da lo mismo en Cuarto completo, en Un mueble y en el paso de piezas.
import type { TableroC } from "./componentes"

/** La tira de tablero de los muebles de pared por donde pasa el tornillo: el fondo es de 3 mm y no carga. */
export const REFUERZO = "Refuerzo para colgar"
const LARGO_REFUERZO = 100 // alto de la tira (mm)
const REFUERZO_MIN = 50 // con menos de esto no hay dónde atornillar
/** De este alto para arriba, un mueble de piso se detiene a la pared. */
export const ALTO_VOLTEO = 1500

export type CompraInstalar = { nombre: string; cantidad: number; nota: string }

/** Alto del refuerzo en el hueco que queda bajo el techo (0: no cabe). `libre` = del techo a la repisa más alta. */
export function altoRefuerzo(hueco: number, libre: number): number {
  const h = Math.floor(Math.min(LARGO_REFUERZO, hueco / 4, libre - 5))
  return h >= REFUERZO_MIN ? h : 0
}

/** Tornillos a la pared de un refuerzo: dos por lo menos, y a no más de 40 cm uno de otro. */
export const tornillosDePared = (ancho: number) => Math.max(2, Math.ceil((ancho - 100) / 400) + 1)

// "M3 Alto 2 puertas: Costado izquierdo" → de qué mueble es la pieza ("" si es un mueble solo)
const muebleDe = (nombre: string) => (nombre.includes(":") ? nombre.slice(0, nombre.indexOf(":")) : "")
const esCostado = (t: TableroC) => t.plano === "lateral" && /(^|: )Costado (izquierdo|derecho)$/.test(t.nombre)

export function herrajesDeInstalar(todos: TableroC[]): { compras: CompraInstalar[]; escuadras: number } {
  const compras: CompraInstalar[] = []
  // 1) colgar: por el refuerzo de cada mueble de pared
  const refuerzos = todos.filter((t) => t.nombre.includes(REFUERZO))
  const dePared = refuerzos.reduce((s, t) => s + tornillosDePared(t.x1 - t.x0), 0)
  if (dePared)
    compras.push({
      nombre: "Tornillo de pared 1/4 × 3 1/2 in con taquete 3/8",
      cantidad: dePared,
      nota: "Para colgar por el refuerzo de arriba. Mete una calza de 11 mm entre el fondo y la pared en cada tornillo. Es para muro de tabique, block o concreto; en tablaroca atornilla al poste.",
    })

  // 2) unir: dos costados de muebles distintos, cara con cara
  const costados = todos.filter(esCostado)
  let uniones = 0
  for (const a of costados)
    for (const b of costados) {
      if (Math.abs(a.x1 - b.x0) > 0.6 || muebleDe(a.nombre) === muebleDe(b.nombre)) continue
      const hondo = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0), alto = Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0)
      if (hondo < 100 || alto < 100) continue
      uniones += alto >= ALTO_VOLTEO ? 6 : alto > 450 ? 4 : 2
    }
  if (uniones) {
    const g = Math.round(Math.max(...costados.map((t) => t.x1 - t.x0)))
    compras.push({
      nombre: `Tornillo de unión M4 para ${2 * g} mm`,
      cantidad: uniones,
      nota: `Une los muebles que van pegados: atraviesa los dos costados (${g} + ${g} mm). Alinéalos con prensa y perfora ya en su lugar.`,
    })
  }

  // 3) que no se voltee: los altos que van parados en el piso
  const altos = costados.filter((t) => / izquierdo$/.test(t.nombre) && t.z0 < 50 && t.z1 - t.z0 >= ALTO_VOLTEO).length
  const escuadras = altos * 2
  if (escuadras) {
    compras.push({ nombre: "Escuadra de 1 1/2 in contra volteo", cantidad: escuadras, nota: "Dos por mueble alto: del techo del mueble a la pared, para que no se venga encima." })
    compras.push({ nombre: "Tornillo de pared 1/4 × 2 in con taquete 3/8", cantidad: escuadras, nota: "Uno por escuadra contra volteo. Es para muro de tabique, block o concreto; en tablaroca atornilla al poste." })
  }
  return { compras, escuadras }
}
