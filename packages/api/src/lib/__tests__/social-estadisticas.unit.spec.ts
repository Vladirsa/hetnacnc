import { camposPara, formatoDe, idDe, normalizar, normalizarYoutube } from "../social-estadisticas"

describe("Estadísticas de redes", () => {
  it("saca el id de Facebook de la liga cuando no se guardó", () => {
    expect(idDe("facebook", { ok: true, url: "https://www.facebook.com/109722907076187_123" })).toBe("109722907076187_123")
    expect(idDe("instagram", { ok: true, id: "1789" })).toBe("1789")
    expect(idDe("facebook", { ok: false, url: "https://www.facebook.com/1_2" })).toBeNull()
    expect(idDe("telegram", { ok: true, url: "https://t.me/hetna_cnc/5" })).toBeNull()
  })
  it("los campos pasan el filtro de n8n y van de más a menos métricas", () => {
    for (const c of [...camposPara("instagram", "1"), ...camposPara("facebook", "1_2"), ...camposPara("facebook", "9")]) expect(c).toMatch(/^[a-z_(),.0-9]+$/)
    expect(camposPara("facebook", "9")).toHaveLength(1)
  })
  it("normaliza Instagram y Facebook y pesa más compartir y guardar", () => {
    const ig = normalizar("instagram", { like_count: 10, comments_count: 2, insights: { data: [{ name: "reach", values: [{ value: 500 }] }, { name: "saved", values: [{ value: 3 }] }, { name: "shares", total_value: { value: 1 } }] } })
    expect(ig).toMatchObject({ me_gusta: 10, comentarios: 2, alcance: 500, guardados: 3, compartidos: 1, interaccion: 10 + 4 + 3 + 9 })
    const fb = normalizar("facebook", { reactions: { summary: { total_count: 7 } }, comments: { summary: { total_count: 1 } }, shares: { count: 2 } })
    expect(fb).toMatchObject({ me_gusta: 7, comentarios: 1, compartidos: 2, interaccion: 7 + 2 + 6 })
  })
  it("reconoce el formato por los medios", () => {
    expect(formatoDe([])).toBe("texto")
    expect(formatoDe([{ url: "https://x/a.jpg" }])).toBe("imagen")
    expect(formatoDe([{ url: "https://x/a.jpg" }, { url: "https://x/b.jpg" }])).toBe("carrusel")
    expect(formatoDe([{ url: "https://x/a.mp4" }])).toBe("video")
  })
})

describe("Vistas de YouTube", () => {
  const D = require("../fabrica/estudio-datos")
  const VID = "abcdefghijk"
  // knex mínimo: config de Google por llave, y guarda los update de las publicaciones
  const armar = (conectado: boolean) => {
    const cambios: any[] = []
    const knex: any = () => ({ where: (w: any) => ({ update: async (d: any) => { cambios.push({ ...w, ...JSON.parse(d.estadisticas.v[0]) }); return 1 }, first: async () => null }) })
    knex.raw = (q: string, v: any[]) => ({ q, v })
    return { knex, cambios, conectado }
  }
  const probar = async (conectado: boolean, numeros: () => any, posts: any[]) => {
    const { knex, cambios } = armar(conectado)
    jest.resetModules()
    const pedir = jest.fn(async (..._a: any[]) => numeros())
    jest.doMock("../fabrica/estudio-datos", () => ({ estadoGoogle: async () => ({ conectado }), idYoutube: D.idYoutube, numerosYoutube: pedir }))
    try {
      return { r: await require("../social-estadisticas").actualizarYoutube(knex, posts), cambios, pedir }
    } finally { jest.dontMock("../fabrica/estudio-datos"); jest.resetModules() }
  }
  const posts = [
    { id: "p1", resultado: { youtube: { ok: true, url: `https://youtube.com/shorts/${VID}` } } },
    { id: "p2", resultado: { youtube: { ok: true, id: "borradoXXXX" } } },
    { id: "p3", resultado: { youtube: { ok: false, id: VID } } },
    { id: "p4", resultado: { instagram: { ok: true, id: "1" } } },
  ]
  it("un número oculto queda sin dato, no en cero", () => {
    expect(normalizarYoutube({ viewCount: "1200", likeCount: "30", commentCount: "4" })).toMatchObject({ vistas: 1200, me_gusta: 30, comentarios: 4, compartidos: null, interaccion: 38 })
    expect(normalizarYoutube({ viewCount: "0" })).toMatchObject({ vistas: 0, me_gusta: null, comentarios: null, interaccion: 0 })
  })
  it("sólo pide lo que sí salió y sólo guarda lo que YouTube regresó", async () => {
    const { r, cambios, pedir } = await probar(true, () => ({ [VID]: { viewCount: "900", likeCount: "5" } }), posts)
    expect(pedir.mock.calls[0][1]).toEqual([VID, "borradoXXXX"])
    expect(r).toEqual({ leidas: 1, conectado: true, error: null })
    expect(cambios).toHaveLength(1)
    expect(cambios[0]).toMatchObject({ id: "p1", youtube: { vistas: 900, me_gusta: 5 } })
  })
  it("sin Google no pregunta; si YouTube falla no borra nada y lo dice", async () => {
    const sin = await probar(false, () => ({}), posts)
    expect(sin.pedir).not.toHaveBeenCalled()
    expect(sin.r.conectado).toBe(false)
    const mal = await probar(true, () => { throw new Error("Google: quotaExceeded") }, posts)
    expect(mal.r).toEqual({ leidas: 0, conectado: true, error: "Google: quotaExceeded" })
    expect(mal.cambios).toHaveLength(0)
  })
})
