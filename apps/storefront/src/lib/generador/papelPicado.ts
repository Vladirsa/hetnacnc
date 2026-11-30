// Papel picado en MDF, papel o vinil (2D Studio › Fiestas, Día de Muertos y Fiestas Patrias):
// una hoja con calados de figuras repetidas, una ventana con un texto al centro (opcional),
// la orilla de abajo en ondas o picos y barrenos arriba para el cordón.
// Se arma como una hoja sólida menos huecos: ningún hueco encierra material (salvo las letras,
// que se apoyan en su riel) y entre hueco y hueco, y hasta la orilla, queda al menos el puente;
// así sale de una sola pieza por construcción. Pura (sin DOM).
import type { P } from "./geo2d"
import type { Fuente } from "./letreros"
import { avisoFaltan, puentearIslas, revisarLetras, textoCalado, visible } from "./adornosApellido"
import { type ResultadoFiesta, armar, fallo, florecita } from "./fiestas"
import { circulo, corazon, estrella, exteriores, rect, restarC, unirC, unirFiguras } from "./poligonos"

export type MotivoPicado = "calaveras" | "flores" | "estrellas" | "corazones" | "rombos"
export const MOTIVOS_PICADO: { id: MotivoPicado; nombre: string }[] = [
  { id: "calaveras", nombre: "Calaveras" },
  { id: "flores", nombre: "Flores" },
  { id: "estrellas", nombre: "Estrellas" },
  { id: "corazones", nombre: "Corazones" },
  { id: "rombos", nombre: "Rombos" },
]
export type OrillaPicado = "ondas" | "picos" | "recta"
export const ORILLAS_PICADO: { id: OrillaPicado; nombre: string }[] = [
  { id: "ondas", nombre: "Ondas" },
  { id: "picos", nombre: "Picos" },
  { id: "recta", nombre: "Recta" },
]

export type OpcionesPicado = {
  texto: string // en la ventana del centro (vacío = sin ventana, todo figuras)
  motivo: MotivoPicado
  orilla: OrillaPicado
  ancho: number // mm
  alto: number // mm
  figura: number // mm, tamaño de cada figura
  puente: number // mm de material mínimo entre huecos
}
export const PICADO_INICIO: OpcionesPicado = { texto: "Día de Muertos", motivo: "calaveras", orilla: "ondas", ancho: 300, alto: 220, figura: 30, puente: 2.5 }
/** Más figuras que esto no aportan y alentan el cálculo. */
export const MAX_FIGURAS = 160

/** Hueco de una figura centrada en (cx, cy) que cabe en un cuadro de lado `s` (contornos en sentido contrario a las manecillas). */
function hueco(m: MotivoPicado, cx: number, cy: number, s: number, puente: number): P[][] {
  if (m === "estrellas") return [estrella(cx, cy, s / 2, s * 0.22, 5)]
  if (m === "corazones") return [corazon(cx, cy - s * 0.04, s * 0.95, 20)]
  if (m === "flores") return [florecita(cx, cy, s * 0.95)]
  if (m === "rombos") return [[[cx, cy - s / 2], [cx + s * 0.32, cy], [cx, cy + s / 2], [cx - s * 0.32, cy]]]
  // calavera: la silueta es el hueco y los ojos quedan de material (unidos a la frente por un
  // puente para no quedar sueltos), si caben con el puente
  const R = s / 2
  const sil = unirFiguras([circulo(cx, cy + R * 0.12, R * 0.92, 40), rect(cx - R * 0.5, cy - R * 0.92, cx + R * 0.5, cy - R * 0.2)])
  const ojo = R * 0.24
  if (ojo * 2 < puente * 1.5) return sil
  // el material que queda: cada ojo con su puente hasta la orilla de arriba
  const islas = [-1, 1].flatMap((lado) => [circulo(cx + lado * R * 0.38, cy + R * 0.1, ojo, 20), rect(cx + lado * R * 0.38 - puente / 2, cy + R * 0.1, cx + lado * R * 0.38 + puente / 2, cy + R * 1.2)])
  return restarC(sil, unirFiguras(islas))
}

export function hacerPapelPicado(fuente: Fuente, o: OpcionesPicado): ResultadoFiesta {
  if (!(o.ancho >= 100 && o.ancho <= 800)) return fallo("El ancho va de 100 a 800 mm.")
  if (!(o.alto >= 80 && o.alto <= 800)) return fallo("El alto va de 80 a 800 mm.")
  if (!(o.puente >= 1.5 && o.puente <= 8)) return fallo("El puente va de 1.5 a 8 mm.")
  if (!(o.figura >= 10 && o.figura <= Math.min(o.ancho, o.alto) / 3)) return fallo(`El tamaño de cada figura va de 10 a ${Math.floor(Math.min(o.ancho, o.alto) / 3)} mm.`)
  const texto = visible(o.texto)
  const letras = revisarLetras(fuente, [texto])
  if (letras.error) return fallo(letras.error)
  const W = o.ancho, H = o.alto, p = o.puente
  // orilla de abajo: ondas o picos que cuelgan
  const hOrilla = o.orilla === "recta" ? 0 : Math.max(6, Math.min(H * 0.08, 18))
  const nOndas = Math.max(4, Math.round(W / (hOrilla * 2.4 || 1)))
  const paso = W / nOndas
  // cada onda es medio óvalo que cuelga; cada pico, un triángulo
  const ondas: P[][] = o.orilla === "recta" ? [] : Array.from({ length: nOndas }, (_, i) => {
    const x0 = i * paso, cx = x0 + paso / 2
    if (o.orilla === "picos") return [[x0, hOrilla + 0.5], [cx, 0], [x0 + paso, hOrilla + 0.5]] as P[]
    return [...Array.from({ length: 25 }, (_, k) => { const t = Math.PI + (k / 24) * Math.PI; return [cx + Math.cos(t) * (paso / 2), hOrilla + Math.sin(t) * hOrilla] as P }), [x0 + paso, hOrilla + 0.5], [x0, hOrilla + 0.5]] as P[]
  })
  const hoja = unirFiguras([rect(0, hOrilla, W, H), ...ondas])
  // zonas: banda de arriba (barrenos del cordón), marco, y el campo de figuras
  const banda = Math.max(10, H * 0.07)
  const marco = Math.max(p * 2, 5)
  const campo = { x0: marco, x1: W - marco, y0: hOrilla + marco, y1: H - banda - marco / 2 }
  const huecos: P[][] = []
  // barrenos para el cordón en la banda de arriba
  const nBarr = Math.max(2, Math.round(W / 100) + 1)
  for (let i = 0; i < nBarr; i++) huecos.push(circulo(marco + 4 + (i * (W - 2 * marco - 8)) / (nBarr - 1), H - banda / 2, Math.min(3, banda * 0.2), 20))
  // ventana del texto al centro (si hay texto)
  let ventana: { x0: number; x1: number; y0: number; y1: number } | null = null
  if (texto) {
    const altoV = Math.max(o.figura * 1.1, (campo.y1 - campo.y0) * 0.3)
    const cy = (campo.y0 + campo.y1) / 2
    ventana = { x0: campo.x0 + p, x1: campo.x1 - p, y0: cy - altoV / 2, y1: cy + altoV / 2 }
  }
  // figuras en cuadrícula, saltando la ventana; cada figura cabe en su celda con el puente alrededor
  const celda = o.figura + p
  const cols = Math.max(1, Math.floor((campo.x1 - campo.x0) / celda)), filas = Math.max(1, Math.floor((campo.y1 - campo.y0) / celda))
  const dx = (campo.x1 - campo.x0) / cols, dy = (campo.y1 - campo.y0) / filas
  const avisos: string[] = []
  let n = 0, sobran = 0
  for (let f = 0; f < filas; f++)
    for (let c = 0; c < cols; c++) {
      const cx = campo.x0 + dx * (c + 0.5), cy = campo.y0 + dy * (f + 0.5)
      if (ventana && cy + o.figura / 2 + p > ventana.y0 && cy - o.figura / 2 - p < ventana.y1) continue
      if (n >= MAX_FIGURAS) { sobran++; continue }
      // en tablero: las celdas alternas llevan un rombo chico (como el papel picado de verdad)
      const m: MotivoPicado = (f + c) % 2 === 1 && o.motivo !== "rombos" ? "rombos" : o.motivo
      huecos.push(...hueco(m, cx, cy, m === "rombos" && o.motivo !== "rombos" ? o.figura * 0.7 : o.figura, p))
      n++
    }
  if (sobran) avisos.push(`Sólo caben ${MAX_FIGURAS} figuras: agranda las figuras o achica la hoja.`)
  let corte = restarC(hoja, huecos)
  let altoLetra = 0
  if (ventana && texto) {
    // la ventana se calca y las letras quedan de material, apoyadas en un riel que cruza la ventana
    const engrosa = Math.max(0.5, p * 0.4)
    const tc = textoCalado(fuente, texto, { x0: ventana.x0 + p, x1: ventana.x1 - p, y0: ventana.y0 + p, y1: ventana.y1 - p }, engrosa)
    altoLetra = tc.alto
    const hb = Math.max(p * 1.2, 3)
    const riel = rect(ventana.x0 - 1, tc.base - hb * 0.5, ventana.x1 + 1, tc.base + Math.max(hb * 0.5, 2 * engrosa + 1))
    const huecoV = restarC([rect(ventana.x0, ventana.y0, ventana.x1, ventana.y1)], unirC([...tc.letras, riel]))
    corte = restarC(corte, huecoV)
    corte = puentearIslas(corte, H, Math.max(1.6, p * 0.8), Math.max(2, p))
  }
  if (letras.faltan.length) avisos.push(avisoFaltan(letras.faltan))
  if (ventana && altoLetra < 12) avisos.push(`Las letras quedan de ${altoLetra.toFixed(0)} mm: con texto largo conviene una hoja más ancha.`)
  if (exteriores(corte).length !== 1) avisos.push("El papel picado quedó en partes; prueba figuras más grandes o un puente mayor.")
  avisos.push("En MDF de 3 mm, cartulina o vinil. Pasa un cordón por los barrenos de arriba y cuelga varios en fila.")
  return armar([{ nombre: "Papel picado", corte, grabado: [] }], avisos)
}
