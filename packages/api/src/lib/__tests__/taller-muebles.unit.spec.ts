// Reglas del taller y retazos en la cuenta: qué queda después de cada cambio
import { CambiosTaller, MAX_RETAZOS, aplicarCambios, senaCuenta, type RetazoCuenta, type Taller } from "../taller-muebles"

const r = (id: string, largo = 900): RetazoCuenta => ({ id, material: "Melamina blanca 18 mm", largo, ancho: 400, origen: "Ropero", fecha: "2026-12-21" })
const vacio: Taller = { reglas: null, retazos: [] }

describe("aplicarCambios", () => {
  it("dos equipos que agregan y quitan a la vez no se pisan", () => {
    const base: Taller = { reglas: null, retazos: [r("a"), r("b")] }
    const celular = { quitar: ["a"] }, taller = { agregar: [r("c")] }
    const uno = aplicarCambios(aplicarCambios(base, celular), taller), otro = aplicarCambios(aplicarCambios(base, taller), celular)
    expect(uno.retazos.map((x) => x.id)).toEqual(["c", "b"])
    expect(otro).toEqual(uno)
  })
  it("repetir el mismo envío no duplica (se cortó el internet y se mandó otra vez)", () => {
    const c = { agregar: [r("a"), r("a"), r("b")] }
    const una = aplicarCambios(vacio, c)
    expect(una.retazos.map((x) => x.id)).toEqual(["a", "b"])
    expect(aplicarCambios(una, c)).toEqual(una)
  })
  it("cambiar las reglas no toca los retazos, ni al revés", () => {
    const con = aplicarCambios({ reglas: { holguraFrentes: 2 }, retazos: [r("a")] }, { reglas: { holguraFrentes: 3 } })
    expect(con).toEqual({ reglas: { holguraFrentes: 3 }, retazos: [r("a")] })
    expect(aplicarCambios(con, { agregar: [r("b")] }).reglas).toEqual({ holguraFrentes: 3 })
  })
  it("no pasa del máximo: se quedan los más nuevos", () => {
    const lleno: Taller = { reglas: null, retazos: Array.from({ length: MAX_RETAZOS }, (_, i) => r(`v${i}`)) }
    const t = aplicarCambios(lleno, { agregar: [r("nuevo")] })
    expect(t.retazos).toHaveLength(MAX_RETAZOS)
    expect(t.retazos[0].id).toBe("nuevo")
  })
})

describe("CambiosTaller", () => {
  it("acepta lo normal y rechaza lo que no es una medida o un retazo", () => {
    expect(CambiosTaller.safeParse({ reglas: { holguraFrentes: 2.5 }, agregar: [r("a")], quitar: ["b"] }).success).toBe(true)
    for (const malo of [{ reglas: { holguraFrentes: "3" } }, { reglas: { x: 5000 } }, { reglas: { "drop table": 1 } }, { agregar: [{ ...r("a"), largo: -1 }] }, { agregar: [{ id: "a" }] }, { quitar: [""] }, { agregar: Array(201).fill(r("a")) }])
      expect(CambiosTaller.safeParse(malo).success).toBe(false)
  })
})

it("la seña de la cuenta es estable, distinta por cliente y no enseña el id", () => {
  expect(senaCuenta("cus_1")).toBe(senaCuenta("cus_1"))
  expect(senaCuenta("cus_1")).not.toBe(senaCuenta("cus_2"))
  expect(senaCuenta("cus_1")).not.toContain("cus_1")
})
