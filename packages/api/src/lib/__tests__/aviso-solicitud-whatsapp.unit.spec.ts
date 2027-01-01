import { resumenDescripcion, textoSolicitudTaller } from "../aviso-solicitud-whatsapp"

const DESC = `Requiero de un diseño para un soporte de conectores para pared de fuego automotriz similar al de la imagen
Qué es: Pieza de metal.
Cómo: Recortado (2D).
Material: Aluminio 3 mm.
Medidas: 15 × 8 cm.
Cantidad: 1 pieza.
Máquina: Láser de fibra.
Material a usar: Caben 217 por hoja de 1.22 × 2.44 m.
(Datos del asistente de HETNA: el cliente no es técnico; confirma material y medidas con él.)
Parámetros de arranque (Calculadora CNC HETNA, Láser de fibra): velocidad de corte 2.5 m/min. Ábrelos y ajústalos a tu máquina: [liga oculta]`

describe("aviso de solicitud nueva por WhatsApp a los talleres", () => {
  it("de la descripción deja la idea y la ficha, sin notas internas", () => {
    const r = resumenDescripcion(DESC)
    expect(r.idea).toContain("soporte de conectores")
    expect(r.idea).not.toMatch(/asistente|Parámetros|liga oculta|Caben/)
    expect(r.ficha).toEqual(["Qué es: Pieza de metal", "Cómo: Recortado (2D)", "Máquina: Láser de fibra"])
  })

  it("lleva folio, características, lugar, la liga al portal y cómo cotizar aquí", () => {
    const t = textoSolicitudTaller(
      { folio: 11, liga: "https://hetnacnc.com/seller/solicitudes?cotizar=abc", conFoto: true },
      { servicio: "Corte láser", material: "Aluminio", medidas: "15 × 8 cm", cantidad: "1", ciudad: "Ezequiel Montes", estado_mx: "Querétaro", descripcion: DESC }
    )
    expect(t).toContain("Nueva solicitud de fabricación*  HET-00011")
    expect(t).toContain("Corte láser · Aluminio")
    expect(t).toContain("📍 Ezequiel Montes, Querétaro")
    expect(t).toContain("• Medidas: 15 × 8 cm")
    expect(t).toContain("• Máquina: Láser de fibra")
    expect(t).toContain("📷")
    expect(t).toContain("Revisa tus solicitudes en el portal")
    expect(t).toContain("https://hetnacnc.com/seller/solicitudes?cotizar=abc")
    expect(t).toContain("HET-00011 1500, 3 días")
    expect(t).not.toMatch(/asistente|liga oculta/)
  })

  it("dice que la primera propuesta no pide tarjeta sólo a quien le toca", () => {
    const o = { folio: 11, liga: "https://x.mx/abc" }
    expect(textoSolicitudTaller({ ...o, sinTarjeta: "Tu primera propuesta no pide tarjeta" }, {})).toContain("https://x.mx/abc\n\n✅ Tu primera propuesta no pide tarjeta")
    expect(textoSolicitudTaller(o, {})).not.toContain("tarjeta")
  })

  it("si el cliente reservó la descripción no se cuela", () => {
    const t = textoSolicitudTaller({ folio: 5, liga: "x" }, { servicio: "Router CNC", descripcion: "Plano secreto", descripcion_restringida: true })
    expect(t).not.toContain("Plano secreto")
    expect(t).not.toContain("📷")
  })

  it("suministro no pide cotizar por WhatsApp", () => {
    const t = textoSolicitudTaller({ folio: 7, suministro: true, liga: "x" }, { material: "Fresas" })
    expect(t).toContain("Nueva solicitud de suministro")
    expect(t).not.toContain("1500, 3 días")
  })
})

describe("vista de la pieza 3D en el WhatsApp (Fase 8)", () => {
  it("sin foto del cliente, avisa que la imagen es una vista de su archivo", () => {
    const t = textoSolicitudTaller({ folio: 14, liga: "https://hetnacnc.com/seller/solicitudes?cotizar=abc", conVista: true }, { servicio: "Impresión 3D", descripcion: "Tres piezas" })
    expect(t).toContain("🧊 La imagen es una vista de su archivo 3D")
  })

  it("con foto del cliente, manda la foto y no menciona la vista", () => {
    const t = textoSolicitudTaller({ folio: 14, liga: "https://hetnacnc.com/x", conFoto: true, conVista: true }, { descripcion: "x" })
    expect(t).toContain("📷")
    expect(t).not.toContain("🧊")
  })
})
