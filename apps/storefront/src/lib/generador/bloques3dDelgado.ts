// Paredes más delgadas que un bloque (una copa, una maceta, una oreja). Con sólo contar cuánto material
// cae en cada celda se perderían o saldrían con hoyos: aquí se buscan en una rejilla más fina, se ponen
// completas y se dejan de un bloque de grueso. Lo macizo no cambia.
type N3 = readonly [number, number, number]

/** Subceldas por lado de cada celda. */
export const SUB = 3

/** Ensancha (`crecer`) o adelgaza lo marcado con una ventana de `de` a `a` celdas en cada eje. */
function ventana(v: Uint8Array, n: N3, de: number, a: number, crecer: boolean): Uint8Array {
  const saltos = [1, n[0], n[0] * n[1]], ancho = a - de + 1
  let ent = v
  for (let e = 0; e < 3; e++) {
    const sal = new Uint8Array(v.length), L = n[e], s = saltos[e], [p, q] = [0, 1, 2].filter((i) => i !== e)
    for (let j = 0; j < n[q]; j++) for (let i = 0; i < n[p]; i++) {
      const b = i * saltos[p] + j * saltos[q]
      let suma = 0
      for (let k = 0; k < Math.min(L, a); k++) suma += ent[b + k * s]
      for (let k = 0; k < L; k++) {
        if (k + a < L && k + a >= 0) suma += ent[b + (k + a) * s]
        if (k + de - 1 >= 0) suma -= ent[b + (k + de - 1) * s]
        sal[b + k * s] = crecer ? Number(suma > 0) : Number(suma === ancho)
      }
    }
    ent = sal
  }
  return ent
}

/** Marca las subceldas por donde pasa el triángulo (esquinas ya en subceldas). */
export function marcarTriangulo(fino: Uint8Array, n: N3, p: number[][]) {
  // renglones paralelos al lado más largo, a media subcelda uno de otro
  const lado = [0, 1, 2].map((i) => Math.hypot(...[0, 1, 2].map((e) => p[(i + 1) % 3][e] - p[i][e]))), g = lado.indexOf(Math.max(...lado))
  const A = p[g], B = p[(g + 1) % 3], C = p[(g + 2) % 3], alto = Math.min(lado[(g + 1) % 3], lado[(g + 2) % 3]), filas = Math.max(1, Math.ceil(alto * 1.6))
  const en = (v: number, e: number) => Math.max(0, Math.min(n[e] - 1, Math.floor(v)))
  for (let i = 0; i <= filas; i++) {
    const t = i / filas, pasos = Math.max(1, Math.ceil(lado[g] * (1 - t) * 1.6))
    for (let j = 0; j <= pasos; j++) {
      const s = (j / pasos) * (1 - t), r = 1 - t - s
      fino[en(A[0] * r + B[0] * s + C[0] * t, 0) + n[0] * (en(A[1] * r + B[1] * s + C[1] * t, 1) + n[1] * en(A[2] * r + B[2] * s + C[2] * t, 2))] = 1
    }
  }
}

/** Cuántas subceldas de cada celda son de una parte delgada. `fino`: la rejilla de subceldas. */
export function partesDelgadas(fino: Uint8Array, n: N3): Uint8Array {
  const f: N3 = [n[0] * SUB, n[1] * SUB, n[2] * SUB], cuenta = new Uint8Array(n[0] * n[1] * n[2])
  // lo macizo: donde cabe un cubo de poco más de un bloque
  const macizo = ventana(ventana(fino, f, 0, SUB, false), f, -SUB, 0, true), cerca = ventana(macizo, f, -SUB, SUB, true)
  const lejos = fino.map((v, i) => (v && !cerca[i] ? 1 : 0))
  if (!lejos.includes(1)) return cuenta
  // las esquinas y filos de algo macizo no llegan a `lejos`; una pared sí, y se toma hasta donde nace
  const delgado = ventana(lejos, f, -SUB - 1, SUB + 1, true)
  for (let z = 0, i = 0; z < f[2]; z++) for (let y = 0; y < f[1]; y++) for (let x = 0; x < f[0]; x++, i++)
    if (delgado[i] && fino[i] && !macizo[i]) cuenta[Math.floor(x / SUB) + n[0] * (Math.floor(y / SUB) + n[1] * Math.floor(z / SUB))]++
  return cuenta
}

const VEC: N3[] = []
for (let z = -1; z <= 1; z++) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) VEC.push([x, y, z])
const CARAS = [4, 10, 12, 14, 16, 22] // las seis celdas pegadas, dentro de VEC
const junta = (a: number, b: number, caras: boolean) => { const d = [0, 1, 2].map((e) => Math.abs(VEC[a][e] - VEC[b][e])); return caras ? d[0] + d[1] + d[2] === 1 : Math.max(...d) === 1 }
/** Si quitar la celda del centro no parte la pared ni le abre un hoyo. */
function sobra(llena: boolean[]): boolean {
  const grupos = (de: number[], semillas: number[], caras: boolean) => {
    const falta = new Set(de)
    let n = 0
    for (const s of semillas) {
      if (!falta.delete(s)) continue
      n++
      for (const pila = [s]; pila.length; ) { const a = pila.pop()!; for (const b of falta) if (junta(a, b, caras)) { falta.delete(b); pila.push(b) } }
    }
    return n
  }
  const otras = VEC.map((_, i) => i).filter((i) => i !== 13), dentro = otras.filter((i) => llena[i])
  if (grupos(dentro, dentro, false) !== 1) return false
  // tampoco en la orilla de una pared: ahí, visto por capas, también abriría un hoyo
  if ([0, 1, 2].some((e) => { const plano = dentro.filter((i) => !VEC[i][e]); return grupos(plano, plano, false) > 1 })) return false
  const fuera = otras.filter((i) => !llena[i] && VEC[i].filter(Boolean).length < 3)
  return grupos(fuera, CARAS.filter((i) => !llena[i]), true) === 1
}

/** Pone en `cel` las partes delgadas, de un bloque de grueso. Devuelve cuántas celdas agregó. */
export function ponerDelgadas(cel: Uint8Array, cuenta: Uint8Array, n: N3): number {
  const nuevas: number[] = []
  cuenta.forEach((c, i) => { if (c && !cel[i]) { cel[i] = 1; nuevas.push(i) } })
  const saltos = [1, n[0], n[0] * n[1]]
  let quitadas = 0
  for (const i of nuevas.sort((a, b) => cuenta[a] - cuenta[b])) {
    const p = [i % n[0], Math.floor(i / n[0]) % n[1], Math.floor(i / saltos[2])]
    const ve = (d: N3, k = 1) => { const q = [0, 1, 2].map((e) => p[e] + d[e] * k); return q.some((v, e) => v < 0 || v >= n[e]) ? 0 : cel[q[0] + n[0] * (q[1] + n[1] * q[2])] }
    // la pared quedó de dos bloques justo aquí: se queda el que más material tiene
    const doble = CARAS.some((c) => { const d = VEC[c]; return ve(d) && !ve(d, -1) && !ve(d, 2) })
    if (doble && sobra(VEC.map((d) => !!ve(d)))) { cel[i] = 0; quitadas++ }
  }
  return nuevas.length - quitadas
}
