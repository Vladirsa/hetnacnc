import { contarSalidas, esAnuncio, limpiarRitmo, redesConCupo, tocaVideo } from "../social-ritmo"

const R = { activo: true, videos: 4, anuncios: 1 }
const promo = { origen: "manual", fuente: "promo", redes: ["facebook", "instagram", "telegram"] }

describe("Ritmo semanal: qué es anuncio", () => {
  it("lo que genera el sistema solo", () => {
    for (const fuente of ["promo", "plan", "fabrica", "temporada", "reciclaje"]) expect(esAnuncio({ ...promo, fuente })).toBe(true)
    for (const origen of ["producto", "taller", "foro"]) expect(esAnuncio({ origen, redes: ["facebook"] })).toBe(true)
  })
  it("no lo son las solicitudes, los videos ni lo escrito a mano", () => {
    expect(esAnuncio({ ...promo, origen: "licitacion", fuente: null })).toBe(false)
    expect(esAnuncio({ ...promo, origen: "taller_video", fuente: null })).toBe(false)
    expect(esAnuncio({ ...promo, fuente: "estudio" })).toBe(false)
    expect(esAnuncio({ ...promo, fuente: null })).toBe(false)
    expect(esAnuncio({ ...promo, redes: ["telegram"] })).toBe(false)
  })
})

describe("Ritmo semanal: cupo", () => {
  it("con cupo sale completa; lleno, sólo en las demás redes", () => {
    expect(redesConCupo(promo, R, 0)).toBeNull()
    expect(redesConCupo(promo, R, 1)).toEqual(["telegram"])
    expect(redesConCupo({ ...promo, redes: ["instagram"] }, R, 1)).toEqual([])
    expect(redesConCupo({ ...promo, redes: ["instagram", "instagram_historia"] }, R, 1)).toEqual([])
  })
  it("lo aprobado por una persona sale siempre, y apagado no hace nada", () => {
    expect(redesConCupo({ ...promo, aprobada: true }, R, 9)).toBeNull()
    expect(redesConCupo(promo, { ...R, activo: false }, 9)).toBeNull()
    expect(redesConCupo(promo, { ...R, anuncios: 0 }, 0)).toEqual(["telegram"])
  })
  it("cuenta sólo lo que salió en Instagram o Facebook de México", () => {
    const ok = { instagram: { ok: true } }
    const video = [{ url: "https://x/a.mp4", tipo: "video" }]
    expect(contarSalidas([
      { ...promo, resultado: ok },
      { ...promo, resultado: { instagram: { ok: false, pendiente: true } } },
      { ...promo, resultado: { instagram: { ok: false }, telegram: { ok: true } } },
      { ...promo, mercado: "us", resultado: ok },
      { ...promo, fuente: "estudio", medios: video, resultado: ok },
      { ...promo, fuente: null, medios: [{ url: "https://x/a.png" }], resultado: ok },
    ], { cuentas_mercado: {} })).toEqual({ anuncios: 2, videos: 1 })
  })
})

describe("Ritmo semanal: ajustes", () => {
  it("reparte los videos en la semana", () => {
    for (let n = 1; n <= 7; n++) expect([0, 1, 2, 3, 4, 5, 6].filter((d) => tocaVideo({ ...R, videos: n }, d))).toHaveLength(n)
    expect(tocaVideo({ ...R, activo: false }, 0)).toBe(true)
  })
  it("limpia lo que llega del panel", () => {
    expect(limpiarRitmo(undefined)).toEqual(R)
    expect(limpiarRitmo({ activo: false, videos: 99, anuncios: -2 })).toEqual({ activo: false, videos: 7, anuncios: 0 })
    expect(limpiarRitmo({ anuncios: 3 }, { activo: false, videos: 2, anuncios: 1 })).toEqual({ activo: false, videos: 2, anuncios: 3 })
  })
})
