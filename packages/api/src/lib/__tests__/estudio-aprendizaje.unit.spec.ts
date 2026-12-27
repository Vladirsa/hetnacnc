import { EXPLORACION, GANCHOS, elegirConAprendizaje, ligaVideo, medirVideos, puntajePor, puntosVideo, resumenAprendizaje } from "../fabrica/estudio-aprendizaje"
import { TEMAS_CLIP } from "../fabrica/clips-reales"
import { limpiarOrigen } from "../origen-visita"

const BASE = "https://hetnacnc.com/mx"
const medido = (id: string, tema: string, x: any = {}) => ({ id, tema, gancho: null, publicado: true, vistas: null, retencion: null, visitas: 0, cotizaciones: 0, registros: 0, ...x }) as any

describe("estudio: liga medida del video", () => {
  it("lleva la red, medio social, campaña estudio y el id del video", () => {
    const u = new URL(ligaVideo("estudio_9db7c384", "youtube", BASE))
    expect(u.origin + u.pathname).toBe(BASE)
    expect(Object.fromEntries(u.searchParams)).toEqual({ utm_source: "youtube", utm_medium: "social", utm_campaign: "estudio", utm_content: "estudio_9db7c384" })
  })
  it("sin red no pone utm_source (lo pone la liga corta) y limpia lo que no es id", () => {
    const u = new URL(ligaVideo("Estudio_AB12 <x>@correo.com", null, BASE))
    expect(u.searchParams.has("utm_source")).toBe(false)
    expect(u.searchParams.get("utm_content")).toBe("estudio_ab12xcorreo.com")
  })
  it("el id sobrevive la limpieza del origen que hace el backend al recibir la cotización", () => {
    const u = new URL(ligaVideo("estudio_9db7c384c50e4386a9169e3b", "instagram", BASE))
    const o = limpiarOrigen({ fuente: u.searchParams.get("utm_source"), medio: u.searchParams.get("utm_medium"), campana: u.searchParams.get("utm_campaign"), contenido: u.searchParams.get("utm_content") })
    expect(o).toEqual({ fuente: "instagram", medio: "social", campana: "estudio", contenido: "estudio_9db7c384c50e4386a9169e3b" })
  })
})

describe("estudio: medición por video", () => {
  const videos = [
    { id: "estudio_a", guion: { tema: "Tu router pierde pasos", titulo_seo: "Error común", gancho_estilo: "error" }, post_id: "p1", retencion: { al_final: 38 } },
    { id: "estudio_b", guion: { tema: "Cómo cobrar un corte láser", titulo_seo: "Precio justo", tema_clip: "negocio" }, post_id: "p2" },
    { id: "estudio_c", guion: { tema: "Un consejo", titulo_seo: "Truco" }, post_id: null },
  ]
  const r = medirVideos(videos, {
    posts: [
      { id: "p1", publicada_en: "2026-12-20", estadisticas: { instagram: { vistas: 1200 }, facebook: { vistas: 0 } } },
      { id: "p2", publicada_en: "2026-12-21", estadisticas: null },
    ],
    ligas: [{ post_id: "p1", clics: 7 }, { post_id: "p1", clics: "5" }, { post_id: "p2", clics: 0 }],
    eventos: [{ post_id: "p1", tipo: "solicitud", n: "1" }, { post_id: "p1", tipo: "registro_cliente", n: 2 }, { post_id: "p1", tipo: "registro_taller", n: 1 }],
    solicitudes: [
      { trabajo: { origen: { fuente: "youtube", campana: "estudio", contenido: "estudio_a" } } },
      { trabajo: { origen: { fuente: "youtube", campana: "estudio", contenido: "estudio_a" } } },
      { trabajo: { origen: { fuente: "google", campana: "otra", contenido: "estudio_a" } } },
      { trabajo: {} },
    ],
    prospectos: [{ datos: { origen: { fuente: "facebook", campana: "estudio", contenido: "estudio_a" } } }],
  })
  it("suma visitas, toma el mayor de los dos caminos de conversión y no cuenta otras campañas", () => {
    expect(r[0]).toEqual({ id: "estudio_a", tema: "falla", gancho: "error", publicado: true, vistas: 1200, retencion: 38, visitas: 12, cotizaciones: 2, registros: 3 })
  })
  it("lo que no se ha leído queda sin datos (null), no en cero", () => {
    expect(r[1]).toEqual({ id: "estudio_b", tema: "negocio", gancho: null, publicado: true, vistas: null, retencion: null, visitas: 0, cotizaciones: 0, registros: 0 })
    expect(r[2]).toEqual({ id: "estudio_c", tema: "consejo", gancho: null, publicado: false, vistas: null, retencion: null, visitas: null, cotizaciones: null, registros: null })
  })
})

describe("estudio: vistas de YouTube", () => {
  it("se suman a las de Instagram y sirven aunque el video sólo haya salido en YouTube", () => {
    const m = medirVideos([{ id: "e1", guion: {}, post_id: "a" }, { id: "e2", guion: {}, post_id: "b" }] as any, {
      posts: [
        { id: "a", publicada_en: "2026-12-20", estadisticas: { instagram: { vistas: 100 }, youtube: { vistas: 250 } } },
        { id: "b", publicada_en: "2026-12-20", estadisticas: { youtube: { vistas: 40 } } },
      ],
    } as any)
    expect(m.map((x) => x.vistas)).toEqual([350, 40])
  })
})

describe("estudio: puntaje y elección del tema", () => {
  it("las conversiones pesan más que las visitas, y éstas más que retención y vistas", () => {
    const conv = puntosVideo({ cotizaciones: 1, registros: 0, visitas: 0, retencion: null, vistas: null })
    const visitas = puntosVideo({ cotizaciones: 0, registros: 0, visitas: 9, retencion: null, vistas: null })
    const vistas = puntosVideo({ cotizaciones: 0, registros: 0, visitas: 0, retencion: 100, vistas: 100000 })
    expect(conv).toBeGreaterThan(visitas)
    expect(puntosVideo({ cotizaciones: 0, registros: 0, visitas: 5, retencion: null, vistas: null })).toBeGreaterThan(vistas)
    expect(vistas).toBeGreaterThan(0)
  })
  it("promedia por tema sólo los publicados", () => {
    const p = puntajePor([medido("a", "falla", { cotizaciones: 1 }), medido("b", "falla"), medido("c", "negocio", { visitas: 2 }), medido("d", "taller", { publicado: false, cotizaciones: 9 })])
    expect(p.map((x) => [x.clave, x.videos, x.puntos])).toEqual([["falla", 2, 5], ["negocio", 1, 2]])
  })

  const puntajes = [{ clave: "falla", puntos: 30 }, { clave: "negocio", puntos: 10 }, { clave: "consejo", puntos: 2 }, { clave: "taller", puntos: 0 }]
  const base = { candidatos: TEMAS_CLIP, puntajes, medidos: 12 }

  it("con menos de 5 videos medidos rota parejo", () => {
    expect(elegirConAprendizaje({ ...base, medidos: 4, ultimo: "falla", semilla: 1 })).toEqual({ clave: "principiante", modo: "rotacion" })
    expect(elegirConAprendizaje({ ...base, medidos: 0, ultimo: "taller", semilla: 1 })).toEqual({ clave: "falla", modo: "rotacion" })
    expect(elegirConAprendizaje({ ...base, medidos: 0, ultimo: null, semilla: 1 })).toEqual({ clave: "falla", modo: "rotacion" })
  })
  it("sin nada con puntos también rota", () => {
    expect(elegirConAprendizaje({ ...base, puntajes: [{ clave: "falla", puntos: 0 }], ultimo: "consejo", semilla: 7 })?.modo).toBe("rotacion")
  })
  it("la misma semilla da siempre lo mismo", () => {
    for (const s of ["2026-12-23", "2026-12-24", 5]) expect(elegirConAprendizaje({ ...base, ultimo: "consejo", semilla: s })).toEqual(elegirConAprendizaje({ ...base, ultimo: "consejo", semilla: s }))
  })
  it("favorece los mejores temas, explora al menos 20% con los demás y nunca repite el de ayer", () => {
    const cuenta: Record<string, number> = {}
    let explorados = 0
    const N = 2000
    for (let i = 0; i < N; i++) {
      const e = elegirConAprendizaje({ ...base, ultimo: "negocio", semilla: `dia-${i}` })!
      expect(e.clave).not.toBe("negocio")
      expect(TEMAS_CLIP).toContain(e.clave)
      cuenta[e.clave] = (cuenta[e.clave] || 0) + 1
      if (e.modo === "exploracion") {
        explorados++
        expect(["falla", "consejo"]).not.toContain(e.clave)
      }
    }
    expect(EXPLORACION).toBeGreaterThanOrEqual(0.2)
    expect(explorados / N).toBeGreaterThanOrEqual(0.2)
    expect(explorados / N).toBeLessThan(0.35)
    // falla (30 puntos) sale mucho más que consejo (2) y que cualquiera de los explorados
    expect(cuenta.falla).toBeGreaterThan(cuenta.consejo * 5)
    for (const t of ["principiante", "antes-despues", "taller"]) expect(cuenta.falla).toBeGreaterThan(cuenta[t])
  })
  it("no baja de 20% de exploración aunque se pida menos", () => {
    let n = 0
    for (let i = 0; i < 2000; i++) if (elegirConAprendizaje({ ...base, exploracion: 0, semilla: i })!.modo === "exploracion") n++
    expect(n / 2000).toBeGreaterThanOrEqual(0.17)
  })
  it("sirve igual para los tipos de gancho y con un solo candidato lo regresa", () => {
    expect(elegirConAprendizaje({ candidatos: GANCHOS, puntajes: [], medidos: 0, ultimo: "error", semilla: 1 })).toEqual({ clave: "pregunta", modo: "rotacion" })
    expect(elegirConAprendizaje({ candidatos: ["unico"], puntajes: [], medidos: 0, ultimo: "unico", semilla: 1 })?.clave).toBe("unico")
    expect(elegirConAprendizaje({ candidatos: [], puntajes: [], medidos: 0, semilla: 1 })).toBeNull()
  })
})

describe("estudio: qué está funcionando", () => {
  it("con pocos videos o sin diferencia no dice nada", () => {
    expect(resumenAprendizaje([medido("a", "falla", { cotizaciones: 3 }), medido("b", "negocio")])).toBeNull()
    expect(resumenAprendizaje(["a", "b", "c", "d", "e"].map((id, i) => medido(id, i % 2 ? "falla" : "negocio")))).toBeNull()
    expect(resumenAprendizaje(["a", "b", "c", "d", "e"].map((id) => medido(id, "falla", { cotizaciones: 1 })))).toBeNull()
  })
  it("da el mejor y el peor tema con su muestra, sólo con lo medido", () => {
    const r = resumenAprendizaje([
      medido("a", "falla", { cotizaciones: 2, visitas: 10 }), medido("b", "falla", { registros: 1, visitas: 4 }),
      medido("c", "negocio", { visitas: 3 }), medido("d", "consejo"), medido("e", "consejo"), medido("f", "taller", { publicado: false, cotizaciones: 50 }),
    ])!
    expect(r.muestra).toBe(5)
    expect(r.mejor).toMatchObject({ clave: "falla", videos: 2, cotizaciones: 2, registros: 1, visitas: 14 })
    expect(r.peor).toMatchObject({ clave: "consejo", videos: 2, cotizaciones: 0, registros: 0, visitas: 0 })
  })
})

describe("Estudio: el video sale en todas las redes", () => {
  const { REDES_VIDEO, redesVideo, textosExtra } = require("../fabrica/estudio-aprendizaje")
  it("agrega historia, Telegram y LinkedIn; Threads sólo conectado", () => {
    expect(redesVideo({ threads: false })).toEqual([...REDES_VIDEO, "instagram_historia", "telegram", "linkedin"])
    expect(redesVideo({ threads: true })).toContain("threads")
    expect(redesVideo({ threads: true })[0]).toBe("youtube")
  })
  it("los textos llevan una sola liga y Threads cabe en 500", () => {
    const t = textosExtra({ titulo_seo: "T".repeat(90), descripcion: `${"palabra ".repeat(120)}{{liga}}` }, "\n\n(Historia ficticia)")
    for (const x of Object.values(t) as string[]) expect(x.split("{{liga}}")).toHaveLength(2)
    expect(t.threads.length).toBeLessThanOrEqual(450)
    expect(textosExtra({ titulo_seo: "Hola", descripcion: "Corta {{liga}}" }).threads).toBe("Hola\n\nCorta\n\n{{liga}}")
  })
})
