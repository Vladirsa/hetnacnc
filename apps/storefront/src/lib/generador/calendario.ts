// Calendario perpetuo (2D Studio › Mesa y casa). Tres modelos que sirven todos los años:
//   cubos   — dos cubos de números y tres barras de meses en un soporte (escritorio)
//   ventana — el mes completo: una regla con los días corre detrás de una ventana de 7 columnas
//   fichas  — placas que cuelgan de tornillos; con los números calados sirve en plasma y en 3D
// Pura (sin DOM). Todas las piezas se dibujan vistas por su cara de afuera.
import { avisoFaltan, revisarLetras, textoEnCaja, visible } from "./adornosApellido"
import { exteriorConAlivios, mortaja } from "./ensamble"
import { type ResultadoFiesta, fallo } from "./fiestas"
import { type P, dibujo } from "./geo2d"
import type { Fuente } from "./letreros"
import { area, caja, circulo, desplazarC, moverC, rect, restarC, unirC, unirTexto } from "./poligonos"
import type { Trazo } from "./vectores"

export type ModeloCalendario = "cubos" | "ventana" | "fichas"
export type OpcionesCalendario = {
  modelo: ModeloCalendario
  /** cubos: lado del cubo; ventana: casilla de cada día; fichas: ancho de la ficha de número */
  tam: number
  espesor: number
  nombre: string
  idioma: "es" | "en"
  /** ventana: primer día de la semana */
  inicio: "lunes" | "domingo"
  /** fichas: con fichas de lunes a domingo */
  semana: boolean
  /** fichas: números cortados de lado a lado (con puentes) en vez de grabados */
  calado: boolean
  /** holgura por lado en ranuras */
  holgura: number
  /** hueco o puente más angosto que hace la máquina */
  minimo: number
  /** diámetro de la fresa (0 en láser): alivia las esquinas de adentro */
  fresa: number
}
export const CALENDARIO_INICIO: OpcionesCalendario = {
  modelo: "cubos", tam: 50, espesor: 3, nombre: "Familia Rivera", idioma: "es", inicio: "lunes", semana: true, calado: false, holgura: 0.1, minimo: 1.5, fresa: 0,
}
export const TAM_CALENDARIO: Record<ModeloCalendario, { inicio: number; min: number; max: number }> = {
  cubos: { inicio: 50, min: 40, max: 120 },
  ventana: { inicio: 16, min: 12, max: 40 },
  fichas: { inicio: 70, min: 50, max: 200 },
}

export const MESES = {
  es: ["ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SEP", "OCT", "NOV", "DIC"],
  en: ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"],
}
// de lunes a domingo
const DIAS = { es: ["LUN", "MAR", "MIÉ", "JUE", "VIE", "SÁB", "DOM"], en: ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"] }
const LETRA_DIA = { es: ["L", "M", "M", "J", "V", "S", "D"], en: ["M", "T", "W", "T", "F", "S", "S"] }

type Pieza = ResultadoFiesta["piezas"][number]
type Zona = { x0: number; x1: number; y0: number; y1: number }

const redondear = (c: P[][], r: number) => desplazarC(desplazarC(c, -r), r)
const areaDe = (c: P[][]) => c.reduce((s, p) => s + area(p), 0)

// ───────────────────────── Textos ─────────────────────────
type Medida = { pts: P[][]; ancho: number; alto: number }
const medidas = new WeakMap<Fuente, Map<string, Medida>>()
/** El texto a tamaño fijo, centrado en el origen. Se guarda por letra: los días y los meses se piden muchas veces. */
function medir(f: Fuente, t: string): Medida {
  let m = medidas.get(f)
  if (!m) medidas.set(f, (m = new Map()))
  const ya = m.get(t)
  if (ya) return ya
  const caben = textoEnCaja(f, t, { x0: -50, x1: 50, y0: -50, y1: 50 })
  const e = caben.alto ? 100 / caben.alto : 0 // de vuelta a un tamaño de letra fijo, para poder comparar textos
  const pts = unirTexto(caben.pts).map((p) => p.map(([x, y]) => [x * e, y * e] as P))
  const c = pts.length ? caja(pts) : { x0: 0, x1: 0, y0: 0, y1: 0 }
  const r = { pts, ancho: c.x1 - c.x0, alto: c.y1 - c.y0 }
  if (m.size > 200) m.clear() // el nombre cambia con cada tecla
  m.set(t, r)
  return r
}
/** El texto centrado en su zona; con `grupo`, del mismo tamaño que sus compañeros (si no, JUN sale distinto que MAR). */
function texto(f: Fuente, t: string, z: Zona, grupo: string[] = []): P[][] {
  const propio = medir(f, t)
  if (!propio.pts.length) return []
  const w = z.x1 - z.x0, h = z.y1 - z.y0
  const cabe = (g: string) => { const m = medir(f, g); return m.pts.length ? Math.min(w / m.ancho, h / m.alto) : Infinity }
  const k = Math.min(cabe(t), ...grupo.map(cabe))
  const cx = (z.x0 + z.x1) / 2, cy = (z.y0 + z.y1) / 2
  return propio.pts.map((p) => p.map(([x, y]) => [cx + x * k, cy + y * k] as P))
}

/** Corta el texto con una franja vertical por el centro de cada hueco (0, 4, 6, 8, A, D…) para que no se caiga; con `soloArriba`, un puente por hueco (en letra chica, dos la vuelven ilegible). */
export function conPuentes(tx: P[][], ancho: number, soloArriba = false): P[][] {
  const fuera = tx.filter((p) => area(p) > 0).map((p) => caja([p]))
  const franjas: P[][] = []
  for (const h of tx.filter((p) => area(p) < 0)) {
    const k = caja([h])
    const x = (k.x0 + k.x1) / 2
    const g = fuera.find((c) => c.x0 <= k.x0 && c.x1 >= k.x1 && c.y0 <= k.y0 && c.y1 >= k.y1)
    if (g) franjas.push(rect(x - ancho / 2, soloArriba ? (k.y0 + k.y1) / 2 : g.y0 - 1, x + ancho / 2, g.y1 + 1))
  }
  return restarC(tx, franjas)
}
/** ¿Los trazos del texto son más gruesos que el mínimo de la máquina? */
export function cabeTrazo(tx: P[][], minimo: number): boolean {
  const a = areaDe(tx)
  return a > 0 && areaDe(redondear(tx, minimo / 2)) / a > 0.85
}

// ───────────────────────── Caja de seis caras ─────────────────────────
const dedosDe = (largo: number, e: number) => {
  const n = Math.floor(largo / Math.max(10, 3 * e))
  const impar = n % 2 ? n : n - 1
  return impar >= 3 ? impar : largo / 3 >= Math.max(3.5, e) ? 3 : 1
}
/**
 * Una cara de U×V con dedos. `enU`/`enV`: qué casillas de la orilla son suyas a lo largo de u y de v
 * (0 = pares, 1 = nones); `esquinas`: si se queda con las esquinas. `h` angosta cada dedo por lado.
 */
function cara(U: number, V: number, e: number, enU: 0 | 1, enV: 0 | 1, esquinas: boolean, h: number): P[] {
  const m = e * 0.5 // se encima con el centro para que la unión sea limpia
  const p: P[][] = [rect(e, e, U - e, V - e)]
  const orilla = (L: number, par: 0 | 1, poner: (a: number, b: number, lejos: boolean) => P[]) => {
    const n = dedosDe(L - 2 * e, e), w = (L - 2 * e) / n
    for (let i = par; i < n; i += 2) {
      const a = e + i * w, b = a + w
      // del lado de la esquina propia no hay holgura; contra otra pieza, sí
      const a1 = i === 0 && esquinas ? 0 : i === 0 ? a : a + h
      const b1 = i === n - 1 && esquinas ? L : i === n - 1 ? b : b - h
      p.push(poner(a1, b1, false), poner(a1, b1, true))
    }
  }
  orilla(U, enU, (a, b, lejos) => (lejos ? rect(a, V - e - m, b, V) : rect(a, 0, b, e + m)))
  orilla(V, enV, (a, b, lejos) => (lejos ? rect(U - e - m, a, U, b) : rect(0, a, e + m, b)))
  return unirC(p)[0]
}
/** Las seis caras de una caja X×Y×Z cerrada: [z, z, y, y, x, x]. Las z se quedan con las esquinas. */
export function carasCaja(X: number, Y: number, Z: number, e: number, h = 0): P[][] {
  const z = cara(X, Y, e, 0, 0, true, h), y = cara(X, Z, e, 1, 1, false, h), x = cara(Y, Z, e, 1, 0, false, h)
  return [z, z, y, y, x, x]
}

// ───────────────────────── Cubos ─────────────────────────
export const CUBO_A = ["0", "1", "2", "3", "4", "5"]
export const CUBO_B = ["0", "1", "2", "6", "7", "8"] // el 6 de cabeza es el 9
const trae = (cubo: string[], d: string) => cubo.includes(d === "9" ? "6" : d)
/** Con qué cubo se pone cada cifra del día (1–31): [decenas, unidades]. */
export function cubosDelDia(dia: number): ["A" | "B", "A" | "B"] | null {
  const [d, u] = String(dia).padStart(2, "0")
  if (trae(CUBO_A, d) && trae(CUBO_B, u)) return ["A", "B"]
  if (trae(CUBO_B, d) && trae(CUBO_A, u)) return ["B", "A"]
  return null
}
const medidasCubos = (o: OpcionesCalendario) => {
  const T = o.tam, e = o.espesor
  const B = Math.floor((T / 3 - 0.3) * 10) / 10 // tres barras de fondo caben debajo de los cubos
  const W = 2 * T + 1.5, D = T + 0.5
  return { T, e, B, W, D, Wb: W + 2 * e + 16, Db: D + e + 16, alto: B + T + (visible(o.nombre) ? 22 : -T * 0.4) }
}

function cubos(f: Fuente, o: OpcionesCalendario): { piezas: Pieza[]; avisos: string[] } | string {
  const { T, e, B, W, D, Wb, Db, alto } = medidasCubos(o)
  if (B < 2 * e + 6) return `Con material de ${e} mm el cubo debe medir ${Math.ceil(3 * (2 * e + 6.3))} mm o más: agrándalo o usa material más delgado.`
  const h = o.fresa ? 0.1 : 0 // en láser el ancho del corte ya deja el juego
  const alivio = (p: P[]) => (o.fresa ? exteriorConAlivios(p, o.fresa / 2) : p)
  const piezas: Pieza[] = []
  const z = T * 0.19
  const cubo = carasCaja(T, T, T, e, h).map(alivio)
  for (const [n, cifras] of [["1", CUBO_A], ["2", CUBO_B]] as const)
    cifras.forEach((c, i) => piezas.push({ nombre: `Cubo ${n}: ${c}`, corte: [cubo[i]], grabado: texto(f, c, { x0: z, x1: T - z, y0: z, y1: T - z }, cifras) }))
  const L = 2 * T
  const barra = carasCaja(L, B, B, e, h).map(alivio)
  const mz = Math.max(e + 0.8, B * 0.2)
  for (let b = 0; b < 3; b++)
    barra.forEach((c, i) => {
      const mes = i < 4 ? MESES[o.idioma][b + i * 3] : ""
      piezas.push({ nombre: mes ? `Barra ${b + 1}: ${mes}` : `Barra ${b + 1}: tapa`, corte: [c], grabado: mes ? texto(f, mes, { x0: L * 0.1, x1: L * 0.9, y0: mz, y1: B - mz }, MESES[o.idioma]) : [] })
    })
  // soporte: base con ranuras, respaldo y dos costados
  const panel = (w: number, alto: number): P[][] => {
    const tab = w * 0.5
    const p = unirC([...redondear([rect(0, 0, w, alto)], 4), rect(0, 0, w, alto / 2), rect((w - tab) / 2, -e, (w + tab) / 2, 1)])
    return p.map(alivio)
  }
  const nombre = visible(o.nombre)
  const respaldo = panel(W + 2 * e, alto)
  piezas.push({ nombre: "Respaldo", corte: respaldo, grabado: nombre ? texto(f, nombre, { x0: 10, x1: W + 2 * e - 10, y0: alto - 17, y1: alto - 6 }) : [] })
  const lado = panel(D, B + T * 0.45)
  piezas.push({ nombre: "Costado 1", corte: lado, grabado: [] }, { nombre: "Costado 2", corte: lado, grabado: [] })
  const H = o.holgura
  const ranura = (x0: number, y0: number, x1: number, y1: number) => mortaja(x0 - H, y0 - H, x1 + H, y1 + H, o.fresa / 2, o.fresa ? "hueso" : "ninguno")
  const y0 = 8 + D * 0.25
  piezas.push({
    nombre: "Base",
    corte: restarC(redondear([rect(0, 0, Wb, Db)], 5), [
      ranura(8, y0, 8 + e, y0 + D * 0.5),
      ranura(Wb - 8 - e, y0, Wb - 8, y0 + D * 0.5),
      ranura(8 + (W + 2 * e) * 0.25, 8 + D, 8 + (W + 2 * e) * 0.75, 8 + D + e),
    ]),
    grabado: [],
  })
  return {
    piezas,
    avisos: [
      "Pega cada cubo con sus seis caras y cada barra con sus cuatro meses y sus dos tapas. En el soporte van las tres barras abajo, con el mes actual al frente, y los dos cubos encima.",
      `Con los dos cubos salen todos los días, del 01 al 31: el 6 de cabeza es el 9. Mide tu material: si no es de ${e} mm, cámbialo arriba para que las uniones queden justas.`,
    ],
  }
}

// ───────────────────────── Ventana ─────────────────────────
const MARGEN = 12, PESTANA = 5, CLAVIJA = 5
/** Día que va en la casilla de la regla: 13 columnas por 6 renglones (0 si queda vacía). */
export const diaEnRegla = (renglon: number, columna: number) => {
  const d = renglon * 7 + columna - 5
  return d >= 1 && d <= 31 ? d : 0
}
/** Cuántas columnas se recorre la regla: la primera que se ve en la ventana para que el 1 caiga en su día. */
export const columnaVisible = (diaSemanaDel1: number) => 6 - diaSemanaDel1

const medidasVentana = (o: OpcionesCalendario) => {
  const c = o.tam, e = o.espesor
  const W = 7 * c + 2 * MARGEN
  const renglonMes = e + 14
  const yV = 8 + 2 * renglonMes + 4 // abajo de la ventana
  const yS = yV + 6 * c // arriba de la ventana
  const cab = Math.max(9, c * 0.75)
  return { c, e, W, renglonMes, yV, yS, cab, H: yS + cab + 20 }
}
const huecoMes = (m: ReturnType<typeof medidasVentana>, mes: number) => {
  const paso = (m.W - 16) / 6
  return { x: 8 + paso * ((mes % 6) + 0.5), y: 8 + m.renglonMes * (mes < 6 ? 1 : 0) + m.e / 2 + 1, paso }
}
function frenteVentana(f: Fuente, o: OpcionesCalendario): Pieza {
  const m = medidasVentana(o), H = o.holgura
  const grabado: P[][] = []
  const huecos: P[][] = [rect(MARGEN, m.yV, MARGEN + 7 * m.c, m.yS), circulo(9, m.H - 9, 2.5), circulo(m.W - 9, m.H - 9, 2.5)]
  const letras = o.inicio === "lunes" ? LETRA_DIA[o.idioma] : [LETRA_DIA[o.idioma][6], ...LETRA_DIA[o.idioma].slice(0, 6)]
  letras.forEach((l, i) => grabado.push(...texto(f, l, { x0: MARGEN + (i + 0.2) * m.c, x1: MARGEN + (i + 0.8) * m.c, y0: m.yS + 3, y1: m.yS + m.cab - 1 }, letras)))
  MESES[o.idioma].forEach((mes, i) => {
    const k = huecoMes(m, i)
    huecos.push(mortaja(k.x - CLAVIJA / 2 - H, k.y - m.e / 2 - H, k.x + CLAVIJA / 2 + H, k.y + m.e / 2 + H, o.fresa / 2, o.fresa ? "hueso" : "ninguno"))
    grabado.push(...texto(f, mes, { x0: k.x - k.paso * 0.42, x1: k.x + k.paso * 0.42, y0: k.y + m.e / 2 + 3, y1: k.y + m.e / 2 + 9 }, MESES[o.idioma]))
  })
  const nombre = visible(o.nombre)
  if (nombre) grabado.push(...texto(f, nombre, { x0: 18, x1: m.W - 18, y0: m.H - 14.5, y1: m.H - 4.5 }))
  return { nombre: "Frente", corte: restarC(redondear([rect(0, 0, m.W, m.H)], 5), huecos), grabado }
}
function reglaVentana(f: Fuente, o: OpcionesCalendario): Pieza {
  const { c } = medidasVentana(o)
  const grabado: P[][] = []
  for (let r = 0; r < 6; r++) for (let k = 0; k < 13; k++) {
    const d = diaEnRegla(r, k)
    const y = PESTANA + (5 - r) * c
    if (d) grabado.push(...texto(f, String(d), { x0: MARGEN + (k + 0.16) * c, x1: MARGEN + (k + 0.84) * c, y0: y + c * 0.25, y1: y + c * 0.75 }, ["20", "28", "30"]))
  }
  return { nombre: "Regla de días", corte: redondear([rect(0, 0, 13 * c + 2 * MARGEN, 6 * c + 2 * PESTANA)], 4), grabado }
}
const clavija = (e: number): P[][] => unirC([...redondear([rect(-6, 0, 6, 8)], 2), rect(-CLAVIJA / 2, -e, CLAVIJA / 2, 2)])

function ventana(f: Fuente, o: OpcionesCalendario): { piezas: Pieza[]; avisos: string[] } {
  const m = medidasVentana(o)
  const fondo = redondear([rect(0, 0, m.W, m.H)], 5)
  const colgar = [circulo(9, m.H - 9, 2.5), circulo(m.W - 9, m.H - 9, 2.5)]
  // los rieles son el fondo sin la franja por donde corre la regla (medio milímetro de juego arriba y abajo)
  const y0 = m.yV - PESTANA - 0.5, y1 = m.yS + PESTANA + 0.5
  const riel = (franja: P[]) => restarC(fondo, [franja, ...colgar])
  const piezas: Pieza[] = [
    frenteVentana(f, o),
    reglaVentana(f, o),
    { nombre: "Fondo", corte: restarC(fondo, colgar), grabado: [] },
    { nombre: "Riel de abajo", corte: riel(rect(-1, y0, m.W + 1, m.H + 1)), grabado: [] },
    { nombre: "Riel de arriba", corte: riel(rect(-1, -1, m.W + 1, y1)), grabado: [] },
    { nombre: "Clavija del mes", corte: clavija(o.espesor), grabado: [] },
    { nombre: "Clavija de repuesto", corte: clavija(o.espesor), grabado: [] },
  ]
  return {
    piezas,
    avisos: [
      "Pega los dos rieles al fondo y el frente encima, sin pegamento en la franja de en medio: por ahí corre la regla de días. Lija un poco la regla para que corra suave.",
      "Cada mes, recorre la regla hasta que el 1 quede debajo de su día de la semana y pasa la clavija al mes. La regla trae hasta el 31: en los meses cortos no cuentes los que sobran.",
    ],
  }
}

// ───────────────────────── Fichas ─────────────────────────
const SEP = 6, ORILLA = 12
const medidasFichas = (o: OpcionesCalendario) => {
  const w = o.tam, e = o.espesor
  const grueso = e > 3.5
  const d = grueso ? 8.5 : 5.5 // barreno para tornillo M8 o M5
  const alto = Math.round(w * 1.25 + 12), largo = 2 * w + SEP, bajo = Math.round(w * 0.42 + 14)
  const nombre = visible(o.nombre) ? Math.round(Math.max(20, w * 0.3)) : 0
  const W = largo + 2 * ORILLA
  const yMes = ORILLA, yNum = yMes + bajo + SEP, ySem = yNum + alto + SEP
  const tope = (o.semana ? ySem + bajo : yNum + alto) + ORILLA
  return { w, e, d, tornillo: grueso ? "M8" : "M5", alto, largo, bajo, W, yMes, yNum, ySem, H: tope + nombre + 6, tope }
}
type MF = ReturnType<typeof medidasFichas>
const yBarreno = (m: MF, alto: number) => alto - 5 - m.d / 2

const CIFRAS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"]
function ficha(f: Fuente, o: OpcionesCalendario, m: MF, t: string, w: number, h: number): Pieza {
  const sil = restarC(redondear([rect(0, 0, w, h)], 5), [circulo(w / 2, yBarreno(m, h), m.d / 2, 48)])
  const mg = Math.max(6, o.minimo * 1.5)
  const tx = texto(f, t, { x0: mg, x1: w - mg, y0: mg, y1: yBarreno(m, h) - m.d / 2 - Math.max(3, o.minimo) }, /\d/.test(t) ? CIFRAS : [...MESES[o.idioma], ...(o.semana ? DIAS[o.idioma] : [])])
  return o.calado ? { nombre: t, corte: restarC(sil, conPuentes(tx, Math.max(1.5, o.minimo))), grabado: [] } : { nombre: t, corte: sil, grabado: tx }
}
const barrenosTabla = (m: MF, o: OpcionesCalendario): P[] => [
  [m.W / 2, m.yMes + yBarreno(m, m.bajo)],
  [ORILLA + m.w / 2, m.yNum + yBarreno(m, m.alto)],
  [ORILLA + m.w * 1.5 + SEP, m.yNum + yBarreno(m, m.alto)],
  ...(o.semana ? [[m.W / 2, m.ySem + yBarreno(m, m.bajo)] as P] : []),
]
function tablaFichas(f: Fuente, o: OpcionesCalendario, avisos: string[]): Pieza {
  const m = medidasFichas(o)
  let corte = restarC(redondear([rect(0, 0, m.W, m.H)], 8), [
    ...barrenosTabla(m, o).map(([x, y]) => circulo(x, y, m.d / 2, 48)),
    circulo(10, m.H - 10, 2.75), circulo(m.W - 10, m.H - 10, 2.75),
  ])
  let grabado: P[][] = []
  const nombre = visible(o.nombre)
  if (nombre) {
    const tx = texto(f, nombre, { x0: 20, x1: m.W - 20, y0: m.tope - 2, y1: m.H - 7 })
    if (!o.calado) grabado = tx
    else if (cabeTrazo(tx, o.minimo)) corte = restarC(corte, conPuentes(tx, Math.max(1.5, o.minimo)))
    else avisos.push("El nombre no sale: sus trazos quedan más delgados de lo que corta tu máquina. Haz el calendario más grande, acorta el nombre o usa una letra más gruesa.")
  }
  return { nombre: "Tabla", corte, grabado }
}
function fichas(f: Fuente, o: OpcionesCalendario): { piezas: Pieza[]; avisos: string[] } {
  const m = medidasFichas(o)
  const avisos: string[] = []
  const piezas: Pieza[] = [
    tablaFichas(f, o, avisos),
    ...["0", "1", "2", "3"].map((t) => ficha(f, o, m, t, m.w, m.alto)),
    ...CIFRAS.map((t) => ficha(f, o, m, t, m.w, m.alto)),
    ...MESES[o.idioma].map((t) => ficha(f, o, m, t, m.largo, m.bajo)),
    ...(o.semana ? DIAS[o.idioma].map((t) => ficha(f, o, m, t, m.largo, m.bajo)) : []),
  ]
  // el montón más alto es el de los meses: 12 fichas, la tabla, la tuerca y un poco de juego
  const largo = Math.ceil((13 * o.espesor + 10) / 5) * 5
  avisos.push(`Pon ${o.semana ? 4 : 3} tornillos ${m.tornillo} de ${largo} mm con tuerca en la tabla y cuelga las fichas: la de hoy va al frente y las demás se guardan detrás, en el mismo tornillo.`)
  if (o.calado) avisos.push("Los números van cortados de lado a lado, con un puente en 0, 4, 6, 8 y 9 para que no se caiga el centro.")
  return { piezas, avisos }
}

// ───────────────────────── Entrada ─────────────────────────
/** Piezas en renglones de hasta `ancho` mm; cada renglón mide lo que su pieza más alta. */
export function acomodar(piezas: Pieza[], avisos: string[], ancho = 600, sep = 6): ResultadoFiesta {
  const filas: { p: Pieza; k: ReturnType<typeof caja> }[][] = [[]]
  let x = 0
  for (const p of piezas) {
    const k = caja(p.corte), w = k.x1 - k.x0
    if (x > 0 && x + w > ancho) { filas.push([]); x = 0 }
    filas[filas.length - 1].push({ p, k })
    x += w + sep
  }
  const altos = filas.map((f) => Math.max(...f.map(({ k }) => k.y1 - k.y0)))
  const alto = altos.reduce((s, a) => s + a, 0) + sep * (filas.length - 1)
  const trazos: Trazo[] = [], listas: Pieza[] = []
  let y = alto, total = 0
  filas.forEach((f, i) => {
    y -= altos[i]
    let cx = 0
    for (const { p, k } of f) {
      const q = { nombre: p.nombre, corte: moverC(p.corte, cx - k.x0, y - k.y0), grabado: moverC(p.grabado, cx - k.x0, y - k.y0) }
      listas.push(q)
      for (const pts of q.corte) trazos.push({ pts, cerrado: true, capa: "corte" })
      for (const pts of q.grabado) trazos.push({ pts, cerrado: true, capa: "grabado" })
      cx += k.x1 - k.x0 + sep
    }
    total = Math.max(total, cx - sep)
    y -= sep
  })
  return { piezas: listas, dibujo: dibujo(trazos), ancho: total, alto, avisos, errores: [] }
}

function revisar(f: Fuente, o: OpcionesCalendario): { error?: string; faltan: string[] } {
  const t = TAM_CALENDARIO[o.modelo]
  if (!(o.tam >= t.min && o.tam <= t.max)) return { error: `El tamaño va de ${t.min} a ${t.max} mm.`, faltan: [] }
  if (!(o.espesor >= 0.7 && o.espesor <= 12)) return { error: "El grueso del material va de 0.7 a 12 mm.", faltan: [] }
  return visible(o.nombre) ? revisarLetras(f, [visible(o.nombre)]) : { faltan: [] }
}

export function hacerCalendario(f: Fuente, o: OpcionesCalendario): ResultadoFiesta {
  const rev = revisar(f, o)
  if (rev.error) return fallo(rev.error)
  const r = o.modelo === "cubos" ? cubos(f, o) : o.modelo === "ventana" ? ventana(f, o) : fichas(f, o)
  if (typeof r === "string") return fallo(r)
  const avisos = [...r.avisos]
  if (rev.faltan.length) avisos.push(avisoFaltan(rev.faltan))
  // lo más chico de cada modelo contra lo que hace la máquina: punta en V en router, 0.3 mm en láser
  const punta = o.fresa ? 1 : 0.3
  const chicas = o.modelo === "cubos" ? r.piezas.find((p) => p.nombre.startsWith("Barra"))!.grabado : o.modelo === "ventana" ? texto(f, "20", { x0: 0, x1: o.tam * 0.68, y0: 0, y1: o.tam * 0.5 }, ["28", "30"]) : []
  if (chicas.length && !cabeTrazo(chicas, punta)) avisos.push(`Las letras chicas tienen trazos de menos de ${punta} mm: agranda el calendario o grábalas con una punta más fina.`)
  if (o.modelo === "fichas" && o.calado) {
    const m = medidasFichas(o)
    if (!cabeTrazo(ficha(f, { ...o, calado: false }, m, MESES[o.idioma][2], m.largo, m.bajo).grabado, o.minimo)) avisos.push(`Los meses tienen trazos de menos de ${Math.round(o.minimo * 10) / 10} mm, el mínimo de tu máquina: agranda las fichas o usa una letra más gruesa.`)
  }
  return acomodar(r.piezas, avisos)
}

// ───────────────────────── Vista armada ─────────────────────────
export type FiguraVista = { pts: P[][]; tono: "fondo" | "madera" | "frente" | "tinta" | "metal" | "tela" | "rosa" | "petalo" }
export type VistaCalendario = { ancho: number; alto: number; figuras: FiguraVista[] }

/** El calendario ya armado y visto de frente, puesto en una fecha. */
export function vistaCalendario(f: Fuente, o: OpcionesCalendario, fecha: { anio: number; mes: number; dia: number }): VistaCalendario | null {
  if (revisar(f, o).error) return null
  const { mes, dia } = fecha
  const figuras: FiguraVista[] = []
  const pon = (tono: FiguraVista["tono"], pts: P[][], dx = 0, dy = 0) => pts.length && figuras.push({ tono, pts: moverC(pts, dx, dy) })
  const semanaDe = (d: number) => (new Date(Date.UTC(fecha.anio, mes, d)).getUTCDay() + 6) % 7 // 0 = lunes
  const cifras = String(dia).padStart(2, "0")

  if (o.modelo === "cubos") {
    const { T, e, B, W, Wb, alto } = medidasCubos(o)
    if (B < 2 * e + 6) return null
    const piezas = cubos(f, o)
    if (typeof piezas === "string") return null
    const respaldo = piezas.piezas.find((p) => p.nombre === "Respaldo")!
    pon("madera", respaldo.corte, 8, e)
    pon("tinta", respaldo.grabado, 8, e)
    pon("madera", [rect(0, 0, Wb, e)])
    const x = 8 + e + (W - 2 * T) / 2
    const mz = Math.max(e + 0.8, B * 0.2)
    pon("frente", [rect(x, e, x + 2 * T, e + B)])
    pon("tinta", texto(f, MESES[o.idioma][mes], { x0: x + T * 0.2, x1: x + T * 1.8, y0: e + mz, y1: e + B - mz }, MESES[o.idioma]))
    const z = T * 0.19
    Array.from(cifras).forEach((c, i) => {
      const cx = x + i * T, cy = e + B
      pon("frente", [rect(cx + 0.3, cy + 0.3, cx + T - 0.3, cy + T - 0.3)])
      const t6 = texto(f, c === "9" ? "6" : c, { x0: cx + z, x1: cx + T - z, y0: cy + z, y1: cy + T - z }, CUBO_A.includes(c) ? CUBO_A : CUBO_B)
      // el 9 es el 6 girado media vuelta, como en el cubo de verdad
      pon("tinta", c === "9" ? t6.map((p) => p.map(([a, b]) => [2 * cx + T - a, 2 * cy + T - b] as P)) : t6)
    })
    for (const lx of [8, 8 + e + W]) pon("madera", [rect(lx, e, lx + e, e + B + T * 0.45)])
    return { ancho: Wb, alto: e + alto, figuras }
  }
  if (o.modelo === "ventana") {
    const m = medidasVentana(o)
    const del1 = o.inicio === "lunes" ? semanaDe(1) : (semanaDe(1) + 1) % 7
    const s = columnaVisible(del1)
    const regla = reglaVentana(f, o), frente = frenteVentana(f, o)
    const sobra = 6 * m.c
    const x = sobra - s * m.c, y = m.yV - PESTANA
    pon("fondo", regla.corte, x, y)
    pon("tinta", regla.grabado, x, y)
    pon("frente", frente.corte, sobra)
    pon("tinta", frente.grabado, sobra)
    const k = huecoMes(m, mes)
    pon("metal", [rect(sobra + k.x - 6, k.y - m.e / 2 - 0.5, sobra + k.x + 6, k.y + m.e / 2 + 0.5)])
    return { ancho: m.W + 2 * sobra, alto: m.H, figuras }
  }
  const m = medidasFichas(o)
  const tabla = tablaFichas(f, o, [])
  pon("madera", tabla.corte)
  pon("tinta", tabla.grabado)
  const cuelga = (t: string, w: number, h: number, x: number, y: number) => {
    const p = ficha(f, o, m, t, w, h)
    if (o.calado) pon("tinta", redondear([rect(0, 0, w, h)], 5), x, y)
    pon("frente", p.corte, x, y)
    pon("tinta", p.grabado, x, y)
    pon("metal", [circulo(x + w / 2, y + yBarreno(m, h), m.d * 0.8, 32)])
  }
  cuelga(MESES[o.idioma][mes], m.largo, m.bajo, ORILLA, m.yMes)
  cuelga(cifras[0], m.w, m.alto, ORILLA, m.yNum)
  cuelga(cifras[1], m.w, m.alto, ORILLA + m.w + SEP, m.yNum)
  if (o.semana) cuelga(DIAS[o.idioma][semanaDe(dia)], m.largo, m.bajo, ORILLA, m.ySem)
  return { ancho: m.W, alto: m.H, figuras }
}
