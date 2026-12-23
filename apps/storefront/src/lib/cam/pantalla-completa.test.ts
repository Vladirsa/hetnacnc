import { expect, test } from "bun:test"

import { asomarProyecto, esAtajoCompleta, estaCompleta, ponerCompleta, proyectoVisible, suscribirCompleta } from "./pantalla-completa"

test("avisa a quien escucha sólo cuando cambia", () => {
  let avisos = 0
  const soltar = suscribirCompleta(() => avisos++)
  expect(estaCompleta()).toBe(false)
  ponerCompleta(true)
  ponerCompleta(true)
  expect(estaCompleta()).toBe(true)
  expect(avisos).toBe(1)
  ponerCompleta(false)
  expect(avisos).toBe(2)
  soltar()
  ponerCompleta(true)
  expect(avisos).toBe(2)
  ponerCompleta(false)
})

test("el atajo es Ctrl+Mayús+F, no la F sola (que es «Ver todo»)", () => {
  expect(esAtajoCompleta({ key: "F", ctrlKey: true, shiftKey: true })).toBe(true)
  expect(esAtajoCompleta({ key: "f", metaKey: true, shiftKey: true })).toBe(true)
  expect(esAtajoCompleta({ key: "f" })).toBe(false)
  expect(esAtajoCompleta({ key: "f", ctrlKey: true })).toBe(false)
  expect(esAtajoCompleta({ key: "f", ctrlKey: true, shiftKey: true, altKey: true })).toBe(false)
})

test("«Mi proyecto» sólo se asoma dentro de la pantalla completa y se vuelve a esconder al salir", () => {
  asomarProyecto(true)
  expect(proyectoVisible()).toBe(false) // fuera de la pantalla completa no aplica
  ponerCompleta(true)
  expect(proyectoVisible()).toBe(false)
  let avisos = 0
  const soltar = suscribirCompleta(() => avisos++)
  asomarProyecto(true)
  asomarProyecto(true)
  expect(proyectoVisible()).toBe(true)
  expect(avisos).toBe(1)
  ponerCompleta(false)
  ponerCompleta(true)
  expect(proyectoVisible()).toBe(false)
  soltar()
  ponerCompleta(false)
})
