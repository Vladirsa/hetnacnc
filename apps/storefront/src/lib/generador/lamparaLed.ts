// Lámpara LED de acrílico con nombres (2D Studio › Fiestas, San Valentín): una placa de acrílico
// con una pestaña abajo que entra en la ranura de una base con luz; lo grabado es lo que se
// ilumina. Se corta la silueta (corazón, rectángulo o arco) y se graban los dos nombres con un
// corazón o "&" entre ellos y, si se quiere, la fecha. Pura (sin DOM).
import type { P } from "./geo2d"
import type { Fuente } from "./letreros"
import { letrasQueFaltan, textoEnCaja } from "./adornosApellido"
import { type ResultadoFiesta, armar, fallo } from "./fiestas"
import { area, caja, circulo, corazon, desplazarC, rect, restarC, unirC, unirFiguras } from "./poligonos"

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
  holgura: number // mm que la pestaña sale más corta que la ranura
  espejo: boolean // grabado al revés, para grabar por detrás
}
// (las medidas de la ranura son un ejemplo: cada base trae la suya)
export const LAMPARA_INICIO: OpcionesLampara = { forma: "corazon", nombre1: "Ana", nombre2: "Luis", separador: "corazon", fecha: "14 · 02 · 2027", ancho: 180, alto: 160, largoRanura: 100, fondoRanura: 8, holgura: 0.4, espejo: false }

/** Margen del grabado a la orilla de la placa (mm). */
export const MARGEN_GRABADO = 6

/** Ancho de la silueta a la altura `y` (la distancia entre su orilla izquierda y la derecha). */
function anchoA(c: P[], y: number): number {
  let x0 = Infinity, x1 = -Infinity
  for (let i = 0; i < c.length; i++) {
    const [ax, ay] = c[i], [bx, by] = c[(i + 1) % c.length]
    if ((ay - y) * (by - y) <= 0 && ay !== by) { const x = ax + ((y - ay) / (by - ay)) * (bx - ax); x0 = Math.min(x0, x); x1 = Math.max(x1, x) }
  }
  return x1 > x0 ? x1 - x0 : 0
}

/** Silueta de la placa con la orilla de abajo plana en y = 0, de `W`×`H`, con al menos `piso` mm de base. */
function silueta(forma: FormaLampara, W: number, H: number, piso: number): P[] {
  if (forma === "rectangulo") {
    const r = Math.min(W, H) * 0.08
    return desplazarC(desplazarC([rect(0, 0, W, H)], -r), r).map((p) => p.map(([x, y]) => [x - W / 2, y] as P))[0]
  }
  if (forma === "arco") {
    const R = W / 2, alto = Math.max(H - R, 0)
    const arco = restarC(unirC([rect(-R, 0, R, alto + 0.01), circulo(0, alto, R, 120)]), [rect(-W, -W, W, 0)])
    return arco.filter((p) => area(p) > 0).sort((a, b) => area(b) - area(a))[0]
  }
  // corazón sobre un zócalo plano (donde entra la pestaña): la punta se hunde en el zócalo
  const zocalo = Math.max(10, H * 0.08)
  const c = corazon(0, 0, 100, 48)
  const b = caja([c])
  const hC = H - zocalo * 0.4
  const corazonW = c.map(([x, y]) => [(x / (b.x1 - b.x0)) * W, zocalo * 0.6 + ((y - b.y0) / (b.y1 - b.y0)) * hC - zocalo * 0.6 + zocalo * 0.4] as P)
  const r = Math.min(4, zocalo * 0.3)
  const base = desplazarC(desplazarC([rect(-piso / 2, 0, piso / 2, zocalo)], -r), r)[0]
  return unirFiguras([corazonW, base]).sort((a, z) => area(z) - area(a))[0]
}

export function hacerLampara(fuente: Fuente, o: OpcionesLampara): ResultadoFiesta {
  if (!(o.ancho >= 80 && o.ancho <= 400)) return fallo("El ancho va de 80 a 400 mm.")
  if (!(o.alto >= 80 && o.alto <= 400)) return fallo("El alto va de 80 a 400 mm.")
  if (!(o.holgura >= 0 && o.holgura <= 2)) return fallo("La holgura va de 0 a 2 mm.")
  if (!(o.fondoRanura >= 3 && o.fondoRanura <= 30)) return fallo("Lo hondo de la ranura va de 3 a 30 mm.")
  if (!(o.largoRanura >= 20 && o.largoRanura <= o.ancho - 10)) return fallo(`El largo de la ranura va de 20 mm a ${Math.round(o.ancho - 10)} mm (el ancho de la placa menos 10).`)
  const n1 = o.nombre1.trim(), n2 = o.nombre2.trim(), fecha = o.fecha.trim()
  if (!n1 && !n2) return fallo("Escribe al menos un nombre.")
  for (const t of [n1, n2, fecha].filter(Boolean))
    if (!textoEnCaja(fuente, t, { x0: 0, x1: 100, y0: 0, y1: 20 }).pts.length) return fallo(`La letra no trae ${letrasQueFaltan(fuente, t).join(" ") || "esas letras"}: escribe el texto con letras o elige otra letra.`)
  const W = o.ancho, H = o.alto
  const largoPestana = o.largoRanura - o.holgura
  // la placa: silueta con base plana de al menos la pestaña más 10 mm por lado, y la pestaña abajo
  const sil = silueta(o.forma, W, H, largoPestana + 20)
  const pestana = rect(-largoPestana / 2, -o.fondoRanura, largoPestana / 2, 0.5)
  const corte = unirFiguras([sil, pestana])
  // grabado: dentro de la silueta con margen, por encima de la ranura
  const zona = restarC(desplazarC([sil], -MARGEN_GRABADO), [rect(-W, -o.fondoRanura - 1, W, MARGEN_GRABADO)])
  const zc = caja(zona)
  // renglones de arriba abajo: nombre, separador, nombre, fecha (chica). La caja de cada uno se
  // ajusta al ancho de la zona a su altura.
  const filas: { t: string | "♥"; peso: number }[] = []
  if (n1) filas.push({ t: n1, peso: 1 })
  if (n1 && n2) filas.push({ t: o.separador === "corazon" ? "♥" : o.separador, peso: 0.55 })
  if (n2) filas.push({ t: n2, peso: 1 })
  if (fecha) filas.push({ t: fecha, peso: 0.4 })
  // el corazón tiene la parte de arriba más ancha: el texto va de un poco abajo de los lóbulos
  // (en el corazón, debajo de los lóbulos y arriba de la punta; en el arco, debajo de la curva cerrada)
  const techo = zc.y0 + (zc.y1 - zc.y0) * (o.forma === "corazon" ? 0.76 : o.forma === "arco" ? 0.86 : 1)
  const piso = zc.y0 + (zc.y1 - zc.y0) * (o.forma === "corazon" ? 0.2 : 0)
  const sep = (techo - piso) * 0.06
  const total = filas.reduce((s, f) => s + f.peso, 0)
  const unidad = (techo - piso - sep * (filas.length - 1)) / total
  let grabado: P[][] = []
  let y = techo
  let altoMin = Infinity
  for (const f of filas) {
    const h = unidad * f.peso, y0 = y - h
    const ancho = Math.min(...[y0 + h * 0.05, y0 + h / 2, y - h * 0.05].map((yy) => Math.max(0, ...zona.filter((p) => area(p) > 0).map((p) => anchoA(p, yy))))) * 0.92
    if (f.t === "♥") grabado.push(corazon(0, y0 + h / 2, Math.min(h * 1.05, ancho), 24))
    else {
      const t = textoEnCaja(fuente, f.t, { x0: -ancho / 2, x1: ancho / 2, y0, y1: y })
      grabado.push(...t.pts)
      if (f.peso === 1) altoMin = Math.min(altoMin, caja(t.pts).y1 - caja(t.pts).y0)
    }
    y = y0 - sep
  }
  if (o.espejo) grabado = grabado.map((p) => p.map(([x, yy]) => [-x, yy] as P).reverse())
  const avisos: string[] = [
    `La pestaña mide ${largoPestana.toFixed(1)} × ${o.fondoRanura.toFixed(1)} mm: mide la ranura de tu base y pon su largo y su fondo (las medidas de partida son un ejemplo). El acrílico debe ser del grueso de la ranura.`,
    "Corta la silueta y graba los nombres: lo grabado es lo que se ilumina.",
  ]
  if (o.espejo) avisos.push("El grabado sale al revés, para grabarlo por detrás de la placa: así se ve derecho por el frente.")
  if (altoMin < 10) avisos.push(`Los nombres quedan de ${altoMin.toFixed(0)} mm: con nombres largos conviene una placa más ancha.`)
  return armar([{ nombre: "Lámpara", corte, grabado }], avisos)
}
