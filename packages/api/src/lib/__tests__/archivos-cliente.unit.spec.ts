// El cliente agrega archivos desde su liga. La base se simula con lo justo de
// knex para ver qué se aparta, qué se guarda y a quién se avisa.
const avisados: string[][] = []
jest.mock("../push", () => ({ pushATalleres: async (_k: any, ids: string[]) => void avisados.push(ids) }))
const correos: any[] = []
jest.mock("../resend", () => ({ sendEmail: async (c: any) => (correos.push(c), { sent: true }) }))
const notas: string[] = []
jest.mock("../seguimiento", () => ({ anotar: async (_k: any, _id: string, _q: string, nota: string) => void notas.push(nota) }))

import { agregarArchivosCliente, agregarArchivosHetna, leerArchivos } from "../archivos-cliente"

const clave = (n: number, nombre = "a.dxf") => `solicitudes/2026-12/${String(n).padStart(24, "a")}/${nombre}`
const TOKEN = "t".repeat(40)

function base(sol: any, sueltas: string[], extra: { propuestas?: any[]; bajaron?: any[]; recibieron?: any[]; talleres?: any[] } = {}) {
  const guardado: any = { trabajo: null }
  const knex: any = (tabla: string) => {
    let claves: string[] = []
    const q: any = {
      where: () => q, whereNull: () => q, whereNot: () => q, forUpdate: () => q,
      whereIn: (_c: string, xs: string[]) => ((claves = xs), q),
      first: async () => sol,
      select: async () => (tabla.includes("propuesta") ? extra.propuestas || [] : tabla === "seller" ? (extra.talleres || []).filter((t) => claves.includes(t.id)) : []),
      distinct: async () => (tabla.includes("aviso") ? extra.recibieron : extra.bajaron) || [],
      update: async (c: any) => {
        if (c.usado_en) return claves.filter((x) => sueltas.includes(x)).length
        guardado.trabajo = JSON.parse(c.trabajo)
        return 1
      },
    }
    return q
  }
  knex.schema = { hasTable: async () => true }
  knex.fn = { now: () => "now" }
  knex.transaction = async (f: any) => f(knex)
  return { knex, guardado }
}

describe("agregar archivos desde la liga del cliente", () => {
  beforeEach(() => { avisados.length = 0; notas.length = 0; correos.length = 0 })
  const abierta = (n = 1) => ({ id: "s1", folio: 12, estado: "abierta", trabajo: { descripcion: "x", tiene_archivo: "Tengo boceto o foto", archivos: Array.from({ length: n }, (_, i) => ({ clave: clave(90 + i), nombre: "foto.png", tamano: 1 })) } })

  it("suma el DXF sin tocar lo que ya había, lo anota y avisa a quien ya bajó o cotizó, una vez", async () => {
    const { knex, guardado } = base(abierta(), [clave(1)], { propuestas: [{ id: "p1", seller_id: "A" }], bajaron: [{ actor_id: "A" }, { actor_id: "B" }] })
    expect(await agregarArchivosCliente(knex, TOKEN, [{ clave: clave(1), nombre: "divisor.dxf", tamano: 9 }])).toEqual({ agregados: ["divisor.dxf"], total: 2, avisados: 2 })
    expect(guardado.trabajo.archivos.map((a: any) => a.nombre)).toEqual(["foto.png", "divisor.dxf"])
    expect(guardado.trabajo).toMatchObject({ descripcion: "x", tiene_archivo: "Tengo archivo profesional" })
    expect(notas).toEqual(["Agregó el archivo «divisor.dxf»."])
    expect(avisados).toEqual([["A", "B"]])
  })
  it("si lo anterior era sólo para el taller elegido, lo nuevo también", async () => {
    const sol = abierta()
    sol.trabajo.archivos = sol.trabajo.archivos.map((a) => ({ ...a, solo_elegido: true }))
    const { knex, guardado } = base(sol, [clave(1)])
    await agregarArchivosCliente(knex, TOKEN, [{ clave: clave(1) }])
    expect(guardado.trabajo.archivos.map((a: any) => a.solo_elegido)).toEqual([true, true])
  })
  it("desde el panel queda como agregado por HETNA, con los mismos límites", async () => {
    const { knex } = base(abierta(), [clave(1)])
    expect(await agregarArchivosHetna(knex, "s1", [{ clave: clave(1), nombre: "repisa.dxf" }])).toEqual({ agregados: ["repisa.dxf"], total: 2, avisados: 0 })
    expect(notas).toEqual(["HETNA agregó el archivo «repisa.dxf»."])
    await expect(agregarArchivosHetna(base(abierta(5), [clave(1)]).knex, "s1", [{ clave: clave(1) }])).rejects.toMatchObject({ status: 409 })
  })
  it("desde el panel avisa a todos los que recibieron la solicitud, menos a quien la pausó, y no a los demás si ya hay elegido", async () => {
    const extra = {
      propuestas: [{ id: "p1", seller_id: "A" }],
      recibieron: ["A", "B", "C"].map((seller_id) => ({ seller_id })),
      talleres: [{ id: "A", email: "a@x.mx" }, { id: "B", email: "b@x.mx" }, { id: "C", email: "c@x.mx", metadata: { recibe_solicitudes: false } }],
    }
    const r = await agregarArchivosHetna(base(abierta(), [clave(1)], extra).knex, "s1", [{ clave: clave(1), nombre: "secreto.dxf" }])
    expect(r.avisados).toBe(2)
    expect(avisados).toEqual([["A", "B"]])
    await new Promise((ok) => setTimeout(ok, 1400))
    expect(correos.map((c) => c.to)).toEqual(["a@x.mx", "b@x.mx"])
    expect(correos[0].subject).toContain("Ya está el archivo de diseño")
    expect(JSON.stringify(correos)).not.toContain("secreto")
    avisados.length = 0
    await agregarArchivosHetna(base({ ...abierta(), propuesta_elegida: "p1" }, [clave(1)], extra).knex, "s1", [{ clave: clave(1) }])
    expect(avisados).toEqual([["A"]])
    // El cliente desde su liga no dispara el aviso general
    avisados.length = 0
    await agregarArchivosCliente(base(abierta(), [clave(1)], extra).knex, TOKEN, [{ clave: clave(1) }])
    expect(avisados).toEqual([["A"]])
  })
  it("con taller elegido sólo le avisa a él", async () => {
    const { knex } = base({ ...abierta(), propuesta_elegida: "p2" }, [clave(1)], { propuestas: [{ id: "p1", seller_id: "A" }, { id: "p2", seller_id: "B" }] })
    await agregarArchivosCliente(knex, TOKEN, [{ clave: clave(1) }])
    expect(avisados).toEqual([["B"]])
  })
  it("no pasa del máximo, ni acepta archivos ajenos, ya usados o de una solicitud terminada", async () => {
    const sube = [{ clave: clave(1) }]
    const falla = async (sol: any, sueltas: string[], status: number, entrada: unknown = sube, token = TOKEN) => {
      const { knex, guardado } = base(sol, sueltas)
      await expect(agregarArchivosCliente(knex, token, entrada)).rejects.toMatchObject({ status })
      expect(guardado.trabajo).toBeNull()
    }
    await falla(abierta(5), [clave(1)], 409)
    await falla(abierta(), [], 400)
    await falla({ ...abierta(), etapa: "cerrada" }, [clave(1)], 409)
    await falla({ ...abierta(), etapa: "cancelada" }, [clave(1)], 409)
    await falla(null, [clave(1)], 404)
    await falla(abierta(), [clave(1)], 404, sube, "corto")
    await falla(abierta(), [clave(1)], 400, [{ clave: "talleres/otra/cosa.dxf" }])
  })
  it("leerArchivos sólo deja claves de solicitudes, también si llegan como texto", () => {
    expect(leerArchivos(JSON.stringify([{ clave: clave(1), nombre: " a.dxf " }, { clave: "../x" }, null]))).toEqual([{ clave: clave(1), nombre: "a.dxf", tamano: 0 }])
    expect(leerArchivos("no es json")).toEqual([])
  })
})
