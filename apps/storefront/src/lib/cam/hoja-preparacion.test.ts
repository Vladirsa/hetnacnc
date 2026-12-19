import { describe, expect, test } from "bun:test"
import { nombreDelPrograma, revisarContraMaquina } from "./hoja-preparacion"

describe("nombreDelPrograma", () => {
  test("cambia la extensión del dibujo por la del controlador", () => {
    expect(nombreDelPrograma("puerta.dxf", "sbp")).toBe("puerta.sbp")
    expect(nombreDelPrograma("logo.SVG", "nc")).toBe("logo.nc")
  })
  test("sin nombre usa pieza", () => {
    expect(nombreDelPrograma(undefined, "tap")).toBe("pieza.tap")
    expect(nombreDelPrograma(".dxf", "tap")).toBe("pieza.tap")
  })
})

describe("revisarContraMaquina", () => {
  const ficha = { mesaX: 1220, mesaY: 2440, rpmMin: 6000, rpmMax: 24000, avanceMax: 8000 }
  test("un trabajo que cabe no avisa nada", () => {
    expect(revisarContraMaquina([1000, 2000], ficha, [{ rpm: "18000", avance: "3000" }])).toEqual([])
  })
  test("no cabe de ningún modo", () => {
    const a = revisarContraMaquina([1500, 3000], ficha, [])
    expect(a).toHaveLength(1)
    expect(a[0]).toContain("no cabe")
  })
  test("cabe solo girado", () => {
    const a = revisarContraMaquina([2000, 1000], ficha, [])
    expect(a[0]).toContain("girado 90")
  })
  test("revisa rpm y avance por operación", () => {
    const a = revisarContraMaquina([100, 100], ficha, [{ rpm: "30000" }, { rpm: "3000", avance: "9000" }])
    expect(a).toHaveLength(3)
    expect(a[0]).toContain("Operación 1")
    expect(a[1]).toContain("mínimo")
    expect(a[2]).toContain("avance")
  })
  test("sin datos en la ficha no inventa avisos", () => {
    expect(revisarContraMaquina([5000, 5000], {}, [{ rpm: "99999", avance: "99999" }])).toEqual([])
    expect(revisarContraMaquina([5000, 5000], { mesaX: 0, mesaY: 0 }, [])).toEqual([])
  })
  test("las operaciones sin rpm (receta del material) no avisan", () => {
    expect(revisarContraMaquina([100, 100], ficha, [{ rpm: "", avance: "" }])).toEqual([])
  })
  test("en inglés", () => {
    expect(revisarContraMaquina([1500, 3000], ficha, [], true)[0]).toContain("does not fit")
  })
})
