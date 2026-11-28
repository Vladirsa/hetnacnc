import { nombreArchivoWa } from "../solicitud-archivo-whatsapp"
import { revisionActiva } from "../seguimiento"

describe("archivos que llegan por WhatsApp", () => {
  it("conserva el nombre del documento", () => {
    expect(nombreArchivoWa({ nombre_archivo: "Prensa shampoo 50g.dxf", tipo: "documento" })).toBe("Prensa-shampoo-50g.dxf")
  })
  it("a las fotos sin nombre les pone uno con su extensión", () => {
    expect(nombreArchivoWa({ tipo: "imagen", mimetype: "image/jpeg" })).toBe("foto-whatsapp.jpg")
    expect(nombreArchivoWa({ tipo: "documento", mimetype: "application/pdf" })).toBe("archivo-whatsapp.pdf")
  })
  it("no deja pasar rutas ni caracteres raros en el nombre", () => {
    expect(nombreArchivoWa({ nombre_archivo: "../../etc/passwd.dxf" })).not.toContain("/")
  })
})

describe("solicitudes sin autorizar", () => {
  it("por omisión salen solas; con LICITACION_REVISION=1 vuelve la revisión", () => {
    delete process.env.LICITACION_REVISION
    expect(revisionActiva()).toBe(false)
    process.env.LICITACION_REVISION = "0"
    expect(revisionActiva()).toBe(false)
    process.env.LICITACION_REVISION = "1"
    expect(revisionActiva()).toBe(true)
    delete process.env.LICITACION_REVISION
  })
})
