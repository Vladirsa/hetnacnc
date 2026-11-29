// Lámpara LED de acrílico con nombres (2D Studio › Fiestas, San Valentín): una placa de acrílico
// con una pestaña abajo que entra en la ranura de una base con luz; lo grabado es lo que se
// ilumina. Se corta la silueta (corazón, rectángulo o arco) y se graban los dos nombres con un
// corazón o "&" entre ellos y, si se quiere, la fecha. Pura (sin DOM).
import type { P } from "./geo2d"
import type { Fuente } from "./letreros"
import { letrasQueFaltan, textoEnCaja } from "./adornosApellido"
import { type ResultadoFiesta, armar, fallo } from "./fiestas"
import { anchoEnY, area, caja, corazon, desplazarC, rect, restarC, unirFiguras } from "./poligonos"

export type FormaLampara = "corazon" | "rectangulo" | "arco"
export const FORMAS_LAMPARA: { id: FormaLampara; nombre: string }[] = [
  { id: "corazon", nombre: "Corazón" },
  { id: "rectangulo", nombre: "Rectángulo" },
  { id: "arco", nombre: "Arco" },
]
export type SeparadorLampara = "corazon" | "&" | "y"
export const SEPARADORES_LAMPARA: { id: SeparadorLampara; nombre: string }[] = [
  { id: "corazon", nombre: "Corazón" },
  { id: "&", nombre: "&" },
  { id: "y", nombre: "y" },
]

export type OpcionesLampara = {
  forma: FormaLampara
  nombre1: string
  nombre2: string
  separador: SeparadorLampara
  fecha: string // renglón chico abajo (vacío = sin fecha)
  ancho: number // mm de la placa
  alto: number // mm de la placa, sin la pestaña
  largoRanura: number // mm: lo largo de la ranura de la base
  fondoRanura: number // mm: lo hondo de la ranura (lo que entra la pestaña)
  espejo: boolean // grabado al revés, para grabar por detrás
}
// (las medidas de la ranura son un ejemplo: cada base trae la suya)
export const LAMPARA_INICIO: OpcionesLampara = { forma: "corazon", nombre1: "Ana", nombre2: "Luis", separador: "corazon", fecha: "14 · 02 · 2027", ancho: 180, alto: 160, largoRanura: 100, fondoRanura: 8, espejo: false }

/** Margen del grabado a la orilla de la placa (mm). */
export const MARGEN_GRABADO = 6
/** Lo que la pestaña sale más corta que la ranura, para que entre (mm). */
export const HOLGURA_PESTANA = 0.4
/** Base plana que queda a cada lado de la pestaña, donde la placa se apoya en la base (mm). */
export const HOMBRO = 8

/**
 * Silueta de la placa, de `W`×`H` con la orilla de abajo plana en y = 0 y de al menos `piso` mm de
 * ancho ahí (`piso` ≤ W).
 */
function silueta(forma: FormaLampara, W: number, H: number, piso: number): P[] {
  if (forma === "rectangulo") {
    // esquinas redondeadas, sin comerse la base plana
    const r = Math.max(0, Math.min(Math.min(W, H) * 0.08, (W - piso) / 2))
    const R = r > 0.01 ? desplazarC(desplazarC([rect(0, 0, W, H)], -r), r) : [rect(0, 0, W, H)]
    return R[0].map(([x, y]) => [x - W / 2, y] as P)
  }
  if (forma === "arco") {
    // costados rectos y arriba media elipse (un medio círculo si el alto alcanza)
    const R = W / 2, ry = Math.min(R, H * 0.7), recto = H - ry
    const tapa: P[] = Array.from({ length: 121 }, (_, i) => { const t = (i / 120) * Math.PI; return [R * Math.cos(t), recto + ry * Math.sin(t)] as P })
    return [[R, 0], ...tapa, [-R, 0]] as P[]
  }
  // corazón sobre un zócalo plano (donde entra la pestaña): la punta se hunde en el zócalo
  const zocalo = Math.max(10, H * 0.08)
  const c = corazon(0, 0, 100, 48)
  const b = caja([c])
  const hC = H - zocalo * 0.4
  const enMedida = c.map(([x, y]) => [(x / (b.x1 - b.x0)) * W, zocalo * 0.4 + ((y - b.y0) / (b.y1 - b.y0)) * hC] as P)
  // (lo redondeado de las esquinas va por fuera de la base plana)
  const r = Math.max(0, Math.min(4, zocalo * 0.3, (W - piso) / 2))
  const zw = piso / 2 + r
  const base = r > 0.01 ? desplazarC(desplazarC([rect(-zw, 0, zw, zocalo)], -r), r)[0] : rect(-zw, 0, zw, zocalo)
  return unirFiguras([enMedida, base]).sort((a, z) => area(z) - area(a))[0]
}

/** Lo que se escribe sin los caracteres invisibles (unidores y selectores de los emojis). */
const visible = (t: string) => t.replace(/[\u200B-\u200D\uFE00-\uFE0F]/g, "").trim()

type Fila = { tipo: "nombre" | "separador" | "fecha"; t: string; peso: number }

export function hacerLampara(fuente: Fuente, o: OpcionesLampara): ResultadoFiesta {
  if (!(o.ancho >= 80 && o.ancho <= 400)) return fallo("El ancho va de 80 a 400 mm.")
  if (!(o.alto >= 80 && o.alto <= 400)) return fallo("El alto va de 80 a 400 mm.")
  if (!(o.fondoRanura >= 3 && o.fondoRanura <= 30)) return fallo("Lo hondo de la ranura va de 3 a 30 mm.")
  const maxRanura = o.ancho - 2 * HOMBRO
  if (!(o.largoRanura >= 20 && o.largoRanura <= maxRanura)) return fallo(`El largo de la ranura va de 20 mm a ${Math.round(maxRanura)} mm (el ancho de la placa menos ${2 * HOMBRO}).`)
  const n1 = visible(o.nombre1), n2 = visible(o.nombre2), fecha = visible(o.fecha)
  if (!n1 && !n2) return fallo("Escribe al menos un nombre.")
  // lo que la letra no trae: si es todo el renglón, error; si es una parte, aviso
  const faltan = new Set<string>()
  for (const t of [n1, n2, fecha].filter(Boolean)) {
    const f = letrasQueFaltan(fuente, t)
    if (Array.from(t).filter((ch) => ch.trim()).every((ch) => f.includes(ch))) return fallo(`La letra no trae ${f.join(" ")}: escribe el texto con letras o elige otra letra.`)
    f.forEach((ch) => faltan.add(ch))
  }
  const W = o.ancho, H = o.alto
  const largoPestana = o.largoRanura - HOLGURA_PESTANA
  // la placa: silueta con base plana de la pestaña más el hombro de cada lado, y la pestaña abajo
  const sil = silueta(o.forma, W, H, largoPestana + 2 * HOMBRO)
  const pestana = rect(-largoPestana / 2, -o.fondoRanura, largoPestana / 2, 0.5)
  const corte = unirFiguras([sil, pestana])
  // grabado: dentro de la silueta con margen, por encima de la orilla de abajo
  const zona = restarC(desplazarC([sil], -MARGEN_GRABADO), [rect(-W, -o.fondoRanura - 1, W, MARGEN_GRABADO)]).filter((p) => area(p) > 0)
  const zc = caja(zona)
  // renglones de arriba abajo: nombre, separador, nombre y la fecha (chica)
  const filas: Fila[] = []
  if (n1) filas.push({ tipo: "nombre", t: n1, peso: 1 })
  if (n1 && n2) filas.push({ tipo: "separador", t: o.separador, peso: 0.55 })
  if (n2) filas.push({ tipo: "nombre", t: n2, peso: 1 })
  if (fecha) filas.push({ tipo: "fecha", t: fecha, peso: 0.4 })
  // (en el corazón, debajo de los lóbulos y arriba de la punta; en el arco, debajo de la curva cerrada)
  const techo = zc.y0 + (zc.y1 - zc.y0) * (o.forma === "corazon" ? 0.76 : o.forma === "arco" ? 0.86 : 1)
  const piso = zc.y0 + (zc.y1 - zc.y0) * (o.forma === "corazon" ? 0.2 : 0)
  const sep = (techo - piso) * 0.06
  const unidad = (techo - piso - sep * (filas.length - 1)) / filas.reduce((s, f) => s + f.peso, 0)
  let grabado: P[][] = []
  let y = techo
  let altoNombre = Infinity
  for (const f of filas) {
    const h = unidad * f.peso, y0 = y - h
    // el ancho de la zona donde el renglón es más angosto (su pie, su centro o su techo)
    const ancho = Math.min(...[y0 + h * 0.05, y0 + h / 2, y - h * 0.05].map((yy) => anchoEnY(zona, yy))) * 0.92
    if (f.tipo === "separador" && f.t === "corazon") grabado.push(corazon(0, y0 + h / 2, Math.min(h * 1.05, ancho), 24))
    else {
      const t = textoEnCaja(fuente, f.t, { x0: -ancho / 2, x1: ancho / 2, y0, y1: y })
      grabado.push(...t.pts)
      if (f.tipo === "nombre" && t.pts.length) { const k = caja(t.pts); altoNombre = Math.min(altoNombre, k.y1 - k.y0) }
    }
    y = y0 - sep
  }
  if (o.espejo) grabado = grabado.map((p) => p.map(([x, yy]) => [-x, yy] as P).reverse())
  const avisos: string[] = [
    `La pestaña mide ${largoPestana.toFixed(1)} × ${o.fondoRanura.toFixed(1)} mm: mide la ranura de tu base y pon su largo y su fondo (las medidas de partida son un ejemplo). El acrílico debe ser del grueso de la ranura.`,
    "Corta la silueta y graba los nombres: lo grabado es lo que se ilumina.",
  ]
  if (faltan.size) avisos.push(`La letra no trae: ${[...faltan].join(" ")}. Quítalos o elige otra letra.`)
  if (o.espejo) avisos.push("El grabado sale al revés, para grabarlo por detrás de la placa: así se ve derecho por el frente.")
  if (altoNombre < 10) avisos.push(`Los nombres quedan de ${altoNombre.toFixed(0)} mm: con nombres largos conviene una placa más ancha.`)
  return armar([{ nombre: "Lámpara", corte, grabado }], avisos)
}
