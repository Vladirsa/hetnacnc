// La parte que no toca la base. Con base real: PRUEBA_PG=postgres://… PRUEBA_KNEX=ruta de knex.
import { asegurarBandeja, avisarVencidos, contestasteWhatsapp, escribioWhatsapp, esDespedida, esOrigen, folioCaso, htmlBandeja, listarCasos, moverCaso, registrarCaso, resumenBandeja, sincronizarBandeja } from "../bandeja"

describe("bandeja de casos", () => {
  it("folio y orígenes", () => {
    expect(folioCaso(12)).toBe("CASO-00012")
    expect(esOrigen("correo")).toBe(true)
    expect(esOrigen("constructor")).toBe(false)
    expect(esOrigen(null)).toBe(false)
  })
  it("distingue una despedida de un mensaje que espera respuesta", () => {
    for (const t of ["Gracias", "ok, muchas gracias 🙏", "👍", "Perfecto, gracias!"]) expect(esDespedida(t)).toBe(true)
    for (const t of ["200", "gracias, ¿y cuándo llega?", "ok pero sigue roto", "Sí", "?"]) expect(esDespedida(t)).toBe(false)
  })
  it("el correo escapa lo que escribió el cliente y no sale vacío", () => {
    const base = { abiertos: 1, vencidos: 1, espera: 0, url: "https://hetnacnc.com/x" }
    expect(htmlBandeja({ ...base, casos: [{ folio: "CASO-00001", titulo: "<b>x</b>", vencido: true, hace: "3 h" }] })).toContain("&lt;b&gt;x")
    expect(htmlBandeja({ ...base, abiertos: 0, vencidos: 0, casos: [] })).toBe("")
  })
})

const conBase = process.env.PRUEBA_PG ? describe : describe.skip
conBase("bandeja con Postgres", () => {
  const knex = process.env.PRUEBA_PG && require(process.env.PRUEBA_KNEX || "knex")({ client: "pg", connection: process.env.PRUEBA_PG })
  const T = "hetna_bandeja"
  beforeAll(async () => {
    for (const t of [T, "hetna_solicitud", "hetna_propuesta", "hetna_reclamo_pedido"]) await knex.raw(`drop table if exists ${t} cascade`)
    await asegurarBandeja(knex)
    await require("../licitacion").asegurarTablas(knex)
    await require("../reclamos-pedido").asegurarTablasReclamo(knex).catch(() => undefined)
  })
  afterAll(() => knex.destroy())
  const vencer = (id: string) => knex(T).where({ id }).update({ vence_en: new Date(Date.now() - 3_600_000) })
  const correo = { origen: "correo" as const, clave: "correo:a@b.mx", titulo: "Duda de envío", detalle: "uno", url: "javascript:alert(1)" }

  it("dos mensajes de la misma persona son un caso; si esperabas respuesta, te toca otra vez", async () => {
    const [a, b] = await Promise.all([registrarCaso(knex, correo), registrarCaso(knex, { ...correo, detalle: "dos" })])
    expect(a.caso.id).toBe(b.caso.id)
    expect(a.caso.url).toBeNull()
    expect((await moverCaso(knex, a.caso.id, { accion: "espera", dias: 3 })).estado).toBe("espera")
    expect((await resumenBandeja(knex)).abiertos).toBe(0)
    const c = await registrarCaso(knex, { ...correo, detalle: "tres" })
    expect(c.caso.estado).toBe("nuevo")
    expect(c.caso.veces).toBe(3)
    expect(c.caso.detalle.startsWith("tres")).toBe(true)
    await moverCaso(knex, a.caso.id, { accion: "resolver", nota: "listo" })
    const d = await registrarCaso(knex, correo)
    expect(d.nuevo).toBe(true)
    await expect(moverCaso(knex, a.caso.id, { accion: "reabrir" })).rejects.toMatchObject({ status: 409 })
    await expect(moverCaso(knex, a.caso.id, { accion: "x" })).rejects.toMatchObject({ status: 400 })
    await moverCaso(knex, d.caso.id, { accion: "resolver" })
  })

  it("WhatsApp: tu respuesta pone el caso en espera y el cliente lo regresa", async () => {
    const wa = { origen: "whatsapp" as const, clave: "whatsapp:5214411100909", titulo: "WhatsApp", contacto_tel: "+52 1 441 110 0909" }
    const { caso } = await registrarCaso(knex, wa)
    const otro = await registrarCaso(knex, { ...wa, clave: "whatsapp:2", contacto_tel: "524411100908" })
    const leer = (id: string) => knex(T).where({ id }).first()
    await contestasteWhatsapp(knex, "524411100909")
    expect((await leer(caso.id)).estado).toBe("espera")
    expect((await leer(otro.caso.id)).estado).toBe("nuevo")
    await escribioWhatsapp(knex, "524411100909", "gracias")
    expect((await leer(caso.id)).estado).toBe("espera")
    await escribioWhatsapp(knex, "524411100909", "¿ya salió mi pedido?")
    expect(await leer(caso.id)).toMatchObject({ estado: "nuevo", veces: 2, detalle: expect.stringContaining("ya salió") })
    for (const id of [caso.id, otro.caso.id]) await moverCaso(knex, id, { accion: "resolver" })
  })

  it("avisa una vez de lo vencido, y reintenta si no salió", async () => {
    const { caso } = await registrarCaso(knex, { ...correo, clave: "correo:v" })
    await vencer(caso.id)
    expect(await avisarVencidos(knex, async () => false)).toBe(0)
    const textos: string[] = []
    const manda = async (t: string) => !!textos.push(t)
    expect(await avisarVencidos(knex, manda)).toBe(1)
    expect(await avisarVencidos(knex, manda)).toBe(0)
    expect(textos).toHaveLength(1)
    expect((await resumenBandeja(knex)).vencidos).toBe(1)
    await moverCaso(knex, caso.id, { accion: "resolver" })
  })

  it("los pedidos se abren y cierran solos; lo que tú cierras no se reabre", async () => {
    const avisos = [
      { tipo: "pedido_sin_enviar", titulo: "Pedido #5 lleva 26 h sin enviarse", clave: "pedido:o5" },
      { tipo: "reclamo", titulo: "Reclamo", caso_clave: "c1" },
      { tipo: "cotizador", titulo: "no es caso" },
    ]
    await sincronizarBandeja(knex, avisos)
    await sincronizarBandeja(knex, avisos)
    let ab = await listarCasos(knex, "abiertos")
    expect(ab.map((c: any) => c.titulo).sort()).toEqual(["Pedido #5 sin enviarse", "Reclamo"])
    await moverCaso(knex, ab.find((c: any) => c.origen === "reclamo").id, { accion: "resolver" })
    await sincronizarBandeja(knex, [avisos[1]])
    expect(await listarCasos(knex, "abiertos")).toHaveLength(0)
    await sincronizarBandeja(knex, avisos) // volvió a atrasarse
    ab = await listarCasos(knex, "abiertos")
    expect(ab.map((c: any) => c.origen)).toEqual(["pedido"])
    await sincronizarBandeja(knex, [])
  })

  it("reclamo de compra: le toca a HETNA cuando el taller contestó o se le pasó el plazo", async () => {
    const pon = (id: string, x: any) => knex("hetna_reclamo_pedido").insert({ id, order_id: `order_${id}`, display_id: 9, seller_id: "s", customer_id: "c", motivo: "otro", detalle: "roto", estado: "abierto", ...x })
    await pon("r1", { responder_antes: new Date(Date.now() + 9e6) })
    await pon("r2", { responder_antes: new Date(Date.now() - 9e6) })
    await pon("r3", { estado: "respondido", responder_antes: new Date(Date.now() + 9e6) })
    const claves = async () => (await listarCasos(knex, "abiertos")).map((c: any) => c.clave).sort()
    await sincronizarBandeja(knex, [])
    expect(await claves()).toEqual(["reclamo_compra:r2", "reclamo_compra:r3"])
    await knex("hetna_reclamo_pedido").update({ estado: "resuelto" })
    await sincronizarBandeja(knex, [])
    expect(await claves()).toEqual([])
  })

  it("solicitud sin propuestas: se abre con su contacto y se cierra al recibir una", async () => {
    const hace = (h: number) => new Date(Date.now() - h * 3_600_000)
    const pon = (id: string, h: number) =>
      knex("hetna_solicitud").insert({ id, token: id, trabajo: JSON.stringify({ servicio: "Corte láser" }), contacto: JSON.stringify({ nombre: "Ana", whatsapp: "55" }), created_at: hace(h) })
    await pon("s1", 30)
    await pon("s2", 1) // todavía es temprano
    await sincronizarBandeja(knex, [])
    const [c, ...mas] = await listarCasos(knex, "abiertos")
    expect(mas).toHaveLength(0)
    expect(c).toMatchObject({ origen: "solicitud", contacto_nombre: "Ana", contacto_tel: "55", vencido: true })
    expect(c.titulo).toMatch(/^HET-\d{5} sin propuestas: Corte láser$/)
    await knex("hetna_propuesta").insert({ id: "p1", solicitud_id: "s1", seller_id: "x", precio: 1, dias: 1 })
    await sincronizarBandeja(knex, [])
    expect(await listarCasos(knex, "abiertos")).toHaveLength(0)
  })
})
