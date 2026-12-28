// Con base real: PRUEBA_PG=postgres://… PRUEBA_KNEX=ruta de knex.
import { avisoComunidad, guardarComunidad, leerComunidad, ligaCompartir, limpiarLiga, limpiarTexto, mandarMensajes, tocaHoy } from "../whatsapp-comunidad"
import { T_POST, asegurarSocial, registrarClic } from "../social-hub"

describe("grupo y canal de WhatsApp", () => {
  it("sólo acepta ligas de grupo y de canal, sin los parámetros", () => {
    expect(limpiarLiga("grupo", " https://chat.whatsapp.com/BmunGUilU67AadfcqGC1Lv?s=cl&p=a ")).toBe("https://chat.whatsapp.com/BmunGUilU67AadfcqGC1Lv")
    expect(limpiarLiga("canal", "https://www.whatsapp.com/channel/0029VaAbCdEfGhIjKlMnOp")).toBe("https://whatsapp.com/channel/0029VaAbCdEfGhIjKlMnOp")
    expect(limpiarLiga("canal", "https://chat.whatsapp.com/BmunGUilU67AadfcqGC1Lv")).toBeNull()
    expect(limpiarLiga("grupo", "https://chat.whatsapp.com.malo.com/BmunGUilU67AadfcqGC1Lv")).toBeNull()
    expect(limpiarLiga("grupo", "")).toBe("")
  })
  it("limpia hashtags y ligas, y no parte palabras", () => {
    expect(limpiarTexto("Cómo elegir fresa\n\nVelo aquí: {{liga}}\n\n#CNC #Taller")).toBe("Cómo elegir fresa")
    expect(limpiarTexto("palabra ".repeat(100), 50).length).toBeLessThanOrEqual(50)
  })
  it("el texto viaja completo en la liga para compartir", () => {
    const t = "¿Tienes CNC? *Sí* (hoy)_ & más\n👉 https://hetnacnc.com/r/abc1234"
    const u = ligaCompartir(t)
    expect(new URL(u).searchParams.get("text")).toBe(t)
    expect(u).not.toMatch(/[_*]/)
  })
  it("videos martes, jueves y sábado; oferta el viernes", () => {
    expect([0, 1, 2, 3, 4, 5, 6].map((d) => tocaHoy(d).video)).toEqual([false, false, true, false, true, false, true])
    expect([0, 1, 2, 3, 4, 5, 6].filter((d) => tocaHoy(d).oferta)).toEqual([5])
  })
})

const conPg = process.env.PRUEBA_PG ? describe : describe.skip
conPg("contra Postgres", () => {
  let knex: any
  const MARTES_10 = new Date("2026-12-29T16:31:00Z")
  const CANAL = "https://whatsapp.com/channel/0029VaAbCdEfGhIjKlMnOp"
  beforeAll(async () => {
    knex = require(process.env.PRUEBA_KNEX || "knex")({ client: "pg", connection: process.env.PRUEBA_PG, searchPath: ["comunidad"] })
    await knex.raw(`drop schema if exists comunidad cascade`)
    await knex.raw(`create schema comunidad`)
    await asegurarSocial(knex)
    await knex.raw(`create table hetna_solicitud (id text primary key, estado text, cierra_en timestamptz, trabajo jsonb, privacidad jsonb, contacto jsonb, tipo text)`)
    const post = (id: string, d: any) => knex(T_POST).insert({ id, origen: "manual", titulo: id, texto_base: `Texto de ${id}\n\n{{liga}}`, textos: "{}", redes: "[]", medios: "[]", estado: "publicada", publicada_en: new Date(), url_destino: "https://hetnacnc.com/mx/x", ...d })
    const sol = async (id: string, dias: number, estado = "abierta") => {
      await knex("hetna_solicitud").insert({ id, estado, cierra_en: new Date(Date.now() + dias * 864e5), trabajo: JSON.stringify({ servicio: "Corte láser", material: "Acero", estado_mx: "Jalisco" }), contacto: JSON.stringify({ nombre: "Persona Secreta", telefono: "5512345678" }) })
      await post(`p-${id}`, { origen: "licitacion", origen_id: id, url_destino: `https://hetnacnc.com/mx/trabajos/${id}` })
    }
    await sol("s1", 5); await sol("s2", 1); await sol("s3", 9); await sol("vencida", -1); await sol("cerrada", 5, "cerrada")
    const video = { fuente: "estudio", medios: JSON.stringify([{ url: "https://hetnacnc.com/static/a.mp4", tipo: "video" }]) }
    await post("video", { ...video, resultado: JSON.stringify({ youtube: { ok: true, url: "https://youtu.be/abc" } }) })
    await post("video-us", { ...video, mercado: "us", publicada_en: new Date(Date.now() + 1000) })
    await post("promo", { fuente: "promo" })
    await post("promo-vencida", { fuente: "promo", vence: new Date(Date.now() - 1000), publicada_en: new Date(Date.now() + 1000) })
  })
  afterAll(() => knex.destroy())

  it("manda cada cosa una vez, con liga medida y sin datos del cliente", async () => {
    expect((await leerComunidad(knex)).grupo).toContain("chat.whatsapp.com")
    await expect(guardarComunidad(knex, { canal: "https://otra.com" })).rejects.toThrow(/canal/)
    await guardarComunidad(knex, { canal: CANAL })
    const llego: string[] = []
    const mandar = async (t: string) => (llego.push(t), { ok: true })
    expect(await avisoComunidad(knex, mandar, null, new Date("2026-12-29T15:31:00Z"))).toBeUndefined()
    // Martes: 2 solicitudes (antes la que cierra primero) y el video en grupo y canal
    expect(await avisoComunidad(knex, mandar, null, MARTES_10)).toEqual({ enviados: 4 })
    expect(await avisoComunidad(knex, mandar, null, MARTES_10)).toBeUndefined()
    expect(llego).toHaveLength(8)
    expect(llego.join()).not.toMatch(/Secreta|5512345678|video-us|vencida/)
    const ligas = llego.filter((_, i) => i % 2).map((t) => t.match(/\/r\/([a-z0-9]{7})/)![1])
    expect(new Set(ligas).size).toBe(4)
    expect((await registrarClic(knex, ligas[0]))!.destino).toContain("/trabajos/s2")
    expect((await registrarClic(knex, ligas[2]))!.destino).toBe("https://youtu.be/abc")
    // El botón manda lo que falta: la tercera solicitud y la oferta, sin repetir
    expect(await mandarMensajes(knex, mandar, { dia: 0, todo: true })).toEqual({ enviados: 3 })
    expect(await mandarMensajes(knex, mandar, { dia: 0, todo: true })).toEqual({ enviados: 0 })
    // Guardar las ligas no borra lo ya enviado
    await guardarComunidad(knex, { grupo: "" })
    expect(Object.keys((await leerComunidad(knex)).enviados)).toHaveLength(7)
    expect((await leerComunidad(knex)).grupo).toBe("")
  })
  it("si Telegram falla no se da por enviado", async () => {
    await knex("hetna_social_config").where({ clave: "whatsapp_comunidad" }).del()
    expect(await mandarMensajes(knex, async () => ({ ok: false, error: "sin vincular" }), { dia: 0, todo: true })).toEqual({ enviados: 0, error: "sin vincular" })
    expect((await leerComunidad(knex)).enviados).toEqual({})
  })
})
