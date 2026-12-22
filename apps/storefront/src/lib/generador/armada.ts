// Lo que comparten las herramientas de una pieza armada (placa de casa, maceta, tabla de
// quesos, calavera, altar, adviento y nacimiento): las reglas de la máquina, el dibujo de cómo
// queda y los calados que sólo salen si la máquina los puede cortar. Pura (sin DOM). En mm.
import { avisoFaltan, revisarLetras, visible } from "./adornosApellido"
import type { FiguraVista, VistaCalendario } from "./calendario"
import { type ResultadoFiesta, fallo } from "./fiestas"
import type { P } from "./geo2d"
import type { Fuente } from "./letreros"
import { caja, desplazarC, moverC, restarC } from "./poligonos"

/** Lo que pone la máquina elegida (lib/generador/procesoCorte). */
export type Maquina = { calado: boolean; espesor: number; holgura: number; minimo: number; /** diámetro de la fresa (0 en láser) */ fresa: number }
export const MAQUINA_INICIO: Maquina = { calado: false, espesor: 3, holgura: 0.1, minimo: 1.5, fresa: 0 }
export type PiezaArmada = ResultadoFiesta["piezas"][number]
export type ResultadoArmado = ResultadoFiesta & { vista: VistaCalendario | null; datos?: [string, string][] }

export const noSale = (e: string): ResultadoArmado => ({ ...fallo(e), vista: null })
export const r1 = (x: number) => Math.round(x * 10) / 10

/** Revisa lo que casi todas revisan: el grueso, los rangos y que la letra traiga lo escrito. */
export function revisarArmada(f: Fuente, o: Maquina, textos: string[], rangos: [nombre: string, valor: number, min: number, max: number][], grueso: [number, number] = [0.7, 12]): { error?: string; avisos: string[] } {
  if (!(o.espesor >= grueso[0] && o.espesor <= grueso[1])) return { error: `El grueso del material va de ${grueso[0]} a ${grueso[1]} mm.`, avisos: [] }
  for (const [nombre, v, min, max] of rangos) if (!(v >= min && v <= max)) return { error: `${nombre}: de ${min} a ${max} mm.`, avisos: [] }
  const t = textos.map(visible).filter(Boolean)
  const { faltan, error } = t.length ? revisarLetras(f, t) : { faltan: [] as string[], error: undefined }
  return { error, avisos: faltan.length ? [avisoFaltan(faltan)] : [] }
}

export const avisoTextoDelgado = (o: Maquina) => `El texto no sale: sus trazos quedan de menos de ${r1(o.minimo)} mm, lo mínimo de tu máquina. Hazlo más grande o usa una letra más gruesa.`

/** Junta las figuras de la pieza armada en un dibujo con su margen. */
export function vistaDe(figuras: FiguraVista[], aire = 8): VistaCalendario | null {
  const con = figuras.filter((g) => g.pts.length)
  if (!con.length) return null
  const k = caja(con.flatMap((g) => g.pts))
  return { ancho: k.x1 - k.x0 + 2 * aire, alto: k.y1 - k.y0 + 2 * aire, figuras: con.map((g) => ({ ...g, pts: moverC(g.pts, aire - k.x0, aire - k.y0) })) }
}

/**
 * Huecos que sí se pueden cortar en `sil`: cada grupo entra completo (los dos ojos o ninguno) si
 * sus huecos miden al menos `minimo` y dejan esa misma pared entre ellos y con la orilla.
 */
export function huecosQueCaben(sil: P[][], grupos: P[][][], minimo: number, ocupado: P[][] = []): { huecos: P[][]; fuera: number } {
  const dentroDe = desplazarC(sil, -minimo), huecos: P[][] = []
  const ya = [...ocupado]
  let fuera = 0
  for (const g of grupos) {
    if (!g.length) continue
    const mide = g.every((h) => desplazarC([h], -minimo / 2 + 0.01).length > 0)
    const orilla = mide && restarC(g, dentroDe).length === 0
    // contra lo que ya está y contra los de su mismo grupo
    const choca = orilla && (ya.length > 0 && restarC(g, desplazarC(ya, minimo)).reduce((s, q) => s + Math.abs(areaDe(q)), 0) < g.reduce((s, q) => s + Math.abs(areaDe(q)), 0) - 0.02 || seTocan(g, minimo))
    if (!orilla || choca) { fuera++; continue }
    huecos.push(...g)
    ya.push(...g)
  }
  return { huecos, fuera }
}
const areaDe = (p: P[]) => p.reduce((s, [x, y], i) => { const [a, b] = p[(i + 1) % p.length]; return s + (x * b - a * y) / 2 }, 0)
/** ¿Algún par queda a menos de `d`? (creciendo cada uno la mitad, se juntan) */
const seTocan = (g: P[][], d: number) => g.length > 1 && desplazarC(g, d / 2 - 0.005).filter((p) => areaDe(p) > 0).length < g.length
