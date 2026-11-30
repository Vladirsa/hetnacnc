// Reglas escolares con nombre (2D Studio › Fiestas, Regreso a clases): una regla por nombre, con
// las marcas de milímetros y centímetros y los números grabados, el nombre grabado junto a las
// marcas y un barreno para colgarla. Un nombre por renglón, todas en el mismo archivo (para todo
// el salón). Las marcas salen a la medida exacta: el 0 queda a `MARGEN_REGLA` de la orilla.
// Pura (sin DOM).
import type { P } from "./geo2d"
import type { Fuente } from "./letreros"
import { avisoFaltan, revisarLetras, separarSinLetras, textoEnCaja, visible } from "./adornosApellido"
import { type ResultadoFiesta, armar, fallo } from "./fiestas"
import { caja, circulo, desplazarC, rect, restarC } from "./poligonos"

export type OpcionesRegla = {
  nombres: string[]
  largo: number // cm de escala (15, 20, 30…)
  ancho: number // mm
  barreno: boolean // para colgarla
}
export const REGLA_INICIO: OpcionesRegla = { nombres: ["Sofía", "Mateo"], largo: 15, ancho: 32, barreno: true }
export const MAX_REGLAS = 40
/** Del 0 a la orilla (mm). */
export const MARGEN_REGLA = 6
/** Grueso de las marcas grabadas (mm). */
export const GRUESO_MARCA = 0.35

// (por fuente: cada letra tiene sus números)
const cacheEscala = new WeakMap<Fuente, Map<string, P[][]>>()
/** Marcas y números de la escala (el 0 en x = 0, las marcas bajan desde y = `alto`). */
function escala(fuente: Fuente, cm: number, alto: number): P[][] {
  const k = `${cm}|${alto}`
  let deFuente = cacheEscala.get(fuente)
  if (!deFuente) cacheEscala.set(fuente, (deFuente = new Map()))
  const hecha = deFuente.get(k)
  if (hecha) return hecha
  const marcas: P[][] = []
  for (let mm = 0; mm <= cm * 10; mm++) {
    const largo = mm % 10 === 0 ? alto * 0.42 : mm % 5 === 0 ? alto * 0.3 : alto * 0.18
    marcas.push(rect(mm - GRUESO_MARCA / 2, alto - largo, mm + GRUESO_MARCA / 2, alto))
  }
  // números de cada centímetro, debajo de su marca larga (que baja hasta y = alto·0.58)
  const hN = alto * 0.16, pie = alto * (1 - 0.42)
  for (let c = 0; c <= cm; c++) {
    const t = textoEnCaja(fuente, String(c), { x0: c * 10 - 4, x1: c * 10 + 4, y0: pie - hN * 1.25, y1: pie - hN * 0.25 })
    marcas.push(...t.pts)
  }
  if (deFuente.size > 16) deFuente.clear()
  deFuente.set(k, marcas)
  return marcas
}

export function hacerReglas(fuente: Fuente, o: OpcionesRegla): ResultadoFiesta {
  if (!(Number.isInteger(o.largo) && o.largo >= 10 && o.largo <= 40)) return fallo("El largo de la escala va de 10 a 40 cm (en centímetros enteros).")
  if (!(o.ancho >= 25 && o.ancho <= 60)) return fallo("El ancho va de 25 a 60 mm.")
  const todos = o.nombres.map(visible).filter(Boolean)
  if (!todos.length) return fallo("Escribe al menos un nombre.")
  const sep = separarSinLetras(fuente, todos, false)
  const nombres = sep.lista.slice(0, MAX_REGLAS)
  if (!nombres.length) return fallo(revisarLetras(fuente, [todos[0]]).error || "Escribe al menos un nombre.")
  const avisos: string[] = []
  if (sep.aviso) avisos.push(sep.aviso)
  if (sep.lista.length > MAX_REGLAS) avisos.push(`Sólo se usan los primeros ${MAX_REGLAS} nombres.`)
  const letras = revisarLetras(fuente, nombres)
  // la regla: del 0 al final de la escala más el margen en cada punta, y el barreno en la punta derecha
  const L = o.largo * 10, W = o.ancho, extra = o.barreno ? 14 : 0
  const x0 = -MARGEN_REGLA, x1 = L + MARGEN_REGLA + extra
  const r = Math.min(4, W * 0.15)
  let silueta = desplazarC(desplazarC([rect(x0, 0, x1, W)], -r), r)
  if (o.barreno) silueta = restarC(silueta, [circulo(L + MARGEN_REGLA + extra / 2, W / 2, 3, 28)])
  const marcas = escala(fuente, o.largo, W)
  // el nombre va abajo, a lo largo, debajo de los números
  const zona = { x0: 4, x1: L - 4, y0: W * 0.1, y1: W * (0.58 - 0.16 * 1.5) }
  let chicas = 0
  const piezas: ResultadoFiesta["piezas"] = nombres.map((n) => {
    const t = textoEnCaja(fuente, n, zona)
    const k = t.pts.length ? caja(t.pts) : null
    if (!k || k.y1 - k.y0 < 4) chicas++
    return { nombre: n, corte: silueta, grabado: [...marcas, ...t.pts] }
  })
  if (letras.faltan.length) avisos.push(avisoFaltan(letras.faltan))
  if (chicas) avisos.push(chicas === 1 ? "En 1 regla el nombre queda de menos de 4 mm: usa una regla más ancha." : `En ${chicas} reglas el nombre queda de menos de 4 mm: usa una regla más ancha.`)
  avisos.push("Corta la silueta y graba las marcas y el nombre. En MDF de 3 mm o acrílico. Revisa la escala con una regla de verdad antes de cortar muchas: la máquina debe estar bien calibrada.")
  // por fila, las que quepan en 600 mm de ancho (las de 15 cm, de 3 en 3; las de 30 o 40, una por fila);
  // para repartir en varias hojas está "Acomodar en hojas" de la pantalla
  return armar(piezas, avisos, false, 6, Math.max(1, Math.floor(600 / (x1 - x0 + 6))))
}
