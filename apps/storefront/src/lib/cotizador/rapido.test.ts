import { describe, expect, it, test } from "bun:test"
import { descripcionDiseno, disenoDeParams, ligaCortarDiseno, materialesRapido, minutosMaquinado, opcionesTalleres, precioTaller, referenciaMaterial, revisarArchivo, textoSolicitud, type TallerRapido } from "./rapido"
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

// ── Tarifas 3D (maquinado, torno, impresión) ────────────────────────────────
const geo3d = (largo = 100, ancho = 50, alto = 20, volumen_cm3 = 40): GeoCad => ({ tipo: "3d", largo, ancho, alto, corte_mm: 0, contornos: 0, perforaciones: 0, volumen_cm3, trazos: [], avisos: [] })

describe("precioTaller con piezas 3D", () => {
  test("impresión 3D: volumen × $/cm³ por la cantidad, con mínimo", () => {
    const x = t("a", { tarifas: { "Impresión 3D": { m2: 0, cm3: 5, minimo: 150 } } })
    expect(precioTaller(x, geo3d(), 1)).toEqual({ precio: 200, proceso: "Impresión 3D" }) // 40 × 5
    expect(precioTaller(x, geo3d(100, 50, 20, 10), 1)!.precio).toBe(150) // 50 < mínimo
    expect(precioTaller(x, geo3d(), 10)!.precio).toBe(2000)
  })
  test("impresión 3D por gramo usa la densidad del PLA", () => {
    const x = t("a", { tarifas: { "Impresión 3D": { m2: 0, gramo: 2, minimo: 0 } } })
    // 40 cm³ × 1.24 g/cm³ × $2 = 99.2 → 100
    expect(precioTaller(x, geo3d(), 1)!.precio).toBe(100)
  })
  test("maquinado: minutos de referencia × $/hora + preparación", () => {
    const x = t("a", { tarifas: { "Maquinado CNC": { m2: 0, hora: 600, preparacion: 500, minimo: 0 } } })
    // bloque 100 cm³; minutos = 100 × (0.3/40 + 0.6/20) / 2 = 1.875 → $18.75 + 500
    expect(precioTaller(x, geo3d(), 1)!.precio).toBe(520)
    expect(precioTaller(x, geo3d(), 1, undefined, "acero")!.precio).toBeGreaterThan(520)
  })
  test("las tarifas de corte no aplican a piezas 3D ni las 3D a piezas planas", () => {
    const corte = t("a", { tarifas: { "Corte láser": { m2: 1000, minimo: 0 } } })
    expect(precioTaller(corte, geo3d(), 1)).toBeNull()
    const torno = t("b", { tarifas: { "Torno CNC": { m2: 0, hora: 500, minimo: 300 } } })
    expect(precioTaller(torno, geo2d(), 1)).toBeNull()
    expect(precioTaller(torno, geo3d(), 1)!.proceso).toBe("Torno CNC")
  })
  test("sin $/hora ni $/cm³ no hay precio propio", () => {
    const x = t("a", { tarifas: { "Maquinado CNC": { m2: 0, preparacion: 500, minimo: 1000 } } })
    expect(precioTaller(x, geo3d(), 1)).toBeNull()
  })
})

describe("material en el cotizador rápido", () => {
  test("acero tarda más que aluminio", () => {
    expect(minutosMaquinado(geo3d(), "acero")).toBeGreaterThan(minutosMaquinado(geo3d(), "aluminio"))
    const x = t("a", { tarifas: { "Maquinado CNC": { m2: 0, hora: 600, preparacion: 0, minimo: 0 } } })
    expect(precioTaller(x, geo3d(), 1, undefined, undefined, "acero")!.precio).toBeGreaterThan(precioTaller(x, geo3d(), 1, undefined, undefined, "aluminio")!.precio)
  })
  test("«No sé» da el mismo resultado que sin material", () => {
    const ts = [
      t("a", { tarifas: { "Maquinado CNC": { m2: 0, hora: 600, preparacion: 100, minimo: 0 }, "Impresión 3D": { m2: 0, cm3: 5, minimo: 0 } } }),
      t("b", { tarifas: { "Corte láser": { m2: 1000, minimo: 0 } } }),
    ]
    for (const g of [geo3d(), geo2d()]) {
      expect(opcionesTalleres(ts, g, 10, 500, undefined, "no_se")).toEqual(opcionesTalleres(ts, g, 10, 500))
    }
    expect(referenciaMaterial("no_se", false)!.servicio).toBe("router")
    expect(referenciaMaterial("no_se", true)!.servicio).toBe("impresora_3d")
  })
  test("plástico en 3D usa sólo impresión; metal no usa impresión", () => {
    const x = t("a", { tarifas: { "Maquinado CNC": { m2: 0, hora: 600, preparacion: 0, minimo: 0 }, "Impresión 3D": { m2: 0, cm3: 50, minimo: 0 } } })
    expect(precioTaller(x, geo3d(), 1, undefined, undefined, "plastico")!.proceso).toBe("Impresión 3D")
    expect(precioTaller(x, geo3d(), 1, undefined, undefined, "aluminio")!.proceso).toBe("Maquinado CNC")
  })
  test("el material aparece en el texto de la solicitud", () => {
    expect(textoSolicitud({ cantidad: 5, plazo: "Este mes", material: "acrilico" })).toContain("Material: Acrílico")
    expect(textoSolicitud({ cantidad: 5, plazo: "Este mes", material: "no_se" })).toContain("que el taller recomiende")
  })
  test("las opciones dependen del tipo de pieza", () => {
    expect(materialesRapido(false)).toEqual(["no_se", "mdf", "acrilico", "madera", "aluminio", "acero"])
    expect(materialesRapido(true)).toEqual(["no_se", "aluminio", "acero", "plastico", "madera"])
    expect(referenciaMaterial("acrilico", false)!.material.nombre).toBe("Acrílico 3 mm")
    expect(referenciaMaterial("acero", false)!.servicio).toBe("plasma")
  })
})

describe("Mándalo a cortar (diseño de la tienda)", () => {
  it("arma la liga al cotizador con el handle y el título", () => {
    const l = ligaCortarDiseno({ handle: "llavero-gato", titulo: "Llavero gato" })
    expect(l.startsWith("/cotizar?")).toBe(true)
    const q = new URLSearchParams(l.split("?")[1])
    expect(q.get("diseno")).toBe("llavero-gato")
    expect(q.get("diseno_titulo")).toBe("Llavero gato")
  })
  it("rechaza handles raros y usa el handle si no hay título", () => {
    expect(disenoDeParams("../x")).toBeNull()
    expect(disenoDeParams(undefined)).toBeNull()
    expect(disenoDeParams("caja-mdf")).toEqual({ handle: "caja-mdf", titulo: "caja mdf" })
  })
  it("la descripción lleva la liga al diseño", () => {
    expect(descripcionDiseno({ handle: "caja-mdf", titulo: "Caja" })).toContain("/products/caja-mdf")
  })
})
