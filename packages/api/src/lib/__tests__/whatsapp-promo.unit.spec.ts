import { HERRAMIENTAS } from "../fabrica/promociones"
import { elegirHerramienta, textoPromo } from "../whatsapp-promo"

describe("promoción de herramientas por WhatsApp", () => {
  it("al taller que no usa el Cotizador se le ofrece primero la prueba", () => {
    const h = elegirHerramienta(HERRAMIENTAS as any[], "taller", new Set(), new Set())
    expect(h?.clave).toBe("cotizador_prueba")
  })

  it("si ya usa el Cotizador no se le ofrece ninguna versión del Cotizador", () => {
    const h = elegirHerramienta(HERRAMIENTAS as any[], "taller", new Set(["cotizador"]), new Set())
    expect(String(h?.clave)).not.toMatch(/^cotizador/)
  })

  it("una vez ofrecida una del Cotizador, no se repite otra del Cotizador", () => {
    const h = elegirHerramienta(HERRAMIENTAS as any[], "taller", new Set(), new Set(["cotizador_prueba"]))
    expect(String(h?.clave)).not.toMatch(/^cotizador/)
  })

  it("nunca la factura del Cotizador ni lo de proveedores", () => {
    const vistas = new Set<string>()
    for (let i = 0; i < 60; i++) {
      for (const quien of ["taller", "cliente"] as const) {
        const h = elegirHerramienta(HERRAMIENTAS as any[], quien, new Set(), vistas)
        if (h) vistas.add(h.clave)
      }
    }
    expect(vistas.has("cotizador_factura")).toBe(false)
    expect(vistas.has("anunciate")).toBe(false)
  })

  it("al cliente se le ofrece primero pedir cotización; si ya pidió, otra cosa", () => {
    expect(elegirHerramienta(HERRAMIENTAS as any[], "cliente", new Set(), new Set())?.clave).toBe("licitaciones")
    expect(elegirHerramienta(HERRAMIENTAS as any[], "cliente", new Set(["solicitud"]), new Set())?.clave).not.toBe("licitaciones")
  })

  it("el mensaje lleva la liga y cómo darse de baja", () => {
    const h = (HERRAMIENTAS as any[]).find((x) => x.clave === "imagen_3d")
    const t = textoPromo(h, "Eréndira López")
    expect(t).toMatch(/^Hola Eréndira,/)
    expect(t).toContain("https://")
    expect(t).toContain("/mx/disenar/imagen-a-3d")
    expect(t).not.toMatch(/BAJA/)
    expect(t).toContain("/mx/user/whatsapp")
  })
})
