import { describe, expect, test } from "bun:test"

import { type EstadoMueble, armar, estadoDe, estadoValido } from "./estudio"
import { revisarRapido } from "./revisor"

type Pt = [number, number]
const dentro = (q: Pt, c: Pt[]) => {
  let r = false
  for (let i = 0, j = c.length - 1; i < c.length; j = i++) if (c[i][1] > q[1] !== c[j][1] > q[1] && q[0] < ((c[j][0] - c[i][0]) * (q[1] - c[i][1])) / (c[j][1] - c[i][1]) + c[i][0]) r = !r
  return r
}
const librero = (x: Partial<EstadoMueble> = {}): EstadoMueble => ({ ...estadoDe("librero"), ancho: 1200, alto: 1600, fondo: 300, repisas: 4, divisiones: 1, peine: 0.3, ...x })

describe("división entrelazada tipo peine", () => {
  for (const union of ["minifix", "confirmat", "taquete", "espiga", "dedos"] as const)
    for (const [divisiones, grosorReal, peine] of [[1, undefined, 0.3], [2, 15.2, 0.5], [3, 18.4, 0]] as const)
      test(`${union}, ${divisiones} división(es), tolerancia ${peine}: repisas enteras, se cruzan sin encimarse`, () => {
        const e = librero({ union, divisiones, peine, ...(grosorReal ? { grosorReal, grosor: grosorReal < 16 ? 15 : 18 } : {}) }), { mueble: m } = armar(e)
        expect(m.errores).toEqual([])
        const reps = m.piezas.filter((p) => /^Repisa/.test(p.nombre)), divs = m.piezas.filter((p) => /^División/.test(p.nombre))
        expect(reps.length).toBe(4)
        expect(divs.length).toBe(divisiones)
        for (const r of reps) for (const d of divs) {
          const ys = r.contorno.map((q) => q[1]), y0 = Math.min(...ys), y1 = Math.max(...ys)
          const xm = d.desfase + d.grosor / 2, zm = r.desfase + r.grosor / 2
          let enRepisa = 0, enDivision = 0
          for (let y = y0 + 1; y < y1 - 1; y += 1) {
            const a = dentro([xm, y], r.contorno as Pt[]), b = dentro([y, zm], d.contorno as Pt[])
            // nunca las dos a la vez en el mismo lugar
            expect(a && b).toBe(false)
            if (a) enRepisa++
            if (b) enDivision++
          }
          // cada una conserva su mitad: la repisa al frente y la división atrás
          expect(Math.abs(enRepisa - enDivision)).toBeLessThan(12)
          expect(enRepisa + enDivision).toBeGreaterThan(y1 - y0 - 16)
          expect(dentro([xm, y0 + 10], r.contorno as Pt[])).toBe(true)
          // el ancho de la ranura es el del tablero más la tolerancia, a la mitad de su fondo
          const y = y1 - 20, borde = (s: 1 | -1) => { let t = 0; while (t < 60 && !dentro([xm + s * t, y], r.contorno as Pt[])) t += 0.01; return t }
          expect(borde(1) + borde(-1)).toBeCloseTo(d.grosor + peine, 1)
        }
      })

  test("sin escogerla, el mueble sale como siempre", () => {
    const a = armar(librero({ peine: undefined })).mueble.piezas.map((p) => p.nombre)
    expect(a.filter((n) => /^Repisa/.test(n)).length).toBe(8)
  })
  test("sin división no cambia nada", () => {
    const con = armar(librero({ divisiones: undefined })).mueble, sin = armar(librero({ divisiones: undefined, peine: undefined })).mueble
    expect(JSON.stringify(con.piezas)).toBe(JSON.stringify(sin.piezas))
  })
  test("la repisa entera de 1.16 m con apoyo en medio no se avisa como floja", () => {
    const e = librero(), { mueble } = armar(e)
    expect(revisarRapido({ estado: e, mueble, avisos: [] } as unknown as Parameters<typeof revisarRapido>[0]).some((x) => x.id === "pandeo")).toBe(false)
  })
  test("lo guardado: la tolerancia se acota y un dato raro se ignora", () => {
    expect(estadoValido({ ...librero(), peine: 9 })!.peine).toBe(1)
    expect(estadoValido({ ...librero(), peine: "x" })!.peine).toBeUndefined()
  })
})
