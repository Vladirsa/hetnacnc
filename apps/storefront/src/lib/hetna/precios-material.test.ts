import { expect, test } from "bun:test"
import { estimar, familiaMaterial, leerTarifas } from "./estimado"

const pieza = { ancho: 1000, alto: 1000, largo: 4000 } // 1 m², 4 m de corte

test("una tarifa de antes (sin materiales) da el mismo precio con o sin material", () => {
  const t = leerTarifas({ "Corte láser": { m2: 650, metro: 12, minimo: 150 } })["Corte láser"]
  expect(estimar(t, pieza, 1)).toBe(700)
  expect(estimar(t, pieza, 1, "acrilico")).toBe(700)
  expect(t.materiales).toBeUndefined()
})

test("el precio del material del cliente manda sobre el general", () => {
  const t = leerTarifas({ "Corte láser": { m2: 650, minimo: 0, materiales: { acrilico: 1800, mdf: "400", raro: 5, pvc: -1 } } })["Corte láser"]
  expect(t.materiales).toEqual({ acrilico: 1800, mdf: 400 })
  expect(estimar(t, pieza, 1, "acrilico")).toBe(1800)
  expect(estimar(t, pieza, 1, "mdf")).toBe(400)
  expect(estimar(t, pieza, 1, "acero")).toBe(650)
  expect(estimar(t, pieza, 1)).toBe(650)
})

test("taller que sólo puso precio por material: sin ese material no hay precio", () => {
  const t = leerTarifas({ "Corte plasma": { materiales: { acero: 900 }, minimo: 200 } })["Corte plasma"]
  expect(estimar(t, pieza, 1, "acero")).toBe(900)
  expect(estimar(t, pieza, 1, "aluminio")).toBe(0)
  expect(estimar(t, pieza, 1)).toBe(0)
})

test("familia del material que escribe el cliente", () => {
  expect(familiaMaterial("MDF 6 mm")).toBe("mdf")
  expect(familiaMaterial("Acrílico blanco")).toBe("acrilico")
  expect(familiaMaterial("lámina de acero inoxidable")).toBe("inox")
  expect(familiaMaterial("Acero al carbón 1/8")).toBe("acero")
  expect(familiaMaterial("triplay de pino")).toBe("madera")
  expect(familiaMaterial("no sé")).toBeNull()
  expect(familiaMaterial("")).toBeNull()
})
