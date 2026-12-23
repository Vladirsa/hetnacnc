import { expect, test } from "bun:test"

import { ATAJOS_VECTRIC, atajoVectric } from "./atajos-vectric"

test("las teclas de función hacen lo mismo que en Vectric", () => {
  expect(atajoVectric({ key: "F2" })).toBe("ver2d")
  expect(atajoVectric({ key: "F3" })).toBe("ver3d")
  expect(atajoVectric({ key: "F4" })).toBe("imanes")
  expect(atajoVectric({ key: "F6" })).toBe("ajustarMaterial")
  expect(atajoVectric({ key: "F9" })).toBe("centrar")
  expect(atajoVectric({ key: "F10" })).toBe("alinear")
})

test("no se roba F8 (orto), F5 (recargar) ni F11 (pantalla completa del navegador)", () => {
  for (const key of ["F1", "F5", "F8", "F11", "F12"]) expect(atajoVectric({ key })).toBeNull()
})

test("guardar y abrir con Ctrl; con Alt o Mayús no cuentan", () => {
  expect(atajoVectric({ key: "s", ctrlKey: true })).toBe("guardar")
  expect(atajoVectric({ key: "O", metaKey: true })).toBe("abrir")
  expect(atajoVectric({ key: "i", ctrlKey: true })).toBe("abrir")
  expect(atajoVectric({ key: "s", ctrlKey: true, altKey: true })).toBeNull()
  expect(atajoVectric({ key: "s", ctrlKey: true, shiftKey: true })).toBeNull()
  expect(atajoVectric({ key: "F2", shiftKey: true })).toBeNull()
})

test("las letras sueltas siguen siendo herramientas de dibujo", () => {
  for (const key of ["g", "u", "r", "t", "j", "n", "m", "s", "o"]) expect(atajoVectric({ key })).toBeNull()
})

test("«Sólo lienzo» pasó a Ctrl+Mayús+L para dejarle F9 a centrar", () => {
  expect(atajoVectric({ key: "L", ctrlKey: true, shiftKey: true })).toBe("soloLienzo")
  expect(ATAJOS_VECTRIC.some(([tecla]) => tecla === "F9")).toBe(true)
})
