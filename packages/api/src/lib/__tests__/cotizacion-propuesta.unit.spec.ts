// Fase 12: la cotización se arma en el formulario y HETNA calcula el total
import { cotizacionVigente, leerCotizacion, limpiarCotizacion, totalesCotizacion } from "../cotizacion-propuesta"
it("suma conceptos, envío e IVA", () => {
  const r = leerCotizacion({ conceptos: [{ descripcion: "Corte láser", cantidad: "10", precio_unitario: "45.5" }, { descripcion: "Diseño", precio_unitario: "300" }, { descripcion: "", precio_unitario: "" }], envio: "150", mas_iva: true })
  expect(r.error).toBeUndefined()
  expect(r.cotizacion!.conceptos.length).toBe(2)
  expect(r.totales).toEqual({ subtotal: 755, envio: 150, iva: 144.8, total: 1049.8 })
})
it("precios con IVA incluido no suman IVA", () => {
  expect(leerCotizacion({ conceptos: [{ descripcion: "Pieza", cantidad: 2, precio_unitario: "1,200" }] }).totales!.total).toBe(2400)
})
it("errores claros", () => {
  expect(leerCotizacion({ conceptos: [] }).error).toMatch(/al menos un concepto/)
  expect(leerCotizacion({ conceptos: [{ descripcion: "", precio_unitario: 5 }] }).error).toMatch(/concepto 1/)
  expect(leerCotizacion({ conceptos: [{ descripcion: "A", cantidad: 0, precio_unitario: 5 }] }).error).toMatch(/cantidad/)
  expect(leerCotizacion({ conceptos: [{ descripcion: "A", precio_unitario: -5 }] }).error).toMatch(/precio unitario/)
  expect(leerCotizacion({ conceptos: [{ descripcion: "A", precio_unitario: 0 }] }).error).toMatch(/mayor a \$0/)
  expect(leerCotizacion("basura").error).toBeDefined()
  expect(leerCotizacion(null)).toEqual({ cotizacion: null })
})
it("oculta contacto en la descripción", () => {
  const r = leerCotizacion({ conceptos: [{ descripcion: "Llama al 2461234567", precio_unitario: 10 }] }, (s) => s.replace(/\d{10}/g, "[oculto]"))
  expect(r.cotizacion!.conceptos[0].descripcion).toBe("Llama al [oculto]")
})
it("vigente sólo si cuadra con el precio", () => {
  const guardada = JSON.stringify({ conceptos: [{ descripcion: "Pieza", cantidad: 1, precio_unitario: 1000 }], envio: 0, mas_iva: true })
  expect(cotizacionVigente(guardada, 1160)!.total).toBe(1160)
  expect(cotizacionVigente(guardada, 900)).toBeNull()
  expect(limpiarCotizacion(guardada)!.mas_iva).toBe(true)
  expect(totalesCotizacion({ conceptos: [{ descripcion: "x", cantidad: 3, precio_unitario: 0.1 }], envio: 0, mas_iva: false }).total).toBe(0.3)
})

// El historial de versiones nota cuando cambian los conceptos
import { cambio, diferencias } from "../licitacion-versiones"
it("cambiar los conceptos crea una versión nueva", () => {
  const antes = { precio: 1000, cotizacion: { conceptos: [{ descripcion: "Pieza", cantidad: 1, precio_unitario: 1000 }], envio: 0, mas_iva: false } }
  const igual = { precio: 1000, cotizacion: JSON.stringify(antes.cotizacion) }
  const otra = { precio: 1000, cotizacion: { conceptos: [{ descripcion: "Pieza", cantidad: 2, precio_unitario: 500 }], envio: 0, mas_iva: false } }
  expect(cambio(antes, igual)).toBe(false)
  expect(cambio(antes, otra)).toBe(true)
  expect(diferencias(antes, otra).map((d) => d.campo)).toEqual(["Conceptos de la cotización"])
})

// Fase 14: todo se cobra en pesos, así que toda propuesta nueva se guarda en pesos
import { leerPropuestaFormal } from "../licitacion-propuesta"
it("la propuesta se guarda en pesos aunque pidan dólares", () => {
  expect(leerPropuestaFormal({ moneda: "USD" }, (s) => s).moneda).toBe("MXN")
  expect(leerPropuestaFormal({}, (s) => s).moneda).toBe("MXN")
})
