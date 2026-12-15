import { estadoLista, ligaWhatsapp, normalizarWhatsapp, textoWhatsapp, totalesCotizacion, validarCotizacion } from "../cotizacion-panel-calc"

const base = {
  cliente: { nombre: "Juan Pérez", whatsapp: "55 1234 5678", correo: "" },
  partidas: [
    { concepto: "Corte láser MDF 6 mm", cantidad: 10, precio: 45.5 },
    { concepto: "Diseño", cantidad: 1, precio: 300 },
  ],
}

describe("cotización desde el panel", () => {
  it("normaliza el WhatsApp de México a 52 + 10 dígitos", () => {
    expect(normalizarWhatsapp("55 1234-5678")).toBe("525512345678")
    expect(normalizarWhatsapp("+1 415 555 0100")).toBe("14155550100")
  })

  it("valida y limpia; ignora renglones vacíos", () => {
    const d = validarCotizacion({ ...base, partidas: [...base.partidas, { concepto: "", cantidad: 1, precio: 0 }] })
    expect(d.partidas).toHaveLength(2)
    expect(d.cliente.whatsapp).toBe("525512345678")
    expect(d.cliente.correo).toBeNull()
    expect(d.iva).toBe(false)
    expect(d.vigencia_dias).toBe(7)
  })

  it("rechaza datos malos con mensaje para el taller", () => {
    expect(() => validarCotizacion({ ...base, cliente: { nombre: "" } })).toThrow("nombre del cliente")
    expect(() => validarCotizacion({ ...base, partidas: [] })).toThrow("al menos una partida")
    expect(() => validarCotizacion({ ...base, partidas: [{ concepto: "X", cantidad: 1.5, precio: 10 }] })).toThrow("entero")
    expect(() => validarCotizacion({ ...base, cliente: { nombre: "A", whatsapp: "123" } })).toThrow("WhatsApp")
    expect(() => validarCotizacion({ ...base, anticipo_pct: 120 })).toThrow("anticipo")
    expect(() => validarCotizacion({ ...base, iva: true, iva_pct: 0 })).toThrow("IVA")
  })

  it("IVA sólo si el taller lo marca, y anticipo sobre el total", () => {
    const sin = totalesCotizacion(validarCotizacion({ ...base, anticipo_pct: 50 }))
    expect(sin.subtotal).toBe(755)
    expect(sin.iva_monto).toBe(0)
    expect(sin.total).toBe(755)
    expect(sin.anticipo).toBe(377.5)
    const con = totalesCotizacion(validarCotizacion({ ...base, iva: true, iva_pct: 16, anticipo_pct: 0 }))
    expect(con.iva_monto).toBe(120.8)
    expect(con.total).toBe(875.8)
    expect(con.anticipo).toBe(0)
  })

  it("arma el mensaje y la liga de WhatsApp", () => {
    const m = textoWhatsapp({ cliente: "Juan", taller: "Taller X", folio: "COT-12", total: 755, anticipo: 377.5, vigencia_dias: 7, liga: "https://hetnacnc.com/c/abc" })
    expect(m).toContain("cotización COT-12 de Taller X")
    expect(m).toContain("Anticipo:")
    expect(m).toContain("https://hetnacnc.com/c/abc")
    expect(ligaWhatsapp("5512345678", m)).toMatch(/^https:\/\/wa\.me\/525512345678\?text=/)
    expect(textoWhatsapp({ cliente: "J", taller: "T", total: 10, liga: "L" })).not.toContain("Anticipo")
  })

  it("estado de la lista: pagada > aceptada > abierta", () => {
    expect(estadoLista({ anticipo_estado: "pagado" })).toBe("pagada")
    expect(estadoLista({ anticipo_pagado: 100, aceptada_en: "x" })).toBe("pagada")
    expect(estadoLista({ aceptada_en: "2026-12-15" })).toBe("aceptada")
    expect(estadoLista({})).toBe("abierta")
  })
})
