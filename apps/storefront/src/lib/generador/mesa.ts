// Mesa y regalos (2D Studio): posavasos con nombre, cruz con nombre y base, laberinto y soporte
// de celular. Cuatro piezas que se venden todo el año (bodas, XV años, Día de Muertos, Día del
// Niño, regalos de oficina). Pura (sin DOM).
import type { P } from "./geo2d"
import type { Fuente } from "./letreros"
import { avisoFaltan, revisarLetras, separarSinLetras, textoEnCaja, visible } from "./adornosApellido"
import { type ResultadoFiesta, armar, fallo } from "./fiestas"
import { caja, circulo, corazon, desplazarC, girar, rect, restarC, unirC } from "./poligonos"

type Pieza = ResultadoFiesta["piezas"][number]

const redondear = (c: P[][], r: number) => desplazarC(desplazarC(c, -r), r)

/** Una diagonal que se escribe en vez de partir el renglón (la de una fecha: 14∕02∕2015). Se dibuja con la diagonal común de la letra. */
export const DIAGONAL = "\u2215"
export const conDiagonales = (t: string) => t.replaceAll(DIAGONAL, "/")

/** Un renglón o dos (separados por "/"): el de arriba 55 % y el de abajo 45 % de la zona. */
export function renglones(fuente: Fuente, texto: string, z: { x0: number; x1: number; y0: number; y1: number }): { pts: P[][]; alto: number } {
  const partes = texto.split("/").map(visible).filter(Boolean).slice(0, 2).map(conDiagonales)
  if (partes.length < 2) return textoEnCaja(fuente, partes[0] || "", z)
  const H = z.y1 - z.y0
  const arriba = textoEnCaja(fuente, partes[0], { ...z, y0: z.y1 - H * 0.52 })
  const abajo = textoEnCaja(fuente, partes[1], { ...z, y1: z.y0 + H * 0.42 })
  return { pts: [...arriba.pts, ...abajo.pts], alto: Math.min(arriba.alto, abajo.alto) }
}

// ───────────────────────── Posavasos ─────────────────────────
export type FormaPosavasos = "redonda" | "cuadrada" | "hexagonal" | "corazon"
export const FORMAS_POSAVASOS: { id: FormaPosavasos; nombre: string }[] = [
  { id: "redonda", nombre: "Redonda" },
  { id: "cuadrada", nombre: "Cuadrada" },
  { id: "hexagonal", nombre: "Hexagonal" },
  { id: "corazon", nombre: "Corazón" },
]
export type OpcionesPosavasos = { nombres: string[]; forma: FormaPosavasos; tam: number; borde: boolean }
export const POSAVASOS_INICIO: OpcionesPosavasos = { nombres: ["Los Rivera", "Ana y Luis"], forma: "redonda", tam: 100, borde: true }
export const MAX_POSAVASOS = 24

function siluetaPosavasos(forma: FormaPosavasos, tam: number): P[][] {
  const r = tam / 2
  if (forma === "redonda") return [circulo(0, 0, r, 96)]
  if (forma === "cuadrada") return redondear([rect(-r, -r, r, r)], 6)
  if (forma === "hexagonal") {
    // `tam` es la distancia entre dos lados paralelos
    const R = r / Math.cos(Math.PI / 6)
    return redondear([Array.from({ length: 6 }, (_, i) => [R * Math.cos(Math.PI / 6 + (i * Math.PI) / 3 + Math.PI / 6), R * Math.sin(Math.PI / 6 + (i * Math.PI) / 3 + Math.PI / 6)] as P)], 3)
  }
  return [corazon(0, 0, tam)]
}

export function hacerPosavasos(fuente: Fuente, o: OpcionesPosavasos): ResultadoFiesta {
  if (!(o.tam >= 70 && o.tam <= 140)) return fallo("El tamaño va de 70 a 140 mm.")
  const todos = o.nombres.map(visible).filter(Boolean)
  if (!todos.length) return fallo("Escribe al menos un nombre.")
  const sep = separarSinLetras(fuente, todos)
  const nombres = sep.lista.slice(0, MAX_POSAVASOS)
  if (!nombres.length) return fallo(revisarLetras(fuente, [todos[0]]).error || "Escribe al menos un nombre.")
  const avisos: string[] = []
  if (sep.aviso) avisos.push(sep.aviso)
  if (sep.lista.length > MAX_POSAVASOS) avisos.push(`Sólo se usan los primeros ${MAX_POSAVASOS} nombres.`)
  const letras = revisarLetras(fuente, nombres.flatMap((n) => n.split("/")))
  const sil = siluetaPosavasos(o.forma, o.tam)
  const t = o.tam
  const zona = o.forma === "corazon" ? { x0: -t * 0.27, x1: t * 0.27, y0: -t * 0.14, y1: t * 0.1 } : { x0: -t * 0.34, x1: t * 0.34, y0: -t * 0.13, y1: t * 0.13 }
  const anillo = o.borde ? restarC(desplazarC(sil, -4), desplazarC(sil, -5.4)) : []
  let chicas = 0
  const piezas: Pieza[] = nombres.map((n) => {
    const tx = renglones(fuente, n, zona)
    const k = tx.pts.length ? caja(tx.pts) : null
    if (!k || (n.includes("/") ? tx.alto : k.y1 - k.y0) < 4) chicas++
    return { nombre: n, corte: sil, grabado: [...anillo, ...tx.pts] }
  })
  if (letras.faltan.length) avisos.push(avisoFaltan(letras.faltan))
  if (chicas) avisos.push(chicas === 1 ? "En 1 posavasos el nombre queda de menos de 4 mm: acórtalo o haz el posavasos más grande." : `En ${chicas} posavasos el nombre queda de menos de 4 mm: acórtalos o haz el posavasos más grande.`)
  avisos.push("Corta la silueta y graba el nombre y el aro. En MDF de 3 mm o acrílico; sella con barniz al agua o pega corcho debajo.")
  return armar(piezas, avisos, false, 6, Math.max(1, Math.floor(600 / (o.tam + 6))))
}

// ───────────────────────── Cruz con nombre ─────────────────────────
export type OpcionesCruz = { nombre: string; alto: number; grueso: number; base: boolean; espesor: number; holgura?: number }
export const CRUZ_INICIO: OpcionesCruz = { nombre: "Abuelo Luis", alto: 250, grueso: 40, base: true, espesor: 3 }
const HOLGURA = 0.1

export function hacerCruz(fuente: Fuente, o: OpcionesCruz): ResultadoFiesta {
  if (!(o.alto >= 120 && o.alto <= 600)) return fallo("El alto va de 120 a 600 mm.")
  if (!(o.grueso >= 25 && o.grueso <= o.alto * 0.3)) return fallo(`El grueso va de 25 mm a ${Math.round(o.alto * 0.3)} mm (el 30 % del alto).`)
  if (!(o.espesor >= 1.5 && o.espesor <= 12)) return fallo("El grueso del material va de 1.5 a 12 mm.")
  const HOL = o.holgura ?? HOLGURA
  const nombre = visible(o.nombre)
  const letras = nombre ? revisarLetras(fuente, [nombre]) : { faltan: [] as string[], error: undefined }
  if (letras.error) return fallo(letras.error)
  const g = o.grueso, H = o.alto
  const yBrazo = H * 0.64, brazo = H * 0.3
  const tabW = g * 0.6, tabH = o.base ? 16 : 0
  const cuerpo = [rect(-g / 2, 0, g / 2, H), rect(-brazo, yBrazo - g / 2, brazo, yBrazo + g / 2)]
  let corte = redondear(unirC(cuerpo), 2)
  if (o.base) corte = unirC([...corte, rect(-tabW / 2, -tabH, tabW / 2, 2)])
  // el nombre sube por el palo, debajo del brazo
  const largo = yBrazo - g / 2 - 10 - 8
  const grabado: P[][] = []
  const avisos: string[] = []
  if (nombre && largo >= 20) {
    const ancho = g * 0.62
    const t = textoEnCaja(fuente, nombre, { x0: 0, x1: largo, y0: -ancho / 2, y1: ancho / 2 })
    if (t.alto < 4) avisos.push("El nombre queda de menos de 4 mm: acórtalo, o haz la cruz más alta o más gruesa.")
    // a lo largo del palo, leyéndose de abajo hacia arriba
    for (const p of t.pts) grabado.push(girar(p, Math.PI / 2).map(([x, y]) => [x, y + 10] as P))
  } else if (nombre) avisos.push("La cruz es muy baja para grabar el nombre: hazla más alta.")
  if (letras.faltan.length) avisos.push(avisoFaltan(letras.faltan))
  const piezas: Pieza[] = [{ nombre: "Cruz", corte, grabado }]
  if (o.base) {
    const W = Math.max(90, Math.round(H * 0.45)), D = 50
    const ranura = rect(-tabW / 2 - HOL, D / 2 - o.espesor / 2 - HOL, tabW / 2 + HOL, D / 2 + o.espesor / 2 + HOL)
    piezas.push({ nombre: "Base", corte: restarC(redondear([rect(-W / 2, 0, W / 2, D)], 4), [ranura]), grabado: [] })
    avisos.push(`La pestaña de la cruz entra en la ranura de la base (de ${o.espesor} mm de grueso). Corta la base y la cruz del mismo material; si tu material mide distinto de ${o.espesor} mm, cámbialo arriba.`)
  }
  avisos.push("Corta la cruz y graba el nombre. En MDF de 3 mm o madera; pinta o barniza al gusto.")
  return armar(piezas, avisos, false, 10)
}

// ───────────────────────── Laberinto ─────────────────────────
export type OpcionesLaberinto = { lado: number; celdas: number; semilla: number }
export const LABERINTO_INICIO: OpcionesLaberinto = { lado: 150, celdas: 14, semilla: 7 }
export const GRUESO_PARED = 1.2
const MARGEN_LAB = 8

/** Generador pseudoaleatorio con semilla (mulberry32): la misma semilla, el mismo laberinto. */
function azar(semilla: number) {
  let a = (semilla | 0) + 0x6d2b79f5
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Paredes que quedan: `h[i][j]` es la pared de arriba de la celda (i, j); `v[i][j]`, la de su izquierda. */
export function paredesLaberinto(n: number, semilla: number): { h: boolean[][]; v: boolean[][] } {
  const rnd = azar(semilla)
  const h = Array.from({ length: n + 1 }, () => Array<boolean>(n).fill(true))
  const v = Array.from({ length: n }, () => Array<boolean>(n + 1).fill(true))
  const visto = Array.from({ length: n }, () => Array<boolean>(n).fill(false))
  const pila: [number, number][] = [[0, 0]]
  visto[0][0] = true
  while (pila.length) {
    const [i, j] = pila[pila.length - 1]
    const vecinos: [number, number, () => void][] = []
    if (i > 0 && !visto[i - 1][j]) vecinos.push([i - 1, j, () => (h[i][j] = false)])
    if (i < n - 1 && !visto[i + 1][j]) vecinos.push([i + 1, j, () => (h[i + 1][j] = false)])
    if (j > 0 && !visto[i][j - 1]) vecinos.push([i, j - 1, () => (v[i][j] = false)])
    if (j < n - 1 && !visto[i][j + 1]) vecinos.push([i, j + 1, () => (v[i][j + 1] = false)])
    if (!vecinos.length) { pila.pop(); continue }
    const [a, b, abrir] = vecinos[Math.floor(rnd() * vecinos.length)]
    abrir()
    visto[a][b] = true
    pila.push([a, b])
  }
  // entrada arriba a la izquierda y salida abajo a la derecha
  h[0][0] = false
  h[n][n - 1] = false
  return { h, v }
}

export function hacerLaberinto(o: OpcionesLaberinto): ResultadoFiesta {
  if (!(o.lado >= 80 && o.lado <= 400)) return fallo("El lado va de 80 a 400 mm.")
  if (!(Number.isInteger(o.celdas) && o.celdas >= 6 && o.celdas <= 30)) return fallo("Las celdas por lado van de 6 a 30.")
  const n = o.celdas
  const c = (o.lado - 2 * MARGEN_LAB) / n
  const avisos: string[] = []
  if (c < 4) avisos.push("Los pasillos quedan de menos de 4 mm: haz el laberinto más grande o con menos celdas.")
  const { h, v } = paredesLaberinto(n, Math.round(o.semilla))
  const t = GRUESO_PARED / 2
  const x = (j: number) => MARGEN_LAB + j * c
  const y = (i: number) => o.lado - MARGEN_LAB - i * c
  const paredes: P[][] = []
  for (let i = 0; i <= n; i++) for (let j = 0; j < n; j++) if (h[i][j]) paredes.push(rect(x(j) - t, y(i) - t, x(j + 1) + t, y(i) + t))
  for (let i = 0; i < n; i++) for (let j = 0; j <= n; j++) if (v[i][j]) paredes.push(rect(x(j) - t, y(i + 1) - t, x(j) + t, y(i) + t))
  const grabado = unirC(paredes)
  const corte = redondear([rect(0, 0, o.lado, o.lado)], 6)
  avisos.push("Corta el cuadro y graba las paredes. Hay un solo camino de la entrada (arriba a la izquierda) a la salida (abajo a la derecha). Para otro laberinto cambia el número de la semilla.")
  return armar([{ nombre: "Laberinto", corte, grabado }], avisos)
}

// ───────────────────────── Soporte de celular ─────────────────────────
export type OpcionesSoporte = { espesor: number; ancho: number; grosorTel: number; angulo: number; alto: number }
export const SOPORTE_INICIO: OpcionesSoporte = { espesor: 3, ancho: 70, grosorTel: 12, angulo: 68, alto: 95 }
const LABIO = 12 // lo que sube el fondo de la ranura desde la mesa
const ALTO_LABIO_FRENTE = 22 // lo que sobresale el frente sobre el fondo de la ranura

export function hacerSoporte(o: OpcionesSoporte): ResultadoFiesta {
  if (!(o.espesor >= 2 && o.espesor <= 12)) return fallo("El grueso del material va de 2 a 12 mm.")
  if (!(o.ancho >= 40 && o.ancho <= 200)) return fallo("El ancho va de 40 a 200 mm.")
  if (!(o.grosorTel >= 7 && o.grosorTel <= 24)) return fallo("El grosor del teléfono (con funda) va de 7 a 24 mm.")
  if (!(o.angulo >= 55 && o.angulo <= 80)) return fallo("El ángulo va de 55 a 80 grados.")
  if (!(o.alto >= 70 && o.alto <= 200)) return fallo("El alto va de 70 a 200 mm.")
  const capas = Math.ceil(o.ancho / o.espesor)
  if (capas > 60) return fallo("Salen demasiadas capas: usa un material más grueso o un ancho menor.")
  const th = (o.angulo * Math.PI) / 180
  const d: P = [-Math.cos(th), Math.sin(th)] // hacia arriba y hacia atrás
  const nn: P = [Math.sin(th), Math.cos(th)]
  const g = o.grosorTel, H = o.alto
  const sy = LABIO
  // x del borde izquierdo de la ranura en una altura `yy`, saliendo de (px, py)
  const xEn = (px: number, py: number, yy: number) => px + ((yy - py) * d[0]) / d[1]
  const pIzq = (sx: number): P => [sx - (nn[0] * g) / 2, sy - (nn[1] * g) / 2]
  const pDer = (sx: number): P => [sx + (nn[0] * g) / 2, sy + (nn[1] * g) / 2]
  // que atrás quede una pared de 14 mm arriba
  const TRAS = 14
  const sx = TRAS - xEn(...pIzq(0), H)
  const L = (H - sy) / d[1] + 30
  const S: P = [sx, sy]
  const ranura: P[] = [
    [S[0] - (nn[0] * g) / 2, S[1] - (nn[1] * g) / 2],
    [S[0] + (nn[0] * g) / 2, S[1] + (nn[1] * g) / 2],
    [S[0] + (nn[0] * g) / 2 + d[0] * L, S[1] + (nn[1] * g) / 2 + d[1] * L],
    [S[0] - (nn[0] * g) / 2 + d[0] * L, S[1] - (nn[1] * g) / 2 + d[1] * L],
  ]
  const hFrente = sy + ALTO_LABIO_FRENTE
  const xrFrente = xEn(...pDer(sx), hFrente)
  const B = Math.round(xrFrente + 20)
  const bloque = [rect(0, 0, B, H)]
  // el frente se corta siguiendo el borde de la ranura: arriba del labio no queda nada que tape la pantalla
  const recorteFrente: P[][] = [[[xrFrente, hFrente], [xEn(...pDer(sx), H + 10), H + 10], [B + 10, H + 10], [B + 10, hFrente]]]
  const perfil = redondear(restarC(restarC(bloque, [ranura]), recorteFrente), 1.5)
  const avisos: string[] = []
  if (perfil.length !== 1) return fallo("Con esas medidas el soporte queda en partes: sube el alto o baja el ángulo.")
  avisos.push(`Corta ${capas} piezas iguales (${o.espesor} mm de grueso cada una) y pégalas una sobre otra: suman ${Math.round(capas * o.espesor)} mm de ancho. El teléfono entra en la ranura de ${g} mm.`)
  avisos.push("Lija las orillas y pega con cola blanca o cianoacrilato. Para el cargador, deja la ranura sin tapa: el cable pasa por abajo.")
  return armar(
    Array.from({ length: capas }, (_, i) => ({ nombre: `Capa ${i + 1}`, corte: perfil, grabado: [] })),
    avisos,
    false,
    5,
    Math.max(1, Math.floor(600 / (B + 5))),
  )
}
