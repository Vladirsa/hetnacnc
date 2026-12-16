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

describe("cotización ajustable · grupos, IVA opcional y nota (dic 2026)", () => {
  const conGrupos = {
    lineas: [
      {
        item_id: "a1",
        nombre: "Repisa",
        materiales: [{ nombre: "Pino", precio: 350 }, { nombre: "Cedro", precio: 500 }, { nombre: "MDF", precio: 200 }],
        tamanos: [],
        trabajos: [{ nombre: "Grabado", precio: 40 }],
        grupos: [
          { nombre: "Grosor", opciones: [{ nombre: "9 mm", extra: -20 }, { nombre: "18 mm", extra: 60 }], materiales: [2] },
          { nombre: "Acabado", opciones: [{ nombre: "Sin acabado", extra: 0 }, { nombre: "Barniz", extra: 80 }], materiales: [] },
        ],
        cantidad: { min: 1, max: 100 },
        escalones: [],
        defecto: { material: 0, tamano: 0, trabajos: [], cantidad: 3, grupos: [0, 0] },
      },
    ],
    extras: [],
    anticipo_min_pct: 50,
    iva_opcional: true,
  }
  const op = { ...validarOpciones(conGrupos, items), iva_pct: 16 }

  it("el grosor sólo cuenta con el material al que aplica; el acabado con todos", () => {
    const pino = calcular(op, validarSeleccion(op, { lineas: { a1: { material: 0, tamano: 0, trabajos: [], cantidad: 3, grupos: [1, 1] } } }), base)
    // Pino 350 + barniz 80 (el 18 mm no aplica a pino)
    expect(pino.partidas[0]).toMatchObject({ precio: 430, descripcion: "Pino · Barniz" })
    const mdf = calcular(op, validarSeleccion(op, { lineas: { a1: { material: 2, tamano: 0, trabajos: [0], cantidad: 3, grupos: [1, 0] } } }), base)
    // MDF 200 + 18 mm 60 + sin acabado 0 + grabado 40
    expect(mdf.partidas[0]).toMatchObject({ precio: 300, descripcion: "MDF · 18 mm · Sin acabado · Grabado" })
  })

  it("sin factura: IVA 0; con factura: el IVA original aunque la cotización ya esté en 0", () => {
    const sel = validarSeleccion(op, { sin_iva: true })
    expect(calcular(op, sel, base)).toMatchObject({ iva: 0, iva_pct: 0 })
    expect(calcular(op, validarSeleccion(op, {}), { ...base, iva_pct: 0 }).iva_pct).toBe(16)
    const sinOpcion = validarOpciones({ ...conGrupos, iva_opcional: false }, items)
    expect(() => validarSeleccion(sinOpcion, { sin_iva: true })).toThrow(ErrorAjuste)
  })

  it("guarda la nota limpia y la reporta junto con los cambios", () => {
    const sel = validarSeleccion(op, { nota: "  Lo necesito\n  para el viernes  ", lineas: { a1: { material: 2, tamano: 0, trabajos: [], cantidad: 3, grupos: [1, 0] } } })
    expect(sel.nota).toBe("Lo necesito para el viernes")
    expect(cambios(op, seleccionPorDefecto(op), sel)).toEqual(["Repisa: material Pino → MDF", "Repisa: grosor 18 mm"])
  })

  it("rechaza opciones de grupo fuera de rango y grupos que apuntan a materiales que no existen", () => {
    expect(() => validarSeleccion(op, { lineas: { a1: { material: 0, tamano: 0, trabajos: [], cantidad: 3, grupos: [5, 0] } } })).toThrow(ErrorAjuste)
    const malo = JSON.parse(JSON.stringify(conGrupos))
    malo.lineas[0].grupos[0].materiales = [9]
    expect(() => validarOpciones(malo, items)).toThrow(ErrorAjuste)
  })

  it("las opciones viejas (sin grupos) siguen funcionando igual", () => {
    const viejo = validarOpciones(crudo, items)
    expect(calcular(viejo, seleccionPorDefecto(viejo), base).total).toBe(3596)
  })
})
