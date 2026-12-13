// Cotización ajustable: el cliente manda su versión aprobada desde la liga.
const supaMock = jest.fn()
const avisoMock = jest.fn()

jest.mock("../cotizador-suscripciones", () => {
  class ErrorSuscripcion extends Error {
    constructor(m: string, public status = 400) { super(m) }
  }
  return { ErrorSuscripcion, supa: (...a: any[]) => supaMock(...a) }
})
jest.mock("../avisos-taller", () => ({ avisarTaller: (...a: any[]) => avisoMock(...a) }))
jest.mock("../cotizador-cfdi", () => ({ tallerDeSesion: jest.fn() }))
jest.mock("../cotizacion-liga", () => ({
  cotizacionPorToken: async () => COT,
  cotizacionPorId: async () => COT,
  configDe: async () => null,
  monedaDe: () => "MXN",
  dinero: (n: number) => `$${n}`,
  ligaDe: () => "https://hetnacnc.com/c/x",
  vencida: () => false,
}))

import { ajustar } from "../cotizacion-ajustable"

const COT = {
  id: "11111111-2222-3333-4444-555555555555", folio: "COT-1", negocio_id: "n1", cliente_id: null, estado: "Enviada",
  subtotal: 3100, descuento_pct: 0, descuento_fijo: 0, iva_pct: 16, iva_monto: 496, costo_envio: 0, total: 3596,
  anticipo_pagado: 0, anticipo_estado: null, aceptada_en: null,
}
const OPCIONES = {
  lineas: [{
    item_id: "a1", nombre: "Letrero",
    materiales: [{ nombre: "MDF", precio: 120 }, { nombre: "Acrílico", precio: 180 }],
    tamanos: [], trabajos: [{ nombre: "Grabado", precio: 30 }],
    cantidad: { min: 1, max: 500 }, escalones: [], defecto: { material: 0, tamano: 0, trabajos: [0], cantidad: 20 },
  }],
  extras: [], anticipo_min_pct: 50,
}

function preparar(version = 1, candadoGana = true) {
  const llamadas: { ruta: string; init?: any }[] = []
  supaMock.mockImplementation(async (ruta: string, init?: any) => {
    llamadas.push({ ruta, init })
    if (ruta.startsWith("/rest/v1/cotizacion_ajustes?cotizacion_id=eq.") && !init) return [{ opciones: OPCIONES, version, seleccion: null }]
    if (ruta.startsWith("/rest/v1/cotizacion_items?cotizacion_id=eq.") && !init)
      return [{ id: "a1", sku: null, subtotal: 3000 }, { id: "f1", sku: null, subtotal: 100 }, { id: "x", sku: "AJ-EXTRA-old", subtotal: 999 }]
    if (ruta.includes("&version=eq.")) return candadoGana ? [{}] : []
    return null
  })
  return llamadas
}

beforeEach(() => {
  supaMock.mockReset()
  avisoMock.mockReset()
})

it("recalcula en el servidor, guarda la versión y avisa al taller", async () => {
  const llamadas = preparar()
  const r = await ajustar("tok", {
    version: 1,
    nombre: "Ana",
    anticipo: 3000,
    seleccion: { lineas: { a1: { material: 1, tamano: 0, trabajos: [], cantidad: 10 } } },
    factura: { quiere: true, rfc: "XAXX010101000", razon_social: "Ana", cp: "64000", regimen: "616", uso: "S01" },
    precio: 1, // lo que mande el cliente de precio se ignora
  })
  // 180 × 10 = 1800 + 100 fijas (el extra viejo no cuenta) = 1900 + IVA = 2204
  expect(r).toMatchObject({ ok: true, version: 2, total: 2204, anticipo: 2204 })
  const cot = llamadas.find((l) => l.ruta.startsWith("/rest/v1/cotizaciones?id=eq."))
  expect(JSON.parse(cot!.init.body)).toMatchObject({ subtotal: 1900, total: 2204, anticipo_monto: 2204, aceptada_por: "Ana", estado: "Aprobada" })
  const item = llamadas.find((l) => l.ruta.startsWith("/rest/v1/cotizacion_items?id=eq.a1"))
  expect(JSON.parse(item!.init.body)).toMatchObject({ cantidad: 10, precio_unitario: 180, descripcion: "Acrílico" })
  expect(llamadas.some((l) => l.init?.method === "DELETE" && l.ruta.includes("sku=like.AJ-EXTRA-*"))).toBe(true)
  expect(avisoMock.mock.calls[0][0].cuerpo).toMatch(/material MDF → Acrílico.*Quiere factura: XAXX010101000/)
})

it("no pisa una versión más nueva ni acepta anticipos bajo el mínimo", async () => {
  preparar(1, false)
  await expect(ajustar("tok", { version: 1, nombre: "Ana", seleccion: {} })).rejects.toMatchObject({ status: 409 })
  preparar(2)
  await expect(ajustar("tok", { version: 1, nombre: "Ana", seleccion: {} })).rejects.toMatchObject({ status: 409 })
  const llamadas = preparar(1)
  await expect(ajustar("tok", { version: 1, nombre: "Ana", seleccion: {}, anticipo: 10 })).rejects.toThrow(/mínimo/)
  expect(llamadas.some((l) => l.init?.method === "PATCH")).toBe(false)
})

it("si el taller rehízo las partidas, ya no deja ajustar con opciones viejas", async () => {
  const llamadas = preparar()
  supaMock.mockImplementation(async (ruta: string, init?: any) => {
    llamadas.push({ ruta, init })
    if (ruta.startsWith("/rest/v1/cotizacion_ajustes?cotizacion_id=eq.") && !init) return [{ opciones: OPCIONES, version: 1, seleccion: null }]
    if (ruta.startsWith("/rest/v1/cotizacion_items?cotizacion_id=eq.") && !init) return [{ id: "nuevo", sku: null, subtotal: 3000 }]
    return null
  })
  await expect(ajustar("tok", { version: 1, nombre: "Ana", seleccion: {} })).rejects.toMatchObject({ status: 409 })
  expect(llamadas.some((l) => l.init?.method === "PATCH")).toBe(false)
})
