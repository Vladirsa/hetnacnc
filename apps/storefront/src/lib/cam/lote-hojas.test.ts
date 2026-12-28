import { describe, expect, test } from "bun:test"

import { limpiarHojas, nombrePrograma, opsDeHoja } from "./lote-hojas"

describe("trabajo de varias hojas", () => {
  const ops = [{ tipo: "barrenado", capa: "barrenos" }, { tipo: "corte", capa: "corte" }]

  test("cada hoja sólo usa las operaciones de sus capas", () => {
    expect(opsDeHoja(ops, ["corte"])).toEqual({ ops: [ops[1]], sinOperacion: [] })
  })

  test("avisa las capas que se quedarían sin maquinar", () => {
    expect(opsDeHoja(ops, ["corte", "cajeado"]).sinOperacion).toEqual(["cajeado"])
  })

  test("una operación para todas las capas las cubre todas", () => {
    expect(opsDeHoja([{ tipo: "corte", capa: "" }], ["corte", "otra"]).sinOperacion).toEqual([])
  })

  test("nombres en orden y sin caracteres raros", () => {
    expect(nombrePrograma(0, "Hoja 1", "tap")).toBe("01_Hoja-1.tap")
    expect(nombrePrograma(10, "Puertas / cajón #2", "nc")).toBe("11_Puertas-cajon-2.nc")
    expect(nombrePrograma(1, "¿?", "nc")).toBe("02_hoja.nc")
  })

  test("descarta lo que no sea una hoja", () => {
    expect(limpiarHojas([{ nombre: "A", dxf: "x" }, { nombre: 1 }, null])).toEqual([{ nombre: "A", dxf: "x" }])
    expect(limpiarHojas("x")).toEqual([])
  })
})
