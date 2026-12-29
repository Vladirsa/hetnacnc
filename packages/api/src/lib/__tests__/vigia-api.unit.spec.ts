import { diagnostico, rutaLimpia, type Foto } from "../vigia-api"

const bien: Foto = { atoron: 60, usadas: 2, libres: 3, formadas: 0, enCurso: [{ ruta: "GET /store/products", desde: 9_900 }], memoriaMb: 900 }

describe("vigía del API", () => {
  it("calla si todo va bien", () => expect(diagnostico(bien, 10_000)).toBeNull())
  it("distingue las tres causas", () => {
    expect(diagnostico({ ...bien, atoron: 6200 }, 10_000)).toContain("procesador ocupado: atorado 6.2s")
    expect(diagnostico({ ...bien, usadas: 10, libres: 0, formadas: 14 }, 10_000)).toContain("faltan conexiones: atorado 0.1s · base 10 en uso, 0 libres, 14 formadas")
    expect(diagnostico(bien, 15_000)).toContain("peticiones lentas")
    expect(diagnostico(bien, 15_000)).toContain("GET /store/products 5.1s")
  })
  it("no anota consultas, correos, ids ni llaves", () => {
    expect(rutaLimpia("/store/carts/cart_01JABCDEFGHJKMNPQRSTVWXYZ/line-items?correo=a@b.com")).toBe("/store/carts/:id/line-items")
    expect(rutaLimpia("/store/solicitudes-taller/aZkQmPwTrEyUiOpLkJhGf/acuerdo")).toBe("/store/solicitudes-taller/:id/acuerdo")
    expect(rutaLimpia("/api/baja/a%40b.com")).toBe("/api/baja/:id")
    expect(rutaLimpia("/store/creditos-3d/paquetes")).toBe("/store/creditos-3d/paquetes")
  })
})
