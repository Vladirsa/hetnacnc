import { piezaSegura } from "../pieza-trabajo"
import { comoTaller, correosDelTaller, lanzarSiError, sellerDeCorreos, vistaPublica } from "../cotizador-solicitudes"

describe("pieza en números (lib/pieza-trabajo)", () => {
  it("valida y acota lo que manda el navegador", () => {
    const p = piezaSegura({ tipo: "2d", de_archivo: true, ancho_mm: "600", alto_mm: 300, corte_mm: 2050.6, perforaciones: 2, area_mm2: 180000, espesor_mm: 1.9, material: "Acero", maquina: "<b>Plasma CNC</b>", volumen_cm3: 9 })
    expect(p).toEqual({ tipo: "2d", de_archivo: true, ancho_mm: 600, alto_mm: 300, corte_mm: 2051, perforaciones: 2, area_mm2: 180000, espesor_mm: 1.9, material: "acero", maquina: "bPlasma CNC/b" })
  })
  it("descarta basura, negativos y materiales desconocidos", () => {
    expect(piezaSegura(null)).toBeNull()
    expect(piezaSegura("hola")).toBeNull()
    expect(piezaSegura([1])).toBeNull()
    expect(piezaSegura({ ancho_mm: -5, material: "uranio" })).toBeNull()
    const p = piezaSegura({ tipo: "2d", ancho_mm: 100, perforaciones: 2.5, corte_mm: 1e12 })!
    expect(p.perforaciones).toBeUndefined()
    expect(p.corte_mm).toBeUndefined()
    expect(p.de_archivo).toBe(false)
  })
  it("en 3D guarda volumen y no corte", () => {
    expect(piezaSegura({ tipo: "3d", ancho_mm: 50, alto_mm: 40, largo_mm: 30, volumen_cm3: 12.34, corte_mm: 99 })).toEqual({ tipo: "3d", de_archivo: false, ancho_mm: 50, alto_mm: 40, largo_mm: 30, volumen_cm3: 12.3 })
  })
})

describe("solicitudes en la app del Cotizador", () => {
  it("junta los correos del usuario y del negocio sin repetir", () => {
    expect(correosDelTaller(" Taller@X.mx ", "taller@x.mx", null, "otro@y.mx", "no-es-correo")).toEqual(["taller@x.mx", "otro@y.mx"])
  })

  const knexFalso = (filas: Record<string, any>) => {
    const fn: any = () => {
      let correo = ""
      const q: any = {
        whereNull: () => q,
        whereRaw: (_: string, [c]: string[]) => ((correo = c), q),
        first: async () => filas[correo] || null,
      }
      return q
    }
    return fn
  }
  it("encuentra el taller de HETNA por correo; uno suspendido no cuenta", async () => {
    const knex = knexFalso({ "a@x.mx": { id: "sel_a", email: "a@x.mx", name: "A", status: "suspended" }, "b@x.mx": { id: "sel_b", email: "b@x.mx", name: "B", status: "open" } })
    expect(await sellerDeCorreos(knex, ["a@x.mx"])).toBeNull()
    expect(await sellerDeCorreos(knex, ["a@x.mx", "b@x.mx"])).toEqual({ id: "sel_b", email: "b@x.mx", name: "B" })
    expect(await sellerDeCorreos(knex, ["z@x.mx"])).toBeNull()
  })

  it("llama la ruta del panel como ese taller, sin tocar la petición original", async () => {
    const req: any = { scope: { resolve: () => null }, query: { x: "1" }, body: { malo: true }, params: {} }
    const visto: any = {}
    const handler = async (r: any, res: any) => {
      Object.assign(visto, { seller: r.seller_context?.seller_id, id: r.params.id, body: r.body, scope: r.scope })
      return res.status(201).json({ ok: true })
    }
    const r = await comoTaller(handler, req, "sel_1", { params: { id: "sol_9" }, body: { precio: 100 } })
    expect(r).toEqual({ status: 201, body: { ok: true } })
    expect(visto).toEqual({ seller: "sel_1", id: "sol_9", body: { precio: 100 }, scope: req.scope })
    expect(req.seller_context).toBeUndefined()
    expect(req.body).toEqual({ malo: true })
  })

  it("los errores del panel llegan a la app con su mensaje", () => {
    expect(() => lanzarSiError({ status: 400, body: { message: "Escribe un precio válido." } })).toThrow("Escribe un precio válido.")
    expect(lanzarSiError({ status: 200, body: { ok: 1 } })).toEqual({ ok: 1 })
  })

  it("la vista pública nunca lleva el contacto del cliente", () => {
    const v = vistaPublica({ id: "s1", folio: 12, trabajo: { descripcion: "Celosía, llámame al 3312345678", servicio: "Corte plasma", material: "Acero", pieza: { tipo: "2d", corte_mm: 2050 } }, contacto: { email: "cliente@x.mx", telefono: "3312345678" }, privacidad: null, modo: "abierta" })
    const texto = JSON.stringify(v)
    expect(texto).not.toContain("cliente@x.mx")
    expect(texto).not.toContain("3312345678")
    expect(v.trabajo.pieza).toEqual({ tipo: "2d", corte_mm: 2050 })
    expect(v.liga).toMatch(/\/mx\/trabajos\//)
  })
})
