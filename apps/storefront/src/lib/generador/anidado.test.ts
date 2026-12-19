import { describe, expect, test } from "bun:test"
import { anidar, areaDeDibujo, verificarAnidado, type PiezaAnidar } from "./anidado"
import type { Dibujo, P, Trazo } from "./vectores"

const dib = (...trazos: Trazo[]): Dibujo => ({ trazos, avisos: [], unidades: "mm" })
const rect = (x: number, y: number, w: number, h: number): Trazo => ({ pts: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], cerrado: true, capa: "CORTE" })
const circulo = (cx: number, cy: number, r: number, n = 128): Trazo => ({ pts: Array.from({ length: n }, (_, i) => [cx + r * Math.cos((2 * Math.PI * i) / n), cy + r * Math.sin((2 * Math.PI * i) / n)] as P), cerrado: true, capa: "CORTE" })
// una L: asimétrica, para notar un giro mal hecho o un espejo
const ele = (): Dibujo => dib({ pts: [[0, 0], [100, 0], [100, 30], [30, 30], [30, 80], [0, 80]], cerrado: true, capa: "CORTE" })
const pieza = (id: string, d: Dibujo, cantidad: number): PiezaAnidar => ({ id, nombre: id, dibujo: d, cantidad })
const firmada = (pts: P[]) => pts.reduce((a, p, i) => a + (pts[(i + pts.length - 1) % pts.length][0] + p[0]) * (pts[(i + pts.length - 1) % pts.length][1] - p[1]), 0) / 2
const OPC = { hoja: { ancho: 600, alto: 400 }, separacion: 8, margen: 10, girar: true }

describe("areaDeDibujo", () => {
  test("rectángulo, círculo y rectángulo con hueco", () => {
    expect(areaDeDibujo(dib(rect(0, 0, 100, 50)))).toBeCloseTo(5000, 6)
    expect(areaDeDibujo(dib(circulo(0, 0, 40)))).toBeCloseTo(Math.PI * 1600, -1)
    expect(areaDeDibujo(dib(rect(0, 0, 100, 50), circulo(50, 25, 10)))).toBeCloseTo(5000 - Math.PI * 100, -1)
  })
  test("una L", () => expect(areaDeDibujo(ele())).toBeCloseTo(100 * 30 + 30 * 50, 6))
})

describe("anidar + verificarAnidado", () => {
  test("un acomodo normal pasa la verificación", () => {
    const r = anidar([pieza("a", dib(rect(0, 0, 100, 50)), 12), pieza("b", ele(), 8)], OPC)
    expect(r.noCaben).toEqual([])
    expect(verificarAnidado(r, OPC)).toEqual([])
  })

  test("el giro de 90° no espeja, no cambia el área y cae dentro de su caja", () => {
    const L = ele()
    const r = anidar([pieza("L", L, 30)], { ...OPC, hoja: { ancho: 300, alto: 300 } })
    const giradas = r.hojas.flatMap((h) => h.colocaciones).filter((c) => c.girada).length
    expect(giradas).toBeGreaterThan(0)
    for (const h of r.hojas) {
      let i = 1 // el trazo 0 es la hoja
      for (const c of h.colocaciones) {
        const t = h.trazos[i++]
        const xs = t.pts.map((p) => p[0])
        const ys = t.pts.map((p) => p[1])
        expect(Math.min(...xs)).toBeCloseTo(c.x, 6)
        expect(Math.min(...ys)).toBeCloseTo(c.y, 6)
        expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(c.w, 6)
        expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(c.h, 6)
        expect(Math.abs(firmada(t.pts))).toBeCloseTo(areaDeDibujo(L), 6)
        expect(Math.sign(firmada(t.pts))).toBe(Math.sign(firmada(L.trazos[0].pts))) // sin espejo
      }
    }
  })

  test("muchas piezas distintas, con y sin giro: nunca se empalman ni se salen", () => {
    let semilla = 7
    const azar = (a: number, b: number) => ((semilla = (semilla * 1103515245 + 12345) % 2147483648), a + (semilla / 2147483648) * (b - a))
    for (const girar of [true, false]) {
      const piezas = Array.from({ length: 10 }, (_, i) => pieza(`p${i}`, dib(rect(0, 0, azar(20, 180), azar(20, 150))), Math.floor(azar(1, 6))))
      const o = { ...OPC, girar, separacion: 5, margen: 7 }
      const r = anidar(piezas, o)
      expect(verificarAnidado(r, o)).toEqual([])
    }
  })

  test("una pieza que no cabe se reporta y no rompe la verificación", () => {
    const o = { ...OPC, hoja: { ancho: 200, alto: 200 } }
    const r = anidar([pieza("grande", dib(rect(0, 0, 500, 20)), 1), pieza("chica", dib(rect(0, 0, 50, 50)), 2)], o)
    expect(r.noCaben).toHaveLength(1)
    expect(verificarAnidado(r, o)).toEqual([])
  })

  test("el aprovechamiento real es menor que el de las cajas si hay piezas redondas", () => {
    const r = anidar([pieza("c", dib(circulo(0, 0, 40)), 6)], OPC)
    expect(r.aprovechamientoReal).toBeGreaterThan(0)
    expect(r.aprovechamientoReal / r.aprovechamiento).toBeCloseTo(Math.PI / 4, 1)
    const rr = anidar([pieza("r", dib(rect(0, 0, 100, 50)), 6)], OPC)
    expect(rr.aprovechamientoReal).toBeCloseTo(rr.aprovechamiento, 6)
  })

  test("la verificación detecta un acomodo dañado", () => {
    const r = anidar([pieza("a", dib(rect(0, 0, 100, 50)), 3)], OPC)
    const malo = structuredClone(r)
    malo.hojas[0].colocaciones[1].x = malo.hojas[0].colocaciones[0].x + 10
    malo.hojas[0].colocaciones[1].y = malo.hojas[0].colocaciones[0].y
    expect(verificarAnidado(malo, OPC).join(" ")).toContain("empalman")
    const fuera = structuredClone(r)
    fuera.hojas[0].colocaciones[0].x = 590
    expect(verificarAnidado(fuera, OPC).join(" ")).toContain("se sale")
    const junto = structuredClone(r)
    junto.hojas[0].colocaciones[1].x = junto.hojas[0].colocaciones[0].x + junto.hojas[0].colocaciones[0].w + 2
    junto.hojas[0].colocaciones[1].y = junto.hojas[0].colocaciones[0].y
    expect(verificarAnidado(junto, OPC).join(" ")).toContain("más juntas")
    const falta = structuredClone(r)
    falta.hojas[0].colocaciones.pop()
    expect(verificarAnidado(falta, OPC).join(" ")).toContain("debían ser 3")
  })
})
