import { describe, expect, test } from "bun:test"

import type { MaquinaCam } from "@/lib/data/cam-maquinas"
import { avisosDeMaquina, cinematicaDelLaboratorio, cinematicasDeEjes, resumenMaquina, rotativosDe } from "./maquinas-ejes"

const base: MaquinaCam = { id: "m", nombre: "Router 1530", tipo: "router", post: "mach3", tarifa: 300, smax: 1000 }

describe("ficha de la máquina", () => {
  test("cada cantidad de ejes ofrece sus configuraciones", () => {
    expect(cinematicasDeEjes(3).map((c) => c.id)).toEqual(["xyz"])
    expect(cinematicasDeEjes(4).map((c) => c.id)).toEqual(["xyza", "xyzb", "xyzc"])
    expect(cinematicasDeEjes(5).length).toBe(4)
    expect(cinematicasDeEjes(6).map((c) => c.id)).toEqual(["seis"])
  })

  test("los rotativos de fábrica llevan la letra de su configuración", () => {
    expect(rotativosDe("ac_table").map((r) => r.letra)).toEqual(["A", "C"])
    expect(rotativosDe("xyz")).toEqual([])
    expect(rotativosDe("xyzb")[0].giroLibre).toBe(false) // B inclina: tiene límites
  })

  test("el laboratorio solo recibe lo que sabe calcular y con las letras de fábrica", () => {
    expect(cinematicaDelLaboratorio({ cinematica: "xyza", rotativos: rotativosDe("xyza") })).toBe("xyza")
    expect(cinematicaDelLaboratorio({ cinematica: "xyzb", rotativos: rotativosDe("xyzb") })).toBeNull()
    expect(cinematicaDelLaboratorio({ cinematica: "seis", rotativos: rotativosDe("seis") })).toBeNull()
    // el usuario cambió la letra del 4.º eje: ya no es la de fábrica
    expect(cinematicaDelLaboratorio({ cinematica: "xyza", rotativos: [{ letra: "C", giroLibre: true, min: -360, max: 360, invertido: false }] })).toBeNull()
  })

  test("avisa cuando la ficha no cuadra", () => {
    expect(avisosDeMaquina(base)).toEqual([])
    expect(avisosDeMaquina({ ...base, ejes: 5, cinematica: "xyza", rotativos: rotativosDe("xyza") }).length).toBeGreaterThan(0)
    expect(avisosDeMaquina({ ...base, ejes: 4, cinematica: "xyza", rotativos: [{ letra: "A", giroLibre: true, min: 0, max: 0, invertido: false }, { letra: "A", giroLibre: true, min: 0, max: 0, invertido: false }] }).some((a) => a.includes("misma letra"))).toBe(true)
    expect(avisosDeMaquina({ ...base, rpmMin: 20000, rpmMax: 10000 }).some((a) => a.includes("RPM"))).toBe(true)
    expect(avisosDeMaquina({ ...base, tipo: "plasma", atc: true }).some((a) => a.includes("cambiador"))).toBe(true)
    expect(avisosDeMaquina({ ...base, ejes: 6, cinematica: "seis", rotativos: rotativosDe("seis") }).some((a) => a.includes("3+2"))).toBe(true)
  })

  test("el resumen no inventa lo que no se capturó", () => {
    expect(resumenMaquina(base)).toBe("Router 1530 · router · $300/h")
    expect(resumenMaquina({ ...base, clase: "semi", ejes: 5, mesaX: 1300, mesaY: 2500 })).toBe("Router 1530 · router · Semi industrial · 5 ejes · 1300×2500 · $300/h")
  })
})
