// La parte que no toca la base. Con base real: PRUEBA_PG=postgres://… PRUEBA_KNEX=ruta de knex.
import { TEXTO_PERMISO, actualizarCaso, borrarCaso, casosAdmin, compartirTrabajo, estadoCompartido, leerFotoPublica, puedeCompartir, retirarTrabajo, subirFoto, tiempoEntrega, tituloDe } from "../casos-cliente"
import { casosPublicos } from "../casos-reales"

const pedido = { propuesta_elegida: "p1", etapa: "cerrada", pago_estado: "pagado", disputa: null }

describe("fotos del cliente para Trabajos reales", () => {
  it("sólo de un pedido pagado, entregado y sin problema abierto", () => {
    expect(puedeCompartir(pedido)).toBe(true)
    expect(puedeCompartir({ ...pedido, etapa: "entregada" })).toBe(true)
    for (const x of [{ etapa: "en_produccion" }, { etapa: "cancelada" }, { propuesta_elegida: null }, { disputa: "defecto" }, { pago_estado: "reembolsado" }, { pago_estado: null }])
      expect(puedeCompartir({ ...pedido, ...x })).toBe(false)
  })
  it("título y tiempo salen del pedido", () => {
    expect(tituloDe({ servicio: "Corte láser", material: "MDF 6 mm" })).toBe("Corte láser en MDF 6 mm")
    expect(tituloDe({ servicio: "Otro", material: "no sé" })).toBe("Pieza a la medida")
    const e = (etapa: string, d: string) => ({ etapa, created_at: `${d}T12:00:00Z` })
    expect(tiempoEntrega([e("en_produccion", "2026-12-01"), e("entregada", "2026-12-06")])).toBe("5 días")
    expect(tiempoEntrega([e("en_produccion", "2026-12-01"), e("entregada", "2026-12-01")])).toBe("1 día")
    expect(tiempoEntrega([e("en_produccion", "2026-12-01")])).toBeNull()
  })
})

const conBase = process.env.PRUEBA_PG ? describe : describe.skip
conBase("con Postgres", () => {
  const knex = process.env.PRUEBA_PG && require(process.env.PRUEBA_KNEX || "knex")({ client: "pg", connection: process.env.PRUEBA_PG })
  const T1 = "a".repeat(40)
  const T2 = "b".repeat(40)
  let foto = ""
  beforeAll(async () => {
    for (const t of ["hetna_caso_real", "hetna_caso_foto", "hetna_bandeja", "hetna_solicitud_evento", "hetna_propuesta", "hetna_solicitud", "seller"]) await knex.raw(`drop table if exists ${t} cascade`)
    await require("../licitacion").asegurarTablas(knex)
    await require("../seguimiento").asegurarSeguimiento(knex)
    await knex.raw("create table seller (id text primary key, name text, handle text)")
    await knex("seller").insert({ id: "s1", name: "Taller Uno", handle: "taller-uno" })
    // Una ficha cargada antes de que existieran las columnas nuevas
    await knex.raw("create table hetna_caso_real (id text primary key, titulo text not null, foto_url text not null, ciudad text, material text, tipo_trabajo text, tiempo_entrega text, permiso_cliente boolean not null default false, publicado boolean not null default false, orden integer not null default 0, created_at timestamptz not null default now(), updated_at timestamptz not null default now())")
    await knex("hetna_caso_real").insert({ id: "viejo", titulo: "Letrero", foto_url: "https://x.mx/a.jpg", permiso_cliente: true, publicado: true })
    const col = Object.keys(await knex("hetna_solicitud").columnInfo())
    const s = (id: string, token: string, extra = {}) =>
      Object.fromEntries(Object.entries({ id, token, modo: "abierta", estado: "cerrada", etapa: "cerrada", propuesta_elegida: "p1", pago_estado: "pagado", contacto: JSON.stringify({ nombre: "Juana Pérez", email: "juana@x.mx" }), trabajo: JSON.stringify({ servicio: "Corte láser", material: "MDF 6 mm", ciudad: "Puebla", descripcion: "secreto" }), ...extra }).filter(([k]) => col.includes(k)))
    await knex("hetna_solicitud").insert(s("sol1", T1))
    await knex("hetna_solicitud").insert(s("sol2", T2, { etapa: "en_produccion" }))
    await knex.raw("alter table hetna_propuesta drop constraint if exists hetna_propuesta_solicitud_id_fkey")
    await knex("hetna_propuesta").insert({ id: "p1", solicitud_id: "sol1", seller_id: "s1", precio: 100, dias: 3 })
    const sharp = require("sharp")
    // Con ubicación en los datos ocultos, como las del celular
    const jpg = await sharp({ create: { width: 1600, height: 1200, channels: 3, background: "#a33" } }).withExif({ IFD0: { Copyright: "UBICACION-SECRETA" } }).jpeg().toBuffer()
    expect(jpg.includes("UBICACION-SECRETA")).toBe(true)
    foto = `data:image/jpeg;base64,${jpg.toString("base64")}`
  })
  afterAll(() => knex.destroy())
  const rechaza = async (p: Promise<unknown>, status: number) => expect(await p.then(() => 0, (e: any) => e.status)).toBe(status)

  it("no acepta pedidos sin entregar, ligas falsas ni archivos que no son fotos", async () => {
    await rechaza(subirFoto(knex, T2, foto), 409)
    await rechaza(subirFoto(knex, "x", foto), 404)
    await rechaza(subirFoto(knex, T1, "data:text/html;base64,PGI+"), 400)
    await rechaza(subirFoto(knex, T1, `data:image/jpeg;base64,${Buffer.from("<script>").toString("base64")}`), 400)
    expect(await estadoCompartido(knex, { ...pedido, id: "sol2", etapa: "en_produccion" })).toBeNull()
  })

  it("llega sin publicar; publicado se ve sin datos del cliente; al retirarlo se borra todo", async () => {
    const s = await knex("hetna_solicitud").where({ id: "sol1" }).first()
    expect((await estadoCompartido(knex, s))?.estado).toBe("ninguno")
    const a = await subirFoto(knex, T1, foto)
    const b = await subirFoto(knex, T1, foto)
    await rechaza(compartirTrabajo(knex, T1, { fotos: [a], permiso: "true" }), 400)
    await rechaza(compartirTrabajo(knex, T1, { fotos: ["tfoto_" + "0".repeat(24)], permiso: true }), 400)
    await compartirTrabajo(knex, T1, { fotos: [a, b], permiso: true, ciudad: false })
    expect(await leerFotoPublica(knex, a, false)).toBeNull()
    expect((await casosPublicos(knex)).map((c: any) => c.id)).toEqual(["viejo"])
    expect((await estadoCompartido(knex, s))?.estado).toBe("revision")

    const caso = (await casosAdmin(knex)).find((c: any) => c.solicitud_id)
    expect(caso).toMatchObject({ titulo: "Corte láser en MDF 6 mm", taller: "Taller Uno", ciudad: null, publicado: false, permiso_texto: TEXTO_PERMISO })
    expect(caso.folio).toMatch(/^HET-/)
    expect(caso.fotos).toHaveLength(2)
    expect(await knex("hetna_bandeja").whereNot({ estado: "resuelto" }).first("titulo")).toBeTruthy()

    // El admin cambia la portada; no puede cambiar la foto por otra liga
    await actualizarCaso(knex, caso.id, { titulo: "Caja", foto_url: "https://otro.mx/x.jpg", permiso_cliente: true, publicado: true }, b)
    const pub = (await casosPublicos(knex)).find((c: any) => c.id === caso.id)
    expect(pub).toMatchObject({ titulo: "Caja", fotos: [b, a], taller: { nombre: "Taller Uno", handle: "taller-uno" } })
    expect(pub.foto_url).toContain(b)
    expect(JSON.stringify(pub)).not.toMatch(/Juana|juana|HET-|Puebla|secreto|sol1/)
    expect(await knex("hetna_bandeja").whereNot({ estado: "resuelto" })).toHaveLength(0)
    const datos = await leerFotoPublica(knex, a, false)
    expect(datos!.includes("UBICACION-SECRETA")).toBe(false)
    expect((await require("sharp")(datos).metadata()).width).toBe(1280)
    expect((await leerFotoPublica(knex, a, true))!.length).toBeLessThan(datos!.length)

    // Cambia sus fotos: vuelve a revisión y las que ya no van se borran
    const c = await subirFoto(knex, T1, foto)
    await compartirTrabajo(knex, T1, { fotos: [c], permiso: true, ciudad: true })
    expect(await leerFotoPublica(knex, a, false)).toBeNull()
    expect(await knex("hetna_caso_foto").pluck("id")).toEqual([c])
    expect((await casosAdmin(knex)).find((x: any) => x.solicitud_id)).toMatchObject({ publicado: false, ciudad: "Puebla", titulo: "Caja" })

    await retirarTrabajo(knex, T1)
    expect(await knex("hetna_caso_foto")).toHaveLength(0)
    expect(await knex("hetna_caso_real").pluck("id")).toEqual(["viejo"])
    expect(await knex("hetna_bandeja").whereNot({ estado: "resuelto" })).toHaveLength(0)
    await borrarCaso(knex, "viejo")
    expect(await knex("hetna_caso_real")).toHaveLength(0)
  })
})
