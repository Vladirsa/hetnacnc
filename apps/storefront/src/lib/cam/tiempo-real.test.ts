import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"

import { DINAMICA_DEF, limpiarDinamica, planear, tiempoRealDeGcode, type Dinamica, type Tramo } from "./tiempo-real"

const DIN: Dinamica = { vxy: 5500, axy: 450, vz: 3500, az: 400, va: 4500, aa: 450, cv: true, tol: 0.05, k: 1 }
const seg = (min: number) => min * 60

describe("tiempoRealDeGcode", () => {
  test("G1 largo: s/v + v/a", () => {
    const r = tiempoRealDeGcode("G21 G90 G94\nG1 X1000 F2300\nM30", DIN)
    expect(seg(r.minutos)).toBeCloseTo(1000 / (2300 / 60) + 2300 / 60 / 450, 4)
    expect(r.minutosPapel).toBeCloseTo(1000 / 2300, 9)
  })
  test("coordenadas sin repetir G1 (modal) y comentarios", () => {
    const a = tiempoRealDeGcode("G1 X10 F600 (ida)\nX20 ; sigue\nX30", DIN), b = tiempoRealDeGcode("G1 X30 F600", DIN)
    expect(a.minutos).toBeCloseTo(b.minutos, 9)
  })
  test("G0: cada eje a su tope, sin importar la F que venga de antes", () => {
    const v = 3500 / 60
    const ex = { ...DIN, cv: false } // con parada exacta los dos tramos no se influyen
    expect(seg(tiempoRealDeGcode("G1 X1 F100\nG0 Z200", ex).minutos - tiempoRealDeGcode("G1 X1 F100", ex).minutos)).toBeCloseTo(200 / v + v / 400, 3)
  })
  test("G93: cada línea dura 1/F minutos en papel", () => {
    const r = tiempoRealDeGcode("G93\nG1 X10 A90 F4\nG1 X20 A180 F4\nG94", DIN)
    expect(r.minutosPapel).toBeCloseTo(0.5, 9)
    expect(r.minutos).toBeGreaterThan(0.5)
  })
  test("Mach3 con «Use Radius»: el giro se mide como arco", () => {
    // 360° con radio 20 = 125.66 mm de arco a F1000 → 0.1257 min de papel; sin radio serían 360/1000 = 0.36
    expect(tiempoRealDeGcode("G1 A360 F1000", DIN, { radioMach3: 20 }).minutosPapel).toBeCloseTo((2 * Math.PI * 20) / 1000, 6)
    expect(tiempoRealDeGcode("G1 A360 F1000", DIN).minutosPapel).toBeCloseTo(0.36, 9)
    // Mach3 le suma la Z: con Rotation Radius casi cero y Z en 20 el arco es el mismo
    const z = tiempoRealDeGcode("G1 Z20 F1000\nG1 A360 F1000", DIN, { radioMach3: 0.001 }).minutosPapel - 20 / 1000
    expect(z).toBeCloseTo((2 * Math.PI * 20) / 1000, 4)
  })
  test("el giro nunca pasa del tope del eje A", () => {
    // 3600° pedidos a 36 000 °/min, tope 4500 °/min
    expect(seg(tiempoRealDeGcode("G1 A3600 F36000", DIN).minutos)).toBeCloseTo(3600 / 75 + 75 / 450, 3)
  })
  test("G92 A0 reinicia la cuenta sin contar como movimiento", () => {
    const r = tiempoRealDeGcode("G1 A720 F3600\nG92 A0\nG1 A720 F3600", DIN)
    expect(r.minutosPapel).toBeCloseTo(0.4, 9)
  })
  test("G4 es un paro: suma su pausa y obliga a frenar", () => {
    const sin = tiempoRealDeGcode("G1 X100 F2300\nG1 X200", DIN), con = tiempoRealDeGcode("G1 X100 F2300\nG4 P2\nG1 X200", DIN)
    expect(seg(con.minutos - sin.minutos)).toBeCloseTo(2 + 2300 / 60 / 450, 3)
  })
  test("el ajuste k multiplica el total", () => {
    const a = tiempoRealDeGcode("G1 X300 F2000", DIN), b = tiempoRealDeGcode("G1 X300 F2000", { ...DIN, k: 1.2 })
    expect(b.minutos).toBeCloseTo(a.minutos * 1.2, 9)
    expect(b.minutosSinAjuste).toBeCloseTo(a.minutos, 9)
  })
  test("datos de máquina de fuera: se sanean", () => {
    expect(limpiarDinamica({ vxy: "abc", axy: -5, vz: 1e12, cv: "sí", k: 99 })).toEqual({ ...DINAMICA_DEF, vz: 200000, k: 5 })
    expect(limpiarDinamica(null)).toEqual(DINAMICA_DEF)
  })
})

describe("el planeador de aquí y el de «3 y 4 ejes» dan lo mismo", () => {
  const src = readFileSync(new URL("../../../public/cam-lab/lab-02-estrategias.js", import.meta.url), "utf8")
  const { planearTiempos } = new Function(`${src.slice(src.indexOf("function tiempoTramo("), src.indexOf("function annotateMoves("))}; return { planearTiempos }`)() as {
    planearTiempos: (moves: { pm: number[]; ang: number[] }[], dur0: Float64Array, din: Dinamica, paro: Uint8Array) => Float64Array
  }
  for (const cv of [true, false])
    test(cv ? "velocidad constante" : "parada exacta", () => {
      // recorrido revuelto: tramos cortos y largos, Z, giro, un paro en medio
      let s = 7
      const azar = () => ((s = (s * 16807) % 2147483647) / 2147483647)
      const pts = [{ pm: [0, 0, 0], ang: [0] }], tramos: Tramo[] = [], dur0 = [0], paro = [0]
      for (let i = 1; i < 600; i++) {
        const a = pts[i - 1], esParo = i === 300
        const d = esParo ? [0, 0, 0, 0] : [(azar() - 0.3) * 6, (azar() - 0.5) * 4, (azar() - 0.5) * (i % 9 ? 0.4 : 12), i % 5 ? 0 : (azar() - 0.5) * 30]
        pts.push({ pm: [a.pm[0] + d[0], a.pm[1] + d[1], a.pm[2] + d[2]], ang: [a.ang[0] + d[3]] })
        const t0 = esParo ? 0.5 : Math.hypot(...d) / (800 + azar() * 4000)
        tramos.push({ d, t0, paro: esParo })
        dur0.push(t0)
        paro.push(esParo ? 1 : 0)
      }
      const din = { ...DIN, cv }, aqui = planear(tramos, din), lab = planearTiempos(pts, Float64Array.from(dur0), din, Uint8Array.from(paro))
      for (let i = 0; i < tramos.length; i++) expect(aqui[i]).toBeCloseTo(lab[i + 1], 9)
    })
})

describe("arcos G2/G3", () => {
  const ex: Dinamica = { ...DIN, cv: false }
  test("círculo completo con I J: el papel es el perímetro ÷ avance", () => {
    expect(tiempoRealDeGcode("G1 X50 Y0 F3000\nG2 X50 Y0 I-50 J0 F1200", ex).minutosPapel - 50 / 3000).toBeCloseTo((2 * Math.PI * 50) / 1200, 3)
  })
  test("cuarto de círculo G3 con R mide lo mismo que con I J", () => {
    const a = tiempoRealDeGcode("G1 X50 Y0 F3000\nG3 X0 Y50 R50 F1200", ex), b = tiempoRealDeGcode("G1 X50 Y0 F3000\nG3 X0 Y50 I-50 J0 F1200", ex)
    expect(a.minutosPapel).toBeCloseTo(b.minutosPapel, 9)
    expect(a.minutosPapel - 50 / 3000).toBeCloseTo((Math.PI * 25) / 1200, 3)
  })
  test("un círculo chico a mucho avance tarda más que el papel: la curva obliga a ir despacio", () => {
    const r = tiempoRealDeGcode("G1 X2 Y0 F3000\nG2 X2 Y0 I-2 J0 F5000", DIN)
    expect(r.minutos).toBeGreaterThan(r.minutosPapel * 1.5)
  })
})

import { soloCambioAjuste } from "./tiempo-real"
describe("soloCambioAjuste", () => {
  test("cambiar sólo k no obliga a recalcular; cambiar una velocidad sí", () => {
    expect(soloCambioAjuste(DIN, { ...DIN, k: 1.2 })).toBe(true)
    expect(soloCambioAjuste(DIN, { ...DIN, vxy: 6000 })).toBe(false)
    expect(soloCambioAjuste(DIN, { ...DIN, cv: false, k: 1.2 })).toBe(false)
    expect(soloCambioAjuste(null, DIN)).toBe(false)
  })
})
