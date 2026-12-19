import { describe, expect, test } from "bun:test"
import { leerProyecto, publicarProyecto } from "./proyecto-cam"

describe("proyecto compartido del CAM", () => {
  test("guarda material y espesor válidos", () => {
    publicarProyecto({ espesor: 12, material: "acrilico" })
    expect(leerProyecto()).toEqual({ espesor: 12, material: "acrilico" })
  })
  test("ignora espesores absurdos", () => {
    publicarProyecto({ espesor: -3 })
    publicarProyecto({ espesor: 9999 })
    publicarProyecto({ espesor: NaN })
    expect(leerProyecto().espesor).toBe(12)
  })
  test("redondea a centésimas", () => {
    publicarProyecto({ espesor: 18.456 })
    expect(leerProyecto().espesor).toBe(18.46)
  })
})

describe("proyecto compartido: medidas del área de trabajo", () => {
  test("guarda ancho, alto, unidades y tipo de trabajo, y descarta lo inválido", () => {
    publicarProyecto({ ancho: 1220, alto: 2440, unidades: "in", tipoTrabajo: "doble_cara" })
    publicarProyecto({ ancho: -5, alto: 99999 })
    const p = leerProyecto()
    expect([p.ancho, p.alto, p.unidades, p.tipoTrabajo]).toEqual([1220, 2440, "in", "doble_cara"])
  })
})
