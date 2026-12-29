import http from "http"
import type { AddressInfo } from "net"
import { diagnostico, rutaVigia, vigiaApi, type Foto } from "../vigia-api"

const bien: Foto = { atoron: 60, usadas: 2, maximo: 10, libres: 3, formadas: 0, enCurso: [{ ruta: "GET /store/products", desde: 9_900 }], memoriaMb: 900, propio: 12, conteo: { segundos: 20, abandonadas: 3, rutas: new Map([["GET /store/regions", 4], ["GET /store/offers", 9]]) } }

describe("vigía del API", () => {
  it("calla si todo va bien", () => expect(diagnostico(bien, 10_000)).toBeNull())
  it("distingue las tres causas", () => {
    expect(diagnostico({ ...bien, atoron: 6200 }, 10_000)).toContain("procesador ocupado: atorado 6.2s")
    expect(diagnostico({ ...bien, usadas: 10, libres: 0, formadas: 14 }, 10_000)).toContain("faltan conexiones: atorado 0.1s · base 10 de 10 en uso, 0 libres, 14 formadas")
    expect(diagnostico({ ...bien, usadas: 3, libres: 0, formadas: 9 }, 10_000)).toBeNull() // está abriendo otra conexión
    expect(diagnostico(bien, 15_000)).toBeNull() // una sola lenta es normal
    const dos = { ...bien, enCurso: [...bien.enCurso, { ruta: "GET /store/offers", desde: 9_950 }] }
    expect(diagnostico(dos, 15_000)).toContain("peticiones lentas")
    expect(diagnostico(dos, 15_000)).toContain("GET /store/products 5.1s")
  })
  it("dice cuánto procesador usa el API y qué le piden más", () =>
    expect(diagnostico({ ...bien, atoron: 2000 }, 10_000)).toContain("procesador propio 12 % · en 20 s: 13 pedidas, 3 descartadas (GET /store/offers 9, GET /store/regions 4)"))
  it("descarta la lectura que ya nadie espera y deja pasar lo que escribe", async () => {
    const atendidas: string[] = []
    // 80 ms antes del vigía, como cuando el API está atorado
    const s = http.createServer((q, r) => void setTimeout(() => vigiaApi(q, r, () => { atendidas.push(`${q.method} ${q.url}`); r.end("ok") }), 80))
    await new Promise<void>((ok) => s.listen(0, "127.0.0.1", ok))
    const pide = (method: string, path: string, cuelgaMs?: number) =>
      new Promise<void>((ok) => {
        const q = http.request({ port: (s.address() as AddressInfo).port, method, path, agent: false }, (r) => r.resume().on("end", ok))
        q.on("error", () => ok())
        q.end()
        if (cuelgaMs) setTimeout(() => q.destroy(), cuelgaMs)
      })
    await Promise.all([pide("GET", "/store/a", 30), pide("POST", "/store/b", 30), pide("GET", "/store/c")])
    await new Promise((ok) => setTimeout(ok, 100))
    s.closeAllConnections()
    s.close()
    expect(atendidas.sort()).toEqual(["GET /store/c", "POST /store/b"])
  })
  it("no anota consultas, correos, ids ni llaves", () => {
    expect(rutaVigia("/store/carts/cart_01JABCDEFGHJKMNPQRSTVWXYZ/line-items?correo=a@b.com")).toBe("/store/carts/:id/line-items")
    expect(rutaVigia("/store/solicitudes-taller/aZkQmPwTrEyUiOpLkJhGf/acuerdo")).toBe("/store/solicitudes-taller/:id/acuerdo")
    expect(rutaVigia("/api/baja/a%40b.com")).toBe("/api/baja/:id")
    expect(rutaVigia("/store/hetna-producto-extra")).toBe("/store/hetna-producto-extra")
    expect(rutaVigia("/store/creditos-3d/paquetes")).toBe("/store/creditos-3d/paquetes")
  })
})
