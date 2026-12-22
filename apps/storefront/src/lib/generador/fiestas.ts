// Fiestas del año (2D Studio › Fiestas, 29 nov 2026), para quien no sabe diseñar:
//  - letrero o topper calado: uno o dos renglones ("Feliz / 2027", "Felices / Reyes", un
//    nombre) con las letras engrosadas y apoyadas en rieles, y palitos para clavarlo;
//  - corona de Reyes para niños: tira a la medida de la cabeza, con picos, el nombre grabado
//    y cierre de pestaña y ranuras para ajustarla. Va en cartulina o foami, no en MDF.
//
// Las temporadas son datos (TEMPORADAS): fecha, texto de partida y adorno. La pantalla las
// ordena por la que viene; agregar una fiesta es agregar un renglón.
//
// Todo en mm con Y arriba; geometría propia.
import { type P, type Trazo, dibujo } from "./geo2d"
import type { Fuente } from "./letreros"
import { letrasQueFaltan, puentearIslas, textoCalado, textoEnCaja } from "./adornosApellido"
import { area, caja, circulo, corazon, desplazarC, estrella, exteriores, rect, restarC, unirC, unirFiguras } from "./poligonos"
import type { Dibujo } from "./vectores"

export type AdornoFiesta = "ninguno" | "estrellas" | "corazones" | "coronas" | "flores" | "huevos" | "birretes" | "calaveras" | "calabazas" | "engranes"
export const ADORNOS_FIESTA: { id: AdornoFiesta; nombre: string }[] = [
  { id: "ninguno", nombre: "Sin adorno" },
  { id: "estrellas", nombre: "Estrellas" },
  { id: "corazones", nombre: "Corazones" },
  { id: "coronas", nombre: "Coronas" },
  { id: "flores", nombre: "Flores" },
  { id: "huevos", nombre: "Huevos de Pascua" },
  { id: "birretes", nombre: "Birretes" },
  { id: "calaveras", nombre: "Calaveritas" },
  { id: "calabazas", nombre: "Calabazas" },
  { id: "engranes", nombre: "Engranes" },
]

/** Mes y día (MM-DD), una fecha que cambia cada año (función del año → [mes, día]) o vacío = todo el año. */
export type FechaFiesta = string | ((anio: number) => [number, number])
export type Temporada = { id: string; nombre: string; fecha: FechaFiesta; texto: string; adorno: AdornoFiesta }

/** Domingo de Pascua (Resurrección) del año, calendario gregoriano (algoritmo de Meeus/Jones/Butcher). */
export function domingoDePascua(anio: number): [number, number] {
  const a = anio % 19, b = Math.floor(anio / 100), c = anio % 100, d = Math.floor(b / 4), e = b % 4
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451)
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1
  return [mes, dia]
}
/** Día del Padre en México: tercer domingo de junio. */
export function diaDelPadre(anio: number): [number, number] {
  const primero = new Date(anio, 5, 1).getDay() // 0 = domingo
  return [6, 1 + ((7 - primero) % 7) + 14]
}
export const TEMPORADAS: Temporada[] = [
  { id: "anio-nuevo", nombre: "Año Nuevo", fecha: "01-01", texto: "Feliz / {año}", adorno: "estrellas" },
  { id: "reyes", nombre: "Día de Reyes", fecha: "01-06", texto: "Felices / Reyes", adorno: "coronas" },
  { id: "san-valentin", nombre: "San Valentín", fecha: "02-14", texto: "Ana & Luis", adorno: "corazones" },
  { id: "pascua", nombre: "Semana Santa", fecha: domingoDePascua, texto: "Felices / Pascuas", adorno: "huevos" },
  { id: "nino", nombre: "Día del Niño", fecha: "04-30", texto: "Feliz día / Mateo", adorno: "estrellas" },
  { id: "madres", nombre: "Día de las Madres", fecha: "05-10", texto: "Te quiero / Mamá", adorno: "flores" },
  { id: "maestro", nombre: "Día del Maestro", fecha: "05-15", texto: "Gracias / Maestra", adorno: "flores" },
  { id: "padre", nombre: "Día del Padre", fecha: diaDelPadre, texto: "Feliz día / Papá", adorno: "estrellas" },
  { id: "ingeniero", nombre: "Día del Ingeniero", fecha: "07-01", texto: "Feliz día / Ingeniero", adorno: "engranes" },
  { id: "graduacion", nombre: "Graduación", fecha: "07-15", texto: "Generación / {año}", adorno: "birretes" },
  { id: "clases", nombre: "Regreso a clases", fecha: "08-30", texto: "Regreso a / clases", adorno: "estrellas" },
  { id: "patrias", nombre: "Fiestas Patrias", fecha: "09-16", texto: "¡Viva / México!", adorno: "estrellas" },
  { id: "halloween", nombre: "Halloween", fecha: "10-31", texto: "Feliz / Halloween", adorno: "calabazas" },
  { id: "muertos", nombre: "Día de Muertos", fecha: "11-02", texto: "Día de / Muertos", adorno: "calaveras" },
  { id: "guadalupe", nombre: "Día de la Virgen de Guadalupe", fecha: "12-12", texto: "Feliz día / Lupita", adorno: "flores" },
  { id: "cumple", nombre: "Cumpleaños", fecha: "", texto: "Feliz cumple / Sofía", adorno: "estrellas" },
  { id: "boda", nombre: "Boda", fecha: "", texto: "Mr & Mrs", adorno: "corazones" },
]

/** Las temporadas de la que viene a la más lejana (las de todo el año al final), con "{año}"
 * cambiado por el año de la fecha que viene de cada una (el Año Nuevo, la graduación…). */
export function temporadasEnOrden(hoy: Date): Temporada[] {
  const hoy0 = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).getTime()
  const enAnio = (t: Temporada, anio: number) => {
    const [m, d] = typeof t.fecha === "function" ? t.fecha(anio) : t.fecha.split("-").map(Number)
    return new Date(anio, m - 1, d)
  }
  const proxima = (t: Temporada) => {
    if (!t.fecha) return null
    const f = enAnio(t, hoy.getFullYear())
    return f.getTime() < hoy0 ? enAnio(t, hoy.getFullYear() + 1) : f
  }
  return TEMPORADAS.map((t) => {
    const f = proxima(t)
    return { t: { ...t, texto: t.texto.replace("{año}", String((f || hoy).getFullYear())) }, dias: f ? (f.getTime() - hoy0) / 86400000 : 400 }
  })
    .sort((a, b) => a.dias - b.dias)
    .map((x) => x.t)
}

export type ResultadoFiesta = { piezas: { nombre: string; corte: P[][]; grabado: P[][] }[]; dibujo: Dibujo; ancho: number; alto: number; avisos: string[]; errores: string[] }
export const fallo = (e: string): ResultadoFiesta => ({ piezas: [], dibujo: dibujo([]), ancho: 0, alto: 0, avisos: [], errores: [e] })

export function armar(piezas: ResultadoFiesta["piezas"], avisos: string[], vertical = false, sep = 8, porFila = Infinity): ResultadoFiesta {
  // en fila (o en columna, con `vertical`); con `porFila`, en varias filas de arriba abajo
  const trazos: Trazo[] = []
  const colocadas: ResultadoFiesta["piezas"] = []
  const cajas = piezas.map((p) => caja(p.corte))
  const altoFila = Math.max(0, ...cajas.map((c) => c.y1 - c.y0))
  const filas = vertical ? 1 : Math.max(1, Math.ceil(piezas.length / Math.max(1, porFila)))
  let cursor = 0, ancho = 0, alto = 0
  piezas.forEach((p, i) => {
    const c = cajas[i]
    const enFila = vertical ? 0 : Math.floor(i / Math.max(1, porFila))
    if (!vertical && i > 0 && i % Math.max(1, porFila) === 0) cursor = 0
    const y0 = (filas - 1 - enFila) * (altoFila + sep)
    const dx = vertical ? -c.x0 : cursor - c.x0, dy = vertical ? cursor - c.y0 : y0 - c.y0
    const mov = (cs: P[][]) => cs.map((q) => q.map(([x, y]) => [x + dx, y + dy] as P))
    const pz = { nombre: p.nombre, corte: mov(p.corte), grabado: mov(p.grabado) }
    colocadas.push(pz)
    for (const q of pz.corte) trazos.push({ pts: q, cerrado: true, capa: "corte" })
    for (const q of pz.grabado) trazos.push({ pts: q, cerrado: true, capa: "grabado" })
    if (vertical) { cursor += c.y1 - c.y0 + sep; ancho = Math.max(ancho, c.x1 - c.x0); alto = cursor - sep }
    else { cursor += c.x1 - c.x0 + sep; ancho = Math.max(ancho, cursor - sep); alto = filas * altoFila + (filas - 1) * sep }
  })
  return { piezas: colocadas, dibujo: dibujo(trazos), ancho, alto, avisos, errores: [] }
}

/** Flor sólida de cinco pétalos de ancho `w`, centrada en (cx, cy). */
export const florecita = (cx: number, cy: number, w: number): P[] => {
  const r = w * 0.22
  return unirFiguras([circulo(cx, cy, r * 1.1, 32), ...[0, 1, 2, 3, 4].map((i) => { const a = Math.PI / 2 + (i * 2 * Math.PI) / 5; return circulo(cx + Math.cos(a) * r * 1.25, cy + Math.sin(a) * r * 1.25, r, 32) })])[0]
}
/** Huevo de Pascua sólido de alto `h` (más ancho abajo), centrado en (cx, cy). */
const huevo = (cx: number, cy: number, h: number): P[] =>
  Array.from({ length: 64 }, (_, i) => {
    const t = (i / 64) * 2 * Math.PI, y = Math.sin(t)
    // más angosto arriba que abajo
    const k = 0.72 * (1 - 0.18 * y)
    return [cx + (h / 2) * k * Math.cos(t), cy + (h / 2) * y] as P
  })
/** Birrete sólido de ancho `w`: tapa en rombo, gorro abajo y la borla colgando junto al gorro. */
export const birrete = (cx: number, y: number, w: number): P[] => {
  const h = w * 0.28
  const tapa: P[] = [[cx - w / 2, y + h], [cx, y + h * 1.6], [cx + w / 2, y + h], [cx, y + h * 0.4]]
  const gorro: P[] = [[cx - w * 0.3, y + h * 0.75], [cx - w * 0.3, y], [cx, y - h * 0.25], [cx + w * 0.3, y], [cx + w * 0.3, y + h * 0.75]]
  const borla = rect(cx + w * 0.27, y - h * 0.45, cx + w * 0.27 + Math.max(2.6, w * 0.09), y + h * 0.9)
  return unirFiguras([tapa, gorro, borla])[0]
}

/**
 * Calaverita de ancho `w` centrada en (cx, cy): cráneo redondo y quijada, con los ojos y la nariz
 * calados sólo si caben con pared de 1.6 mm (en chico sale la silueta sola). Devuelve el contorno
 * y sus huecos.
 */
export function calaverita(cx: number, cy: number, w: number): P[][] {
  const R = w / 2
  const silueta = unirFiguras([circulo(cx, cy + R * 0.15, R, 48), rect(cx - R * 0.55, cy - R * 0.95, cx + R * 0.55, cy - R * 0.2)])
  const ojo = R * 0.26
  // paredes: entre los ojos quedan 0.8R − 2·ojo = 0.28R; del ojo a la orilla, más
  if (ojo * 2 < 3 || R * 0.8 - ojo * 2 < 1.6) return silueta
  const huecos = [circulo(cx - R * 0.4, cy + R * 0.05, ojo, 24), circulo(cx + R * 0.4, cy + R * 0.05, ojo, 24), [[cx, cy - R * 0.2], [cx - R * 0.12, cy - R * 0.45], [cx + R * 0.12, cy - R * 0.45]] as P[]]
  return restarC(silueta, huecos)
}
/** Engrane sólido de ancho `w` centrado en (cx, cy): ocho dientes trapezoidales. */
export const engranito = (cx: number, cy: number, w: number): P[] => {
  const R = w / 2, r = R * 0.74, n = 8, pts: P[] = []
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI, d = Math.PI / n
    // (la punta del diente, de ±0.42·d: con el engrane más chico, 11.2 mm, mide más de 1.6 mm)
    for (const [ang, rad] of [[a - d * 0.62, r], [a - d * 0.42, R], [a + d * 0.42, R], [a + d * 0.62, r]] as [number, number][]) pts.push([cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad])
  }
  return pts
}
/** Calabaza sólida de ancho `w` centrada en (cx, cy): tres gajos y el tallo. */
export const calabaza = (cx: number, cy: number, w: number): P[] => {
  const h = w * 0.78
  const gajo = (dx: number, k: number): P[] => Array.from({ length: 40 }, (_, i) => { const t = (i / 40) * 2 * Math.PI; return [cx + dx + Math.cos(t) * w * 0.26 * k, cy + Math.sin(t) * h / 2] as P })
  const tallo = rect(cx - w * 0.06, cy + h * 0.38, cx + w * 0.07, cy + h * 0.62)
  return unirFiguras([gajo(-w * 0.22, 1), gajo(w * 0.22, 1), gajo(0, 1.05), tallo])[0]
}

/** Corona de rey sólida (adorno), de ancho w con la base en (cx, y). */
export const coronita = (cx: number, y: number, w: number): P[] => {
  const h = w * 0.7
  return [[cx - w / 2, y], [cx + w / 2, y], [cx + w / 2, y + h], [cx + w / 4, y + h * 0.55], [cx, y + h], [cx - w / 4, y + h * 0.55], [cx - w / 2, y + h]]
}

// ── Letrero o topper calado ──────────────────────────────────────────────────
export type OpcionesLetreroFiesta = {
  texto: string // renglones separados con "/" (máximo 2)
  ancho: number // mm, ancho del letrero
  palitos: number // 0, 1 o 2 (para clavarlo en el pastel o en una maceta)
  largoPalito: number // mm
  adorno: AdornoFiesta
  puente: number // mm de material mínimo
}
export const LETRERO_FIESTA_INICIO: OpcionesLetreroFiesta = { texto: "Felices / Fiestas", ancho: 150, palitos: 2, largoPalito: 70, adorno: "estrellas", puente: 2 }

export function hacerLetreroFiesta(fuente: Fuente, o: OpcionesLetreroFiesta): ResultadoFiesta {
  if (!(o.ancho >= 60 && o.ancho <= 600)) return fallo("El ancho va de 60 a 600 mm.")
  if (!(o.puente >= 1.5 && o.puente <= 8)) return fallo("El puente va de 1.5 a 8 mm.")
  if (!(o.largoPalito >= 30 && o.largoPalito <= 300)) return fallo("El largo del palito va de 30 a 300 mm.")
  if (!Number.isFinite(o.palitos)) return fallo("Pon cuántos palitos lleva (0, 1 o 2).")
  const todos = o.texto.split("/").map((t) => t.trim()).filter(Boolean)
  if (!todos.length) return fallo("Escribe el texto del letrero.")
  if (todos.length > 2) return fallo("El letrero lleva uno o dos renglones: usa una sola / para separarlos.")
  const renglones = todos
  // el ancho pedido es el de todo el letrero, adornos incluidos: se arma una vez, se mide y se
  // ajusta (todo crece casi en proporción al ancho)
  let W = o.ancho
  let r = letreroFiesta(fuente, o, renglones, W)
  // (con mínimos fijos —rieles, puentes, el tamaño mínimo de los adornos— no todo crece en
  // proporción: se reajusta hasta que quede dentro del 1 %)
  for (let i = 0; i < 8 && !r.errores.length && r.ancho > o.ancho * 1.01; i++) {
    W *= o.ancho / r.ancho
    r = letreroFiesta(fuente, o, renglones, W)
  }
  return r
}

function letreroFiesta(fuente: Fuente, o: OpcionesLetreroFiesta, renglones: string[], W: number): ResultadoFiesta {
  const engrosa = Math.max(0.5, o.puente * 0.4)
  const hb = Math.max(o.puente * 1.4, W * 0.025) // grueso de los rieles
  // el renglón de abajo es el grande; el de arriba (si hay) es chico
  const grande = renglones[renglones.length - 1], chico = renglones.length > 1 ? renglones[0] : null
  const abajo = textoCalado(fuente, grande, { x0: -W / 2, x1: W / 2, y0: 0, y1: W * 0.36 }, engrosa)
  if (!abajo.letras.length) return fallo(`La letra no trae ${abajo.faltan.length ? abajo.faltan.join(" ") : "esas letras"}: escribe el texto con letras o elige otra letra.`)
  const piezas: P[][] = [...abajo.letras]
  const anchoAbajo = abajo.ancho
  const rieles: { y: number; x0: number; x1: number }[] = [{ y: abajo.base, x0: -anchoAbajo / 2, x1: anchoAbajo / 2 }]
  let arriba: ReturnType<typeof textoCalado> | null = null
  if (chico) {
    const techo = caja(abajo.letras).y1
    const y0 = techo + hb * 1.5
    arriba = textoCalado(fuente, chico, { x0: -W * 0.46, x1: W * 0.46, y0, y1: y0 + W * 0.22 }, engrosa)
    if (!arriba.letras.length) return fallo(`La letra no trae ${arriba.faltan.length ? arriba.faltan.join(" ") : "esas letras"} (renglón de arriba): escribe el texto con letras o elige otra letra.`)
    piezas.push(...arriba.letras)
    rieles.push({ y: arriba.base, x0: -arriba.ancho / 2, x1: arriba.ancho / 2 })
  }
  // rieles: entran en el pie de las letras y van del mismo ancho, unidos por postes a los lados
  const xR = Math.max(...rieles.map((r) => Math.max(-r.x0, r.x1))) + hb
  const sube = Math.max(hb * 0.5, 2 * engrosa + 1)
  const barras = rieles.map((r) => rect(-xR, r.y - hb * 0.5, xR, r.y + sube))
  if (rieles.length > 1) for (const s of [-1, 1]) barras.push(rect(s * xR - (s > 0 ? hb : 0), rieles[0].y - hb * 0.5, s * xR + (s < 0 ? hb : 0), rieles[1].y + sube))
  let corte = unirC([...piezas, ...barras])
  // adornos en las puntas de los rieles
  const ad: P[][] = [], huecosAd: P[][] = []
  // (con un mínimo: en letreros chicos un adorno de proporción quedaría con puntas de menos de 1.6 mm)
  const s = Math.max(W * 0.09, 8)
  for (const r of rieles.length > 1 ? [rieles[1]] : rieles)
    for (const sx of [-1, 1]) {
      const x = sx * (xR + s * 0.35), y = r.y + hb * 0.2
      if (o.adorno === "estrellas") ad.push(estrella(x, y, s * 0.75, s * 0.33, 5))
      else if (o.adorno === "corazones") ad.push(corazon(x, y, s * 1.2))
      else if (o.adorno === "coronas") ad.push(coronita(x, y - s * 0.3, s * 1.1))
      else if (o.adorno === "flores") ad.push(florecita(x, y, s * 1.45))
      else if (o.adorno === "huevos") ad.push(huevo(x, y, s * 1.25))
      else if (o.adorno === "birretes") ad.push(birrete(x, y - s * 0.25, s * 1.7))
      else if (o.adorno === "calaveras") {
        // la silueta se une; los ojos y la nariz se restan después (la unión los llenaría)
        const k = calaverita(x, y, s * 1.3)
        ad.push(...k.filter((q) => area(q) > 0))
        huecosAd.push(...k.filter((q) => area(q) < 0).map((q) => [...q].reverse()))
      }
      else if (o.adorno === "calabazas") ad.push(calabaza(x, y, s * 1.4))
      else if (o.adorno === "engranes") ad.push(engranito(x, y, s * 1.4))
    }
  corte = unirC([...corte, ...unirFiguras(ad)])
  if (huecosAd.length) corte = restarC(corte, huecosAd)
  // palitos con punta, desde el riel de abajo
  const yR = rieles[0].y - hb * 0.5
  const wp = Math.max(4, W * 0.035)
  const n = Math.max(0, Math.min(2, Math.round(o.palitos)))
  const xs = n === 1 ? [0] : n === 2 ? [-xR * 0.55, xR * 0.55] : []
  // el largo libre se cuenta desde lo más bajo del letrero (las colas de la p o la f cuelgan del riel)
  const punta = Math.min(yR, caja(corte).y0) - o.largoPalito
  const palitos = xs.map((x) => [[x - wp / 2, yR + 0.1], [x - wp / 2, punta + wp], [x, punta], [x + wp / 2, punta + wp], [x + wp / 2, yR + 0.1]] as P[])
  corte = unirC([...corte, ...unirFiguras(palitos)])
  corte = puentearIslas(corte, W, Math.max(1.6, o.puente * 0.8), Math.max(2, o.puente))
  const avisos: string[] = []
  const faltan = [...new Set([...abajo.faltan, ...(arriba?.faltan || [])])]
  if (faltan.length) avisos.push(`La letra no trae: ${faltan.join(" ")}. Quítalos o elige otra letra.`)
  if (abajo.alto < 12) avisos.push(`Las letras quedan de ${abajo.alto.toFixed(0)} mm: con texto largo conviene dos renglones (sepáralos con /) o un letrero más ancho.`)
  if (exteriores(corte).length !== 1) avisos.push("El letrero quedó en partes; prueba otra letra o un letrero más ancho.")
  if (n > 0) avisos.push("Para pastel: el MDF no es apto para alimentos. Córtalo en acrílico apto para alimentos o pon una base (oblea o papel) entre el palito y el pastel.")
  return armar([{ nombre: "Letrero", corte, grabado: [] }], avisos)
}

// ── Corona de Reyes ──────────────────────────────────────────────────────────
export type FormaCorona = "picos" | "perlas" | "almenas"
export const FORMAS_CORONA: { id: FormaCorona; nombre: string }[] = [
  { id: "picos", nombre: "Picos" },
  { id: "perlas", nombre: "Picos con perla" },
  { id: "almenas", nombre: "Almenas" },
]
export type OpcionesCorona = {
  cabeza: number // mm, contorno de la cabeza
  alto: number // mm
  puntas: number
  forma: FormaCorona
  nombre: string // se graba en la banda (puede ir vacío)
  hoja: number // mm, el largo máximo de la hoja (si no cabe, sale en dos partes)
  traslape: number // mm que se enciman las puntas para cerrar
}
export const CORONA_INICIO: OpcionesCorona = { cabeza: 520, alto: 90, puntas: 7, forma: "perlas", nombre: "Mateo", hoja: 600, traslape: 40 }

/** Medidas del cierre: la pestaña entra por una ranura y la traba la punta de flecha. */
export function medidasCierre(hb: number) {
  return { cuello: hb * 0.42, ranura: hb * 0.56, flecha: hb * 0.78, largoPestana: 16, anchoRanura: 1.4 }
}

/** Una tira de corona de largo `L` (sin contar la pestaña): ranuras a la izquierda, pestaña a la derecha. */
/** Posición (mm desde la orilla) de las tres ranuras de cierre: la del medio da la medida pedida y
 * las otras dos, 8 mm más floja o más apretada. */
export const posRanuras = (traslape: number) => [traslape * 0.45 - 8, traslape * 0.45, traslape * 0.45 + 8]

/** Alto de la banda de la corona (lo de abajo de los picos). */
export const bandaCorona = (o: Pick<OpcionesCorona, "alto">) => o.alto * 0.42

function tiraCorona(L: number, o: OpcionesCorona, puntas: number): P[][] {
  const H = o.alto, hb = bandaCorona(o), alto = H - hb
  const m = medidasCierre(hb)
  // banda con la pestaña de flecha a la derecha
  const yc = hb / 2
  const banda: P[] = [[0, 0], [L, 0], [L, yc - m.cuello / 2], [L + m.largoPestana * 0.55, yc - m.cuello / 2], [L + m.largoPestana * 0.55, yc - m.flecha / 2], [L + m.largoPestana, yc], [L + m.largoPestana * 0.55, yc + m.flecha / 2], [L + m.largoPestana * 0.55, yc + m.cuello / 2], [L, yc + m.cuello / 2], [L, hb], [0, hb]]
  const figuras: P[][] = [banda]
  // picos repartidos en la banda, dejando libre el traslape de la izquierda
  const x0 = o.traslape * 0.6, x1 = L - 4, paso = (x1 - x0) / puntas
  for (let i = 0; i < puntas; i++) {
    const a = x0 + i * paso, b = a + paso, c = (a + b) / 2
    if (o.forma === "almenas") figuras.push(rect(a + paso * 0.18, hb - 1, b - paso * 0.18, hb + alto * 0.55))
    else {
      figuras.push([[a, hb - 1], [b, hb - 1], [c, hb + alto * (o.forma === "perlas" ? 0.86 : 1)]])
      // la perla baja sobre la punta del pico (se enciman: no se suelta al redondear)
      if (o.forma === "perlas") {
        const r = Math.max(4, paso * 0.13), punta = hb + alto * 0.86
        figuras.push(circulo(c, punta - r * 0.6, r, 28))
        // cuello de 4.5 mm bajo la perla hasta donde el pico ya es así de ancho (los picos angostos
        // se adelgazan junto a la perla y el redondeo de 1.5 mm los cortaría)
        const d = (4.5 * alto * 0.86) / Math.max(1, b - a)
        figuras.push(rect(c - 2.25, punta - d - 1, c + 2.25, punta - r * 0.6))
      }
    }
  }
  let tira = unirFiguras(figuras)
  // puntas redondeadas (no pican): se abre y se cierra 1.5 mm
  tira = desplazarC(desplazarC(tira, -1.5), 1.5)
  // ranuras de cierre en el traslape: tres, para ajustar
  const ranuras = posRanuras(o.traslape).map((x) => rect(x - m.anchoRanura / 2, yc - m.ranura / 2, x + m.anchoRanura / 2, yc + m.ranura / 2))
  return restarC(tira, ranuras)
}

export function hacerCoronaReyes(fuente: Fuente | null, o: OpcionesCorona): ResultadoFiesta {
  if (!(o.cabeza >= 380 && o.cabeza <= 650)) return fallo("El contorno de la cabeza va de 38 a 65 cm.")
  if (!(o.alto >= 50 && o.alto <= 160)) return fallo("El alto va de 50 a 160 mm.")
  if (!(o.traslape >= 30 && o.traslape <= 80)) return fallo("El traslape va de 30 a 80 mm.")
  if (!(o.hoja >= 250 && o.hoja <= 1500)) return fallo("El largo de la hoja va de 250 a 1500 mm.")
  if (!Number.isFinite(o.puntas)) return fallo("Pon cuántas puntas lleva la corona.")
  const puntas = Math.max(3, Math.min(14, Math.round(o.puntas)))
  const m = medidasCierre(bandaCorona(o))
  // la pestaña (en x = L) entra en la ranura del medio: lo que rodea la cabeza es L menos la posición
  // de esa ranura. En una pieza L = cabeza + eso; si no cabe en la hoja, dos de cabeza/2 + eso.
  const enRanura = posRanuras(o.traslape)[1]
  const largoUna = o.cabeza + enRanura
  const partes = largoUna + m.largoPestana <= o.hoja ? 1 : 2
  const L = partes === 1 ? largoUna : o.cabeza / 2 + enRanura
  if (L + m.largoPestana > o.hoja) return fallo("No cabe ni en dos partes: usa una hoja más larga.")
  const piezas: ResultadoFiesta["piezas"] = []
  for (let i = 0; i < partes; i++) {
    const corte = tiraCorona(L, o, partes === 1 ? puntas : i === 0 ? Math.ceil(puntas / 2) : Math.floor(puntas / 2))
    let grabado: P[][] = []
    if (fuente && o.nombre.trim() && i === 0) {
      const hb = bandaCorona(o)
      grabado = textoEnCaja(fuente, o.nombre.trim(), { x0: o.traslape + 6, x1: L - 8, y0: hb * 0.18, y1: hb * 0.82 }).pts
    }
    piezas.push({ nombre: partes === 1 ? "Corona" : `Corona, parte ${i + 1}`, corte, grabado })
  }
  const avisos: string[] = ["Córtala en cartulina, papel kraft grueso o foami (en MDF no se dobla)."]
  if (fuente && o.nombre.trim()) avisos.push("El nombre va en la capa de grabado: márcalo con poca potencia.")
  if (piezas.some((p) => exteriores(p.corte).length !== 1)) avisos.push("La corona quedó en partes: prueba menos puntas o más alto.")
  if (partes === 2) avisos.push("No cabe en la hoja: sale en dos partes que se unen con la misma pestaña y ranura.")
  if (fuente && o.nombre.trim()) {
    const faltan = letrasQueFaltan(fuente, o.nombre)
    if (faltan.length) avisos.push(`La letra no trae: ${faltan.join(" ")}. Quítalos o elige otra letra.`)
  }
  return armar(piezas, avisos, true)
}
