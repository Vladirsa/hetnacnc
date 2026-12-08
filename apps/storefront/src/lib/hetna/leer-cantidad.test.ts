import { describe, expect, test } from "bun:test"
import { leerCantidad } from "./estimado"

describe("leerCantidad (ronda 12)", () => {
  test("1 caja (10 piezas) son 10, no 110", () => expect(leerCantidad("1 caja (10 piezas)")).toBe(10))
  test("20 piezas", () => expect(leerCantidad("20 piezas")).toBe(20))
  test("número suelto", () => expect(leerCantidad("50")).toBe(50))
  test("1 pieza", () => expect(leerCantidad("1 pieza")).toBe(1))
  test("miles con coma", () => expect(leerCantidad("1,000 pzas")).toBe(1000))
  test("vacío → 1", () => expect(leerCantidad("")).toBe(1))
  test("en inglés", () => expect(leerCantidad("4 parts")).toBe(4))
})
