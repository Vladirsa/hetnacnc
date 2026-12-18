import { describe, expect, test } from "bun:test"

import type { MaquinaCam } from "@/lib/data/cam-maquinas"
import { avisosDeMaquina, cinematicaDelLaboratorio, cinematicasDeEjes, maquinasParaElLaboratorio, resumenMaquina, rotativosDe } from "./maquinas-ejes"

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

describe("maquinasParaElLaboratorio", () => {
  const base = { id: "m1", nombre: "Mi router", tipo: "router" as const, post: "mach3" as const, tarifa: 300, smax: 1000 }

  test("traduce mesa, límites y control", () => {
    const [m] = maquinasParaElLaboratorio([{ ...base, ejes: 4, cinematica: "xyza", rotativos: [{ letra: "A", giroLibre: true, min: -360, max: 360, invertido: true }], mesaX: 800, mesaY: 400, mesaZ: 200, rpmMax: 18000, avanceMax: 6000 }])
    expect(m.name).toBe("Mi router (tu máquina)")
    expect(m.kin).toBe("xyza")
    expect(m.ctrl).toBe("mach3")
    expect(m.lim.x).toEqual([-400, 400])
    expect(m.lim.z).toEqual([-140, 60])
    expect(m.rot[0][0]).toBe(-100000)
    expect(m.inv[0]).toBe(true)
    expect(m.maxRPM).toBe(18000)
    expect(m.rapid).toBe(5000)
  })

  test("deja fuera láser, plasma, 6 ejes, controles ajenos y letras raras", () => {
    const lista = maquinasParaElLaboratorio([
      { ...base, id: "a", tipo: "laser" },
      { ...base, id: "b", tipo: "plasma" },
      { ...base, id: "c", ejes: 6, cinematica: "seis", rotativos: rotativosDe("seis") },
      { ...base, id: "d", post: "laser_grbl" },
      { ...base, id: "e", ejes: 4, cinematica: "xyza", rotativos: [{ letra: "B", giroLibre: true, min: -360, max: 360, invertido: false }] },
      { ...base, id: "f" },
    ])
    expect(lista.map((x) => x.id)).toEqual(["f"])
  })

  test("un eje con límite usa sus grados", () => {
    const [m] = maquinasParaElLaboratorio([{ ...base, ejes: 5, cinematica: "bc_table", rotativos: rotativosDe("bc_table") }])
    expect(m.kin).toBe("bc_table")
    expect(m.rot[0]).toEqual([-110, 110])
    expect(m.rot[1][1]).toBe(100000)
  })
})
