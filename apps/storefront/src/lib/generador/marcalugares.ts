// Marcalugares (2D Studio › Mesa y casa), uno por invitado:
//   placa        — placa de pie con el nombre (o el número de mesa) y su base
//   letras       — el nombre recortado, con las letras unidas por un riel, en su base
//   servilletero — placa con el nombre y el hueco por donde pasa la servilleta
//   copa         — disco que entra de lado en el tallo de la copa
// Pura (sin DOM). Medidas en mm.
import { avisoFaltan, puentearIslas, revisarLetras, separarSinLetras, textoCalado, textoEnCaja, visible, type Zona } from "./adornosApellido"
import { type VistaCalendario, acomodar, cabeTrazo, conPuentes } from "./calendario"
import { mortaja } from "./ensamble"
import { type ResultadoFiesta, birrete, coronita, fallo, florecita } from "./fiestas"
import type { P } from "./geo2d"
import type { Fuente } from "./letreros"
import { renglones } from "./mesa"
import { anchoEnY, area, caja, circulo, corazon, desplazarC, estrella, exteriores, moverC, rect, restarC, unirC, unirFiguras, unirTexto } from "./poligonos"

export type ModeloMarcalugar = "placa" | "letras" | "servilletero" | "copa"
export type FormaPlaca = "recta" | "arco" | "clasica"
export type FormaCopa = "redonda" | "corazon" | "hexagonal"
export type MotivoMesa = "ninguno" | "corazon" | "estrella" | "flor" | "corona" | "birrete" | "cruz"
export const FORMAS_PLACA: { id: FormaPlaca; nombre: string }[] = [{ id: "recta", nombre: "Recta" }, { id: "arco", nombre: "Arco" }, { id: "clasica", nombre: "Clásica" }]
export const FORMAS_COPA: { id: FormaCopa; nombre: string }[] = [{ id: "redonda", nombre: "Redonda" }, { id: "corazon", nombre: "Corazón" }, { id: "hexagonal", nombre: "Hexagonal" }]
export const MOTIVOS_MESA: { id: MotivoMesa; nombre: string }[] = [
  { id: "ninguno", nombre: "Sin adorno" },
  { id: "corazon", nombre: "Corazón (boda)" },
  { id: "corona", nombre: "Corona (XV años)" },
  { id: "cruz", nombre: "Cruz (bautizo)" },
  { id: "birrete", nombre: "Birrete (graduación)" },
  { id: "estrella", nombre: "Estrella (Navidad)" },
  { id: "flor", nombre: "Flor" },
]
export type OpcionesMarcalugar = {
  modelo: ModeloMarcalugar
  nombres: string[]
  /** placa: en vez de nombres, números de mesa del `desde` al `hasta` */
  mesas: boolean
  desde: number
  hasta: number
  /** palabra arriba del número */
  palabra: string
  forma: FormaPlaca
  formaCopa: FormaCopa
  motivo: MotivoMesa
  /** placa, servilletero y copa: ancho; letras: alto de la letra */
  tam: number
  /** servilletero: diámetro del hueco */
  hueco: number
  /** copa: grueso del tallo */
  tallo: number
  calado: boolean
  espesor: number
  holgura: number
  minimo: number
  /** diámetro de la fresa (0 en láser) */
  fresa: number
}
export const MARCALUGAR_INICIO: OpcionesMarcalugar = {
  modelo: "placa", nombres: ["Ana Sofía", "Luis", "Abuela Carmen", "Diego"], mesas: false, desde: 1, hasta: 10, palabra: "Mesa",
  forma: "recta", formaCopa: "redonda", motivo: "corazon", tam: 90, hueco: 38, tallo: 9, calado: false, espesor: 3, holgura: 0.1, minimo: 1.5, fresa: 0,
}
export const MAX_MARCALUGARES = 60
/** Tamaños de cada modelo; `mesas` es la placa con número. */
export const TAM_MARCALUGAR: Record<ModeloMarcalugar | "mesas", { inicio: number; min: number; max: number }> = {
  placa: { inicio: 90, min: 60, max: 250 },
  mesas: { inicio: 110, min: 70, max: 300 },
  letras: { inicio: 28, min: 15, max: 80 },
  servilletero: { inicio: 75, min: 55, max: 160 },
  copa: { inicio: 65, min: 50, max: 110 },
}

type Pieza = ResultadoFiesta["piezas"][number]
export const redondear = (c: P[][], r: number) => desplazarC(desplazarC(c, -r), r)
export const conHueso = (o: { fresa: number }) => (o.fresa ? "hueso" : "ninguno")

/** Adorno sólido de ancho `w` centrado en (cx, cy). */
export function motivo(m: MotivoMesa, cx: number, cy: number, w: number): P[][] {
  if (m === "corazon") return [corazon(cx, cy, w)]
  if (m === "estrella") return [estrella(cx, cy, w * 0.52, w * 0.24, 5)]
  if (m === "flor") return [florecita(cx, cy, w)]
  if (m === "corona") return [coronita(cx, cy - w * 0.35, w)]
  if (m === "birrete") return [birrete(cx, cy - w * 0.16, w)]
  if (m === "cruz") return unirFiguras([rect(cx - w * 0.11, cy - w * 0.5, cx + w * 0.11, cy + w * 0.5), rect(cx - w * 0.34, cy + w * 0.06, cx + w * 0.34, cy + w * 0.28)])
  return []
}

// ───────────────────────── Texto parejo ─────────────────────────
/**
 * Los nombres salen con la misma letra: la del más largo, para que "Luis" no quede el doble de
 * grande que "Abuela Carmen". Si uno es larguísimo, sólo ése se achica.
 */
function escribir(f: Fuente, textos: string[], z: Zona): { pts: P[][]; alto: number }[] {
  const libres = textos.map((t) => renglones(f, t, z))
  const uno = libres.filter((_, i) => !textos[i].includes("/")).map((x) => x.alto).filter((a) => a > 0)
  const tope = uno.length ? Math.max(Math.min(...uno), Math.max(...uno) * 0.5) : Infinity
  const cx = (z.x0 + z.x1) / 2, cy = (z.y0 + z.y1) / 2
  return libres.map((x, i) => {
    const k = textos[i].includes("/") || x.alto <= tope ? 1 : tope / x.alto
    return { pts: unirTexto(x.pts).map((p) => p.map(([a, b]) => [cx + (a - cx) * k, cy + (b - cy) * k] as P)), alto: x.alto * k }
  })
}

/** Lo que va cortado de lado a lado: con puentes, y engrosado si sus trazos son delgados. Null si aun así no lo corta la máquina. */
function calar(tx: P[][], minimo: number): P[][] | null {
  // la palabra de arriba y el adorno son los mismos en todas las piezas: se revisan una vez
  const ya = calados.get(tx)
  if (ya !== undefined) return ya
  const r = calarUno(tx, minimo)
  calados.set(tx, r)
  return r
}
const calados = new WeakMap<P[][], P[][] | null>() // cada diseño arma textos nuevos, así que no se mezclan mínimos
function calarUno(tx: P[][], minimo: number): P[][] | null {
  const cuenta = (c: P[][]) => [c.filter((p) => area(p) > 0).length, c.filter((p) => area(p) < 0).length].join()
  for (const d of [0, minimo * 0.1, minimo * 0.2]) {
    const t = d ? desplazarC(tx, d) : tx
    if (cuenta(t) !== cuenta(tx)) return null // las letras se pegaron o se les cerró un hueco: ya no se lee
    if (cabeTrazo(t, minimo)) {
      const k = caja(t)
      return conPuentes(t, Math.max(1.2, minimo), k.y1 - k.y0 < 25)
    }
  }
  return null
}

/** Pone texto y adorno en una silueta, grabados o calados. */
export function marcar(nombre: string, sil: P[][], textos: P[][][], ad: P[][], o: { calado: boolean; minimo: number }, perdidos: Set<string>): Pieza {
  const llenos = textos.filter((t) => t.length)
  if (!o.calado) return { nombre, corte: sil, grabado: [...llenos.flat(), ...ad] }
  const quitar: P[][] = []
  for (const t of llenos) {
    const c = calar(t, o.minimo)
    if (c) quitar.push(...c)
    else perdidos.add(nombre)
  }
  if (ad.length) quitar.push(...(calar(ad, o.minimo) || []))
  // un pedacito que quede suelto adentro de una letra se cae al cortar: no se dibuja
  const corte = restarC(sil, quitar)
  const mayor = Math.max(...corte.map(area))
  return { nombre, corte: corte.filter((p) => area(p) < 0 || area(p) === mayor), grabado: [] }
}

// ───────────────────────── Placa de pie ─────────────────────────
const altoPlaca = (o: OpcionesMarcalugar) => Math.round(o.tam * (o.mesas ? 1.25 : 0.6))
function siluetaPlaca(forma: FormaPlaca, W: number, H: number): P[][] {
  if (forma === "arco") {
    const b = Math.min(W / 2, H * 0.45) // alto de la curva
    const arco = Array.from({ length: 65 }, (_, i) => { const a = (i / 64) * Math.PI; return [(W / 2) * Math.cos(a), H - b + b * Math.sin(a)] as P })
    return [[[-W / 2, 0], [W / 2, 0], ...arco] as P[]]
  }
  const r = rect(-W / 2, 0, W / 2, H)
  if (forma === "recta") return redondear([r], Math.min(6, H * 0.1))
  // clásica: las cuatro esquinas entran en cuarto de círculo
  const c = Math.min(W, H) * 0.13
  return restarC([r], [[-W / 2, 0], [W / 2, 0], [-W / 2, H], [W / 2, H]].map(([x, y]) => circulo(x, y, c)))
}
const medidasPlaca = (o: OpcionesMarcalugar) => {
  const W = o.tam, H = altoPlaca(o)
  return { W, H, tab: W * 0.45, fondo: Math.round(Math.max(28, H * 0.45)), largo: Math.round(W * 0.8) }
}

function placas(f: Fuente, o: OpcionesMarcalugar, textos: string[], perdidos: Set<string>): { frentes: Pieza[]; bases: Pieza[] } {
  const { W, H, tab, fondo, largo } = medidasPlaca(o)
  const sil = siluetaPlaca(o.forma, W, H)
  const m = Math.max(5, W * 0.07, o.minimo)
  const hayAd = o.motivo !== "ninguno", palabra = o.mesas ? visible(o.palabra) : ""
  const zona = (y0: number, y1: number): Zona => {
    const w = Math.min(anchoEnY(sil, H * y0 + 0.01), anchoEnY(sil, H * y1 - 0.01)) / 2 - m
    return { x0: -w, x1: w, y0: H * y0, y1: H * y1 }
  }
  const techo = hayAd ? 0.72 : 0.86
  const tx = escribir(f, textos, o.mesas ? zona(0.12, palabra ? techo - 0.16 : techo) : zona(0.16, hayAd ? 0.64 : 0.84))
  const pal = palabra ? unirTexto(textoEnCaja(f, palabra, zona(techo - 0.12, techo)).pts) : []
  const ad = hayAd ? motivo(o.motivo, 0, H * (o.mesas ? 0.84 : 0.8), H * (o.mesas ? 0.15 : 0.2)) : []
  const lengua = rect(-tab / 2, -o.espesor, tab / 2, 1)
  const frentes = textos.map((n, i) => {
    const p = marcar(n, sil, [tx[i].pts, pal], ad, o, perdidos)
    return { ...p, corte: unirC([...p.corte, lengua]) }
  })
  const h = o.holgura
  const ranura = mortaja(-tab / 2 - h, fondo / 2 - o.espesor / 2 - h, tab / 2 + h, fondo / 2 + o.espesor / 2 + h, o.fresa / 2, conHueso(o))
  const base = restarC(redondear([rect(-largo / 2, 0, largo / 2, fondo)], 4), [ranura])
  return { frentes, bases: textos.map((n) => ({ nombre: `Base ${n}`, corte: base, grabado: [] })) }
}

// ───────────────────────── Nombre calado ─────────────────────────
const ANCHO_LETRAS = 230
/**
 * El nombre recortado en una sola pieza: letras engrosadas, unidas por un riel, sin islas sueltas.
 * `extra` agrega lo que va pegado al riel (adorno, patas) antes de amarrar las islas.
 */
export function nombreUnido(f: Fuente, t: string, z: { ancho: number; alto: number }, puente: number, riel: number, extra?: (m: { x0: number; x1: number; base: number; piso: number; orilla: number }) => { partes: P[][]; x1: number }): { corte: P[][]; x0: number; x1: number; piso: number; entero: boolean } {
  const engrosa = Math.min(0.6, puente * 0.25)
  const tc = textoCalado(f, t, { x0: -z.ancho / 2 - engrosa, x1: z.ancho / 2 + engrosa, y0: -engrosa, y1: z.alto + engrosa }, engrosa)
  const c = caja(tc.letras), orilla = riel * 0.5
  const x0 = c.x0 - orilla, piso = Math.min(tc.base - riel, c.y0)
  const mas = extra?.({ x0, x1: c.x1, base: tc.base, piso, orilla })
  const x1 = mas ? mas.x1 : c.x1 + orilla
  let corte = unirC([...tc.letras, ...(mas ? mas.partes : []), rect(x0, tc.base - riel, x1, tc.base + Math.max(1.2, 2 * engrosa + 0.6))])
  corte = puentearIslas(corte, z.alto * 2, puente * 0.8, puente)
  corte = puentearIslas(corte, z.alto * 2, 0.1, puente, 1.2)
  // rendijas en las que no cabe el corte: se rellenan
  corte = corte.filter((q) => area(q) > 0 || desplazarC([[...q].reverse()], -0.4).some((y) => area(y) > 0.01))
  return { corte, x0, x1, piso, entero: exteriores(corte).length === 1 }
}
function letras(f: Fuente, o: OpcionesMarcalugar, textos: string[], partidos: Set<string>): { frentes: Pieza[]; bases: Pieza[] } {
  const h = o.holgura, e = o.espesor
  const puente = Math.max(1.6, o.minimo)
  const riel = Math.max(2.4, puente * 1.3, o.tam * 0.09)
  const pata = Math.max(7, 2 * puente)
  const caben = textos.map((t) => textoEnCaja(f, t, { x0: -ANCHO_LETRAS / 2, x1: ANCHO_LETRAS / 2, y0: 0, y1: o.tam }).alto)
  const tope = Math.max(Math.min(...caben), Math.max(...caben) * 0.6)
  const frentes: Pieza[] = [], bases: Pieza[] = []
  textos.forEach((t, i) => {
    const k = caben[i] > tope ? tope / caben[i] : 1
    let sep = 0, cx = 0
    const u = nombreUnido(f, t, { ancho: ANCHO_LETRAS * k, alto: o.tam * k }, puente, riel, (m) => {
      const partes: P[][] = []
      let x1 = m.x1 + m.orilla
      // el adorno va en la punta del riel, al final del nombre
      if (o.motivo !== "ninguno") {
        const ad = motivo(o.motivo, 0, 0, Math.max(9, o.tam * 0.42)), a = caja(ad)
        partes.push(...moverC(ad, m.x1 + 1.5 - a.x0, m.base - a.y0 - 0.4))
        x1 = m.x1 + 1.5 + (a.x1 - a.x0)
      }
      // dos patas que bajan del riel y entran en la base, a una distancia de 10 en 10 mm
      sep = Math.max(pata + 6, Math.floor(((x1 - m.x0) * 0.55) / 10) * 10)
      cx = (m.x0 + x1) / 2
      partes.push(...[-1, 1].map((s) => rect(cx + (s * sep) / 2 - pata / 2, m.piso - e, cx + (s * sep) / 2 + pata / 2, m.base)))
      return { partes, x1 }
    })
    if (!u.entero) partidos.add(t)
    frentes.push({ nombre: t, corte: moverC(u.corte, -cx, -u.piso), grabado: [] })
    const L = Math.max(sep + pata + 16, Math.round((u.x1 - u.x0) * 0.85)), D = Math.round(Math.max(26, o.tam * 0.9))
    bases.push({ nombre: `Base ${t}`, corte: baseDosPatas(L, D, sep, pata, e, h, o), grabado: [] })
  })
  return { frentes, bases }
}
/** Base con dos ranuras para las patas (a `sep` entre centros). */
export function baseDosPatas(L: number, D: number, sep: number, pata: number, e: number, h: number, o: { fresa: number }): P[][] {
  const ranuras = [-1, 1].map((s) => mortaja((s * sep) / 2 - pata / 2 - h, D / 2 - e / 2 - h, (s * sep) / 2 + pata / 2 + h, D / 2 + e / 2 + h, o.fresa / 2, conHueso(o)))
  return restarC(redondear([rect(-L / 2, 0, L / 2, D)], 4), ranuras)
}

// ───────────────────────── Servilletero ─────────────────────────
const medidasServilletero = (o: OpcionesMarcalugar) => {
  const pared = Math.max(5, 1.5 * o.minimo), R = o.hueco / 2 + pared
  const alto = Math.round(Math.max(18, o.tam * 0.26)) + (o.motivo === "ninguno" ? 0 : Math.round(Math.max(10, o.tam * 0.15)))
  return { R, yc: R, y0: 2 * R - pared * 0.5, alto }
}
function servilleteros(f: Fuente, o: OpcionesMarcalugar, textos: string[], perdidos: Set<string>): Pieza[] {
  const { R, yc, y0, alto } = medidasServilletero(o)
  const W = o.tam, m = Math.max(5, o.minimo)
  // pie plano para que se pare solo, aro y placa del nombre arriba
  const cuerpo = redondear(unirC([circulo(0, yc, R, 96), rect(-R * 0.75, 0, R * 0.75, yc), rect(-W / 2, y0, W / 2, y0 + alto)]), 2.5)
  const sil = restarC(cuerpo, [circulo(0, yc, o.hueco / 2, 96)])
  const hayAd = o.motivo !== "ninguno", wAd = Math.max(8, W * 0.13)
  const tx = escribir(f, textos, { x0: -W / 2 + m, x1: W / 2 - m, y0: y0 + Math.max(4, m * 0.8), y1: y0 + alto - (hayAd ? wAd + 5 : 4) })
  const ad = hayAd ? motivo(o.motivo, 0, y0 + alto - wAd / 2 - 3, wAd) : []
  return textos.map((n, i) => marcar(n, sil, [tx[i].pts], ad, o, perdidos))
}

// ───────────────────────── Marcacopas ─────────────────────────
const siluetaCopa = (forma: FormaCopa, W: number): P[][] => {
  if (forma === "corazon") return [corazon(0, 0, W)]
  if (forma === "hexagonal") return redondear([Array.from({ length: 6 }, (_, i) => [(W / 2) * Math.cos((i * Math.PI) / 3), (W / 2) * Math.sin((i * Math.PI) / 3)] as P)], 3)
  return [circulo(0, 0, W / 2, 96)]
}
/** El hueco del tallo: entra por arriba y descansa en un círculo un poco más ancho. */
const medidasCopa = (o: OpcionesMarcalugar) => ({ paso: o.tallo + 1, radio: (o.tallo + 4) / 2, yc: o.formaCopa === "corazon" ? o.tam * 0.2 : o.tam * 0.12 })
function copas(f: Fuente, o: OpcionesMarcalugar, textos: string[], perdidos: Set<string>): Pieza[] {
  const { paso, radio, yc } = medidasCopa(o)
  const W = o.tam, lleno = siluetaCopa(o.formaCopa, W)
  const sil = restarC(lleno, unirFiguras([circulo(0, yc, radio, 48), rect(-paso / 2, yc, paso / 2, W)]))
  const y1 = yc - radio - Math.max(3, o.minimo), y0 = Math.max(caja(lleno).y0 + W * 0.13, y1 - W * (o.formaCopa === "corazon" ? 0.17 : 0.24))
  const w = Math.min(anchoEnY(lleno, y0), anchoEnY(lleno, y1)) / 2 - Math.max(4, o.minimo)
  const tx = escribir(f, textos, { x0: -w, x1: w, y0, y1 })
  return textos.map((n, i) => marcar(n, sil, [tx[i].pts], [], o, perdidos))
}

// ───────────────────────── Entrada ─────────────────────────
type Hecho = { frentes: Pieza[]; bases: Pieza[]; avisos: string[] }
const claveTam = (o: OpcionesMarcalugar) => (o.modelo === "placa" && o.mesas ? "mesas" : o.modelo)

function construir(f: Fuente, o0: OpcionesMarcalugar): Hecho | string {
  const o = o0.modelo === "placa" ? o0 : { ...o0, mesas: false }
  const lim = TAM_MARCALUGAR[claveTam(o)]
  if (!(o.tam >= lim.min && o.tam <= lim.max)) return `El tamaño va de ${lim.min} a ${lim.max} mm.`
  if (!(o.espesor >= 0.7 && o.espesor <= 12)) return "El grueso del material va de 0.7 a 12 mm."
  if (o.modelo === "servilletero" && !(o.hueco >= 25 && o.hueco <= 60)) return "El hueco de la servilleta va de 25 a 60 mm."
  if (o.modelo === "copa" && !(o.tallo >= 5 && o.tallo <= 16 && o.tallo <= o.tam * 0.2)) return `El tallo de la copa va de 5 a ${Math.floor(Math.min(16, o.tam * 0.2))} mm para este tamaño.`
  const avisos: string[] = []
  let textos: string[]
  if (o.mesas) {
    const a = Math.round(o.desde), b = Math.round(o.hasta)
    if (!(a >= 0 && b >= a && b <= 999)) return "Escribe del número de mesa menor al mayor (hasta 999)."
    textos = Array.from({ length: Math.min(b - a + 1, MAX_MARCALUGARES) }, (_, i) => String(a + i))
    if (b - a + 1 > MAX_MARCALUGARES) avisos.push(`Sólo salen ${MAX_MARCALUGARES} mesas a la vez: haz las demás en otro archivo.`)
  } else {
    const todos = o.nombres.map(visible).filter(Boolean)
    if (!todos.length) return "Escribe al menos un nombre."
    const s = separarSinLetras(f, todos)
    if (!s.lista.length) return revisarLetras(f, [todos[0]]).error || "Escribe al menos un nombre."
    if (s.aviso) avisos.push(s.aviso)
    if (s.lista.length > MAX_MARCALUGARES) avisos.push(`Sólo se usan los primeros ${MAX_MARCALUGARES} nombres.`)
    // el nombre calado va en un solo renglón
    textos = s.lista.slice(0, MAX_MARCALUGARES).map((t) => (o.modelo === "letras" ? t.replace(/\s*\/\s*/g, " ").trim() : t))
  }
  const faltan = revisarLetras(f, [...textos.flatMap((t) => t.split("/")), ...(o.mesas ? [o.palabra] : [])]).faltan
  if (faltan.length) avisos.push(avisoFaltan(faltan))

  const perdidos = new Set<string>(), partidos = new Set<string>()
  const { frentes, bases } = o.modelo === "placa" ? placas(f, o, textos, perdidos) : o.modelo === "letras" ? letras(f, o, textos, partidos) : { frentes: o.modelo === "servilletero" ? servilleteros(f, o, textos, perdidos) : copas(f, o, textos, perdidos), bases: [] }

  const min = Math.round(o.minimo * 10) / 10
  if (perdidos.size) avisos.push(o.mesas
    ? `Algún texto no sale: sus trazos quedan de menos de ${min} mm, lo mínimo de tu máquina. Haz la placa más grande, usa una letra más gruesa o borra la palabra de arriba.`
    : `En ${perdidos.size} de ${textos.length} el nombre no sale: sus trazos quedan de menos de ${min} mm, lo mínimo de tu máquina. Hazlo más grande, usa una letra más gruesa o elige números de mesa.`)
  if (partidos.size) avisos.push(`Salieron en partes: ${[...partidos].join(", ")}. Prueba otra letra o hazlos más grandes.`)
  if (!o.calado && o.modelo !== "letras") {
    const chicos = frentes.filter((p) => { const g = p.grabado; if (!g.length) return false; const k = caja(g); return k.y1 - k.y0 < 5 }).length
    if (chicos) avisos.push("Hay nombres con letra de menos de 5 mm: acórtalos o haz la pieza más grande.")
  }
  avisos.push(
    o.modelo === "placa" ? `Mete la lengüeta de cada placa en la ranura de su base. Si tu material no mide ${o.espesor} mm, cámbialo arriba para que entre justo.`
    : o.modelo === "letras" ? `Las dos patas de cada nombre entran en su base, y cada base es para su nombre: están en el mismo orden. Si tu material no mide ${o.espesor} mm, cámbialo arriba.`
    : o.modelo === "servilletero" ? "Enrolla la servilleta y pásala por el hueco: el nombre queda arriba y la pieza se para sola. Lija la orilla del hueco para que no jale la tela."
    : "Entra de lado en el tallo de la copa y descansa sobre su pie. Mide el tallo en su parte más delgada.",
  )
  return { frentes, bases, avisos }
}

export type ResultadoMarcalugares = ResultadoFiesta & { frentes: Pieza[]; bases: Pieza[] }
export function hacerMarcalugares(f: Fuente, o: OpcionesMarcalugar): ResultadoMarcalugares {
  const r = construir(f, o)
  if (typeof r === "string") return { ...fallo(r), frentes: [], bases: [] }
  return { ...acomodar([...r.frentes, ...r.bases], r.avisos), frentes: r.frentes, bases: r.bases }
}

/** Los primeros cuatro, armados y vistos de frente (la copa, desde arriba). */
export function vistaMarcalugares(hecho: ResultadoMarcalugares, o: OpcionesMarcalugar): VistaCalendario | null {
  if (!hecho.frentes.length) return null
  const r = { frentes: hecho.frentes.slice(0, 4), bases: hecho.bases.slice(0, 4) }
  const figuras: VistaCalendario["figuras"] = []
  const cajas = r.frentes.map((p, i) => { const a = caja(p.corte), b = r.bases[i] ? caja(r.bases[i].corte) : a; return { ...a, ancho: Math.max(a.x1 - a.x0, b.x1 - b.x0), y0: r.bases[i] ? -o.espesor : a.y0 } })
  const aire = 12
  const cw = Math.max(...cajas.map((c) => c.ancho)) + aire, ch = Math.max(...cajas.map((c) => c.y1 - c.y0)) + aire
  const cols = r.frentes.length > 1 && o.modelo !== "letras" ? 2 : 1, filas = Math.ceil(r.frentes.length / cols)
  r.frentes.forEach((p, i) => {
    const c = cajas[i], enFila = Math.floor(i / cols)
    const dx = ((i % cols) + 0.5) * cw - (c.x0 + c.x1) / 2, dy = (filas - 1 - enFila) * ch + aire / 2 - c.y0
    const pon = (tono: VistaCalendario["figuras"][number]["tono"], pts: P[][]) => pts.length && figuras.push({ tono, pts: moverC(pts, dx, dy) })
    if (o.modelo === "servilletero") pon("tela", [circulo(0, medidasServilletero(o).yc, o.hueco / 2, 64)])
    pon("frente", p.corte)
    pon("tinta", p.grabado)
    if (o.modelo === "copa") pon("metal", [circulo(0, medidasCopa(o).yc, o.tallo / 2, 48)])
    if (r.bases[i]) { const b = caja(r.bases[i].corte); pon("madera", [rect(b.x0, -o.espesor, b.x1, 0)]) }
  })
  return { ancho: cols * cw, alto: filas * ch, figuras }
}
