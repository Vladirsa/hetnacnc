jest.mock("../backblaze", () => ({ uploadFile: jest.fn(async (_b: Buffer, k: string) => ({ ok: true, storageKey: k })), getSignedDownloadUrl: jest.fn() }))
jest.mock("@medusajs/medusa/core-flows", () => ({ updateProductsWorkflow: jest.fn() }))
jest.mock("../fabrica/estudio", () => ({ fal: jest.fn() }))
jest.mock("../fabrica/index", () => ({ subir: jest.fn() }))

import { zipSync } from "fflate"

import { llaveDeProductoValida } from "../archivo-seguro"
import { contarPiezas, contenidoDe, guardarComprobante, huellasDe, limpiarContiene, limpiarHuellas, revisarOrigen } from "../origen-disenos"
import { revisarParaPublicar } from "../subir-disenos"

const b = (t: string) => new TextEncoder().encode(t)
const zip = (o: Record<string, string>) => Buffer.from(zipSync(Object.fromEntries(Object.entries(o).map(([k, v]) => [k, b(v)]))))

describe("huellas para reconocer un diseño repetido", () => {
  it("el mismo archivo con otro nombre, o dentro de un ZIP, es el mismo diseño", () => {
    const suelto = huellasDe("mesa.dxf", Buffer.from("DIBUJO"))
    expect(huellasDe("otro nombre.dxf", Buffer.from("DIBUJO"))).toEqual(suelto)
    expect(huellasDe("x.zip", zip({ "carpeta/mesa.dxf": "DIBUJO", "LEEME.txt": "hola", "Licencia de uso.pdf": "texto" }))).toEqual(suelto)
    expect(huellasDe("mesa.dxf", Buffer.from("OTRO"))).not.toEqual(suelto)
  })
  it("varios formatos del mismo diseño dan una huella por archivo", () => {
    const h = huellasDe("x.zip", zip({ "mesa.dxf": "A", "mesa.svg": "B" }))
    expect(h).toHaveLength(2)
    expect(h).toEqual(expect.arrayContaining(huellasDe("a.dxf", Buffer.from("A"))))
  })
  it("un paquete no choca con sus diseños sueltos, y no depende del orden", () => {
    const p = huellasDe("p.zip", zip({ "a.dxf": "A", "b.dxf": "B" }))
    expect(p).toHaveLength(1)
    expect(p[0]).toMatch(/^p:[0-9a-f]{64}$/)
    expect(huellasDe("q.zip", zip({ "b.dxf": "B", "a.dxf": "A" }))).toEqual(p)
  })
  it("un ZIP que no abre no truena, y sólo se aceptan huellas con forma de huella", () => {
    expect(huellasDe("x.zip", Buffer.from("no es zip"))).toHaveLength(1)
    expect(limpiarHuellas(["a".repeat(64), "p:" + "b".repeat(64), "'; drop table", 5])).toHaveLength(2)
    expect(limpiarHuellas("x")).toEqual([])
  })
})

describe("origen del diseño", () => {
  const ok = { origen: "propio", derechos_confirmados: true, archivo_storage_key: "originales/HCNC-S-1/a.dxf", sku: "HCNC-S-1", titulo: "Bandeja", handle: "bandeja-hcnc-s-1", descripcion_larga: "Una bandeja navideña", precio_mxn: 49, imagen_url: "https://x/y.jpg" }
  it("para vender hay que decir de dónde salió", () => {
    expect(revisarOrigen(ok)).toBeNull()
    expect(revisarParaPublicar({ ...ok, origen: "" })).toMatch(/dónde salió/)
    expect(revisarParaPublicar({ ...ok, origen: "nose" })).toMatch(/borrador/)
    expect(revisarParaPublicar({ ...ok, origen: "licencia" })).toMatch(/de quién/)
    expect(revisarParaPublicar({ ...ok, origen: "licencia", origen_detalle: "Ana Ruiz, contrato 3 nov" })).toBeNull()
  })
  it("un borrador se guarda aunque no se sepa, pero hay que contestar", () => {
    expect(revisarParaPublicar({ ...ok, borrador: true, origen: "nose", derechos_confirmados: false })).toBeNull()
    expect(revisarParaPublicar({ ...ok, borrador: true, origen: undefined })).toMatch(/dónde salió/)
    expect(revisarParaPublicar({ ...ok, borrador: "true", origen: "nose" })).toMatch(/borrador/)
  })
  it("el comprobante va a una carpeta privada que nunca se vende", async () => {
    const r = await guardarComprobante(Buffer.from("%PDF-1.4 prueba"), "licencia.pdf", "HCNC-S-1")
    expect(r.comprobante_key).toMatch(/^licencias\/HCNC-S-1\/comprobante-[0-9a-f]{12}\.pdf$/)
    expect(llaveDeProductoValida(r.comprobante_key)).toBe(false)
    await expect(guardarComprobante(Buffer.from("x"), "a.exe", "HCNC-S-1")).rejects.toThrow(/PDF/)
    await expect(guardarComprobante(Buffer.from("x"), "a.pdf", "")).rejects.toThrow(/prepara/)
  })
})

describe("qué trae un paquete, para ligarlo con sus diseños sueltos", () => {
  it("trae la huella de cada archivo y cuántos diseños son", () => {
    const c = contenidoDe("p.zip", zip({ "gatos/a.dxf": "A", "gatos/b.dxf": "B", "LEEME.txt": "x" }))
    expect(c.piezas).toBe(2)
    expect(c.contiene).toEqual(expect.arrayContaining([...huellasDe("a.dxf", Buffer.from("A")), ...huellasDe("z.dxf", Buffer.from("B"))]))
  })
  it("un diseño suelto, aunque venga en varios formatos, no es paquete", () => {
    expect(contenidoDe("x.zip", zip({ "mesa.dxf": "A", "mesa.svg": "B" }))).toMatchObject({ contiene: [], piezas: 0 })
    expect(contenidoDe("mesa.dxf", Buffer.from("A"))).toMatchObject({ contiene: [], piezas: 0 })
  })
  it("el mismo diseño en dos formatos se cuenta una vez", () => {
    expect(contarPiezas(["a.dxf", "a.svg", "b.dxf", "b.svg"])).toBe(2)
    expect(contarPiezas(["dxf/gato 1.dxf", "dxf/gato 2.dxf", "stl/corte 1.stl", "stl/corte 2.stl"])).toBe(2)
    expect(contarPiezas(["a.dxf", "b.stl"])).toBe(2)
  })
  it("sólo se aceptan huellas sueltas", () => {
    expect(limpiarContiene(["a".repeat(64), "p:" + "b".repeat(64), "x"])).toEqual(["a".repeat(64)])
  })
})
