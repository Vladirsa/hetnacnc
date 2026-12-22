// Número para centro de mesa (2D Studio › Mesa y casa): 15, XV, 18, 50, 1…
//   pie  — el número recortado, parado en su base
//   aro  — el número adentro de un aro, con el nombre en una cinta, en su base
//   pica — el número con dos palitos para clavarlo en las flores o en el pastel
// En pie y pica el nombre es otra pieza que se pega encima (de otro color luce más).
// Pura (sin DOM). Medidas en mm.
import { avisoFaltan, revisarLetras, textoEnCaja, visible } from "./adornosApellido"
import { type VistaCalendario, acomodar, cabeTrazo } from "./calendario"
import { type ResultadoFiesta, fallo } from "./fiestas"
import type { P } from "./geo2d"
import type { Fuente } from "./letreros"
import { type MotivoMesa, baseDosPatas, marcar, motivo, nombreUnido, redondear } from "./marcalugares"
import { caja, circulo, exteriores, moverC, rect, restarC, unirC, unirFiguras, unirTexto } from "./poligonos"

export type ModeloNumero = "pie" | "aro" | "pica"
export type OpcionesNumero = {
  modelo: ModeloNumero
  numero: string
  nombre: string
  motivo: MotivoMesa
  /** pie y pica: alto del número; aro: diámetro */
  tam: number
  /** pica: largo de los palitos */
  palito: number
  cantidad: number
  calado: boolean
  espesor: number
  holgura: number
  minimo: number
  /** diámetro de la fresa (0 en láser) */
  fresa: number
}
export const NUMERO_INICIO: OpcionesNumero = {
  modelo: "pie", numero: "15", nombre: "Valentina", motivo: "corona", tam: 200, palito: 90, cantidad: 1,
  calado: false, espesor: 3, holgura: 0.1, minimo: 1.5, fresa: 0,
}
export const TAM_NUMERO: Record<ModeloNumero, { inicio: number; min: number; max: number }> = {
  pie: { inicio: 200, min: 80, max: 600 },
  aro: { inicio: 220, min: 120, max: 600 },
  pica: { inicio: 100, min: 50, max: 250 },
}
export const MAX_CANTIDAD = 30

type Pieza = ResultadoFiesta["piezas"][number]
export type ResultadoNumero = ResultadoFiesta & { frente?: Pieza; base?: Pieza; encima?: { pieza: Pieza; dx: number; dy: number } }

/** Una sola pieza y sin cuellos más delgados que `cuello`. */
export const firme = (c: P[][], cuello: number) => exteriores(c).length === 1 && exteriores(redondear(c, cuello / 2)).length === 1

/** Une `agregar(d)` a `pieza` metiéndolo cada vez más hasta que quede bien agarrado. Null si no se puede. */
export function pegar(pieza: P[][], cuello: number, pasos: number[], agregar: (d: number) => P[][]): P[][] | null {
  for (const d of pasos) {
    const c = unirC([...pieza, ...unirFiguras(agregar(d))])
    if (firme(c, cuello)) return c
  }
  return null
}

const cuelloDe = (o: OpcionesNumero, alto: number) => Math.max(o.minimo * 1.2, 2.5, alto * 0.025)

/** El número con su riel abajo (y = 0 es el piso) y el adorno arriba. */
function cuerpoNumero(f: Fuente, o: OpcionesNumero, avisos: string[]): { corte: P[][]; ancho: number; riel: number } | string {
  const H = o.tam, cuello = cuelloDe(o, H), riel = Math.max(cuello * 1.3, H * 0.06)
  const num = unirTexto(textoEnCaja(f, visible(o.numero), { x0: -H, x1: H, y0: riel, y1: H }).pts)
  const k = caja(num)
  if (!cabeTrazo(num, o.minimo)) return `Los trazos del número quedan de menos de ${Math.round(o.minimo * 10) / 10} mm, lo mínimo de tu máquina. Hazlo más grande o usa una letra más gruesa.`
  // el riel sube un poco sobre el número: en curvas (5, 8) y puntas (V) hace falta más
  const con = pegar(num, cuello, [0.02, 0.04, 0.07, 0.1, 0.14, 0.2].map((x) => x * H), (d) => [rect(k.x0, k.y0 - riel + 0.01, k.x1, k.y0 + d)])
  if (!con) return "Con esta letra el número no queda en una sola pieza. Prueba otra letra."
  const corte = conAdorno(con, o, k, cuello, avisos)
  return { corte: moverC(corte, -(k.x0 + k.x1) / 2, riel - k.y0), ancho: k.x1 - k.x0, riel }
}
/** El adorno encima, al centro; si ahí no agarra (dos puntas redondas), sobre la primera o la última cifra. */
function conAdorno(pieza: P[][], o: OpcionesNumero, k: { x0: number; x1: number; y1: number }, cuello: number, avisos: string[], mete = [0.04, 0.1, 0.18, 0.28]): P[][] {
  if (o.motivo === "ninguno") return pieza
  const w = Math.min((k.x1 - k.x0) * 0.6, o.tam * 0.42)
  const ad = motivo(o.motivo, 0, 0, w), a = caja(ad), h = a.y1 - a.y0
  for (const cx of [0.5, 0.3, 0.7, 0.2, 0.8]) {
    const c = pegar(pieza, cuello, mete.map((x) => x * h), (d) => moverC(ad, k.x0 + (k.x1 - k.x0) * cx - (a.x0 + a.x1) / 2, k.y1 - a.y0 - d))
    if (c) return c
  }
  avisos.push("El adorno no sale: con esta letra no queda bien agarrado al número. Prueba otro adorno u otra letra.")
  return pieza
}

const patasDe = (o: OpcionesNumero, ancho: number) => {
  const pata = Math.max(10, 2.5 * o.minimo, o.tam * 0.07)
  return { pata, sep: Math.max(pata * 1.8, Math.round(ancho * 0.55)) }
}
const baseDe = (o: OpcionesNumero, ancho: number): Pieza => {
  const { pata, sep } = patasDe(o, ancho)
  return { nombre: "Base", corte: baseDosPatas(Math.max(sep + pata + 24, Math.round(ancho * 1.05)), Math.round(Math.max(50, o.tam * 0.38)), sep, pata, o.espesor, o.holgura, o), grabado: [] }
}
const conPatas = (c: P[][], o: OpcionesNumero, ancho: number, sube: number) => {
  const { pata, sep } = patasDe(o, ancho)
  return unirC([...c, ...[-1, 1].map((s) => rect((s * sep) / 2 - pata / 2, -o.espesor, (s * sep) / 2 + pata / 2, sube))])
}

function aro(f: Fuente, fn: Fuente, o: OpcionesNumero, nombre: string, avisos: string[], perdidos: Set<string>): { frente: Pieza; ancho: number } | string {
  const R = o.tam / 2, cuello = cuelloDe(o, o.tam), g = Math.max(cuello * 1.3, R * 0.085)
  // la cinta cruza el aro y sale por los lados; sin nombre es sólo un piso delgado para el número
  const hc = nombre ? R * 0.36 : g, yc = R * 0.42, sale = nombre ? R * 1.08 : R * 0.8
  const anillo = restarC([circulo(0, R, R, 128)], [circulo(0, R, R - g, 128)])
  const cinta = redondear([rect(-sale, yc, sale, yc + hc)], Math.min(5, hc * 0.2))
  const pie = rect(-R * 0.5, 0, R * 0.5, g)
  const marco = unirC([...anillo, ...cinta, pie])
  // la caja del número: su esquina de arriba no toca el aro
  const piso = yc + hc, dentro = R - g - Math.max(4, o.minimo * 1.5)
  // más alto es más angosto: se queda la caja en la que el número sale más grande
  const mejor = [0.3, 0.4, 0.5, 0.6, 0.7, 0.8].map((t) => {
    const w = dentro * Math.sqrt(1 - t * t)
    return textoEnCaja(f, visible(o.numero), { x0: -w, x1: w, y0: piso, y1: R + dentro * t })
  }).reduce((a, b) => (b.alto > a.alto ? b : a))
  const num = unirTexto(mejor.pts)
  if (!cabeTrazo(num, o.minimo)) return `Los trazos del número quedan de menos de ${Math.round(o.minimo * 10) / 10} mm, lo mínimo de tu máquina. Hazlo más grande o usa una letra más gruesa.`
  const k = caja(num), alto = k.y1 - k.y0
  let con: P[][] | null = null
  // se baja hasta que asiente en la cinta (lo que se mete no tapa el nombre: la zona del texto va abajo)
  for (const d of [0.015, 0.04, 0.07, 0.1]) {
    const c = unirC([...marco, ...moverC(num, -(k.x0 + k.x1) / 2, piso - k.y0 - d * alto)])
    if (firme(c, cuello)) { con = c; break }
  }
  // letras de punta (V): un piso más alto debajo del número
  con = con || pegar(unirC([...marco, ...moverC(num, -(k.x0 + k.x1) / 2, piso - k.y0 - 0.05 * alto)]), cuello, [0.06, 0.1, 0.16], (d) => [rect(-(k.x1 - k.x0) / 2, piso - 0.5, (k.x1 - k.x0) / 2, piso + d * alto)])
  if (!con) return "Con esta letra el número no queda en una sola pieza. Prueba otra letra."
  const sil = conAdorno(con, o, { x0: -R * 0.55, x1: R * 0.55, y1: 2 * R }, cuello, avisos, [0.14, 0.2, 0.28])
  const m = Math.max(3, o.minimo)
  const tx = nombre ? unirTexto(textoEnCaja(fn, nombre, { x0: -sale + 2 * m, x1: sale - 2 * m, y0: yc + m, y1: yc + hc - m - 0.08 * alto }).pts) : []
  const p = marcar(nombre || "Número", sil, [tx], [], o, perdidos)
  return { frente: { ...p, nombre: "Número", corte: conPatas(p.corte, o, R, g) }, ancho: R }
}

/** El nombre recortado que se pega encima. */
function nombreEncima(f: Fuente, o: OpcionesNumero, nombre: string, ancho: number): { pieza: Pieza; dx: number; dy: number } | string {
  const puente = Math.max(1.6, o.minimo), H = o.tam
  const z = { ancho: ancho * 1.3, alto: H * 0.32 }
  const u = nombreUnido(f, nombre, z, puente, Math.max(2.4, puente * 1.3, H * 0.018))
  if (!u.entero) return "El nombre sale en partes: prueba otra letra o haz el número más grande."
  if (!cabeTrazo(u.corte, o.minimo)) return `El nombre no sale: sus trazos quedan de menos de ${Math.round(o.minimo * 10) / 10} mm, lo mínimo de tu máquina. Haz el número más grande o usa una letra más gruesa.`
  const k = caja(u.corte)
  return { pieza: { nombre, corte: moverC(u.corte, -(k.x0 + k.x1) / 2, -k.y0), grabado: [] }, dx: 0, dy: H * 0.36 - (k.y1 - k.y0) / 2 + H * 0.04 }
}

/** `fn`: la letra del nombre (si no se da, la misma del número). */
export function hacerNumeroMesa(f: Fuente, o: OpcionesNumero, fn: Fuente = f): ResultadoNumero {
  const lim = TAM_NUMERO[o.modelo], numero = visible(o.numero), nombre = visible(o.nombre)
  if (!numero) return fallo("Escribe el número (15, XV, 50…).")
  if ([...numero].length > 4) return fallo("El número lleva hasta 4 cifras o letras.")
  if (!(o.tam >= lim.min && o.tam <= lim.max)) return fallo(`El tamaño va de ${lim.min} a ${lim.max} mm.`)
  if (!(o.espesor >= 0.7 && o.espesor <= 12)) return fallo("El grueso del material va de 0.7 a 12 mm.")
  if (o.modelo === "pica" && !(o.palito >= 30 && o.palito <= 250)) return fallo("Los palitos van de 30 a 250 mm.")
  if (!(o.cantidad >= 1 && o.cantidad <= MAX_CANTIDAD)) return fallo(`Salen de 1 a ${MAX_CANTIDAD} a la vez.`)
  const deNumero = revisarLetras(f, [numero]), deNombre = nombre ? revisarLetras(fn, [nombre]) : { faltan: [] as string[], error: undefined }
  if (deNumero.error || deNombre.error) return fallo((deNumero.error || deNombre.error)!)

  const faltan = [...new Set([...deNumero.faltan, ...deNombre.faltan])]
  const avisos: string[] = faltan.length ? [avisoFaltan(faltan)] : []
  const perdidos = new Set<string>()
  let frente: Pieza, base: Pieza | undefined, encima: ResultadoNumero["encima"]
  if (o.modelo === "aro") {
    const r = aro(f, fn, o, nombre, avisos, perdidos)
    if (typeof r === "string") return fallo(r)
    frente = r.frente
    base = baseDe(o, r.ancho)
    if (perdidos.size) avisos.push(`El nombre no sale: sus trazos quedan de menos de ${Math.round(o.minimo * 10) / 10} mm, lo mínimo de tu máquina. Haz el número más grande o usa una letra más gruesa.`)
  } else {
    const c = cuerpoNumero(f, o, avisos)
    if (typeof c === "string") return fallo(c)
    if (o.modelo === "pie") {
      frente = { nombre: "Número", corte: conPatas(c.corte, o, c.ancho, c.riel), grabado: [] }
      base = baseDe(o, c.ancho)
    } else {
      const w = Math.max(5, 2 * o.minimo), sep = Math.max(w * 2.5, c.ancho * 0.5)
      const palos = [-1, 1].map((s) => { const x = (s * sep) / 2; return [[x, -o.palito], [x + w / 2, -o.palito + 2 * w], [x + w / 2, c.riel], [x - w / 2, c.riel], [x - w / 2, -o.palito + 2 * w]] as P[] })
      frente = { nombre: "Número", corte: unirC([...c.corte, ...palos]), grabado: [] }
    }
    if (nombre) {
      const e = nombreEncima(fn, o, nombre, c.ancho)
      if (typeof e === "string") avisos.push(e)
      else encima = e
    }
  }
  if (o.modelo !== "pica" && o.tam / o.espesor > 90) avisos.push(`Para ${Math.round(o.tam)} mm de alto conviene material de ${Math.ceil(o.tam / 90)} mm o más grueso: así no se dobla.`)
  if (encima) avisos.push("El nombre es otra pieza: córtalo en otro color y pégalo encima del número.")
  avisos.push(o.modelo === "pica"
    ? "Clava los dos palitos en las flores. Si va en un pastel, fórralos: el MDF y la lámina sin acabado no son para alimentos."
    : `Las dos patas entran en las ranuras de la base. Si tu material no mide ${o.espesor} mm, cámbialo arriba para que entren justas.`)
  const juego = [frente, ...(encima ? [encima.pieza] : []), ...(base ? [base] : [])]
  const n = Math.round(o.cantidad)
  // todas las piezas iguales juntas: se acomodan mejor
  const piezas = juego.flatMap((p) => Array.from({ length: n }, (_, i) => (n > 1 ? { ...p, nombre: `${p.nombre} ${i + 1}` } : p)))
  return { ...acomodar(piezas, avisos, Math.max(600, o.tam * 5)), frente, base, encima }
}

/** Uno armado, visto de frente. */
export function vistaNumeroMesa(r: ResultadoNumero, o: OpcionesNumero): VistaCalendario | null {
  if (!r.frente) return null
  const b = r.base && caja(r.base.corte)
  const todas = [...r.frente.corte, ...(r.encima ? moverC(r.encima.pieza.corte, r.encima.dx, r.encima.dy) : []), ...(b ? [rect(b.x0, -o.espesor, b.x1, 0)] : [])]
  const k = caja(todas), aire = 8
  const mueve = (c: P[][]) => moverC(c, aire - k.x0, aire - k.y0)
  const figuras: VistaCalendario["figuras"] = [{ tono: "frente", pts: mueve(r.frente.corte) }]
  if (r.frente.grabado.length) figuras.push({ tono: "tinta", pts: mueve(r.frente.grabado) })
  if (r.encima) figuras.push({ tono: "madera", pts: mueve(moverC(r.encima.pieza.corte, r.encima.dx, r.encima.dy)) })
  if (b) figuras.push({ tono: "madera", pts: mueve([rect(b.x0, -o.espesor, b.x1, 0)]) })
  return { ancho: k.x1 - k.x0 + 2 * aire, alto: k.y1 - k.y0 + 2 * aire, figuras }
}
