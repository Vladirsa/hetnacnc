import { describe, expect, test } from "bun:test"
import { interpretar } from "@/lib/simulador/gcode"
import type { Movimiento } from "./leer-gcode"
import { programaParaSimulador } from "./a-simulador"

const cuadro = (x0: number, y0: number, l: number, z: number, d = 6): Movimiento => ({
  corte: true,
  z,
  d,
  pts: [[x0, y0], [x0 + l, y0], [x0 + l, y0 + l], [x0, y0 + l], [x0, y0]],
})

describe("del CAM 2D al simulador", () => {
  test("sin cortes no hay programa", () => {
    expect(programaParaSimulador([], 18)).toBeNull()
    expect(programaParaSimulador([{ corte: false, z: 5, pts: [[0, 0], [10, 10]] }], 18)).toBeNull()
  })
  test("el material cubre lo cortado con margen y toma el espesor y la fresa", () => {
    const p = programaParaSimulador([cuadro(100, 200, 50, -6, 3.175)], 12)!
    expect(p.material).toEqual({ ancho: 60, largo: 60, alto: 12, cero: "esquina" })
    expect(p.fresa.diametro).toBe(3.175)
    // 100,200 pasa a 5,5 (esquina con margen)
    expect(p.codigo).toContain("G0 X5 Y5")
    expect(p.codigo).toContain("G1 Z-6 F300")
    expect(p.codigo.startsWith("%")).toBe(true)
    expect(p.codigo.trim().endsWith("%")).toBe(true)
  })
  test("el simulador lo lee sin errores y recorre el contorno", () => {
    const p = programaParaSimulador([cuadro(0, 0, 80, -3), cuadro(0, 0, 80, -6)], 9)!
    const r = interpretar(p.codigo, p.material)
    expect(r.alarmas.filter((a) => a.nivel === "error")).toEqual([])
    expect(r.movimientos.length).toBeGreaterThan(8)
  })
  test("entre tramos separados sube a la altura segura antes de moverse", () => {
    const p = programaParaSimulador([cuadro(0, 0, 20, -3), cuadro(100, 0, 20, -3)], 9)!
    const l = p.codigo.split("\n")
    const i = l.findIndex((x) => x.startsWith("G0 X") && x.includes("X105"))
    expect(l[i - 1]).toBe("G0 Z5")
  })
  test("un programa enorme se recorta para no pasar el límite del simulador", () => {
    const muchos = Array.from({ length: 120 }, (_, i) => cuadro(i * 5, 0, 400, -3))
    const p = programaParaSimulador(muchos, 18)!
    expect(p.recortado).toBe(true)
    expect(p.tramos.usados).toBeLessThan(120)
    const r = interpretar(p.codigo, p.material)
    expect(r.alarmas.filter((a) => a.nivel === "error")).toEqual([])
  })
})

describe("envío al simulador", () => {
  const guardado: Record<string, string> = {}
  const falso = {
    setItem: (k: string, v: string) => { guardado[k] = v },
    getItem: (k: string) => guardado[k] ?? null,
    removeItem: (k: string) => { delete guardado[k] },
  }
  test("se guarda, se toma una sola vez y un paquete dañado se ignora", async () => {
    ;(globalThis as unknown as { sessionStorage: typeof falso }).sessionStorage = falso
    const { guardarEnvioAlSimulador, tomarEnvioAlSimulador, CLAVE_AL_SIMULADOR } = await import("./a-simulador")
    const p = programaParaSimulador([cuadro(0, 0, 30, -3)], 9)!
    expect(guardarEnvioAlSimulador(p)).toBe(true)
    const e = tomarEnvioAlSimulador()
    expect(e?.desde).toBe("subir")
    expect(e?.codigo).toBe(p.codigo)
    expect(tomarEnvioAlSimulador()).toBeNull()
    falso.setItem(CLAVE_AL_SIMULADOR, "{no es json")
    expect(tomarEnvioAlSimulador()).toBeNull()
    falso.setItem(CLAVE_AL_SIMULADOR, JSON.stringify({ codigo: "G0", clave: 1 }))
    expect(tomarEnvioAlSimulador()).toBeNull()
  })
})
