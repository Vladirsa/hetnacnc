import { DESDE, avisoApagado, correoVenderWhatsapp, loteAvisoVenderWhatsapp } from "../aviso-vender-whatsapp"
import { quiereVender } from "../producto-whatsapp"

describe("aviso: publica por WhatsApp", () => {
  afterEach(() => {
    delete process.env.PRODUCTO_WHATSAPP
    delete process.env.AVISO_VENDER_WHATSAPP
  })
  it("con número verificado abre el chat con una palabra que el bot entiende", () => {
    const html = correoVenderWhatsapp("Taller <Uno>", { verificado: true, numero: "520000000000" })
    const texto = /wa\.me\/520000000000\?text=(\w+)/.exec(html)?.[1]
    expect(quiereVender(texto!)).toBe(true)
    expect(html).not.toContain("<Uno>")
    expect(html).not.toContain("/verificacion")
  })
  it("sin verificar, o sin número de HETNA, lo lleva a verificar", () => {
    for (const o of [{ verificado: false, numero: "520000000000" }, { verificado: true, numero: "" }]) {
      const html = correoVenderWhatsapp(undefined, o)
      expect(html).toContain("/verificacion")
      expect(html).not.toContain("wa.me")
    }
  })
  it("no manda nada antes de la fecha ni con la función apagada", async () => {
    const knex: any = () => { throw new Error("no debía consultar") }
    expect(await loteAvisoVenderWhatsapp(knex, null, { ahora: new Date(DESDE.getTime() - 1000) })).toEqual({ enviados: 0 })
    process.env.PRODUCTO_WHATSAPP = "0"
    expect(avisoApagado()).toBe(true)
    expect(await loteAvisoVenderWhatsapp(knex, null, { ahora: DESDE })).toEqual({ enviados: 0 })
  })
})
