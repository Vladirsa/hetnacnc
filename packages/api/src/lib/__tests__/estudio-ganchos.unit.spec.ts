import {
  asignarVariantes, diaIndice, elegirGanchos, GANCHOS, ligaVideo, limpiarAperturas, medirVariantes, medirVideos,
  puntajeGanchos, REDES_VIDEO, repartirFallidas, resumenGanchos, varianteDeRed, variantesConMedicion,
} from "../fabrica/estudio-aprendizaje"

const REDES = [...REDES_VIDEO]

describe("asignarVariantes", () => {
  it("una variante por red, máximo 3, y todas las redes quedan repartidas", () => {
    const vs = asignarVariantes(["error", "pregunta", "numero"], REDES, 0)
    expect(vs.map((v) => v.id)).toEqual(["a", "b", "c"])
    expect(vs.flatMap((v) => v.redes).sort()).toEqual([...REDES].sort())
    for (const v of vs) expect(v.redes.length).toBeGreaterThan(0)
  })
  it("rota: el mismo estilo cambia de red de un día a otro", () => {
    const de = (dia: number) => asignarVariantes(["error", "pregunta", "numero"], REDES, dia).find((v) => v.estilo === "error")!.redes
    expect(de(0)).not.toEqual(de(1))
    expect(de(1)).not.toEqual(de(2))
    expect(de(0)).toEqual(de(3))
    const tres = new Set([0, 1, 2].map((d) => asignarVariantes(["error", "pregunta", "numero"], REDES, d).find((v) => v.redes.includes("instagram"))!.estilo))
    expect(tres.size).toBe(3)
  })
  it("es repetible y con menos redes hace menos variantes", () => {
    expect(asignarVariantes(["error", "pregunta", "numero"], REDES, 7)).toEqual(asignarVariantes(["error", "pregunta", "numero"], REDES, 7))
    expect(asignarVariantes(["error", "pregunta", "numero"], ["instagram", "youtube"], 0)).toHaveLength(2)
    expect(asignarVariantes(["error", "pregunta", "numero"], ["instagram"], 0)).toEqual([{ id: "a", estilo: "error", redes: ["instagram"] }])
    expect(asignarVariantes(["error", "error"], REDES, 0)).toHaveLength(1)
    expect(asignarVariantes([], REDES, 0)).toEqual([])
  })
  it("el índice del día avanza de uno en uno", () => {
    expect(diaIndice("2026-12-24") - diaIndice("2026-12-23")).toBe(1)
  })
})

describe("repartirFallidas", () => {
  const vs = () => asignarVariantes(["error", "pregunta", "numero"], REDES, 0).map((v) => ({ ...v, video_url: `https://x/${v.id}.mp4` }))
  it("sin fallas no cambia nada", () => {
    const r = repartirFallidas(vs(), {})!
    expect(r.principal).toBe("a")
    expect(r.variantes.every((v) => !v.motivo && v.redes.length)).toBe(true)
  })
  it("las redes de la que falló salen con una válida y queda el motivo", () => {
    const antes = vs()
    const r = repartirFallidas(antes, { b: "No pasó la revisión: no tiene audio." })!
    const b = r.variantes.find((v) => v.id === "b")!
    expect(b.redes).toEqual([])
    expect(b.video_url).toBeNull()
    expect(b.motivo).toMatch(/no tiene audio/)
    expect(r.variantes.find((v) => v.id === "a")!.redes).toEqual(expect.arrayContaining(antes.find((v) => v.id === "b")!.redes))
    expect(r.variantes.flatMap((v) => v.redes).sort()).toEqual([...REDES].sort())
  })
  it("si falla la principal, la siguiente válida toma su lugar; sin ninguna válida, null", () => {
    const r = repartirFallidas(vs(), { a: "x" })!
    expect(r.principal).toBe("b")
    expect(varianteDeRed(r.variantes, "youtube")!.video_url).toBeTruthy()
    for (const red of REDES) expect(varianteDeRed(r.variantes, red)!.motivo).toBeFalsy()
    expect(repartirFallidas(vs(), { a: "x", b: "y", c: "z" })).toBeNull()
  })
})

describe("limpiarAperturas", () => {
  const guion = { titulo_seo: "3 ajustes para que tu router no queme la madera", descripcion: "Baja 20% el avance", cta: "Cotiza gratis en hetnacnc.com", escenas: [{ narracion: "¿Tu router quema la madera?" }, { narracion: "Revisa el avance y las RPM" }] }
  it("deja una por estilo pedido y descarta las largas o vacías", () => {
    const r = limpiarAperturas([
      { estilo: "error", narracion: "Si tu corte sale negro estás quemando la fresa", pantalla: "Estás quemando tu fresa" },
      { estilo: "numero", narracion: "", pantalla: "x" },
      { estilo: "suspenso", narracion: "hola", pantalla: "no pedida" },
    ], ["error", "numero"], guion)
    expect(r).toEqual([{ estilo: "error", narracion: "Si tu corte sale negro estás quemando la fresa", pantalla: "Estás quemando tu fresa" }])
    expect(limpiarAperturas([{ estilo: "error", narracion: Array(20).fill("palabra").join(" "), pantalla: "x" }], ["error"], guion)).toEqual([])
    expect(limpiarAperturas(null, ["error"], guion)).toEqual([])
  })
  it("no deja pasar cifras, precios ni promesas que el guion no trae", () => {
    const a = (narracion: string) => limpiarAperturas([{ estilo: "numero", narracion, pantalla: "Mira esto" }], ["numero"], guion)
    expect(a("Ahorra 500 pesos con este ajuste")).toEqual([])
    expect(a("Te cuesta $ cada pieza")).toEqual([])
    expect(a("Con garantía de por vida")).toEqual([])
    expect(a("Baja 20% el avance y deja de quemar")).toHaveLength(1) // el 20% sí está en el guion
    expect(a("3 ajustes y tu corte sale limpio")).toHaveLength(1)
    expect(a("Cotiza gratis tu pieza hoy")).toHaveLength(1) // «gratis» ya está en la CTA
  })
})

describe("medición por variante", () => {
  const guion = { tema: "fresa quemada", titulo_seo: "Por qué se quema tu fresa", gancho_estilo: "error", variantes: [
    { id: "a", estilo: "error", redes: ["youtube", "facebook"], pantalla: "Estás quemando tu fresa", linea: "Si tu corte sale negro…" },
    { id: "b", estilo: "pregunta", redes: ["instagram"], pantalla: "¿Sale negro tu corte?", linea: "¿Tu corte sale negro?" },
    { id: "c", estilo: "numero", redes: [], pantalla: "3 ajustes", linea: "3 ajustes", motivo: "No pasó la revisión: no tiene audio." },
  ] }
  const videos = [{ id: "estudio_AB1", guion, post_id: "p1", retencion: { al_final: 41 } }]
  const d = {
    posts: [{ id: "p1", publicada_en: "2026-12-20", estadisticas: { instagram: { vistas: 900 }, facebook: { vistas: 50 } } }],
    ligas: [{ post_id: "p1", red: "youtube", clics: 4 }, { post_id: "p1", red: "instagram", clics: 10 }, { post_id: "p1", red: "facebook", clics: 1 }],
    eventos: [{ post_id: "p1", red: "instagram", tipo: "solicitud", n: 2 }, { post_id: "p1", red: "youtube", tipo: "registro_cliente", n: 1 }],
    solicitudes: [{ trabajo: { origen: { fuente: "instagram", medio: "social", campana: "estudio", contenido: "estudio_ab1" } } }, { trabajo: { origen: { fuente: "youtube", medio: "social", campana: "estudio", contenido: "estudio_ab1" } } }],
    prospectos: [],
  }
  const pubs = medirVariantes(videos, d)
  it("una fila por video y red, con el estilo que le tocó", () => {
    expect(pubs.map((p) => `${p.variante}:${p.estilo}:${p.red}`).sort()).toEqual(["a:error:facebook", "a:error:youtube", "b:pregunta:instagram"])
    const ig = pubs.find((p) => p.red === "instagram")!
    expect(ig).toMatchObject({ video: "estudio_AB1", publicado: true, vistas: 900, retencion: null, visitas: 10, cotizaciones: 2, registros: 0 })
    const yt = pubs.find((p) => p.red === "youtube")!
    // La variante se sabe por utm_content (video) + utm_source (red); conversiones: el mayor de los dos caminos
    expect(yt).toMatchObject({ vistas: null, retencion: 41, visitas: 4, cotizaciones: 1, registros: 1 })
    expect(pubs.find((p) => p.red === "facebook")!.vistas).toBeNull() // de Facebook no se leen vistas
  })
  it("la medición por video sigue sumando igual y la liga no cambia", () => {
    const v = medirVideos(videos, d)[0]
    expect(v).toMatchObject({ visitas: 15, cotizaciones: 2, registros: 1, gancho: "error" })
    const u = new URL(ligaVideo("estudio_AB1", "instagram"))
    expect(u.searchParams.get("utm_content")).toBe("estudio_ab1")
    expect(u.searchParams.get("utm_source")).toBe("instagram")
    expect([...u.searchParams.keys()].sort()).toEqual(["utm_campaign", "utm_content", "utm_medium", "utm_source"])
  })
  it("sin publicar queda sin datos (null), no en cero", () => {
    const p = medirVariantes([{ id: "v2", guion, post_id: null }], {})
    expect(p.every((x) => !x.publicado && x.visitas === null && x.cotizaciones === null)).toBe(true)
  })
  it("un video de un solo gancho cuenta como una variante en todas sus redes", () => {
    const p = medirVariantes([{ id: "v3", guion: { gancho_estilo: "numero" }, post_id: "p1" }], d)
    expect(p.map((x) => x.red).sort()).toEqual([...REDES].sort())
    expect(new Set(p.map((x) => x.estilo))).toEqual(new Set(["numero"]))
    expect(medirVariantes([{ id: "v4", guion: { tema: "x" }, post_id: "p1" }], d)).toEqual([])
  })
  it("panel: cada variante con lo suyo y el motivo de la que no salió", () => {
    const vs = variantesConMedicion(guion, pubs, "estudio_AB1")!
    expect(vs.find((v) => v.id === "a")).toMatchObject({ estilo: "error", redes: ["youtube", "facebook"], gancho: "Estás quemando tu fresa", visitas: 5, retencion: 41, vistas: null, publicado: true })
    expect(vs.find((v) => v.id === "b")).toMatchObject({ visitas: 10, cotizaciones: 2, vistas: 900 })
    expect(vs.find((v) => v.id === "c")).toMatchObject({ redes: [], publicado: false, visitas: null, motivo: expect.stringMatching(/audio/) })
    expect(variantesConMedicion({ gancho_estilo: "error" }, pubs, "x")).toBeNull()
  })
})

describe("puntaje y elección de ganchos", () => {
  const pub = (estilo: string, red: string, visitas: number, cotizaciones = 0) => ({ video: "v", variante: "a", estilo, red, publicado: true, vistas: null, retencion: null, visitas, cotizaciones, registros: 0 })
  it("compara contra lo normal de cada red: una red grande no decide sola", () => {
    // En youtube todo trae 100 veces más visitas; «pregunta» gana en las dos redes por igual
    const pubs = [pub("pregunta", "youtube", 300), pub("error", "youtube", 100), pub("pregunta", "instagram", 3), pub("error", "instagram", 1), pub("numero", "instagram", 2)]
    const p = puntajeGanchos(pubs)
    expect(p[0].clave).toBe("pregunta")
    expect(p.find((x) => x.clave === "pregunta")!.puntos).toBeCloseTo(1.5, 1)
    expect(p.find((x) => x.clave === "error")!.puntos).toBeCloseTo(0.5, 1)
    // «numero» sólo salió en la red chica y con resultado normal: no queda hundido por eso
    expect(p.find((x) => x.clave === "numero")!.puntos).toBeCloseTo(1, 1)
    expect(p.find((x) => x.clave === "pregunta")!.videos).toBe(2)
  })
  it("no cuenta lo no publicado ni lo que no tiene estilo", () => {
    expect(puntajeGanchos([{ ...pub("error", "youtube", 5), publicado: false }, { ...pub("error", "youtube", 5), estilo: null }])).toEqual([])
  })
  const puntajes = [{ clave: "pregunta", puntos: 1.6 }, { clave: "error", puntos: 1.1 }, { clave: "numero", puntos: 0.4 }]
  it("con pocos datos rota parejo, empezando después del último principal", () => {
    expect(elegirGanchos({ candidatos: GANCHOS, puntajes, medidos: 4, ultimo: "error", semilla: "x" }).map((e) => e.clave)).toEqual(["pregunta", "resultado", "contradiccion"])
    expect(elegirGanchos({ candidatos: GANCHOS, puntajes, medidos: 4, ultimo: "suspenso", semilla: "x" }).map((e) => e.clave)).toEqual(["error", "pregunta", "resultado"])
    expect(elegirGanchos({ candidatos: GANCHOS, puntajes: [], medidos: 50, ultimo: null, semilla: "x" }).every((e) => e.modo === "rotacion")).toBe(true)
  })
  it("con datos: los dos mejores y siempre uno de exploración, sin repetir", () => {
    for (const semilla of ["2026-12-23", "2026-12-24", "2026-12-25", "s4", "s5"]) {
      const r = elegirGanchos({ candidatos: GANCHOS, puntajes, medidos: 12, ultimo: "pregunta", semilla })
      expect(r.slice(0, 2)).toEqual([{ clave: "pregunta", modo: "mejor" }, { clave: "error", modo: "mejor" }])
      expect(r[2].modo).toBe("exploracion")
      expect(["pregunta", "error"]).not.toContain(r[2].clave)
      expect(new Set(r.map((e) => e.clave)).size).toBe(3)
    }
  })
  it("es repetible con la misma semilla y la exploración varía con otras", () => {
    const de = (semilla: string) => elegirGanchos({ candidatos: GANCHOS, puntajes, medidos: 12, semilla })[2].clave
    expect(de("a")).toBe(de("a"))
    expect(new Set(Array.from({ length: 30 }, (_, i) => de(`dia-${i}`))).size).toBeGreaterThan(1)
  })
  it("con un solo lugar gana el mejor; con menos candidatos no se pasa", () => {
    expect(elegirGanchos({ candidatos: GANCHOS, puntajes, medidos: 12, semilla: "x", n: 1 })).toEqual([{ clave: "pregunta", modo: "mejor" }])
    expect(elegirGanchos({ candidatos: ["error", "pregunta"], puntajes, medidos: 12, semilla: "x" })).toHaveLength(2)
    expect(elegirGanchos({ candidatos: [], puntajes, medidos: 12, semilla: "x" })).toEqual([])
  })
  it("«qué gancho funciona»: sólo con 5 o más publicaciones y diferencia real", () => {
    const base = [pub("pregunta", "youtube", 30), pub("error", "youtube", 10), pub("pregunta", "instagram", 3), pub("error", "instagram", 1)]
    expect(resumenGanchos(base)).toBeNull()
    const r = resumenGanchos([...base, pub("numero", "instagram", 2)])!
    expect(r.muestra).toBe(5)
    expect(r.mejor.clave).toBe("pregunta")
    expect(r.peor.clave).toBe("error")
    expect(resumenGanchos(Array.from({ length: 6 }, () => pub("error", "youtube", 5)))).toBeNull()
    expect(resumenGanchos([pub("error", "youtube", 5), pub("pregunta", "youtube", 5), pub("numero", "youtube", 5), pub("error", "instagram", 2), pub("pregunta", "instagram", 2), pub("numero", "instagram", 2)])).toBeNull()
  })
})
