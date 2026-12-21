// Del dibujo plano a piezas con cuerpo, para verlas en 3D antes de maquinar.
//
// Se lee igual que lo leerá el CAM, por la operación de cada capa:
//   corte    → el contorno cerrado es una pieza; un corte dentro de otro es un hueco (y dentro del hueco, otra pieza)
//   cajeado  → un rebaje que no atraviesa; un cajeado dentro de otro es una isla que se queda arriba
//   barrenos → un agujero que atraviesa
// Lo demás (grabado, guías, vectores abiertos) se queda como línea sobre la cara de arriba.
import { type P, puntoEnPoligono } from "./geometria"

export type FormaPlana = { pts: P[]; cerrada: boolean; op: string }
/** Un cuerpo recto: su contorno, sus huecos y entre qué alturas vive (0 = cama, espesor = cara de arriba). */
export type Solido = { tipo: "pieza" | "sobrante" | "fondo" | "isla"; contorno: P[]; huecos: P[][]; z0: number; z1: number }
export type Solidos = { solidos: Solido[]; piezas: number; cajeados: number; barrenos: number; /** índices de las formas que ya son cuerpo (las demás se dibujan como línea) */ usadas: number[] }

const area = (p: P[]) => {
  let s = 0
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) s += p[j][0] * p[i][1] - p[i][0] * p[j][1]
  return Math.abs(s) / 2
}
/** Un punto que seguro está dentro del contorno o sobre él (el primer vértice basta para saber quién contiene a quién). */
const dentroDe = (a: P[], b: P[]) => puntoEnPoligono(a[0], b) || (a.length > 1 && puntoEnPoligono([(a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2], b) && puntoEnPoligono(a[Math.floor(a.length / 2)], b))

export function solidosDeDibujo(formas: FormaPlana[], hoja: { ancho: number; alto: number; espesor: number }, profCajeado = hoja.espesor / 3): Solidos {
  const e = hoja.espesor, prof = Math.min(Math.max(0.1, profCajeado), e * 0.95)
  const ok = formas.map((f, i) => ({ ...f, i })).filter((f) => f.cerrada && f.pts.length >= 3 && area(f.pts) > 1e-6)
  const de = (op: string) => ok.filter((f) => f.op === op)
  const cortes = de("corte"), cajas = de("cajeado"), barrenos = de("barrenos")
  // cuántos contornos de la misma operación lo envuelven: par = material, impar = hueco
  const nivel = (f: (typeof ok)[number], grupo: typeof ok) => grupo.filter((g) => g !== f && area(g.pts) > area(f.pts) && dentroDe(f.pts, g.pts)).length
  const nc = new Map(cortes.map((f) => [f, nivel(f, cortes)]))
  const nj = new Map(cajas.map((f) => [f, nivel(f, cajas)]))
  const piezas = cortes.filter((f) => nc.get(f)! % 2 === 0)
  const huecosCorte = cortes.filter((f) => nc.get(f)! % 2 === 1)
  const rebajes = cajas.filter((f) => nj.get(f)! % 2 === 0)
  const islas = cajas.filter((f) => nj.get(f)! % 2 === 1)

  const rect: P[] = [[0, 0], [hoja.ancho, 0], [hoja.ancho, hoja.alto], [0, hoja.alto]]
  const solidos: Solido[] = []
  // el cuerpo más chico que envuelve a una forma (una pieza, o la hoja si no cae en ninguna)
  const duenoDe = (pts: P[]) => piezas.filter((p) => dentroDe(pts, p.pts)).sort((a, b) => area(a.pts) - area(b.pts))[0]

  const cuerpos = piezas.map((p) => ({ p, s: { tipo: "pieza", contorno: p.pts, huecos: [] as P[][], z0: 0, z1: e } as Solido }))
  // la hoja: si hay piezas es el sobrante (con el hueco de cada pieza de fuera); si no, la hoja es la pieza
  const hojaS: Solido = { tipo: piezas.length ? "sobrante" : "pieza", contorno: rect, huecos: piezas.filter((p) => nc.get(p) === 0).map((p) => p.pts), z0: 0, z1: e }
  const cuerpoDe = (pts: P[]) => {
    const d = duenoDe(pts)
    return d ? cuerpos.find((c) => c.p === d)!.s : hojaS
  }
  // un hueco de corte pertenece a la pieza que lo envuelve directamente
  for (const h of huecosCorte) {
    const d = piezas.filter((p) => nc.get(p) === nc.get(h)! - 1 && dentroDe(h.pts, p.pts))[0]
    if (d) cuerpos.find((c) => c.p === d)!.s.huecos.push(h.pts)
  }
  const fondos: Solido[] = []
  for (const r of rebajes) {
    cuerpoDe(r.pts).huecos.push(r.pts)
    fondos.push({ tipo: "fondo", contorno: r.pts, huecos: [], z0: 0, z1: e - prof })
  }
  for (const i of islas) solidos.push({ tipo: "isla", contorno: i.pts, huecos: [], z0: e - prof, z1: e })
  let nb = 0
  for (const b of barrenos) {
    // el barreno atraviesa lo que tenga debajo: el fondo de un cajeado, o el cuerpo
    const f = fondos.filter((x) => dentroDe(b.pts, x.contorno)).sort((a, c) => area(a.contorno) - area(c.contorno))[0]
    ;(f ?? cuerpoDe(b.pts)).huecos.push(b.pts)
    nb++
  }
  solidos.push(...cuerpos.map((c) => c.s), hojaS, ...fondos)
  return { solidos, piezas: piezas.length, cajeados: rebajes.length, barrenos: nb, usadas: [...cortes, ...cajas, ...barrenos].map((f) => f.i) }
}
