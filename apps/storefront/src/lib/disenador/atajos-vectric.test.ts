import { describe, expect, test } from "bun:test"

import { ATAJOS_VECTRIC, PASO_GIRO_TECLA, atajoVectric, giroDeTecla, letraCedida, letraVectric } from "./atajos-vectric"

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

describe("letras estilo Vectric (interruptor)", () => {
  test("apagado no hace nada: las letras siguen eligiendo herramientas", () => {
    for (const k of ["n", "j", "g", "u", "r", "t"]) expect(letraVectric({ key: k }, false)).toBeNull()
    expect(letraCedida("R", false)).toBe(false)
  })
  test("encendido: N nodos, J unir, G agrupar, U desagrupar, R girar, T escalar", () => {
    expect(["n", "J", "g", "U", "r", "T"].map((k) => letraVectric({ key: k }, true))).toEqual(["nodos", "unir", "agrupar", "desagrupar", "girar", "escalar"])
    expect(letraVectric({ key: "l" }, true)).toBeNull() // las demás letras siguen siendo herramientas
  })
  test("con Ctrl, Alt o Mayús no aplica (Ctrl+G sigue agrupando por su cuenta)", () => {
    expect(letraVectric({ key: "g", ctrlKey: true }, true)).toBeNull()
    expect(letraVectric({ key: "r", shiftKey: true }, true)).toBeNull()
    expect(letraVectric({ key: "t", altKey: true }, true)).toBeNull()
  })
  test("las herramientas que ceden su letra: rectángulo, ranura, polígono, texto y fillet; nodos conserva la N", () => {
    expect(["R", "U", "G", "T", "J"].every((k) => letraCedida(k, true))).toBe(true)
    expect(letraCedida("N", true)).toBe(false)
    expect(letraCedida("L", true)).toBe(false)
  })
})

describe("girar con el teclado (0 a la derecha, 9 a la izquierda)", () => {
  test("0 gira 15° como las manecillas y 9 gira 15° al revés", () => {
    expect(PASO_GIRO_TECLA).toBe(15)
    expect(giroDeTecla({ key: "0" })).toBe(-15) // en el dibujo, positivo es contra las manecillas
    expect(giroDeTecla({ key: "9" })).toBe(15)
  })
  test("seis pulsaciones son un cuarto de vuelta, y una de cada una se anulan", () => {
    const suma = (teclas: string[]) => teclas.reduce((a, key) => a + (giroDeTecla({ key }) ?? 0), 0)
    expect(suma(["0", "0", "0", "0", "0", "0"])).toBe(-90)
    expect(suma(["9", "0"])).toBe(0)
  })
  test("los demás números siguen yendo al campo de medidas, y con Ctrl, Alt o Mayús no gira", () => {
    for (const key of ["1", "2", "3", "4", "5", "6", "7", "8", ".", "F9"]) expect(giroDeTecla({ key })).toBeNull()
    expect(giroDeTecla({ key: "0", ctrlKey: true })).toBeNull() // Ctrl+0 es el zoom del navegador
    expect(giroDeTecla({ key: "9", altKey: true })).toBeNull()
    expect(giroDeTecla({ key: "0", shiftKey: true })).toBeNull()
    expect(giroDeTecla({ key: "9", metaKey: true })).toBeNull()
  })
})
