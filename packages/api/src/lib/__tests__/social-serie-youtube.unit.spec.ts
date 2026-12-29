import { publicar } from "../social-hub"
import { esSerieYoutube, publicarSerieYoutube } from "../social-serie-youtube"

jest.mock("../social-hub", () => ({
  T_POST: "hetna_social_post",
  zonaDe: () => "America/Mexico_City",
  horaEn: () => 15,
  dentroDeHorario: (d: Date) => d,
  publicar: jest.fn(async () => ({ estado: "publicada" })),
  leerConfig: jest.fn(async () => ({ horario: { desde: 9, hasta: 20 } })),
}))

describe("Series de YouTube programadas a mano", () => {
  it("sólo toma lo manual, sin fuente automática y sólo para YouTube", () => {
    expect(esSerieYoutube({ origen: "manual", fuente: null, redes: ["youtube"] })).toBe(true)
    expect(esSerieYoutube({ origen: "manual", fuente: null, redes: ["youtube", "facebook"] })).toBe(false)
    expect(esSerieYoutube({ origen: "manual", fuente: "estudio", redes: ["youtube"] })).toBe(false)
    expect(esSerieYoutube({ origen: "producto", fuente: null, redes: ["youtube"] })).toBe(false)
    expect(esSerieYoutube({ origen: "manual", fuente: null, redes: [] })).toBe(false)
  })
  it("conserva su fecha aunque también salga en Facebook e Instagram, si lleva video", () => {
    const medios = [{ url: "https://hetnacnc.com/static/practica-4.mp4", tipo: "video" }]
    expect(esSerieYoutube({ origen: "manual", fuente: null, redes: ["youtube", "facebook", "instagram"], medios })).toBe(true)
    expect(esSerieYoutube({ origen: "manual", fuente: null, redes: ["youtube", "facebook"], medios: [{ url: "https://hetnacnc.com/static/x.mp4" }] })).toBe(true)
    // Con imagen, sin YouTube, con otras redes o de fuente automática: sigue en el tope general
    expect(esSerieYoutube({ origen: "manual", fuente: null, redes: ["youtube", "facebook"], medios: [{ url: "https://hetnacnc.com/static/x.jpg", tipo: "imagen" }] })).toBe(false)
    expect(esSerieYoutube({ origen: "manual", fuente: null, redes: ["facebook", "instagram"], medios })).toBe(false)
    expect(esSerieYoutube({ origen: "manual", fuente: null, redes: ["youtube", "telegram"], medios })).toBe(false)
    expect(esSerieYoutube({ origen: "manual", fuente: "plan", redes: ["youtube", "facebook"], medios })).toBe(false)
  })
  it("publica la primera que ya toca en su fecha y pasa las demás a los días siguientes", async () => {
    const medios = [{ url: "https://hetnacnc.com/static/v.mp4", tipo: "video" }]
    const redes = ["youtube", "facebook", "instagram"]
    const filas = ["a", "b"].map((id) => ({ id, origen: "manual", fuente: null, redes, medios, mercado: "mx" }))
    const cambios: any[] = []
    const knex: any = () => {
      const q: any = { orderBy: () => q, select: async () => filas, update: async (c: any) => cambios.push([q.donde.id, c]) }
      q.where = (w: any) => { if (w && typeof w === "object") q.donde = w; return q }
      return q
    }
    knex.fn = { now: () => new Date() }
    expect(await publicarSerieYoutube(knex)).toBe(1)
    expect((publicar as jest.Mock).mock.calls.map((c) => c[1])).toEqual(["a"])
    expect(cambios.map((c) => c[0])).toEqual(["b"])
    expect(cambios[0][1].programada_para.getTime()).toBeGreaterThan(Date.now())
    expect(cambios[0][1].estado).toBeUndefined()
  })
})
