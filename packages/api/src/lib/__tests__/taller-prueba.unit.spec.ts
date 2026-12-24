// Talleres de prueba (TALLERES_PRUEBA_EMAILS): sin anuncio en redes, fuera de la
// difusión de trabajos y con una marca que sólo pone HETNA.
const publicar = jest.fn(async () => "pub_1")
const correo = jest.fn(async () => ({ sent: true }))
const pasos: string[] = []
let tienda: any = null
jest.mock("@mercurjs/core/workflows", () => ({ approveSellerWorkflow: () => ({ run: async () => void pasos.push("aprobar") }) }))
jest.mock("../social-hub", () => ({ publicacionAutomatica: (...a: any[]) => (publicar as any)(...a) }))
jest.mock("../prueba-reclamo", () => ({ activarPruebaPorReclamo: async () => null }))
jest.mock("../licitacion", () => ({ STORE_URL: "https://hetnacnc.com" }))
jest.mock("../alta-taller", () => ({ avisarAprobado: () => correo(), correoConfirmado: () => false, mandarConfirmacion: async () => ({ sent: true }), servicioTalleres: () => ({ retrieveSeller: async () => tienda }) }))

import { aprobarTaller } from "../aprobar-taller"
import { crearCuentaTaller } from "../cuenta-taller"
import { esCorreoDePrueba, esTallerDePrueba, sinPrueba } from "../taller-prueba"
import { vendorVerificacionMiddlewares } from "../../api/vendor/hetna-verificacion/middlewares"
import aprobado from "../../subscribers/taller-aprobado-bienvenida"
import registrado from "../../subscribers/taller-registrado-alta"
import n8n from "../../subscribers/prospecto-registrado-n8n"

const DEMO = "demo@ejemplo.com"
const logger = { info: jest.fn(), warn: jest.fn(), error: jest.fn() }
const knex: any = { raw: async (sql: string) => { pasos.push(/"prueba": true/.test(sql) ? "marcar" : "bienvenida"); return { rowCount: 1 } } }
const scope: any = {
  resolve: (k: string) => (k === "logger" ? logger : k === "query" ? { graph: async () => ({ data: [tienda] }) } : knex),
}
const t = (email: string, metadata: any = {}) => ({ id: "sel_1", name: "Taller", handle: "taller", email, status: "pending_approval", metadata }) as any

const antes = { ...process.env }
beforeEach(() => {
  process.env = { ...antes, TALLERES_PRUEBA_EMAILS: ` Otro@ejemplo.com, ${DEMO.toUpperCase()} ,` }
  pasos.length = 0
  jest.clearAllMocks()
})
afterAll(() => { process.env = antes })

it("compara el correo completo, sin importar mayúsculas; vacío no marca a nadie", () => {
  expect(esCorreoDePrueba("Demo@Ejemplo.com ")).toBe(true)
  for (const c of ["", null, undefined, "emo@ejemplo.com", "demo@ejemplo.com.mx", ","]) expect(esCorreoDePrueba(c)).toBe(false)
  delete process.env.TALLERES_PRUEBA_EMAILS
  expect(esCorreoDePrueba(DEMO)).toBe(false)
  expect(esCorreoDePrueba("")).toBe(false)
  expect(esTallerDePrueba(t("x@y.com", { prueba: true }))).toBe(true)
  expect(esTallerDePrueba(t("x@y.com"))).toBe(false)
  expect(sinPrueba("s")).toBe("coalesce(s.metadata->>'prueba', 'false') <> 'true'")
})

it("aprobar (correo o automático): se marca ANTES de aprobar, le llega su bienvenida y no se anuncia", async () => {
  await aprobarTaller(scope, t(DEMO), { automatica: true })
  expect(pasos).toEqual(["marcar", "bienvenida", "aprobar"])
  expect(correo).toHaveBeenCalledTimes(1)
  expect(publicar).not.toHaveBeenCalled()
})

it("aprobar desde el panel (seller.approved): tampoco se anuncia", async () => {
  tienda = t(DEMO)
  await aprobado({ event: { name: "seller.approved", data: { id: "sel_1" } }, container: scope } as any)
  expect(pasos).toContain("marcar")
  expect(publicar).not.toHaveBeenCalled()
})

it("un taller normal se sigue anunciando y no se marca, por los dos caminos", async () => {
  await aprobarTaller(scope, t("normal@ejemplo.com"))
  tienda = t("normal@ejemplo.com")
  await aprobado({ event: { name: "seller.approved", data: { id: "sel_1" } }, container: scope } as any)
  expect(publicar).toHaveBeenCalledTimes(2)
  expect(pasos).not.toContain("marcar")
})

it("al registrarse queda marcado y no se manda a n8n; el normal sí", async () => {
  process.env.N8N_PROSPECTOS_REGISTRO_URL = "https://n8n.ejemplo/x"
  const f = jest.fn(async () => ({}) as any)
  global.fetch = f as any
  const ev = { event: { name: "seller.created", data: { id: "sel_1" } }, container: scope } as any
  tienda = t(DEMO)
  await registrado(ev)
  await n8n(ev)
  expect(pasos).toEqual(["marcar"])
  expect(f).not.toHaveBeenCalled()
  tienda = t("normal@ejemplo.com")
  pasos.length = 0
  await registrado(ev)
  await n8n(ev)
  expect(pasos).toEqual([])
  expect(f).toHaveBeenCalledTimes(1)
})

it("la cuenta creada desde el formulario nace marcada sólo por el correo", async () => {
  const crear = jest.fn(async (_x: any) => ({ id: "sel_1" }))
  const deps: any = { tiendas: { listSellers: async () => [] }, auth: { listProviderIdentities: async () => [], register: async () => ({ success: true, authIdentity: { id: "a" } }) }, crearCuenta: crear }
  const d = { password: "secreta123", nombre_taller: "Demo" }
  await crearCuentaTaller(deps, { ...d, email: DEMO })
  await crearCuentaTaller(deps, { ...d, email: "normal@ejemplo.com", metadata: { prueba: true } })
  expect(crear.mock.calls[0][0].seller.metadata.prueba).toBe(true)
  expect(crear.mock.calls[1][0].seller.metadata.prueba).toBeUndefined()
})

it("el taller no puede ponerse ni quitarse la marca desde su panel", async () => {
  const mw = (m: string) => vendorVerificacionMiddlewares.find((x) => x.matcher === m)!.middlewares![0] as any
  const pedir = async (m: string, guardada: any, metadata: any) => {
    const req: any = { method: "POST", originalUrl: m.replace(":id", "sel_1"), params: m.includes(":id") ? { id: "sel_1" } : {}, get: () => "sel_1", body: { metadata }, scope: { resolve: () => ({ retrieveSeller: async () => ({ metadata: guardada }) }) } }
    await mw(m)(req, { status: () => ({ json: () => { throw new Error("503") } }) }, () => {})
    return req.body.metadata
  }
  expect(await pedir("/vendor/sellers", {}, { prueba: true, a: 1 })).toEqual({ a: 1 })
  for (const m of ["/vendor/sellers/me", "/vendor/sellers/:id"]) {
    expect(await pedir(m, {}, { prueba: true })).toEqual({})
    expect(await pedir(m, { prueba: true }, { prueba: false })).toEqual({ prueba: true })
  }
})
