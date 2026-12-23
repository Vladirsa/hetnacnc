// Al mover un tablero de la estructura (subir el techo, abrir un costado, correr una división),
// las piezas que llegan a él lo siguen: el costado crece, la repisa se alarga, el cajón se
// ensancha y la puerta tapa el nuevo hueco. Sin esto el tablero queda flotando.
//
// Se trabaja sobre un solo eje (el del grosor del tablero que se mueve) y sobre orillas: cada
// pieza tiene dos en ese eje, y la que toca al tablero se corre lo mismo que él.
import { type TableroC, esEstructura } from "./componentes"
import { type Eje, ejeDelgado, ejeU, hi, lo } from "./editorTableros"

const LO = ["x0", "y0", "z0"] as const
const HI = ["x1", "y1", "z1"] as const

/** Hasta dónde se busca la orilla que llega al tablero: holgura de puerta, de corredera (12.7) y pestaña del fondo. */
const ALCANCE = 15
/** La caja de un cajón deja más aire arriba y abajo (hasta 30 mm). */
const ALCANCE_CAJON = 30
/** Lo mismo, entre piezas que ya van pegadas (la trasera del cajón con su lado). */
const PEGADA = 1
/** Separación en los otros dos ejes para decir que se tocan. */
const TOCA = 3
/** Una pieza que se encoge no baja de esto. */
export const MINIMO = 40

type Orilla = 0 | 1
/** Qué le pasa a cada pieza: se mueve completa, o sólo una de sus orillas (0 menor, 1 mayor). */
export type Sigue = { i: number; que: "completa" | Orilla }

const cerca = (a: TableroC, b: TableroC, k: Eje) => ([0, 1, 2] as Eje[]).every((e) => e === k || (lo(a, e) <= hi(b, e) + TOCA && hi(a, e) >= lo(b, e) - TOCA))
/** Qué parte de `b` queda frente a `a` en el eje `e` (0 a 1). */
const cubre = (a: TableroC, b: TableroC, e: Eje) => Math.max(0, Math.min(hi(a, e), hi(b, e)) - Math.max(lo(a, e), lo(b, e))) / Math.max(1, hi(b, e) - lo(b, e))
/** "Cajón 2" para todas las piezas de su caja. */
const cajonDe = (t: TableroC) => (t.rol === "cajon" ? t.nombre.split(":")[0] : null)
const esFrente = (t: TableroC) => t.rol === "puerta" || t.rol === "frente"

/** Las piezas que siguen a `i` cuando se mueve sobre su grosor. Vacío si no es de la estructura. */
export function vecinas(ts: TableroC[], i: number): Sigue[] {
  const t = ts[i]
  if (!t || !esEstructura(t)) return []
  const k = ejeDelgado(t)
  const min = Math.min(...ts.map((x) => lo(x, k))), max = Math.max(...ts.map((x) => hi(x, k)))
  const sigue = new Map<number, "completa" | Orilla>()

  // la otra orilla descansa en algo (otro tablero o el límite del mueble): entonces la pieza se estira;
  // si está libre, como un travesaño colgado del techo, se mueve completa
  const sostenida = (j: number, orilla: Orilla) => {
    const b = ts[j], v = orilla ? hi(b, k) : lo(b, k)
    if (Math.abs(v - (orilla ? max : min)) <= ALCANCE + TOCA) return true
    return ts.some((c, n) => n !== j && n !== i && ejeDelgado(c) === k && cerca(b, c, k) && v >= lo(c, k) - ALCANCE && v <= hi(c, k) + ALCANCE)
  }

  // hacia el fondo, el costado sólo sigue a un tablero que lo cubra (el respaldo): un zoclo o un
  // travesaño angosto se recorren sin hacer más hondo el mueble
  const manda = (a: TableroC, b: TableroC) => k !== 1 || ([0, 2] as Eje[]).every((e) => cubre(a, b, e) >= 0.5)

  // [pieza que ya se mueve completa, alcance]
  const cola: [number, number][] = [[i, ALCANCE]]
  // la caja de un cajón se estira pareja aunque el tablero sólo toque una de sus piezas
  const cajonParejo = (j: number, orilla: Orilla) => {
    const caja = cajonDe(ts[j]), v = orilla ? hi(ts[j], k) : lo(ts[j], k)
    if (!caja) return
    ts.forEach((c, n) => {
      if (n === j || sigue.has(n) || cajonDe(c) !== caja) return
      if (ejeDelgado(c) === k) {
        if (Math.abs(lo(c, k) - v) <= PEGADA || Math.abs(hi(c, k) - v) <= PEGADA) sigue.set(n, "completa")
      } else if (Math.abs((orilla ? hi(c, k) : lo(c, k)) - v) <= PEGADA) sigue.set(n, orilla)
    })
  }
  // se mueve completa y jala lo suyo: un tablero de la estructura (la calza), como el que movió la persona
  const llevar = (j: number) => {
    sigue.set(j, "completa")
    cola.push([j, esEstructura(ts[j]) && ejeDelgado(ts[j]) === k ? ALCANCE : PEGADA])
  }
  while (cola.length) {
    const [de, alcance] = cola.shift()!
    const a = ts[de]
    for (let j = 0; j < ts.length; j++) {
      const b = ts[j]
      if (j === i || j === de || sigue.get(j) === "completa" || !cerca(a, b, k) || !manda(a, b)) continue
      const r = alcance === ALCANCE && k === 2 && b.rol === "cajon" ? ALCANCE_CAJON : alcance
      const a0 = lo(a, k) - r, a1 = hi(a, k) + r
      const toca0 = lo(b, k) >= a0 && lo(b, k) <= a1, toca1 = hi(b, k) >= a0 && hi(b, k) <= a1
      if (!toca0 && !toca1) continue
      const orilla: Orilla = toca1 ? 1 : 0
      const completa = ejeDelgado(b) === k || (toca0 && toca1) || (!esFrente(b) && b.rol !== "cajon" && !sostenida(j, orilla ? 0 : 1))
      if (completa) {
        llevar(j)
        continue
      }
      // llega por los dos lados a cosas que se mueven: se mueve completa
      if (sigue.has(j) && sigue.get(j) !== orilla) {
        llevar(j)
        continue
      }
      if (sigue.has(j)) continue
      sigue.set(j, orilla)
      cajonParejo(j, orilla)
      // al crecer el costado, lo que iba al ras de esa orilla sube con él (el travesaño de atrás)
      const v = orilla ? hi(b, k) : lo(b, k)
      for (let n = 0; n < ts.length; n++) {
        const c = ts[n]
        if (n === i || n === j || sigue.has(n) || ejeDelgado(c) !== k || !cerca(b, c, k)) continue
        if (Math.abs((orilla ? hi(c, k) : lo(c, k)) - v) > PEGADA) continue
        llevar(n)
      }
    }
  }
  return [...sigue].map(([j, que]) => ({ i: j, que }))
}

/** Cuánto se puede mover de verdad: nada se encoge de más ni atraviesa a otro tablero paralelo. */
export function limitar(ts: TableroC[], i: number, delta: number, siguen: Sigue[]): number {
  const t = ts[i]
  if (!t || !delta) return 0
  const k = ejeDelgado(t)
  let max = Math.abs(delta)
  const tope = (n: number) => (max = Math.min(max, Math.max(0, n)))
  const mueven = new Set([i])
  for (const s of siguen) {
    if (s.que === "completa") mueven.add(s.i)
    // la orilla mayor hacia atrás, o la menor hacia adelante, encogen la pieza
    else if (s.que === 1 ? delta < 0 : delta > 0) tope(hi(ts[s.i], k) - lo(ts[s.i], k) - MINIMO)
  }
  for (let j = 0; j < ts.length; j++) {
    const b = ts[j]
    if (mueven.has(j) || ejeDelgado(b) !== k || !esEstructura(b)) continue
    // sólo si de verdad se enciman (rozarse en una orilla no estorba)
    if (([0, 1, 2] as Eje[]).some((e) => e !== k && (lo(b, e) >= hi(t, e) - 1 || hi(b, e) <= lo(t, e) + 1))) continue
    if (delta > 0 && lo(b, k) >= hi(t, k) - 1) tope(lo(b, k) - hi(t, k))
    if (delta < 0 && hi(b, k) <= lo(t, k) + 1) tope(lo(t, k) - hi(b, k))
  }
  return Math.sign(delta) * max
}

const r1 = (n: number) => Math.round(n * 10) / 10

/** Mueve el tablero sobre su grosor y con él las piezas que le llegan. */
export function empujarConVecinas(ts: TableroC[], i: number, delta: number): TableroC[] {
  const t = ts[i]
  if (!t) return ts
  const siguen = vecinas(ts, i)
  const d = limitar(ts, i, delta, siguen)
  if (!d) return ts
  const k = ejeDelgado(t)
  const que = new Map<number, Sigue["que"]>(siguen.map((s) => [s.i, s.que]))
  que.set(i, "completa")
  const n = ts.map((x, j) => {
    const q = que.get(j)
    if (q === undefined) return x
    const y = { ...x }
    if (q === "completa" || q === 0) y[LO[k]] = r1(x[LO[k]] + d)
    if (q === "completa" || q === 1) y[HI[k]] = r1(x[HI[k]] + d)
    // los huecos se miden desde la orilla menor: si ésa se corre, ellos se quedan en su lugar
    if (q === 0 && x.aberturas?.length) y.aberturas = x.aberturas.map((a) => (ejeU(x) === k ? { ...a, u0: a.u0 - d, u1: a.u1 - d } : { ...a, v0: a.v0 - d, v1: a.v1 - d }))
    return y
  })
  return k === 0 ? emparejarPuertas(ts, n) : n
}

/** Dos o más puertas iguales, una junto a otra, siguen iguales después de ensanchar el mueble. */
function emparejarPuertas(antes: TableroC[], n: TableroC[]): TableroC[] {
  const puertas = antes.map((t, i) => ({ t, i })).filter(({ t }) => t.rol === "puerta" && ejeDelgado(t) === 1).sort((a, b) => a.t.x0 - b.t.x0)
  const usadas = new Set<number>()
  const sale = [...n]
  for (const p of puertas) {
    if (usadas.has(p.i)) continue
    const fila = [p]
    for (const q of puertas) {
      const u = fila[fila.length - 1]
      const luz = q.t.x0 - u.t.x1
      if (usadas.has(q.i) || q.i === u.i || luz < 0 || luz > 8) continue
      if (Math.abs(q.t.z0 - p.t.z0) > 1 || Math.abs(q.t.z1 - p.t.z1) > 1 || Math.abs(q.t.y0 - p.t.y0) > 1) continue
      if (Math.abs(q.t.x1 - q.t.x0 - (p.t.x1 - p.t.x0)) > 1) continue
      // con una división entre las dos, cada puerta es de su hueco
      if (antes.some((d) => esEstructura(d) && ejeDelgado(d) === 0 && cerca(d, p.t, 0) && d.x1 > u.t.x1 - 1 && d.x0 < q.t.x0 + 1)) continue
      fila.push(q)
    }
    fila.forEach((f) => usadas.add(f.i))
    if (fila.length < 2 || !fila.some((f) => n[f.i] !== antes[f.i])) continue
    const luces = fila.slice(1).map((q, j) => q.t.x0 - fila[j].t.x1)
    const x0 = n[fila[0].i].x0, x1 = n[fila[fila.length - 1].i].x1
    const ancho = (x1 - x0 - luces.reduce((a, b) => a + b, 0)) / fila.length
    let x = x0
    fila.forEach((f, j) => {
      sale[f.i] = { ...n[f.i], x0: r1(x), x1: j === fila.length - 1 ? x1 : r1(x + ancho) }
      x += ancho + (luces[j] || 0)
    })
  }
  return sale
}
