import { vendorAltaMiddlewares } from "../../api/vendor/hetna-alta/middlewares"
import { avisarPrimeraSinTarjeta, primeraPropuestaLibre, puedeCotizar, textoPrimeraSinTarjeta } from "../primera-propuesta"
import { TERMINOS_VERSION } from "../requisitos-vendedor"

/** Base de mentiras: las propuestas que ya mandó el taller, por solicitud. */
const knexCon = (solicitudes: string[], falla = false) => () => {
  let lista = [...solicitudes]
  const q: any = {
    join: () => q,
    whereRaw: () => q,
    where: () => q,
    whereNot: (_c: string, id: string) => ((lista = lista.filter((x) => x !== id)), q),
    first: async () => {
      if (falla) throw new Error("sin base")
      return lista[0] ? { id: lista[0] } : undefined
    },
  }
  return q
}

const terminos = { correo_confirmado: true, terminos_version: TERMINOS_VERSION }
const conTarjeta = { ...terminos, tarjeta_verificada_en: "2026-12-20" }

async function pedir(o: { metadata: any; status?: string; previas?: string[]; ruta?: string; falla?: boolean }) {
  const ruta = o.ruta || "/vendor/hetna-solicitudes/sol_1/propuesta"
  const matcher = ruta.replace(/sol_\d/, ":id")
  const mw = vendorAltaMiddlewares.find((m) => m.matcher === matcher)!.middlewares![0] as any
  const taller = { id: "sel_1", email: "t@x.mx", status: o.status || "open", created_at: "2026-12-10", metadata: o.metadata }
  const req: any = {
    originalUrl: `${ruta}?x=1`,
    seller_context: { seller_id: "sel_1" },
    get: () => undefined,
    scope: { resolve: (k: string) => (k === "__pg_connection__" ? knexCon(o.previas || [], o.falla) : { retrieveSeller: async () => taller }) },
  }
  let paso = false
  let respuesta: any = null
  const res: any = { status: (c: number) => ({ json: (d: any) => (respuesta = { c, ...d }) }) }
  await mw(req, res, () => (paso = true))
  return paso ? "pasa" : respuesta
}

describe("la primera propuesta no pide tarjeta", () => {
  it("primera: pasa con correo, aprobación y términos", async () => {
    expect(await pedir({ metadata: terminos })).toBe("pasa")
  })
  it("corregir la primera también pasa; mandar otra pide la tarjeta", async () => {
    expect(await pedir({ metadata: terminos, previas: ["sol_1"] })).toBe("pasa")
    const r = await pedir({ metadata: terminos, previas: ["sol_2"] })
    expect(r).toMatchObject({ c: 403, codigo: "requisitos_pendientes" })
    expect(r.message).toContain("Para mandar otra propuesta en HETNA falta verificar una tarjeta")
    expect(await pedir({ metadata: conTarjeta, previas: ["sol_2"] })).toBe("pasa")
  })
  it("los términos, el correo y la aprobación siguen siendo obligatorios", async () => {
    const r = await pedir({ metadata: { correo_confirmado: true } })
    expect(r).toMatchObject({ c: 403, codigo: "requisitos_pendientes" })
    expect(r.message).toContain("aceptar los Términos")
    expect(r.message).not.toContain("tarjeta")
    expect(await pedir({ metadata: terminos, status: "pending_approval" })).toMatchObject({ c: 403, codigo: "taller_no_aprobado" })
  })
  it("si no se puede revisar, pide la tarjeta como siempre", async () => {
    expect(await pedir({ metadata: terminos, falla: true })).toMatchObject({ c: 403, codigo: "requisitos_pendientes" })
    expect(await primeraPropuestaLibre(knexCon([], true), "sel_1")).toBe(false)
  })
  it("publicar productos sigue igual: sólo términos", async () => {
    expect(await pedir({ metadata: terminos, previas: ["sol_2"], ruta: "/vendor/products" })).toBe("pasa")
  })
  it("puedeCotizar", () => {
    expect(puedeCotizar({ metadata: terminos }, true)).toBe(true)
    expect(puedeCotizar({ metadata: terminos }, false)).toBe(false)
    expect(puedeCotizar({ metadata: {} }, true)).toBe(false)
    expect(puedeCotizar({ metadata: conTarjeta }, false)).toBe(true)
  })
})

describe("a quién se le dice que su primera propuesta no pide tarjeta", () => {
  const talleres = [
    { id: "nuevo", email: "a@x.mx", metadata: terminos },
    { id: "sin_terminos", email: "b@x.mx", metadata: {} },
    { id: "con_tarjeta", email: "c@x.mx", metadata: conTarjeta },
    { id: "ya_propuso", email: "d@x.mx", metadata: terminos },
    { id: "exento", email: "e@x.mx", metadata: { requisitos_exento: true } },
  ]
  const base = (falla = false) => (tabla: string) => {
    const q: any = {
      join: () => q,
      whereRaw: () => q,
      whereIn: () => q,
      distinct: async () => {
        if (falla) throw new Error("sin base")
        return [{ seller_id: "ya_propuso" }]
      },
      select: async () => (tabla === "seller" ? talleres : []),
    }
    return q
  }
  const ids = talleres.map((t) => t.id)

  it("sólo al que no tiene tarjeta ni ha propuesto", async () => {
    const r = await avisarPrimeraSinTarjeta(base(), [...ids, null, undefined])
    expect([...r.keys()]).toEqual(["nuevo", "sin_terminos"])
    expect(textoPrimeraSinTarjeta(r.get("nuevo")!)).toBe("Tu primera propuesta no pide tarjeta: manda tu precio hoy y la verificas después.")
    expect(textoPrimeraSinTarjeta(r.get("sin_terminos")!)).toContain("aceptar los Términos")
  })
  it("si no se puede revisar, no promete nada", async () => {
    expect((await avisarPrimeraSinTarjeta(base(true), ids)).size).toBe(0)
    expect((await avisarPrimeraSinTarjeta(base(), [])).size).toBe(0)
  })
})
