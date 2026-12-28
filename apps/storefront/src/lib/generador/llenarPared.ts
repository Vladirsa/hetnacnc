// «Llenar la pared»: del ancho de la pared a tres cocinas armadas con los muebles de la biblioteca
// de Cuarto completo. Sin pantalla. Todo suma exactamente el tramo libre de la pared; las puertas se
// saltan, frente a una ventana no van altos y el fregadero se acerca a ella.
import { type Abertura, CAMPANA, type Cuarto, ESTUFA, type ItemEscena, itemNuevo } from "./escenaMuebles"

export type IdPropuesta = "estufa" | "cajones" | "alacena"
export type Propuesta = { id: IdPropuesta; nombre: string; items: ItemEscena[] }
export const ANCHO_MIN_PARED = 1400

type Bajo = { modelo: string; ancho: number }
const ALTURA_ALTOS = 720
const LUZ_PUERTA = 30 // mm libres a cada lado del marco de una puerta
const SEPARACION_MAX = 3000
const FREGADERO = 800
const ESTUFA_ANCHO = 760

const suma = (xs: Bajo[]) => xs.reduce((t, x) => t + x.ancho, 0)
const conPuertas = (ancho: number): Bajo => ({ modelo: ancho >= 600 ? "bajo-2p" : "bajo-1p", ancho })

/** Gabinetes de puertas parejos, de 300 a 900 mm; el último se queda con los milímetros que sobran. */
function repartir(w: number): Bajo[] {
  if (w < 300) return []
  const n = Math.ceil(w / 900)
  const a = Math.floor(w / n / 10) * 10
  return Array.from({ length: n }, (_, i) => conPuertas(i === n - 1 ? w - a * (n - 1) : a))
}
/** Un sobrante que no alcanza para un gabinete se reparte ensanchando la cajonera y el fregadero. */
function absorber(xs: Bajo[], sobra: number): Bajo[] {
  const r = xs.map((x) => ({ ...x }))
  for (const [es, tope] of [["fregadero", 900], ["cajonera", 800], ["fregadero", 1100]] as const)
    for (const x of r) {
      if (sobra <= 0 || !x.modelo.startsWith(es)) continue
      const d = Math.min(sobra, Math.max(0, tope - x.ancho))
      x.ancho += d
      sobra -= d
    }
  return r
}

/** Los muebles de piso de cada propuesta, de izquierda a derecha; null si no cabe. */
function bajosDe(id: IdPropuesta, L: number): Bajo[] | null {
  const freg = { modelo: "fregadero", ancho: FREGADERO }, caj = { modelo: "cajonera-3", ancho: 600 }
  if (id === "estufa") {
    const est = { modelo: ESTUFA, ancho: ESTUFA_ANCHO }
    let nucleo: Bajo[] = [freg, caj, est]
    if (L < suma(nucleo)) {
      // entre el fregadero y la estufa queda la cajonera, del ancho que haya
      const medio = L - FREGADERO - ESTUFA_ANCHO
      if (medio < 0) return null
      return medio >= 300 ? [freg, { modelo: "cajonera-3", ancho: medio }, est] : absorber([freg, est], medio)
    }
    const w = L - suma(nucleo)
    if (w < 300) nucleo = absorber(nucleo, w)
    // la estufa no queda pegada a la pared: primero se llena de ese lado
    const der = w >= 1200 ? Math.floor(w / 20) * 10 : w
    return [...repartir(w - der), ...nucleo, ...repartir(der)]
  }
  const nucleo: Bajo[] = id === "alacena" ? (L >= 2000 ? [freg, caj] : [freg]) : L >= 2000 ? [caj, { modelo: "cajonera-4", ancho: 600 }, freg] : [caj, freg]
  const fin: Bajo[] = id === "alacena" ? [{ modelo: "alacena", ancho: 600 }] : []
  const w = L - suma(nucleo) - suma(fin)
  if (w < 0) return null
  if (w < 300) return [...absorber(nucleo, w), ...fin]
  return id === "alacena" ? [...repartir(w), ...nucleo, ...fin] : [...nucleo, ...repartir(w)]
}

const choca = (a: number, b: number, v: Abertura, alturaAltos: number) =>
  v.tipo === "ventana" && v.desde < b - 5 && v.desde + v.ancho > a + 5 && v.sobrePiso + v.alto > alturaAltos && v.sobrePiso < alturaAltos + ALTURA_ALTOS

/** El tramo libre más largo de la pared del fondo: de dónde a dónde, sin las puertas. */
export function tramoLibre(cuarto: Cuarto): [number, number] {
  const r = cuarto.reales?.A
  // con medidas reales manda la más corta: ahí es donde no entraría el mueble
  const largo = Math.floor(Math.min(cuarto.ancho, ...[r?.abajo, r?.medio, r?.arriba].filter((v): v is number => typeof v === "number" && v > 0)))
  let libres: [number, number][] = [[0, largo]]
  for (const p of cuarto.aberturas.filter((x) => x.pared === "A" && x.tipo === "puerta")) {
    const a = p.desde - LUZ_PUERTA, b = p.desde + p.ancho + LUZ_PUERTA
    libres = libres.flatMap(([x, y]): [number, number][] => (b <= x || a >= y ? [[x, y]] : [[x, Math.max(x, a)], [Math.min(y, b), y]]))
  }
  // la separación de un mueble llega a 3 m: más lejos no se puede empezar
  libres = libres.filter(([x], i) => i === 0 || x <= SEPARACION_MAX)
  const [a, b] = libres.reduce((m, t) => (t[1] - t[0] > m[1] - m[0] ? t : m))
  return [Math.ceil(a), Math.floor(b)]
}

/** De qué lado va cada cosa: el fregadero lo más cerca de la ventana, sin estufa ni alacena frente a ella. */
function acomodar(bajos: Bajo[], ini: number, ventanas: Abertura[]): Bajo[] {
  if (!ventanas.length) return bajos
  const costo = (xs: Bajo[]) => {
    let s = ini, t = 0
    for (const x of xs) {
      const c = s + x.ancho / 2
      if (x.modelo === "fregadero") t += Math.min(...ventanas.map((v) => Math.abs(v.desde + v.ancho / 2 - c)))
      if ((x.modelo === ESTUFA || x.modelo === "alacena") && ventanas.some((v) => v.desde < s + x.ancho && v.desde + v.ancho > s)) t += 5000
      s += x.ancho
    }
    return t
  }
  const espejo = [...bajos].reverse()
  // los gabinetes de puertas pueden pasar de un lado al otro; el orden del resto no cambia
  const variantes = [bajos, espejo].flatMap((xs) => {
    const r = [xs]
    for (let i = 0; i < xs.length - 1; i++) {
      const u = r[r.length - 1]
      if (u[u.length - 1].modelo.startsWith("bajo-") && u.length > 1) r.push([u[u.length - 1], ...u.slice(0, -1)])
    }
    return r
  })
  return variantes.reduce((m, x) => (costo(x) < costo(m) ? x : m))
}

const NOMBRES: [IdPropuesta, string][] = [["estufa", "Con estufa y campana"], ["cajones", "Con más cajones"], ["alacena", "Con alacena"]]

/** Las cocinas que caben en la pared del fondo (de ninguna a tres). */
export function propuestasPared(cuarto: Cuarto, alturaAltos: number): Propuesta[] {
  const [ini, fin] = tramoLibre(cuarto)
  if (fin - ini < ANCHO_MIN_PARED) return []
  const ventanas = cuarto.aberturas.filter((a) => a.pared === "A" && a.tipo === "ventana")
  return NOMBRES.flatMap(([id, nombre]): Propuesta[] => {
    const base = bajosDe(id, fin - ini)
    if (!base) return []
    const bajos = acomodar(base, ini, ventanas)
    const items: ItemEscena[] = []
    const poner = (modelo: string, ancho: number, separacion: number) => items.push({ ...itemNuevo(modelo)!, ancho, ...(separacion ? { separacion } : {}) })
    bajos.forEach((b, i) => poner(b.modelo, b.ancho, i ? 0 : ini))
    // un alto sobre cada bajo; donde va la alacena, o frente a una ventana, queda libre
    let s = ini, ultimo = 0
    for (const b of bajos) {
      const [a, z] = [s, s + b.ancho]
      s = z
      if (b.modelo === "alacena") {
        // el programa ya salta la columna al acomodar los altos
        if (ultimo <= a) ultimo = z
        continue
      }
      if (ventanas.some((v) => choca(a, z, v, alturaAltos)) || a - ultimo > SEPARACION_MAX) continue
      poner(b.modelo === ESTUFA ? CAMPANA : b.ancho >= 600 ? "alto-2p" : "alto-1p", b.ancho, a - ultimo)
      ultimo = z
    }
    return [{ id, nombre, items }]
  })
}
