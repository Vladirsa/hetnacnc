// Fase 13: PDF de la cotización hecho por HETNA
import { cotizacionVigente } from "../cotizacion-propuesta"
import { generarPdfCotizacion, nombrePdfCotizacion } from "../pdf-cotizacion"

const base = {
  folio: "HET-00014", fecha: new Date("2027-01-01T15:00:00Z"), version: 1, taller: "Taller Ejemplo", verificado: false, moneda: "MXN",
  incluye_envio: false, dias: 5, fecha_entrega: "2027-01-08", vence: null, anticipo_pct: null,
  materiales: "MDF 6 mm", operaciones: "", condiciones_pago: "Pago completo", garantia: "30 días", observaciones: "Tolerancia ±0.2 mm → radio 1 mm 🙂", condiciones: "",
}

it("nombre del archivo sin acentos ni símbolos", () => {
  expect(nombrePdfCotizacion("HET-00014", "Taller Láser & Router", 2)).toBe("Cotizacion_HET-00014_Taller-Laser-Router_v2.pdf")
  expect(nombrePdfCotizacion("HET-00014", "🙂", 1)).toBe("Cotizacion_HET-00014_taller.pdf")
})

it("genera el PDF con conceptos y también sin ellos", async () => {
  const c = cotizacionVigente({ conceptos: [{ descripcion: "Corte láser “Ñandú” ".repeat(12), cantidad: 12, precio_unitario: 85 }], envio: 180, mas_iva: true }, 1392)
  expect(c?.total).toBe(1392)
  const conConceptos = await generarPdfCotizacion({ ...base, precio: 1392, cotizacion: c })
  const soloPrecio = await generarPdfCotizacion({ ...base, precio: 3500, cotizacion: null, condiciones: "x".repeat(400) })
  for (const b of [conConceptos, soloPrecio]) expect(Buffer.from(b.slice(0, 5)).toString()).toBe("%PDF-")
})
