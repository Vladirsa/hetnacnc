// Con base real: PRUEBA_PG=postgres://… PRUEBA_KNEX=ruta de knex.
import { ARRANQUE_CERT, correoCertificados, loteAvisoCertificados } from "../aviso-certificados"
import { T_AVISO_CATALOGO } from "../aviso-catalogo-talleres"
import { asegurarTablaBaja, darDeBaja } from "../baja"
import { T_CERT, asegurarCertificaciones } from "../confianza"

describe("invitación a subir certificados", () => {
  it("dice el costo sólo a quien le toca pagar y no mete HTML del nombre", () => {
    const paga = correoCertificados("Taller <Uno>", true).html
    expect(paga).toContain("$299 MXN")
    expect(paga).not.toContain("<Uno>")
    const incluida = correoCertificados(null, false).html
    expect(incluida).not.toContain("$299")
    expect(incluida).toContain("/verificacion")
  })
  it("no toca la base antes del arranque", async () => {
    expect(await loteAvisoCertificados(null, null, {}, ARRANQUE_CERT - 1)).toEqual({ enviados: 0, motivo: "todavía no empieza" })
  })
})

const conBase = process.env.PRUEBA_PG ? describe : describe.skip
conBase("con base", () => {
  const knex = process.env.PRUEBA_PG && require(process.env.PRUEBA_KNEX || "knex")({ client: "pg", connection: process.env.PRUEBA_PG })
  afterAll(() => knex.destroy())

  it("una vez por taller; ni bajas, ni prueba, ni cerrados, ni quien ya subió; espera si el almacén está lleno", async () => {
    await knex.raw(`drop table if exists seller, ${T_CERT}, ${T_AVISO_CATALOGO}`)
    await knex.raw("create table seller (id text primary key, name text, email text, status text, metadata jsonb, created_at timestamptz default now(), updated_at timestamptz, deleted_at timestamptz)")
    await asegurarCertificaciones(knex)
    await asegurarTablaBaja(knex)
    const s = (id: string, metadata: any = null, status = "open") => ({ id, name: id, email: `${id}@x.test`, status, metadata })
    await knex("seller").insert([
      s("gratis"), s("pago", { plan: "taller" }), s("baja"), s("subio"), s("prueba", { prueba: true }),
      s("artesano", { perfil: { tipo_cuenta: "artesano" } }), s("pendiente", null, "pending_approval"),
    ])
    await knex(T_CERT).insert({ id: "1", seller_id: "subio", tipo: "otra" })
    await darDeBaja(knex, "baja@x.test")
    const correo = jest.fn(async () => ({ sent: true }))
    const push = jest.fn(async () => 0)
    const con = { correo, push, plan: async (x: any) => x.metadata?.plan || "gratis", pausa: 0 } as any
    const hoy = ARRANQUE_CERT + 1

    expect((await loteAvisoCertificados(knex, null, { ...con, almacen: async () => ({ ok: false, motivo: "lleno" }) }, hoy)).motivo).toBe("almacén")
    expect(correo).not.toHaveBeenCalled()

    const listo = { ...con, almacen: async () => ({ ok: true }) }
    expect(await loteAvisoCertificados(knex, null, listo, hoy)).toEqual({ enviados: 2 })
    const m = Object.fromEntries(correo.mock.calls.map((x: any) => [x[0].to, x[0].html.includes("$299")]))
    expect(m).toEqual({ "gratis@x.test": true, "pago@x.test": false })
    expect((push.mock.calls[0] as any)[1].sort()).toEqual(["gratis", "pago"])
    expect(await loteAvisoCertificados(knex, null, listo, hoy)).toEqual({ enviados: 0 })
    expect(correo).toHaveBeenCalledTimes(2)
  })
})
