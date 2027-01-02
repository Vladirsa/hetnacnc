// Fase 19: cotizar por conceptos desde WhatsApp

import { parsearConceptosWa, leerCotizacionWa, conceptosTexto, datosPropuesta, respuestaLibre } from "../propuesta-whatsapp"
it("lee conceptos, envío, IVA, días y folio", () => {
  const r = parsearConceptosWa("HET-00123\nCorte láser MDF 6 mm 10 x 45\nDiseño del archivo 300\nEnvío 150\n+ IVA\n3 días")!
  expect(r.folio).toBe(123)
  expect(r.dias).toBe(3)
  expect(r.cotizacion.conceptos).toEqual([
    { descripcion: "Corte láser MDF 6 mm", cantidad: 10, precio_unitario: 45 },
    { descripcion: "Diseño del archivo", cantidad: 1, precio_unitario: 300 },
  ])
  expect(r.cotizacion.envio).toBe(150)
  expect(r.precio).toBe(1044) // (450 + 300 + 150) × 1.16
})
it("formatos con $ y dos puntos", () => {
  const r = parsearConceptosWa("Placa acero: 4 x $1,250.50\nArmado: $800\nentrega 5 dias habiles")!
  expect(r.precio).toBe(5802)
  expect(r.cotizacion.mas_iva).toBe(false)
})
it("no confunde una pregunta o un solo renglón", () => {
  expect(parsearConceptosWa("hola\n¿cuánto cuesta el plan de 300 por 30 días?")).toBeNull()
  expect(parsearConceptosWa("Corte 10 x 45")).toBeNull()
  expect(parsearConceptosWa("Corte 10 x 45\nDiseño 300")).toBeNull() // sin días
  expect(leerCotizacionWa("1500, 3 días")).toEqual({ precio: 1500, dias: 3, folio: null })
  expect(respuestaLibre("Corte 10 x 45\n3 días")).toBeNull()
})
it("la propuesta guarda la cotización y el resumen la muestra", () => {
  const c = parsearConceptosWa("Corte 10 x 45\nEnvío 100\n2 días")!
  const d = datosPropuesta(c, { garantia: "90 días", condiciones_pago: "Pago completo" }, {}, new Date("2027-01-04T12:00:00Z"), false)
  expect(d.incluye_envio).toBe("si")
  expect(JSON.parse(d.cotizacion!).conceptos.length).toBe(1)
  expect(conceptosTexto(d.cotizacion)).toContain("• Corte: 10 × $45 MXN")
  expect(conceptosTexto(d.cotizacion)).toContain("• Envío: $100 MXN")
  expect(datosPropuesta({ precio: 900, dias: 2 }, { garantia: "g", condiciones_pago: "p" }, {}).cotizacion).toBeNull()
})
