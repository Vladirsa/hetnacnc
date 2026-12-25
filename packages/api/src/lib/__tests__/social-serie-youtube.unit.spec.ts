import { esSerieYoutube } from "../social-serie-youtube"

describe("Series de YouTube programadas a mano", () => {
  it("sólo toma lo manual, sin fuente automática y sólo para YouTube", () => {
    expect(esSerieYoutube({ origen: "manual", fuente: null, redes: ["youtube"] })).toBe(true)
    expect(esSerieYoutube({ origen: "manual", fuente: null, redes: ["youtube", "facebook"] })).toBe(false)
    expect(esSerieYoutube({ origen: "manual", fuente: "estudio", redes: ["youtube"] })).toBe(false)
    expect(esSerieYoutube({ origen: "producto", fuente: null, redes: ["youtube"] })).toBe(false)
    expect(esSerieYoutube({ origen: "manual", fuente: null, redes: [] })).toBe(false)
  })
})
