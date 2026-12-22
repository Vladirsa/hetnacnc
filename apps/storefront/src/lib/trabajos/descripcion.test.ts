import { describe, expect, it } from "bun:test"

import { fichaCliente, ideaPublica, partirDescripcion } from "./descripcion"

const HET11 = `Requiero de un diseño para un soporte de conectores para pared de fuego automotriz similar al de la imagen
Qué es: Pieza de metal.
Cómo: Recortado (2D).
Material: Aluminio 3 mm.
Medidas: 15 × 8 cm.
Cantidad: 1 pieza.
Máquina: Láser de fibra.
Material a usar: Caben 217 por hoja de 1.22 × 2.44 m (dejando 1 cm de orilla y 6 mm entre piezas para la herramienta) · tu pedido usa 1 hoja (0.4% aprovechado, quedan 216 lugares libres en la última).
(Datos del asistente de HETNA: el cliente no es técnico; confirma material y medidas con él.)
Parámetros de arranque (Calculadora CNC HETNA, Láser de fibra (fuente de 1.5 kW)): velocidad de corte 2.5 m/min, perforación ≈ 0.5 s. Ábrelos y ajústalos a tu máquina: [liga oculta]`

describe("partirDescripcion", () => {
  it("separa la idea, la ficha y las notas del asistente", () => {
    const p = partirDescripcion(HET11)
    expect(p.idea).toBe("Requiero de un diseño para un soporte de conectores para pared de fuego automotriz similar al de la imagen")
    expect(p.ficha.map((f) => f.etiqueta)).toEqual(["Qué es", "Cómo", "Material", "Medidas", "Cantidad", "Máquina"])
    expect(p.ficha.find((f) => f.etiqueta === "Medidas")?.valor).toBe("15 × 8 cm")
    expect(p.hojas).toStartWith("Caben 217 por hoja")
    expect(p.clienteNoTecnico).toBe(true)
    expect(p.parametros).toEqual({ maquina: "Láser de fibra (fuente de 1.5 kW)", valores: "velocidad de corte 2.5 m/min, perforación ≈ 0.5 s" })
  })

  it("un texto escrito a mano queda completo como idea", () => {
    const p = partirDescripcion("Necesito 20 letreros de MDF.\nNota: urgente para el viernes")
    expect(p.idea).toBe("Necesito 20 letreros de MDF.\nNota: urgente para el viernes")
    expect(p.ficha).toEqual([])
    expect(p.parametros).toBeNull()
  })

  it("lo que el cliente escribió como «Material: …» se queda en su texto y no se mezcla con la ficha", () => {
    const p = partirDescripcion(`Divisores rectangulares para tubs de reptiles (racks).
Medida exacta: 73 × 13.2 cm (730 × 132 mm).
Material: acrílico negro de 6 mm (o PVC rígido / policarbonato si es más barato, NO MDF).
Cantidad: 10 piezas.
Puedo mandar archivo DXF si lo necesitan.
Qué es: Celosía o panel decorativo.
Cómo: Recortado (2D).
Dónde va: Adentro.
Material: Acrílico 6 mm.
Medidas: 40 × 60 cm aprox.
Cantidad: 10 piezas.
Máquina: Láser CO₂.
(Datos del asistente de HETNA: el cliente no es técnico; confirma material y medidas con él.)
Archivo divisor.dxf: medidas 730 × 132 mm, corte total 1.72 m.`)
    expect(p.idea.split("\n")).toHaveLength(5)
    expect(p.idea).toContain("NO MDF")
    expect(p.ficha.map((f) => f.etiqueta)).toEqual(["Qué es", "Cómo", "Dónde va", "Material", "Medidas", "Cantidad", "Máquina"])
    expect(p.archivos).toEqual([{ etiqueta: "divisor.dxf", valor: "medidas 730 × 132 mm, corte total 1.72 m" }])
  })

  it("vacío no truena", () => {
    expect(partirDescripcion(undefined).idea).toBe("")
  })

  it("la ficha del cliente no repite datos ni enseña las notas para el taller", () => {
    const { idea, ficha } = fichaCliente(HET11, [
      { etiqueta: "Servicio", valor: "Corte láser" },
      { etiqueta: "Material", valor: "Aluminio 3 mm" },
      { etiqueta: "Fecha requerida", valor: "Este mes" },
      { etiqueta: "Presupuesto", valor: "" },
    ])
    expect(ficha.map((f) => f.etiqueta)).toEqual(["Qué es", "Cómo", "Material", "Medidas", "Cantidad", "Máquina", "Fecha requerida"])
    expect(idea + JSON.stringify(ficha)).not.toMatch(/no es técnico|Parámetros|Caben 217/)
    expect(fichaCliente("Qué es: Letrero.\nMedidas: 40 × 60 cm aprox. (confirmar con un dibujo con medidas antes de fabricar).", []).ficha[1]).toEqual({
      etiqueta: "Medidas", valor: "40 × 60 cm aprox.", nota: "confirmar con un dibujo con medidas antes de fabricar",
    })
  })

  it("sin cuenta no se ven las medidas ni la cantidad que escribió el cliente", () => {
    expect(ideaPublica("Divisores para racks.\nMedida exacta: 73 × 13.2 cm.\nCantidad: 10 piezas.\nSin grabado.")).toBe("Divisores para racks.\nSin grabado.")
  })
})
