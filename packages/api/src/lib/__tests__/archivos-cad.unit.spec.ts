import { avisoArchivosCad, esArchivoCad } from "../archivos-cad"
import { textoSolicitudTaller } from "../aviso-solicitud-whatsapp"

describe("aviso de archivos CAD para los talleres (Fase 7)", () => {
  it("reconoce dibujos y modelos, no fotos ni PDF", () => {
    expect(esArchivoCad("pieza.STL")).toBe(true)
    expect(esArchivoCad("plano.dxf")).toBe(true)
    expect(esArchivoCad("modelo.step")).toBe(true)
    expect(esArchivoCad("foto.jpg")).toBe(false)
    expect(esArchivoCad("cotizacion.pdf")).toBe(false)
  })

  it("sin archivos CAD no hay aviso", () => {
    expect(avisoArchivosCad([{ nombre: "foto.jpg", abierto: true }])).toEqual([])
    expect(avisoArchivosCad([])).toEqual([])
  })

  it("un STL abierto: que lo vea en el visor o lo descargue", () => {
    expect(avisoArchivosCad([{ nombre: "pieza.stl", abierto: true }])).toEqual([
      "📐 Archivo del cliente: pieza.stl. Ábrelo en el portal para verlo en el visor o descargarlo.",
    ])
  })

  it("un STEP sólo se descarga (el visor no lo abre)", () => {
    expect(avisoArchivosCad([{ nombre: "ensamble.step", abierto: true }])[0]).toContain("para descargarlo.")
  })

  it("archivos cerrados por la privacidad del cliente: se avisa sin prometer la descarga", () => {
    const l = avisoArchivosCad([{ nombre: "a.stl", abierto: true }, { nombre: "b.stl", abierto: false }])
    expect(l).toHaveLength(2)
    expect(l[1]).toBe("🔒 También subió b.stl, pero por ahora no está abierto para ti. En el portal ves qué pide el cliente para compartirlo.")
    expect(avisoArchivosCad([{ nombre: "b.stl", abierto: false }])[0]).toMatch(/^🔒 El cliente subió b\.stl/)
  })

  it("el nombre del archivo no deja pasar un teléfono y se corta la lista larga", () => {
    const l = avisoArchivosCad([
      { nombre: "pieza 5512345678.stl", abierto: true },
      { nombre: "b.stl", abierto: true },
      { nombre: "c.stl", abierto: true },
      { nombre: "d.stl", abierto: true },
    ])[0]
    expect(l).not.toContain("5512345678")
    expect(l).toContain("y 1 más")
    expect(l).toContain("Ábrelos")
  })

  it("el WhatsApp del taller lleva el aviso antes de la liga al portal", () => {
    const t = textoSolicitudTaller(
      { folio: 14, liga: "https://hetnacnc.com/seller/solicitudes?cotizar=abc", archivosCad: avisoArchivosCad([{ nombre: "pieza.stl", abierto: true }]) },
      { servicio: "Impresión 3D", descripcion: "Tres piezas" }
    )
    const i = t.indexOf("📐 Archivo del cliente: pieza.stl")
    expect(i).toBeGreaterThan(0)
    expect(i).toBeLessThan(t.indexOf("https://hetnacnc.com/seller/solicitudes?cotizar=abc"))
  })
})
