import { describe, expect, test } from "bun:test"
import { opcionesTalleres, precioTaller, revisarArchivo, textoSolicitud, type TallerRapido } from "./rapido"
import type { GeoCad } from "./archivo-cad"

const geo2d = (largo = 300, ancho = 200): GeoCad => ({ tipo: "2d", largo, ancho, alto: 0, corte_mm: 1000, contornos: 2, perforaciones: 0, volumen_cm3: 0, trazos: [], avisos: [] })
const t = (handle: string, extra: Partial<TallerRapido> = {}): TallerRapido => ({ handle, nombre: handle, tarifas: {}, procesos: [], ...extra })

describe("precioTaller", () => {
  test("usa la tarifa más barata del taller", () => {
    const x = t("a", { tarifas: { "Corte láser": { m2: 1000, minimo: 0 }, "Corte CNC": { m2: 500, minimo: 0 } } })
    // 0.06 m² × 500 = 30
    expect(precioTaller(x, geo2d(), 1)).toEqual({ precio: 30, proceso: "Corte CNC" })
  })
  test("respeta el pedido mínimo y la cantidad", () => {
    const x = t("a", { tarifas: { "Corte láser": { m2: 1000, minimo: 200 } } })
    expect(precioTaller(x, geo2d(), 1)!.precio).toBe(200)
    expect(precioTaller(x, geo2d(), 10)!.precio).toBe(600)
  })
  test("sin pieza medida no hay precio", () => {
    expect(precioTaller(t("a", { tarifas: { "Corte láser": { m2: 1000, minimo: 0 } } }), null, 1)).toBeNull()
  })
})

describe("opcionesTalleres", () => {
  test("ordena por precio propio, luego referencia, y etiqueta", () => {
    const ops = opcionesTalleres(
      [
        t("caro", { tarifas: { "Corte CNC": { m2: 2000, minimo: 0 } }, calificacion: 4.9, resenas: 10, respuesta_horas: 2 }),
        t("barato", { tarifas: { "Corte CNC": { m2: 500, minimo: 0 } }, calificacion: 4.2, resenas: 5, respuesta_horas: 12 }),
        t("sin"),
      ],
      geo2d(),
      1,
      150,
    )
    expect(ops.map((o) => o.taller.handle)).toEqual(["barato", "caro", "sin"])
    expect(ops[0].etiquetas).toContain("Económico")
    expect(ops[1].etiquetas).toEqual(["Más rápido", "Mejor calificado"])
    expect(ops[2].fuente).toBe("referencia")
    expect(ops[2].precio).toBe(150)
  })
  test("sin referencia ni tarifas: sin precio y sin etiquetas", () => {
    const ops = opcionesTalleres([t("a"), t("b")], null, 1, null)
    expect(ops.every((o) => o.fuente === "sin_precio" && o.precio === null && o.etiquetas.length === 0)).toBe(true)
  })
})

describe("revisarArchivo", () => {
  test("pieza normal pasa", () => {
    expect(revisarArchivo(geo2d()).every((r) => r.ok)).toBe(true)
  })
  test("unidades sospechosas y tamaño", () => {
    expect(revisarArchivo(geo2d(1.5, 1)).some((r) => !r.ok && /pulgadas/.test(r.texto))).toBe(true)
    expect(revisarArchivo(geo2d(3000, 1500)).some((r) => !r.ok && /1220/.test(r.texto))).toBe(true)
  })
  test("sin geometría", () => {
    const g = { ...geo2d(), contornos: 0, corte_mm: 0 }
    expect(revisarArchivo(g)).toEqual([{ ok: false, texto: "No encontramos piezas en el archivo" }])
  })
})

test("textoSolicitud", () => {
  expect(textoSolicitud({ cantidad: 10, plazo: "Este mes", archivo: "a.dxf", medidas: "300 × 200 mm" })).toBe("Pieza del archivo a.dxf\nCantidad: 10 pieza(s)\nPara: este mes\nMedidas del archivo: 300 × 200 mm")
})
