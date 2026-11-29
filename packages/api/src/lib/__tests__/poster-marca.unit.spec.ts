import { htmlMarca, ideaBasica } from "../fabrica/poster-marca"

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
