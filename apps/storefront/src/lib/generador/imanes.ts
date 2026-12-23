// Imán del editor 3D: al jalar un tablero o su orilla, si queda casi pegado a otro, casi al ras
// o casi al centro de su hueco, se acomoda exacto. Sin esto quedan rendijas de 2 o 3 mm que no
// se ven en pantalla y sí en el taller.
import type { TableroC } from "./componentes"
import { type Eje, ejeDelgado, hi, lo } from "./editorTableros"

/** Lo más lejos que jala el imán, en mm (en pantalla son unos 8 pixeles). */
export const ALCANCE_IMAN = 12

export type Pegado = { delta: number; que: "pegada" | "ras" | "centro"; con?: string }

const r1 = (n: number) => Math.round(n * 10) / 10
/** Se enciman en los otros dos ejes: si se acercan, chocan. */
const enfrente = (a: TableroC, b: TableroC, k: Eje) => ([0, 1, 2] as Eje[]).every((e) => e === k || (lo(a, e) < hi(b, e) - 1 && hi(a, e) > lo(b, e) + 1))

/**
 * El acomodo más cercano a `delta`, o null si no hay nada a menos de `alcance` mm.
 * `lado`: la cara que se jala (0 menor, 1 mayor). `siguen`: piezas que se mueven con ella (no son referencia).
 */
export function pegar(ts: TableroC[], i: number, eje: Eje, lado: 0 | 1, delta: number, alcance: number, siguen: number[] = []): Pegado | null {
  const t = ts[i]
  if (!t || !delta || alcance <= 0) return null
  const completa = ejeDelgado(t) === eje
  const t0 = lo(t, eje), t1 = hi(t, eje)
  // [cuánto habría que mover, qué se logra, con quién]; en empate gana el que va primero
  const ops: Pegado[] = []
  const op = (d: number, que: Pegado["que"], con?: string) => {
    // regresar a donde estaba no cuenta: si no, no se podría separar un poco de lo que ya toca
    if (Math.abs(d) < 0.5 || Math.sign(d) !== Math.sign(delta) || Math.abs(d - delta) > alcance) return
    ops.push({ delta: r1(d), que, con })
  }
  let antes = -Infinity, despues = Infinity
  ts.forEach((b, j) => {
    if (j === i || siguen.includes(j)) return
    const b0 = lo(b, eje), b1 = hi(b, eje)
    if (enfrente(t, b, eje)) {
      if (completa || lado === 1) op(b0 - t1, "pegada", b.nombre)
      if (completa || lado === 0) op(b1 - t0, "pegada", b.nombre)
      if (b1 <= t0 + 1) antes = Math.max(antes, b1)
      if (b0 >= t1 - 1) despues = Math.min(despues, b0)
    }
    if (completa || lado === 1) op(b1 - t1, "ras", b.nombre)
    if (completa || lado === 0) op(b0 - t0, "ras", b.nombre)
  })
  if (completa && Number.isFinite(antes) && Number.isFinite(despues)) op((antes + despues) / 2 - (t0 + t1) / 2, "centro")
  if (!ops.length) return null
  const peso = { pegada: 0, centro: 1, ras: 2 }
  return ops.sort((a, b) => Math.abs(a.delta - delta) - Math.abs(b.delta - delta) || peso[a.que] - peso[b.que])[0]
}

export const textoPegado = (p: Pegado) => (p.que === "centro" ? "al centro del hueco" : p.que === "ras" ? `al ras de ${p.con}` : `pegada a ${p.con}`)
