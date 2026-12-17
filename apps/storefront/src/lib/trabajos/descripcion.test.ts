import { describe, expect, it } from "bun:test"

import { partirDescripcion } from "./descripcion"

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

  it("vacío no truena", () => {
    expect(partirDescripcion(undefined).idea).toBe("")
  })
})
