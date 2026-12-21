import { GET as publicaciones } from "../../api/api/muse/publicaciones/route"
import { GET as resumen, POST as registrar } from "../../api/api/muse/registro/route"

const respuesta = () => {
  const r: any = { code: 200, body: null }
  r.status = (c: number) => ((r.code = c), r)
  r.json = (b: any) => ((r.body = b), r)
  r.setHeader = () => r
  return r
}
// Si alguna ruta consultara la base sin token, esto truena
const scope = { resolve: () => { throw new Error("no debía tocar nada") } }
const base = { headers: {}, query: {}, body: { id: "x", destino: "g", red: "reddit" }, scope } as any

describe("Rutas de Muse sin token", () => {
  beforeEach(() => { process.env.MUSE_TOKEN = "m".repeat(32) })
  afterEach(() => { delete process.env.MUSE_TOKEN })

  it.each([
    ["publicaciones", publicaciones],
    ["resumen del registro", resumen],
    ["registrar", registrar],
  ])("%s responde 401 y no consulta nada", async (_nombre, ruta) => {
    const res = respuesta()
    await (ruta as any)(base, res)
    expect(res.code).toBe(401)
    expect(res.body).toEqual({ message: "No autorizado." })
  })

  it("con un token equivocado también responde 401", async () => {
    const res = respuesta()
    await (publicaciones as any)({ ...base, headers: { "x-muse-token": "otro".repeat(10) } }, res)
    expect(res.code).toBe(401)
  })
})
