// La respuesta completa de /api/muse/publicaciones, con base y blog simulados.
let registros: any[] = []
jest.mock("../anuncios-solicitudes", () => ({ anunciosAbiertos: async () => [{ id: "sol1", tipo: "taller", titulo: "t", texto: "t", imagen: null, liga: "l" }] }))
jest.mock("../blog", () => ({ servicioBlog: () => ({ listLearningArticles: async () => [{ slug: "a1", title: "Artículo", cover_image_url: null }] }) }))

import { GET } from "../../api/api/muse/publicaciones/route"

const pedir = async (query: Record<string, string> = {}) => {
  const knex: any = () => ({ where: () => ({ select: async () => registros }) })
  knex.raw = (x: string) => x
  knex.schema = { hasTable: async () => true }
  const r: any = { status: () => r, setHeader: () => r, json: (b: any) => ((r.body = b), r) }
  await (GET as any)({ headers: { "x-muse-token": "m".repeat(32) }, query, scope: { resolve: () => knex } }, r)
  return r.body
}

describe("GET /api/muse/publicaciones", () => {
  beforeEach(() => {
    process.env.MUSE_TOKEN = "m".repeat(32)
    registros = []
    jest.useFakeTimers({ now: new Date("2026-12-21T18:00:00Z"), doNotFake: ["nextTick", "setImmediate"] })
  })
  afterEach(() => { jest.useRealTimers(); delete process.env.MUSE_TOKEN })

  it("el 21 de diciembre abre con 4 de Navidad, todas las piezas llevan imagen y no hay férulas", async () => {
    const { contenido, solicitudes } = await pedir({ red: "grupos_facebook" })
    expect(solicitudes).toHaveLength(1)
    expect(contenido).toHaveLength(12)
    expect(contenido.slice(0, 4).every((p: any) => p.publicar_hasta === "2026-12-24")).toBe(true)
    expect(contenido.slice(4).some((p: any) => p.temporada)).toBe(false)
    expect(contenido.every((p: any) => /\/img\/estudio\/.+\.jpg$/.test(p.imagen))).toBe(true)
    expect(JSON.stringify(contenido)).not.toContain("ferulas")
    expect(contenido[0].texto_red).toContain(contenido[0].liga)
  })
  it("lo ya publicado en el grupo no vuelve a salir, tampoco lo de temporada", async () => {
    const primera = (await pedir({ destino: "Láser MX" })).contenido[0]
    registros = [{ item_id: primera.id, destino: "Láser MX", estado: "publicado", created_at: new Date("2026-12-20T18:00:00Z") }]
    const { contenido } = await pedir({ destino: "Láser MX" })
    expect(contenido.map((p: any) => p.id)).not.toContain(primera.id)
    expect((await pedir({ destino: "Otro" })).contenido.map((p: any) => p.id)).toContain(primera.id)
  })
})
