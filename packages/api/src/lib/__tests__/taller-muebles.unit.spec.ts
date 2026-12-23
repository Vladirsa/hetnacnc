// Reglas del taller y retazos en la cuenta: qué queda después de cada cambio
import { CambiosTaller, MAX_PRECIOS, MAX_RETAZOS, aplicarCambios, cambiarPrecios, senaCuenta, type RetazoCuenta, type Taller } from "../taller-muebles"

const r = (id: string, largo = 900): RetazoCuenta => ({ id, material: "Melamina blanca 18 mm", largo, ancho: 400, origen: "Ropero", fecha: "2026-12-21" })
const vacio: Taller = { reglas: null, retazos: [], precios: {} }

describe("aplicarCambios", () => {
  it("dos equipos que agregan y quitan a la vez no se pisan", () => {
    const base: Taller = { reglas: null, retazos: [r("a"), r("b")], precios: {} }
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
    const con = aplicarCambios({ reglas: { holguraFrentes: 2 }, retazos: [r("a")], precios: {} }, { reglas: { holguraFrentes: 3 } })
    expect(con).toEqual({ reglas: { holguraFrentes: 3 }, retazos: [r("a")], precios: {} })
    expect(aplicarCambios(con, { agregar: [r("b")] }).reglas).toEqual({ holguraFrentes: 3 })
  })
  it("no pasa del máximo: se quedan los más nuevos", () => {
    const lleno: Taller = { reglas: null, retazos: Array.from({ length: MAX_RETAZOS }, (_, i) => r(`v${i}`)), precios: {} }
    const t = aplicarCambios(lleno, { agregar: [r("nuevo")] })
    expect(t.retazos).toHaveLength(MAX_RETAZOS)
    expect(t.retazos[0].id).toBe("nuevo")
  })
})

describe("precios del material", () => {
  it("cada equipo cambia sólo lo suyo", () => {
    const base = { "melamina-blanca|18": "900", canto: "8" }
    const celular = { canto: "9" }, taller = { "melamina-blanca|18": "950", "h:Bisagra recta": "22" }
    const esperado = { "melamina-blanca|18": "950", canto: "9", "h:Bisagra recta": "22" }
    expect(cambiarPrecios(cambiarPrecios(base, celular), taller)).toEqual(esperado)
    expect(cambiarPrecios(cambiarPrecios(base, taller), celular)).toEqual(esperado)
  })
  it("null lo quita y vacío se queda vacío", () => {
    expect(cambiarPrecios({ canto: "8", x: "1" }, { canto: null, x: "" })).toEqual({ x: "" })
  })
  it("en el máximo se pueden cambiar los que ya están, no agregar más", () => {
    const lleno = Object.fromEntries(Array.from({ length: MAX_PRECIOS }, (_, i) => [`h:${i}`, "1"]))
    const n = cambiarPrecios(lleno, { "h:0": "5", nuevo: "3" })
    expect(Object.keys(n)).toHaveLength(MAX_PRECIOS)
    expect(n["h:0"]).toBe("5")
    expect(n.nuevo).toBeUndefined()
  })
  it("no toca reglas ni retazos, ni al revés", () => {
    const t = aplicarCambios({ reglas: { holguraFrentes: 2 }, retazos: [r("a")], precios: { canto: "8" } }, { precios: { canto: "9" } })
    expect(t).toEqual({ reglas: { holguraFrentes: 2 }, retazos: [r("a")], precios: { canto: "9" } })
    expect(aplicarCambios(t, { quitar: ["a"] }).precios).toEqual({ canto: "9" })
  })
  it("rechaza lo que no es un precio", () => {
    expect(CambiosTaller.safeParse({ cuenta: "abc", precios: { "h:Bisagra ½ codo": "22.50", canto: null } }).success).toBe(true)
    for (const malo of [{ precios: { canto: 5 } }, { precios: { canto: "9".repeat(21) } }, { precios: { ["k".repeat(121)]: "1" } }, { precios: [] }]) expect(CambiosTaller.safeParse(malo).success).toBe(false)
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
