// Conversación completa de la primera propuesta por WhatsApp con una base de
// datos en memoria: cotización → garantía → forma de pago → SÍ → propuesta.
const enviados: string[] = []
jest.mock("../whatsapp", () => ({
  T_WA: "hetna_whatsapp",
  enviarTexto: jest.fn(async (_n: string, t: string) => void enviados.push(t)),
  normalizarNumero: (n: string) => n,
}))
const avisos: any[] = []
jest.mock("../propuesta-aviso", () => ({ avisarPropuestaNueva: jest.fn(async (...a: any[]) => void avisos.push(a[3])) }))
jest.mock("../seguimiento", () => ({ etapaDe: () => "cotizada", cambiarEtapa: jest.fn(async () => null) }))
jest.mock("../licitacion-privacidad", () => ({ relacionTaller: async () => ({}), tallerPuedeVer: () => true, faltaNda: () => false }))
jest.mock("../alta-taller", () => ({ servicioTalleres: () => ({ retrieveSeller: async () => null }) }))
jest.mock("../licitacion-plan", () => ({ cupoLicitacion: async () => null, mensajeSinCupo: () => "" }))
jest.mock("../difusion", () => ({ T_AVISO: "hetna_solicitud_aviso" }))

import { T_PROPUESTA, T_SOLICITUD } from "../licitacion"
import { T_WA_PROPUESTA, atenderPropuestaWhatsapp } from "../propuesta-whatsapp"

type Fila = Record<string, any>
function baseEnMemoria(tablas: Record<string, Fila[]>) {
  const q = (nombre: string) => {
    const filtros: ((f: Fila) => boolean)[] = []
    const filas = () => (tablas[nombre] ||= []).filter((f) => filtros.every((x) => x(f)))
    const b: any = {
      where: (o: Fila) => (filtros.push((f) => Object.entries(o).every(([k, v]) => f[k] === v)), b),
      whereNotNull: (k: string) => (filtros.push((f) => f[k] != null), b),
      orderBy: () => b,
      first: async () => filas()[0],
      del: async () => {
        const quitar = new Set(filas())
        tablas[nombre] = tablas[nombre].filter((f) => !quitar.has(f))
      },
      update: async (o: Fila) => filas().forEach((f) => Object.assign(f, o)),
      insert: (o: Fila) => {
        const p: any = Promise.resolve().then(() => void (tablas[nombre] ||= []).push({ ...o }))
        p.onConflict = () => ({
          merge: async () => {
            await Promise.resolve()
            const t = (tablas[nombre] ||= [])
            const i = t.findIndex((f) => f.numero === o.numero)
            if (i >= 0) t[i] = { ...o }
            else t.push({ ...o })
          },
        })
        return p
      },
    }
    return b
  }
  const knex: any = (n: string) => q(n)
  knex.fn = { now: () => new Date() }
  knex.schema = { hasTable: async () => true, hasColumn: async () => true }
  return knex
}

describe("primera propuesta por WhatsApp (conversación)", () => {
  const tablas: Record<string, Fila[]> = {
    hetna_whatsapp: [{ numero: "5215550000000", seller_id: "sel_1", verificado_en: new Date() }],
    [T_SOLICITUD]: [{ id: "sol_1", folio: 42, estado: "abierta", modo: "abierta", cierra_en: new Date(Date.now() + 864e5), trabajo: { servicio: "Corte láser", material: "MDF 3 mm" } }],
    [T_PROPUESTA]: [],
  }
  const knex = baseEnMemoria(tablas)
  const decir = (texto: string) => atenderPropuestaWhatsapp({}, knex, { info() {}, warn() {} }, { numero: "5215550000000", texto })

  beforeEach(() => (enviados.length = 0))

  it("sin propuestas previas, pregunta la garantía en vez de mandarlo al panel", async () => {
    expect(await decir("HET-00042 1500, 3 días")).toBe(true)
    expect(enviados.pop()).toContain("1/2 ¿Qué garantía das?")
    expect(tablas[T_WA_PROPUESTA][0]).toMatchObject({ paso: "garantia", solicitud_id: "sol_1" })
  })

  it("una respuesta sin sentido vuelve a preguntar", async () => {
    expect(await decir("👍")).toBe(true)
    expect(enviados.pop()).toContain("No te entendí")
    expect(tablas[T_WA_PROPUESTA][0].paso).toBe("garantia")
  })

  it("garantía → pregunta la forma de pago", async () => {
    await decir("Reposición sin costo por defecto en 30 días")
    expect(enviados.pop()).toContain("2/2 ¿Cómo se paga?")
    expect(tablas[T_WA_PROPUESTA][0].paso).toBe("pago")
  })

  it("forma de pago → resumen para confirmar", async () => {
    await decir("Pago completo dentro de HETNA; factura CFDI")
    const r = enviados.pop()!
    expect(r).toContain("¿Mando esta propuesta?")
    expect(r).toContain("Garantía: Reposición sin costo por defecto en 30 días")
    expect(r).toContain("Pago: Pago completo dentro de HETNA; factura CFDI")
    expect(tablas[T_WA_PROPUESTA][0].paso).toBeNull()
    expect(tablas[T_PROPUESTA]).toHaveLength(0)
  })

  it("SÍ → se guarda la propuesta y se avisa al cliente", async () => {
    await decir("sí")
    expect(enviados.pop()).toContain("✅ Propuesta enviada para HET-00042")
    expect(tablas[T_PROPUESTA]).toHaveLength(1)
    expect(tablas[T_PROPUESTA][0]).toMatchObject({ seller_id: "sel_1", precio: 1500, dias: 3, garantia: "Reposición sin costo por defecto en 30 días" })
    expect(avisos.pop()).toMatchObject({ precio: 1500, dias: 3, id: tablas[T_PROPUESTA][0].id })
    expect(tablas[T_WA_PROPUESTA]).toHaveLength(0)
  })

  it("la siguiente ya no pregunta: usa su garantía y forma de pago", async () => {
    tablas[T_SOLICITUD].push({ id: "sol_2", folio: 43, estado: "abierta", modo: "abierta", cierra_en: new Date(Date.now() + 864e5), trabajo: {} })
    await decir("HET-00043 800, 2 días")
    const r = enviados.pop()!
    expect(r).toContain("¿Mando esta propuesta?")
    expect(r).toContain("Garantía: Reposición sin costo")
  })

  it("NO en medio de las preguntas cancela", async () => {
    tablas[T_WA_PROPUESTA] = [{ numero: "5215550000000", seller_id: "sel_1", solicitud_id: "sol_2", datos: { precio: 1, dias: 1 }, paso: "pago", created_at: new Date() }]
    await decir("no")
    expect(enviados.pop()).toContain("no se mandó")
    expect(tablas[T_WA_PROPUESTA]).toHaveLength(0)
  })
})
