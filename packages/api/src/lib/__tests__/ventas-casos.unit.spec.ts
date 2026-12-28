// Con base real: PRUEBA_PG=postgres://… PRUEBA_KNEX=ruta de knex.
import { AVANZO, resumenVentas, sincronizarVentas } from "../ventas-casos"

const conBase = process.env.PRUEBA_PG ? describe : describe.skip
conBase("ventas por cerrar con Postgres", () => {
  const knex = process.env.PRUEBA_PG && require(process.env.PRUEBA_KNEX || "knex")({ client: "pg", connection: process.env.PRUEBA_PG, searchPath: ["ventas"] })
  const hace = (d: number) => new Date(Date.now() - d * 86_400_000)
  const fallas: string[] = []
  const logger = { warn: (m: string) => void fallas.push(m) }
  const correr = () => sincronizarVentas(knex, logger)
  const caso = (clave: string) => knex("hetna_bandeja").where("clave", "like", `${clave}%`).first()

  beforeAll(async () => {
    await knex.raw(`drop schema if exists ventas cascade; create schema ventas;
      create table "order" (id text, customer_id text, email text, created_at timestamptz default now(), deleted_at timestamptz, canceled_at timestamptz);
      create table cart (id text, email text, currency_code text, metadata jsonb, shipping_address_id text, completed_at timestamptz, deleted_at timestamptz);
      create table cart_address (id text, first_name text, phone text);
      create table cart_line_item (cart_id text, title text, unit_price numeric, quantity numeric, deleted_at timestamptz);`)
    await require("../licitacion").asegurarTablas(knex)
    for (const [c, t] of [["aviso_cierre", "timestamptz"], ["etapa_desde", "timestamptz"], ["pago_estado", "text"], ["propuesta_elegida", "text"]]) await knex.raw(`alter table hetna_solicitud add column if not exists ${c} ${t}`)
    await require("../estimados").asegurarTablaEstimado(knex)
    await require("../whatsapp").asegurarWhatsapp(knex)
    await require("../whatsapp-bot").asegurar(knex)
  })
  afterAll(() => knex.destroy())

  it("abre lo que se quedó a medias, con mensaje y sin escribirle a quien pidió baja", async () => {
    const linea = { title: "Fresa", unit_price: 700, quantity: 2 }
    const meta = { abandoned_second_sent_at: hace(2).toISOString() }
    await knex("cart_address").insert({ id: "a", first_name: "Ana", phone: "4411100001" })
    await knex("cart").insert([
      { id: "cart_1", email: "ana@x.mx", currency_code: "mxn", metadata: meta, shipping_address_id: "a" },
      { id: "cart_2", email: "chico@x.mx", currency_code: "mxn", metadata: meta },
      { id: "cart_3", email: "ficha@x.mx", currency_code: "mxn", metadata: { ...meta, mp_pago_pendiente_hasta: hace(-1).toISOString() } },
      { id: "cart_4", email: "nuevo@x.mx", currency_code: "mxn", metadata: {} },
    ])
    await knex("cart_line_item").insert([{ cart_id: "cart_1", ...linea }, { cart_id: "cart_2", ...linea, unit_price: 5 }, { cart_id: "cart_3", ...linea }, { cart_id: "cart_4", ...linea }])
    const est = { servicio: "Corte láser", material: "MDF", estimado_min: 6000, estimado_max: 9000, created_at: hace(3) }
    await knex("hetna_estimado").insert([
      { ...est, email: "b@x.mx", nombre: "Beto", telefono: "4411100002" },
      { ...est, email: "baja@x.mx" },
      { ...est, email: "poco@x.mx", estimado_max: 500 },
    ])
    await require("../baja").darDeBaja(knex, "baja@x.mx")
    await knex("hetna_whatsapp").insert({ numero: "524411100002", avisos: false })
    const chat = { temperatura: "caliente", ultima: hace(2) }
    await knex("hetna_whatsapp_chat").insert([{ numero: "524411100003", ...chat, perfil: { nombre: "Caro", necesidad: "50 placas" } }, { numero: "524411100004", ...chat }])
    await knex("hetna_whatsapp_msg").insert([
      { numero: "524411100003", rol: "cliente", texto: "Quiero 50 placas", created_at: hace(2.1) },
      { numero: "524411100003", rol: "agente", texto: "¿De qué medida?", created_at: hace(2) },
      { numero: "524411100004", rol: "cliente", texto: "Quiero", created_at: hace(2) },
      { numero: "524411100004", rol: "equipo", texto: "Va", created_at: hace(1.9) },
    ])
    await correr()
    await correr()
    expect(fallas).toEqual([])
    const todos = await knex("hetna_bandeja")
    expect(todos.map((c: any) => c.clave.split(":").slice(0, 2).join(":")).sort()).toEqual(["venta:carrito", "venta:chat", "venta:estimado"])
    expect(todos.every((c: any) => c.veces === 1)).toBe(true)
    expect(await caso("venta:carrito")).toMatchObject({ contacto_tel: "4411100001", borrador: expect.stringContaining("Hola Ana") })
    expect((await caso("venta:carrito")).titulo).toContain("$1,400 MXN")
    expect(await caso("venta:estimado")).toMatchObject({ contacto_email: "b@x.mx", contacto_tel: null })
    expect(await caso("venta:chat")).toMatchObject({ titulo: "Caro mostró interés y dejó de contestar" })
  })

  it("solicitudes sin elegir o sin pagar", async () => {
    const cols = await knex("hetna_solicitud").columnInfo()
    const base = (o: any) => Object.fromEntries(Object.entries({ token: o.id, trabajo: { descripcion: "Placa" }, contacto: { nombre: "Dora", email: `${o.id}@x.mx`, whatsapp: "4411100005" }, ...o }).filter(([k]) => k in cols))
    await knex("hetna_solicitud").insert([base({ id: "s1", estado: "abierta", aviso_cierre: hace(8) }), base({ id: "s2", estado: "abierta", aviso_cierre: hace(8) })])
    await knex("hetna_solicitud").insert(base({ id: "s3", estado: "elegida", etapa_desde: hace(5), propuesta_elegida: "p3" }))
    const pc = await knex("hetna_propuesta").columnInfo()
    const prop = (o: any) => Object.fromEntries(Object.entries({ precio: 2500, dias: 5, seller_id: "sel", estado: "enviada", ...o }).filter(([k]) => k in pc))
    await knex("hetna_propuesta").insert([prop({ id: "p1", solicitud_id: "s1" }), prop({ id: "p3", solicitud_id: "s3" })])
    await correr()
    expect(fallas).toEqual([])
    expect((await caso("venta:elegir:s1")).titulo).toContain("1 propuesta y el cliente no elige")
    expect(await caso("venta:elegir:s2")).toBeUndefined()
    expect((await caso("venta:pagar:s3")).titulo).toContain("$2,500 MXN")
  })

  it("se cierran solas cuando el cliente avanza; las que cierras tú no se reabren", async () => {
    await knex("cart").where({ id: "cart_1" }).update({ completed_at: new Date() })
    await knex("hetna_solicitud").where({ id: "s1" }).update({ estado: "cancelada" })
    await knex("hetna_solicitud").where({ id: "s3" }).update({ pago_estado: "pagado" })
    const est = await caso("venta:estimado")
    await require("../bandeja").moverCaso(knex, est.id, { accion: "resolver" })
    await correr()
    const fin = async (k: string) => ((c) => [c.estado, c.historial.at(-1).que])(await caso(k))
    expect(await fin("venta:carrito")).toEqual(["resuelto", AVANZO])
    expect(await fin("venta:pagar")).toEqual(["resuelto", AVANZO])
    expect(await fin("venta:elegir")).toEqual(["resuelto", "Se cerró solo: ya no aplica"])
    expect(await knex("hetna_bandeja").where("clave", est.clave)).toHaveLength(1)
    expect(await resumenVentas(knex, hace(7))).toEqual({ nuevas: 5, abiertas: 1, avanzaron: 2 })
    // Le escribiste desde el celular al que dejó de contestar
    await require("../bandeja").contestasteWhatsapp(knex, "524411100003")
    expect((await caso("venta:chat")).estado).toBe("espera")
  })

  it("no abre más de los que se pueden atender", async () => {
    process.env.VENTAS_CASOS_MAX = "2"
    await knex("hetna_estimado").insert([1, 2, 3].map((n) => ({ email: `m${n}@x.mx`, servicio: "Router", estimado_min: 1, estimado_max: 7000 + n, created_at: hace(2) })))
    await correr()
    delete process.env.VENTAS_CASOS_MAX
    expect(fallas).toEqual([])
    const nuevos = await knex("hetna_bandeja").where("contacto_email", "like", "m%@x.mx")
    expect(nuevos.map((c: any) => c.contacto_email)).toEqual(["m3@x.mx"])
  })
})
