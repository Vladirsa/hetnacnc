import { describe, expect, test } from "bun:test"

import type { MaquinaCam } from "@/lib/data/cam-maquinas"
import { alturaSeguridad, alturaTransicion, alturasYFinParaMotor, avisosAlturasFin } from "./alturas-fin"

const base: MaquinaCam = { id: "m", nombre: "Router", tipo: "router", post: "mach3", tarifa: 300, smax: 1000 }

describe("alturas y fin de programa", () => {
  test("sin datos en la ficha sale lo de fábrica (igual que antes)", () => {
    expect(alturasYFinParaMotor(base)).toEqual({ seguridad: 5, al_terminar: "origen" })
    expect(alturasYFinParaMotor({ ...base, tipo: "plasma", zSeguro: 50, zTransicion: 3 })).toEqual({ seguridad: 20, al_terminar: "origen" })
  })
  test("la transición sólo se manda si es menor que la seguridad", () => {
    expect(alturaTransicion({ ...base, zSeguro: 20, zTransicion: 4 })).toBe(4)
    expect(alturaTransicion({ ...base, zSeguro: 20, zTransicion: 20 })).toBeUndefined()
    expect(alturaTransicion({ ...base, zSeguro: 20, zTransicion: 0.5 })).toBeUndefined()
    expect(alturasYFinParaMotor({ ...base, zSeguro: 20, zTransicion: 4 })).toEqual({ seguridad: 20, transicion: 4, al_terminar: "origen" })
  })
  test("una seguridad fuera de rango se ignora", () => {
    expect(alturaSeguridad({ ...base, zSeguro: 500 })).toBe(5)
    expect(alturaSeguridad({ ...base, zSeguro: 0 })).toBe(5)
  })
  test("estacionarse manda el punto; quedarse no manda coordenadas", () => {
    expect(alturasYFinParaMotor({ ...base, alTerminar: "estacion", estacionX: 0, estacionY: 2400 })).toEqual({ seguridad: 5, al_terminar: "estacion", estacion_x: 0, estacion_y: 2400 })
    expect(alturasYFinParaMotor({ ...base, alTerminar: "quedarse", estacionY: 2400 })).toEqual({ seguridad: 5, al_terminar: "quedarse" })
  })
  test("avisos", () => {
    expect(avisosAlturasFin(base)).toEqual([])
    expect(avisosAlturasFin({ ...base, zSeguro: 10, zTransicion: 12 }).length).toBe(1)
    expect(avisosAlturasFin({ ...base, mesaX: 1300, mesaY: 2500, alTerminar: "estacion", estacionY: 3000 }).length).toBe(1)
    expect(avisosAlturasFin({ ...base, mesaZ: 100, zSeguro: 100 })).toEqual([])
  })
})
