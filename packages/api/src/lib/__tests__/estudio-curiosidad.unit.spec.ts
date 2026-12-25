const crear = jest.fn()
jest.mock("@anthropic-ai/sdk", () => ({ __esModule: true, default: class { beta = { messages: { create: crear } } } }))

import { ganchosDelDia, GANCHOS, medirVariantes, medirVideos, resumenCuriosidad, TODOS_GANCHOS } from "../fabrica/estudio-aprendizaje"
import { candidatosCuriosidad, GANCHOS_CURIOSIDAD, INSTRUCCION_CURIOSIDAD, problemaGancho, reglasCuriosidad, revisarCuriosidad } from "../fabrica/estudio-curiosidad"
import { FORMULAS, guionista, instruccionGancho } from "../fabrica/estudio"

const pub = (estilo: string, x: any = {}) => ({ video: "v", variante: "a", estilo, red: "instagram", publicado: true, vistas: 100, retencion: null, visitas: 1, cotizaciones: 0, registros: 0, ...x })

describe("mapa de ganchos", () => {
  it("los seis de siempre conservan su instrucción y los nuevos tienen la suya", () => {
    expect([...GANCHOS]).toEqual(["error", "pregunta", "resultado", "contradiccion", "numero", "suspenso"])
    GANCHOS.forEach((g, i) => expect(instruccionGancho(g)).toBe(FORMULAS.ganchos[i]))
    expect(instruccionGancho("error")).toMatch(/^Error que cuesta/)
    expect(instruccionGancho("suspenso")).toMatch(/^Suspenso/)
    for (const g of GANCHOS_CURIOSIDAD) expect(instruccionGancho(g)).toBe(INSTRUCCION_CURIOSIDAD[g])
    expect(new Set(TODOS_GANCHOS).size).toBe(12)
    expect(TODOS_GANCHOS.every((g) => instruccionGancho(g).length > 20)).toBe(true)
  })
  it("lo ya guardado se sigue midiendo, y los nuevos también", () => {
    const videos = ["error", "peligro", "inventado"].map((e, i) => ({ id: `v${i}`, guion: { gancho_estilo: e, tema: "x" }, post_id: null }))
    expect(medirVideos(videos as any, {}).map((v) => v.gancho)).toEqual(["error", "peligro", null])
    expect([...new Set(medirVariantes(videos as any, {}).map((p) => p.estilo))]).toEqual(["error", "peligro"])
  })
})

describe("modo prendido y apagado", () => {
  const viejas = Array.from({ length: 12 }, (_, i) => pub(GANCHOS[i % 6], { cotizaciones: i % 6 }))
  const base = { medidos: [], semilla: "x", n: 3, tema: "falla", por_tema: { falla: 3 } }
  it("apagado: sólo los de siempre, y lo de curiosidad no cambia la elección", () => {
    const a = ganchosDelDia({ ...base, pubs: viejas, curiosidad: false })
    expect(a.ganchos!.every((g) => GANCHOS.includes(g as any))).toBe(true)
    expect(a.ganchos!.slice(0, 2)).toEqual(["suspenso", "numero"])
    const pocas = [...viejas.slice(0, 2), ...Array.from({ length: 9 }, () => pub("reto"))]
    expect(ganchosDelDia({ ...base, pubs: pocas, curiosidad: false }).ganchos).toEqual(["error", "pregunta", "resultado"])
  })
  it("prendido: sólo los nuevos; empieza rotando aunque haya datos de los de siempre", () => {
    expect(ganchosDelDia({ ...base, pubs: viejas, curiosidad: true, ultimo: "error" }).ganchos).toEqual(["error_caro", "peligro", "dinero"])
    expect(ganchosDelDia({ ...base, pubs: viejas, curiosidad: true, ultimo: "error_caro" }).ganchos).toEqual(["peligro", "dinero", "reto"])
    expect(GANCHOS_CURIOSIDAD).toContain(ganchosDelDia({ ...base, n: 1, pubs: [], curiosidad: true }).gancho)
  })
  it("prendido y con datos: repite los mejores y prueba uno distinto", () => {
    const pubs = [...viejas, ...Array.from({ length: 3 }, () => pub("dinero", { cotizaciones: 5 })), ...Array.from({ length: 3 }, () => pub("reto", { cotizaciones: 2 }))]
    const g = ganchosDelDia({ ...base, pubs, curiosidad: true }).ganchos!
    expect(g.slice(0, 2)).toEqual(["dinero", "reto"])
    expect(["error_caro", "peligro", "polemica"]).toContain(g[2])
  })
  it("el rescate sólo entra con ese tema y con clips", () => {
    expect(candidatosCuriosidad("falla", { "antes-despues": 2 })).not.toContain("rescate")
    expect(candidatosCuriosidad("antes-despues", {})).not.toContain("rescate")
    expect(candidatosCuriosidad("antes-despues", { "antes-despues": 1 })).toEqual([...GANCHOS_CURIOSIDAD])
  })
  it("el panel no inventa: con pocos datos sólo dice cuántos van", () => {
    expect(resumenCuriosidad([...viejas, pub("reto")] as any)).toEqual({ muestra: 1, minimo: 5, resumen: null })
    const r = resumenCuriosidad([...Array(3).fill(pub("dinero", { cotizaciones: 4 })), ...Array(3).fill(pub("reto", { vistas: null }))] as any)
    expect(r.resumen!.estilos.map((e) => [e.clave, e.vistas])).toEqual([["dinero", 300], ["reto", null]])
  })
})

describe("revisión del gancho", () => {
  it.each(["Este corte cuesta $500", "Perdió 3,000 pesos por esto", "Perdí mil pesos", "El 80% lo hace mal", "9 de cada 10 talleres fallan", "Así perdió un dedo", "Hubo un accidente con esta fresa", "Un cliente me trajo esto", "Así llegó esta pieza"])("no deja pasar «%s»", (t) => expect(problemaGancho(t)).toBeTruthy())
  it.each(["Este error arruina la pieza completa", "¿Cuánto cobrarías por esto?", "Nunca hagas esto con una fresa", "¿Láser o plasma? Te están vendiendo mal", "Acero 1045 de 3 mm: ¿se puede?", "Dicen que esto no se puede cortar", "Mató el filo en un minuto".replace("Mató", "Quemó")])("deja pasar «%s»", (t) => expect(problemaGancho(t)).toBeNull())

  const guion = (x: any = {}) => ({ tema: "fresa quemada", titulo_seo: "Fresa quemada: la causa", descripcion: "d", cta: "Cotiza en hetnacnc.com", gancho_pantalla: "Nunca hagas esto", gancho_estilo: "peligro", aperturas: [], escenas: ["Nunca hagas esto con una fresa", "La velocidad no va con el avance", "Baja las vueltas y sube el avance", "Cotiza tu pieza en hetnacnc.com"].map((narracion) => ({ narracion })), ...x })
  it("un guion bueno sólo gana la pregunta final", () => {
    const g = revisarCuriosidad(guion())
    expect(g.escenas[0].narracion).toBe("Nunca hagas esto con una fresa")
    expect(g.escenas[3].narracion).toBe("Cotiza tu pieza en hetnacnc.com. ¿Tú cómo lo haces?")
    expect(g.revision_gancho).toBeUndefined()
    expect(revisarCuriosidad(g).escenas[3].narracion).toBe(g.escenas[3].narracion)
  })
  it("con precio inventado entra otra apertura, o el respaldo; nunca se rechaza", () => {
    const malo = () => guion({ gancho_pantalla: "Perdió $5,000", titulo_seo: "Perdió $5,000 por esto" })
    const a = revisarCuriosidad({ ...malo(), aperturas: [{ estilo: "dinero", narracion: "Te costó 900 pesos", pantalla: "900 pesos" }, { estilo: "reto", narracion: "Dicen que esto no se puede", pantalla: "No se puede" }] })
    expect(a).toMatchObject({ gancho_estilo: "reto", gancho_pantalla: "No se puede", aperturas: [], titulo_seo: "Fresa quemada" })
    const b = revisarCuriosidad(malo())
    expect(b.gancho_estilo).toBe("peligro")
    expect(problemaGancho(`${b.escenas[0].narracion} ${b.gancho_pantalla}`)).toBeNull()
    expect(b.revision_gancho).toMatch(/precio/)
  })
  it("con más de 5 escenas conserva el cierre", () => {
    const g = revisarCuriosidad(guion({ escenas: ["a", "b", "c", "d", "e", "f", "Cotiza ya. ¿Tú qué opinas?"].map((narracion) => ({ narracion })) }))
    expect(g.escenas.map((e: any) => e.narracion)).toEqual(["a", "b", "c", "d", "Cotiza ya. ¿Tú qué opinas?"])
  })
})

describe("guionista (IA simulada)", () => {
  const knex: any = () => { const q: any = new Proxy({}, { get: (_t, k) => (k === "then" ? (ok: any) => ok([]) : k === "first" ? async () => ({ valor: {} }) : () => q) }); return q }
  knex.raw = async () => ({ rows: [] }); knex.fn = { now: () => new Date() }
  knex.schema = { hasTable: async () => true, hasColumn: async () => true, createTable: async () => null, alterTable: async () => null }
  const salida = { tema: "avance mal puesto", titulo_seo: "Avance mal puesto", descripcion: "d", hashtags: [], gancho_pantalla: "Este error arruina la pieza", cta: "Cotiza", resumen_capitulo: "", aperturas: [], escenas: ["Este error arruina la pieza", "El avance está mal", "Ajústalo así", "Cotiza en hetnacnc.com"].map((narracion) => ({ narracion, toma: "t", personajes: [], rotulo: "" })) }
  beforeEach(() => { crear.mockReset(); crear.mockResolvedValue({ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(salida) }] }) })
  const pedido = () => { const p = crear.mock.calls[0][0]; return `${p.system}\n${p.messages[0].content}` }

  it("apagado: ni reglas ni ganchos nuevos en el pedido", async () => {
    const g = await guionista(knex, "educativo", { real: true, variantes: 3, curiosidad: false })
    expect(pedido()).not.toMatch(/CURIOSIDAD|Polémica:/)
    expect(pedido()).toContain(FORMULAS.ganchos.join(" | "))
    expect(g.modo).toBeUndefined()
    expect(g.escenas[3].narracion).toBe("Cotiza en hetnacnc.com")
  })
  it("prendido: manda las reglas; la novela no cambia", async () => {
    const g = await guionista(knex, "educativo", { real: true, variantes: 3, curiosidad: true, por_tema: { falla: 3 } })
    expect(pedido()).toContain(reglasCuriosidad({ falla: 3 }))
    expect(pedido()).not.toContain(FORMULAS.ganchos.join(" | "))
    expect(GANCHOS_CURIOSIDAD).toContain(g.gancho_estilo)
    expect(g.escenas[3].narracion).toMatch(/\?$/)
    crear.mockClear()
    await guionista(knex, "novela", { real: true, curiosidad: true })
    expect(pedido()).not.toContain("MODO CURIOSIDAD")
  })
  it("con idea: usa su tema y su gancho, en una sola llamada", async () => {
    const idea = { id: "i1", titulo: "Cuánto cobrar un corte", gancho: "¿Cuánto cobrarías?", tipo_gancho: "dinero", tema: "negocio", que_grabar: ["la pieza en la mesa", "la regla"] }
    const g = await guionista(knex, "educativo", { real: true, variantes: 3, curiosidad: false, por_tema: {}, idea })
    expect(g).toMatchObject({ idea: "i1", gancho_estilo: "dinero", tema_clip: "negocio", eleccion: "idea", modo: "curiosidad" })
    expect(pedido()).toContain("Cuánto cobrar un corte")
    expect(crear).toHaveBeenCalledTimes(1)
    crear.mockClear()
    const r = await guionista(knex, "educativo", { real: true, variantes: 3, por_tema: {}, idea: { ...idea, tipo_gancho: "rescate", tema: "antes-despues" } })
    expect(r.gancho_estilo).toBe("error_caro")
  })
  it("si el video falla, la idea regresa a la lista y el error queda apuntado", async () => {
    const filas: any = {
      estudio_clips: [1, 2, 3].map((n) => ({ id: `c${n}`, url: `https://x/${n}.mp4`, tema: "negocio", segundos: 9 })),
      estudio_ideas: { lote: "l", ideas: [{ id: "i1", lote: "l", titulo: "Cuánto cobrar", gancho: "¿Cuánto cobrarías?", tipo_gancho: "dinero", tema: "negocio", que_grabar: ["a", "b"], estado: "elegida", antes: "nueva", created_at: new Date().toISOString() }] },
    }
    const cambios: any[] = []
    const k: any = (tabla: string) => {
      const base = knex(tabla)
      return new Proxy({}, { get: (_t, m) => m === "where" ? (w: any) => (w?.clave ? { first: async () => (filas[w.clave] ? { valor: filas[w.clave] } : null) } : new Proxy({}, { get: (_x, n) => (n === "update" ? async (u: any) => { cambios.push(u) } : base[n]) })) : base[m as any] })
    }
    Object.assign(k, { raw: async (_s: string, v: any[]) => { if (v?.length === 3) filas[v[1]] = JSON.parse(v[2]); return { rows: [] } }, fn: knex.fn, schema: knex.schema })
    crear.mockRejectedValue(new Error("IA caída"))
    const r = await require("../fabrica/clips-reales").videoReal({ resolve: () => k })
    expect(r).toEqual({ hecho: false, motivo: "IA caída" })
    expect(crear.mock.calls[0][0].messages[0].content).toContain("Cuánto cobrar")
    expect(cambios.at(-1)).toMatchObject({ estado: "error" })
    expect(filas.estudio_ideas.ideas[0]).toMatchObject({ id: "i1", estado: "nueva" })
  })
})
