// ¿Llegó el borrador a TikTok? Las reglas corren siempre; con PRUEBA_PG=postgres://…
// se comprueba además el SQL contra un Postgres de verdad.
import { pasoEntrega, revisarEntregasTikTok, textoAviso } from "../social-tiktok"
import * as D from "../tiktok-directo"
import { mensajeTikTok } from "../tiktok-errores"

const EN = "2026-12-28T10:00:00.000Z"
const pronto = +new Date(EN) + 60_000
const R = { ok: true, borrador: true, envio: "e1", entrega: "procesando", texto: "Pega esto", en: EN }

describe("entrega de borradores en TikTok", () => {
  it("sólo dice que llegó cuando TikTok lo confirma, y avisa una vez", () => {
    expect(pasoEntrega(R, { estado: "procesando" }, pronto)).toBeNull()
    const p = pasoEntrega(R, { estado: "bandeja" }, pronto)!
    expect(p).toMatchObject({ aviso: "llego", resultado: { ok: true, entrega: "bandeja" } })
    expect(textoAviso("llego", "Reel", p.resultado)).toContain("Pega esto")
    expect(pasoEntrega(p.resultado, { estado: "bandeja" }, pronto)).toBeNull()
    expect(pasoEntrega(p.resultado, { estado: "publicada" }, pronto)).toMatchObject({ aviso: null, resultado: { entrega: "publicada" } })
  })
  it("si TikTok lo rechaza queda con error y su motivo", () => {
    const p = pasoEntrega(R, { estado: "error", motivo: { es: "Formato no aceptado" } }, pronto)!
    expect(p).toMatchObject({ aviso: "fallo", resultado: { ok: false, error: "Formato no aceptado" } })
    expect(p.resultado.entrega).toBeUndefined()
  })
  it("sin respuesta en horas avisa una sola vez", () => {
    const tarde = +new Date(EN) + 4 * 3600_000
    const p = pasoEntrega(R, { estado: "procesando" }, tarde)!
    expect(p.aviso).toBe("sin_confirmar")
    expect(pasoEntrega(p.resultado, { estado: "procesando" }, tarde)).toBeNull()
  })
  it("explica el límite de 5 borradores", () => {
    expect(mensajeTikTok("spam_risk_too_many_pending_share").es).toMatch(/5 borradores/)
  })
})

const conPg = process.env.PRUEBA_PG ? describe : describe.skip
conPg("contra Postgres", () => {
  let knex: any
  beforeAll(async () => {
    knex = require(process.env.PRUEBA_KNEX || "knex")({ client: "pg", connection: process.env.PRUEBA_PG })
    await knex.raw(`drop table if exists hetna_social_post`)
    await knex.raw(`create table hetna_social_post (id text primary key, titulo text, estado text, resultado jsonb, publicada_en timestamptz, updated_at timestamptz default now())`)
    await D.asegurarPublicaciones(knex)
    await knex(D.T_PUB).del()
  })
  afterAll(() => knex.destroy())
  it("pone al día las publicaciones sin tocar lo demás ni repetir avisos", async () => {
    const en = new Date().toISOString()
    const envio = (id: string, estado: string, motivo: any = null) => knex(D.T_PUB).insert({ id, dueno: "hetna", modo: "borrador", estado, motivo: motivo && JSON.stringify(motivo), enviado_en: knex.fn.now(), revisado_en: knex.fn.now() })
    await envio("e1", "bandeja")
    await envio("e2", "error", { es: "Formato no aceptado" })
    await envio("e3", "error", { es: "Límite" })
    await envio("e4", "procesando")
    const post = (id: string, e: string, otras: any = {}) => knex("hetna_social_post").insert({ id, titulo: id, estado: "publicada", publicada_en: knex.fn.now(), resultado: JSON.stringify({ ...otras, tiktok: { ...R, envio: e, en } }) })
    await post("p1", "e1"); await post("p2", "e2"); await post("p3", "e3", { facebook: { ok: true, id: "9" } }); await post("p4", "e4")
    const avisos: string[] = []
    const avisar = async (t: string) => avisos.push(t)
    expect(await revisarEntregasTikTok(knex, avisar)).toBe(3)
    expect(await revisarEntregasTikTok(knex, avisar)).toBe(0)
    expect(avisos).toHaveLength(3)
    const f = await knex("hetna_social_post").orderBy("id")
    expect(f.map((x: any) => x.estado)).toEqual(["publicada", "error", "parcial", "publicada"])
    expect(f[0].resultado.tiktok.entrega).toBe("bandeja")
    expect(f[1]).toMatchObject({ publicada_en: null, resultado: { tiktok: { ok: false, error: "Formato no aceptado" } } })
    expect(f[2].resultado.facebook).toEqual({ ok: true, id: "9" })
    expect(await D.borradoresPendientes(knex)).toBe(2)
  })
})
