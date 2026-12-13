import {
  anticipoElegido,
  calcular,
  cambios,
  ErrorAjuste,
  seleccionPorDefecto,
  validarFactura,
  validarOpciones,
  validarSeleccion,
} from "../cotizacion-ajustable-motor"

const items = new Set(["a1", "a2", "fijo"])
const crudo = {
  lineas: [
    {
      item_id: "a1",
      nombre: "Letrero",
      materiales: [{ nombre: "MDF 6 mm", precio: 120 }, { nombre: "Acrílico 3 mm", precio: 180 }],
      tamanos: [{ nombre: "40 × 30 cm", factor: 0.6 }, { nombre: "60 × 40 cm", factor: 1 }],
      trabajos: [{ nombre: "Grabado", precio: 30 }, { nombre: "Tallado", precio: 55 }],
      cantidad: { min: 1, max: 500 },
      escalones: [{ desde: 100, factor: 0.75 }, { desde: 50, factor: 0.85 }],
      defecto: { material: 0, tamano: 1, trabajos: [0], cantidad: 20 },
    },
  ],
  extras: [{ id: "menu", nombre: "Menú de mesa", precio: 210, max: 50 }],
  anticipo_min_pct: 50,
}
const base = { fijas: 100, descuento_pct: 0, descuento_fijo: 0, iva_pct: 16, envio: 0, iva_con_envio: false }

describe("cotización ajustable · motor", () => {
  const op = validarOpciones(crudo, items)

  it("calcula con las tarifas del taller: material × tamaño × volumen + trabajos", () => {
    const def = calcular(op, seleccionPorDefecto(op), base)
    // 120 × 1 + 30 = 150 c/u × 20 = 3000 + 100 fijas
    expect(def.partidas[0]).toMatchObject({ precio: 150, subtotal: 3000, descripcion: "MDF 6 mm · 60 × 40 cm · Grabado" })
    expect(def.subtotal).toBe(3100)
    expect(def.total).toBe(3596)

    const sel = validarSeleccion(op, { lineas: { a1: { material: 1, tamano: 0, trabajos: [1, 0], cantidad: 100 } }, extras: { menu: 2 } })
    const r = calcular(op, sel, base)
    // 180 × 0.6 × 0.75 = 81 + 30 + 55 = 166 × 100 = 16600; menú 420
    expect(r.partidas[0].precio).toBe(166)
    expect(r.partidas[1]).toMatchObject({ extra_id: "menu", subtotal: 420 })
    expect(r.subtotal).toBe(17120)
  })

  it("rechaza lo que el taller no permite", () => {
    const mal = (s: unknown) => expect(() => validarSeleccion(op, s)).toThrow(ErrorAjuste)
    mal({ lineas: { a1: { material: 5, tamano: 0, trabajos: [], cantidad: 10 } } })
    mal({ lineas: { a1: { material: 0, tamano: 0, trabajos: [0, 0], cantidad: 10 } } })
    mal({ lineas: { a1: { material: 0, tamano: 0, trabajos: [], cantidad: 501 } } })
    mal({ lineas: { a1: { material: 0, tamano: 0, trabajos: [], cantidad: 1.5 } } })
    mal({ extras: { otro: 1 } })
    mal({ extras: { menu: 51 } })
    expect(() => validarOpciones({ ...crudo, lineas: [{ ...crudo.lineas[0], item_id: "ajeno" }] }, items)).toThrow(/no es una partida/)
  })

  it("anticipo entre el mínimo y el total, IVA con envío y factura válida", () => {
    expect(anticipoElegido(1000, 50, undefined)).toEqual({ monto: 500, minimo: 500 })
    expect(anticipoElegido(1000, 50, 2000).monto).toBe(1000)
    expect(() => anticipoElegido(1000, 50, 400)).toThrow(/mínimo/)
    const conEnvio = calcular(op, seleccionPorDefecto(op), { ...base, fijas: 0, envio: 100, iva_con_envio: true })
    expect(conEnvio.iva).toBe(496)
    expect(validarFactura({ quiere: false })).toBeNull()
    expect(validarFactura({ quiere: true, rfc: "xaxx010101000", razon_social: "Mi Empresa", cp: "64000", regimen: "601", uso: "G03" })).toMatchObject({ rfc: "XAXX010101000", razon_social: "MI EMPRESA" })
    expect(() => validarFactura({ quiere: true, rfc: "ABC", razon_social: "x", cp: "64000", regimen: "601", uso: "G03" })).toThrow(/RFC/)
  })

  it("lista los cambios para el aviso al taller", () => {
    const sel = validarSeleccion(op, { lineas: { a1: { material: 1, tamano: 1, trabajos: [1], cantidad: 20 } }, extras: { menu: 3 } })
    expect(cambios(op, seleccionPorDefecto(op), sel)).toEqual([
      "Letrero: material MDF 6 mm → Acrílico 3 mm",
      "Letrero: quitó grabado",
      "Letrero: agregó tallado",
      "Menú de mesa: agregó 3",
    ])
  })
})
