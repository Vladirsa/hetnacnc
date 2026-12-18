import { describe, expect, test } from "bun:test"

import { limpiarMateriales } from "./materiales-cam"

describe("materiales en la biblioteca de la cuenta", () => {
  test("una cuenta vieja, sin materiales, queda con la lista vacía", () => {
    expect(limpiarMateriales(undefined)).toEqual([])
    expect(limpiarMateriales(null)).toEqual([])
  })

  test("limpia nombre, rangos y ordena la tabla por diámetro", () => {
    const r = limpiarMateriales([{ id: "a", nombre: "<b>Cedro</b>", densidad: 99, notas: "x".repeat(500), tabla: [
        { diametro: 8, avance: 99999, penetracion: 1, pasada: 0, rpm: 100 },
        { diametro: 3, avance: 800, penetracion: 300, pasada: 1.5, rpm: 18000.4 },
      ] }])[0]
    expect(r.nombre).toBe("bCedro/b")
    expect(r.densidad).toBe(25)
    expect(r.notas.length).toBe(200)
    expect(r.tabla.map((x) => x.diametro)).toEqual([3, 8])
    expect(r.tabla[0].rpm).toBe(18000)
    expect(r.tabla[1]).toEqual({ diametro: 8, avance: 30000, penetracion: 5, pasada: 0.05, rpm: 500 })
  })

  test("máximo 30 materiales y 20 filas cada uno", () => {
    const muchos = Array.from({ length: 40 }, (_, i) => ({ id: `m${i}`, nombre: `M${i}`, tabla: Array.from({ length: 30 }, (_, j) => ({ diametro: j + 1, avance: 1000, penetracion: 300, pasada: 1, rpm: 12000 })) }))
    const r = limpiarMateriales(muchos)
    expect(r.length).toBe(30)
    expect(r[0].tabla.length).toBe(20)
  })

  test("un material sin tabla se conserva vacío (la ficha pedirá al menos una fila)", () => {
    expect(limpiarMateriales([{ id: "z", nombre: "Z" }])[0].tabla).toEqual([])
  })
})
