import { describe, expect, test } from "bun:test"

import { leerGuardado, guardar } from "./formulario-guardado"
import { desempacarEstado, empacarEstado } from "./formulario-guardado"

const mem = new Map<string, string>()
;(globalThis as any).window = { sessionStorage: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => mem.set(k, v), removeItem: (k: string) => mem.delete(k) } }

describe("estado guardado (ronda 5)", () => {
  test("números y objetos sobreviven guardar y leer", () => {
    const inicial = { aMano: false, dims: { largo: "", ancho: "", alto: "" }, materialIdx: 3, cantidad: 1, servicio: "router" }
    guardar("e:t", empacarEstado({ aMano: true, dims: { largo: "300", ancho: "200", alto: "9" }, materialIdx: 7, cantidad: 50, servicio: "laser" }, 1200))
    const { estado, y } = desempacarEstado(leerGuardado("e:t"), inicial)
    expect(estado).toEqual({ aMano: true, dims: { largo: "300", ancho: "200", alto: "9" }, materialIdx: 7, cantidad: 50, servicio: "laser" })
    expect(y).toBe(1200)
  })
  test("ignora tipos distintos y llaves desconocidas", () => {
    guardar("e:u", empacarEstado({ cantidad: "x", otra: 1 }))
    expect(desempacarEstado(leerGuardado("e:u"), { cantidad: 1 }).estado).toBeNull()
  })
  test("formato viejo no restaura", () => {
    expect(desempacarEstado({ cantidad: "5" }, { cantidad: 1 }).estado).toBeNull()
  })
})
