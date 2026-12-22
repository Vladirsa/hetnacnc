import { GET as informe } from "../../api/api/muse/informe-tecnico/route"
import { claveAviso } from "../control-aviso-clave"
import { armarInforme, informeConCache, olvidarInforme } from "../muse-informe"

// Datos de prueba inventados, con datos personales puestos a propósito
const entradas = {
  ventas: {
    pedidos: 4, ingresos: 99999, clientes_nuevos: 2, clientes_total: 9, talleres_nuevos: 1, talleres_total: 6, carritos_abandonados: 3,
    talleres_top: [{ nombre: "Taller Secreto SA", ingresos: 5000 }], productos_top: [{ nombre: "Producto Privado" }],
  },
  avisos: [
    { nivel: "rojo", tipo: "pedido_sin_enviar", titulo: "Pedido #3 lleva 2 días sin enviarse", detalle: "Taller: Taller Secreto SA · $30", clave: "pedido:o1" },
    { nivel: "rojo", tipo: "reclamo", titulo: "Juan Pérez reclama", detalle: "juan@correo.com 5512345678 Calle Falsa 123" },
    { nivel: "rojo", tipo: "resena_mala", titulo: "Reseña de maria@correo.com", detalle: "pésimo" },
    { nivel: "ambar", tipo: "saldo_servicio", titulo: "Te quedan US$8 en Anthropic", detalle: "x", clave: "saldo:anthropic" },
    { nivel: "azul", tipo: "sin_pagar", titulo: "Pedido sin pagar de pedro@x.com" },
  ],
  servicios: [{ id: "anthropic", nombre: "Anthropic", estado: "ambar", valor: "US$8.00", gasto_mes: { monto: 50, moneda: "USD" }, url: "https://secreto" }],
  estrategia: {
    actual: { solicitudes: 5, con_propuesta: 3, horas_primera_propuesta: 1.5, talleres_activos: 2, origenes: { google: 2 } },
    anterior: { solicitudes: 4, con_propuesta: 2, horas_primera_propuesta: 2, talleres_activos: 1, origenes: {} },
    red: { talleres: 6, puntualidad_pct: 90, con_capacidad_libre: 2, con_precios: 3, campana_precios: { quien: "x@y.com" } },
    en_riesgo: [{ id: "sol_1", email: "cliente@x.com" }],
  },
  uso7: [{ herramienta: "celosias", vista: 10, diseno: 4, descarga: 2, cotizar: 1, solicitudes: 1 }],
  ahora: new Date("2026-12-21T12:00:00Z"),
}

describe("Informe técnico de Muse", () => {
  const texto = JSON.stringify(armarInforme(entradas))

  it("no lleva correos, teléfonos, direcciones, nombres de talleres ni de clientes", () => {
    expect(texto).not.toMatch(/@/)
    expect(texto).not.toMatch(/\d{10}/)
    for (const prohibido of ["Calle Falsa", "Juan", "Pérez", "Secreto", "Producto Privado", "pésimo", "maria", "pedro", "99999", "gasto_mes", "https://secreto", "sol_1"]) {
      expect(texto).not.toContain(prohibido)
    }
  })
  it("los avisos de clientes y pedidos salen sólo como conteo por tipo", () => {
    const i = armarInforme(entradas)
    expect(i.avisos.por_tipo.pedido_sin_enviar).toEqual({ rojo: 1, ambar: 0, azul: 0 })
    expect(i.avisos.por_tipo.reclamo.rojo).toBe(1)
    expect(i.avisos.infraestructura).toHaveLength(1)
    expect(i.avisos.infraestructura[0]).toMatchObject({ tipo: "saldo_servicio", clave: claveAviso(entradas.avisos[3]) })
    // La clave no cambia cuando sólo cambian las cifras del título
    expect(claveAviso({ ...entradas.avisos[3], titulo: "Te quedan US$7 en Anthropic" })).toBe(claveAviso(entradas.avisos[3]))
  })
  it("trae los conteos del sitio, el embudo y el uso de herramientas", () => {
    const i = armarInforme(entradas)
    expect(i.sitio_7_dias).toEqual({ pedidos: 4, clientes_nuevos: 2, clientes_total: 9, talleres_nuevos: 1, talleres_total: 6, carritos_abandonados: 3 })
    expect(i.embudo_30_dias.actual?.solicitudes).toBe(5)
    expect(i.herramientas_7_dias[0]).toMatchObject({ herramienta: "celosias", vistas: 10 })
  })
  it("con todo vacío no truena", () => {
    expect(() => armarInforme({})).not.toThrow()
  })
  it("la caché reusa el informe unos minutos", async () => {
    olvidarInforme()
    let veces = 0
    const g = async () => ({ n: ++veces })
    await informeConCache(g, 1_000)
    await informeConCache(g, 1_000 + 4 * 60_000)
    expect(veces).toBe(1)
    await informeConCache(g, 1_000 + 6 * 60_000)
    expect(veces).toBe(2)
    olvidarInforme()
  })
  it("la ruta responde 401 sin token y no consulta nada", async () => {
    process.env.MUSE_TOKEN = "m".repeat(32)
    const r: any = { code: 200, body: null, status: (c: number) => ((r.code = c), r), json: (b: any) => ((r.body = b), r), setHeader: () => r }
    await (informe as any)({ headers: {}, query: {}, scope: { resolve: () => { throw new Error("no debía tocar nada") } } }, r)
    expect(r.code).toBe(401)
    delete process.env.MUSE_TOKEN
  })
})
