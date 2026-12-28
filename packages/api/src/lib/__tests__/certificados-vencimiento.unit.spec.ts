// La parte que no toca la base. Con base real: PRUEBA_PG=postgres://… PRUEBA_KNEX=ruta de knex.
import { queToca, revisarVencimientos, yaRenovo } from "../certificados-vencimiento"
import { T_CERT, asegurarCertificaciones, certificadosPublicos, puntajePosicion } from "../confianza"

const DIA = 86_400_000
const en = (dias: number) => new Date(Date.now() + dias * DIA).toISOString().slice(0, 10)

describe("vencimiento de certificados", () => {
  it("avisa 30 días antes, una vez, y no si ya renovó", () => {
    expect(queToca({ vigencia: en(31) }, false)).toBeNull()
    expect(queToca({ vigencia: en(30) }, false)).toBe("por_vencer")
    expect(queToca({ vigencia: en(0) }, false)).toBe("por_vencer")
    expect(queToca({ vigencia: en(10), aviso_por_vencer_en: "x" }, false)).toBeNull()
    expect(queToca({ vigencia: en(10) }, true)).toBeNull()
    expect(queToca({ vigencia: null }, false)).toBeNull()
  })

  it("al vencer se quita; el aviso no sale si renovó o si venció hace mucho", () => {
    expect(queToca({ vigencia: en(-1) }, false)).toBe("vencida")
    expect(queToca({ vigencia: en(-1) }, true)).toBe("vencida_sin_aviso")
    expect(queToca({ vigencia: en(-90) }, false)).toBe("vencida_sin_aviso")
    expect(queToca({ vigencia: en(-1), aviso_vencida_en: "x" }, false)).toBeNull()
  })

  it("renovar es el mismo certificado del mismo taller con fecha posterior", () => {
    const c = { id: "1", seller_id: "a", tipo: "iso9001", estado: "aprobada", vigencia: en(5) }
    const o = { ...c, id: "2", estado: "pendiente", vigencia: en(900) }
    expect(yaRenovo(c, [c, o])).toBe(true)
    expect(yaRenovo(c, [c, { ...o, estado: "rechazada" }])).toBe(false)
    expect(yaRenovo(c, [c, { ...o, seller_id: "b" }])).toBe(false)
    expect(yaRenovo(c, [c, { ...o, tipo: "as9100" }])).toBe(false)
    const marca = { ...c, tipo: "distribuidor", nombre: "Marca A" }
    expect(yaRenovo(marca, [marca, { ...o, tipo: "distribuidor", nombre: "Marca B" }])).toBe(false)
  })

  it("en el perfil sale uno por certificado y los vencidos no suman al orden", () => {
    const c = { tipo: "iso9001", estado: "aprobada", vigencia: en(5) }
    expect(certificadosPublicos([c, { ...c, vigencia: en(900) }, { ...c, tipo: "as9100", estado: "pendiente" }]).map((x) => x.vigencia)).toEqual([en(900)])
    const p = (vigencia: string) => puntajePosicion({ certificaciones: [{ tipo: "iso9001", nombre: "ISO 9001", vigencia }] })
    expect(p(en(5)) - p(en(-5))).toBe(1)
  })
})

const conBase = process.env.PRUEBA_PG ? describe : describe.skip
conBase("con base", () => {
  const knex = process.env.PRUEBA_PG && require(process.env.PRUEBA_KNEX || "knex")({ client: "pg", connection: process.env.PRUEBA_PG })
  afterAll(() => knex.destroy())

  it("quita la vencida del perfil, avisa una sola vez y nunca a cuentas de prueba", async () => {
    await knex.raw("drop table if exists seller; create table seller (id text primary key, email text, status text, metadata jsonb, updated_at timestamptz, deleted_at timestamptz)")
    await knex.schema.dropTableIfExists(T_CERT)
    await asegurarCertificaciones(knex)
    await knex("seller").insert([
      { id: "a", email: "a@x.test", status: "open", metadata: { fundador: true, certificaciones: [{ nombre: "ISO 9001", vigencia: en(-1) }] } },
      { id: "p", email: "p@x.test", status: "open", metadata: { prueba: true } },
    ])
    const c = { estado: "aprobada", tipo: "iso9001" }
    await knex(T_CERT).insert([
      { ...c, id: "1", seller_id: "a", vigencia: en(-1) },
      { ...c, id: "2", seller_id: "a", tipo: "as9100", vigencia: en(20) },
      { ...c, id: "3", seller_id: "p", vigencia: en(20) },
      { ...c, id: "4", seller_id: "a", tipo: "iso14001", estado: "pendiente", vigencia: en(10) },
    ])
    const push = jest.fn(async () => 0)
    const correo = jest.fn(async () => ({ ok: true }))
    expect(await revisarVencimientos(knex, console, { push, correo } as any)).toEqual({ por_vencer: 2, vencidas: 1 })
    expect(correo.mock.calls.map((x: any) => x[0].to)).toEqual(["a@x.test", "a@x.test"])
    expect(push).toHaveBeenCalledTimes(2)
    const s = await knex("seller").where({ id: "a" }).first()
    expect(s.metadata.fundador).toBe(true)
    expect(s.metadata.certificaciones.map((x: any) => x.tipo)).toEqual(["as9100"])
    expect(await revisarVencimientos(knex, console, { push, correo } as any)).toEqual({ por_vencer: 0, vencidas: 0 })
    expect(correo).toHaveBeenCalledTimes(2)
  })
})
