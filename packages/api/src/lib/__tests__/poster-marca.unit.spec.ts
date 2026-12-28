import sharp from "sharp"

import { sacarPieza } from "../fabrica/foto-pieza"
import { htmlMarca, htmlProducto, ideaBasica, tamTitulo } from "../fabrica/poster-marca"

describe("póster de marca", () => {
  it("idea sin IA sale del título y no inventa precio", () => {
    const i = ideaBasica("Rodillo texturizador de huellitas", { producto: true })
    expect(i.titulo).toBe("RODILLO TEXTURIZADOR DE HUELLITAS")
    expect(i.destaque).toBe("Envío a todo México")
    expect(ideaBasica("Tabla", { producto: true, precio: "$165 MXN" }).destaque).toContain("$165 MXN")
  })

  it("arma el HTML con logo, foto, web y WhatsApp, y escapa el texto", () => {
    const h = htmlMarca({ titulo: "A <b>", remate: "r", frase: "f", accion: "Cómpralo en hetnacnc.com", destaque: "$1", foto: "" }, { alto: 1350, producto: true, whatsapp: "+52 221 707 6014" })
    expect(h).toContain('src="logo.png"')
    expect(h).toContain('src="foto.jpg"')
    expect(h).toContain("A &lt;b&gt;")
    expect(h).toContain("<b>hetnacnc.com</b>")
    expect(h).toContain("WhatsApp: +52 221 707 6014")
    expect(h).toContain("object-fit: contain")
  })
})

describe("póster de producto: la pieza en grande", () => {
  const rect = (w: number, h: number, c: string) => sharp({ create: { width: w, height: h, channels: 3, background: c } }).png().toBuffer()
  /** Portada de PDF: hoja blanca con renglones de texto y una foto adentro. */
  const portada = async (fotos: { left: number; top: number; w: number; h: number }[]) => {
    const letras = await rect(8, 12, "#222222")
    const texto = Array.from({ length: 40 }, (_, i) => ({ input: letras, left: 60 + (i % 20) * 24, top: i < 20 ? 60 : 1120 }))
    const imgs = await Promise.all(fotos.map(async (f) => ({ input: await rect(f.w, f.h, "#B5561F"), left: f.left, top: f.top })))
    return sharp({ create: { width: 935, height: 1210, channels: 3, background: "#ffffff" } }).composite([...texto, ...imgs]).png().toBuffer()
  }

  it("de una hoja de PDF saca sólo la foto", async () => {
    const p = await sacarPieza(await portada([{ left: 60, top: 450, w: 560, h: 560 }]))
    expect(p).toMatchObject({ modo: "llena", hoja: true })
    expect(Math.abs(p.ancho - 560)).toBeLessThan(16)
    expect(Math.abs(p.alto - 560)).toBeLessThan(16)
  })

  it("una pieza sobre fondo blanco se recorta completa, sin comerse sus partes", async () => {
    const svg = Buffer.from('<svg width="1000" height="1000"><rect width="1000" height="1000" fill="#fff"/><ellipse cx="500" cy="500" rx="120" ry="400" fill="#c33"/><circle cx="820" cy="200" r="60" fill="#2a2"/></svg>')
    const p = await sacarPieza(await sharp(svg).png().toBuffer())
    expect(p).toMatchObject({ modo: "suelta", hoja: false })
    expect(p.ancho).toBeGreaterThan(495)
    expect(p.alto).toBeGreaterThan(795)
  })

  it("una foto real se queda como está", async () => {
    const ruido = await sharp({ create: { width: 600, height: 600, channels: 3, background: "#888", noise: { type: "gaussian", mean: 128, sigma: 60 } } as any }).png().toBuffer()
    expect(await sacarPieza(ruido)).toMatchObject({ modo: "llena", ancho: 600, alto: 600, hoja: false })
  })

  it("el sello lleva el precio, lo demás va en la frase, y se escapa el texto", () => {
    const h = htmlProducto({ titulo: "LETRAS <b>", remate: "r", frase: "Para tu boda", accion: "Cómpralo", destaque: "$640 MXN · Envío a todo México", foto: "" }, { alto: 1350, pieza: { modo: "suelta", ancho: 800, alto: 600, hoja: false } })
    expect(h).toContain('<div class="sello">$640 MXN</div>')
    expect(h).toContain("Para tu boda · Envío a todo México")
    expect(h).toContain("LETRAS &lt;b&gt;")
    expect(htmlProducto({ titulo: "A", remate: "", frase: "", accion: "", destaque: "", foto: "" }, { alto: 1350, pieza: { modo: "llena", ancho: 8, alto: 8, hoja: false } })).not.toContain('class="sello"')
  })

  it("el título cabe en sus renglones y una guía sin IA dice qué se aprende", () => {
    expect(tamTitulo("LLAVERO", 960, 104)).toBe(104)
    expect(tamTitulo("RODILLO TEXTURIZADOR DE HUELLITAS PARA GALLETAS", 960, 104)).toBeLessThan(70)
    expect(ideaBasica("Práctica 16 de Vectric Aspire: relieve 3D desde cero (PDF gratis)", { producto: true })).toMatchObject({
      titulo: "RELIEVE 3D DESDE CERO", remate: "Práctica 16 de Vectric Aspire", destaque: "PDF gratis",
    })
    // un archivo no se envía
    expect(ideaBasica("Porta llaves de pared con repisa DXF para CNC", { producto: true, precio: "$45 MXN" }).destaque).toBe("$45 MXN · Archivo digital")
  })
})
