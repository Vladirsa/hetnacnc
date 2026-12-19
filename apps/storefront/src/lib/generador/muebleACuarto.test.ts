import { describe, expect, test } from "bun:test"
import { PLANTILLAS, estadoDe } from "@/lib/muebles/estudio"
import { modeloDe } from "./escenaMuebles"
import { MODELO_DE_PLANTILLA, itemDesdeMueble, tieneEquivalenteEnCuarto } from "./muebleACuarto"

describe("Un mueble → Cuarto completo", () => {
  test("cada equivalencia apunta a una plantilla y a un modelo que existen", () => {
    for (const [plantilla, modelo] of Object.entries(MODELO_DE_PLANTILLA)) {
      expect(PLANTILLAS.some((p) => p.id === plantilla)).toBe(true)
      expect(modeloDe(modelo)).toBeDefined()
    }
  })

  test("el ropero llega con sus medidas, repisas y material", () => {
    const e = { ...estadoDe("ropero"), ancho: 1100, alto: 2100, fondo: 550, material: "melamina-roble" }
    const it = itemDesdeMueble(e, "melamina-blanca")!
    expect(it.modelo).toBe("ropero-2p")
    expect([it.ancho, it.alto, it.fondo]).toEqual([1100, 2100, 550])
    expect(it.material).toBe("melamina-roble")
    expect(it.repisas).toBe(e.repisas)
  })

  test("si el material es el del proyecto no se repite en el mueble", () => {
    const e = estadoDe("ropero")
    expect(itemDesdeMueble(e, e.material)!.material).toBeUndefined()
  })

  test("la cómoda lleva sus cajones y lo que no tiene equivalente da null", () => {
    const c = itemDesdeMueble({ ...estadoDe("comoda"), frente: "cajones", cajones: 5 })!
    expect(c.cajones).toBe(5)
    expect(tieneEquivalenteEnCuarto("cama")).toBe(false)
    expect(itemDesdeMueble(estadoDe("cama"))).toBeNull()
    expect(itemDesdeMueble(estadoDe("cocina-recta"))).toBeNull()
  })

  test("el librero con puertas usa su modelo", () => {
    expect(itemDesdeMueble({ ...estadoDe("librero"), frente: "puertas" })!.modelo).toBe("librero-puertas")
    expect(itemDesdeMueble({ ...estadoDe("librero"), frente: "nada" })!.modelo).toBe("librero-abierto")
  })
})
