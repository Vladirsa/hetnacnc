import { describe, expect, test } from "bun:test"
import { CAPA_ROTULO, esAnotacion, largoRotulo, rotulo, textoRotulo } from "./rotulo"
import { operacionDe } from "./simulacion"

describe("rótulo de material", () => {
  test("mayúsculas, sin acentos, con Ñ y sin caracteres que no tiene la letra", () => {
    expect(textoRotulo("Melamina café 18 mm")).toBe("MELAMINA CAFE 18 MM")
    expect(textoRotulo("Diseño  Ñandú")).toBe("DISEÑO ÑANDU")
    expect(textoRotulo("MDF 15 mm · Hoja 1 de 3")).toBe("MDF 15 MM · HOJA 1 DE 3")
    expect(textoRotulo("¡hola! @#")).toBe("HOLA")
  })
  test("el largo crece con el texto y el alto", () => {
    expect(largoRotulo("", 10)).toBe(0)
    expect(largoRotulo("A", 6)).toBe(4)
    expect(largoRotulo("AB", 6)).toBe(10)
    expect(largoRotulo("AB", 12)).toBe(20)
  })
  test("trazos abiertos en su capa, dentro de su caja", () => {
    const tr = rotulo("MDF 15", 12)
    expect(tr.length).toBeGreaterThan(0)
    for (const t of tr) {
      expect(t.capa).toBe(CAPA_ROTULO)
      expect(t.cerrado).toBe(false)
      for (const [x, y] of t.pts) {
        expect(x).toBeGreaterThanOrEqual(0)
        expect(x).toBeLessThanOrEqual(largoRotulo("MDF 15", 12) + 1e-9)
        expect(y).toBeGreaterThanOrEqual(0)
        expect(y).toBeLessThanOrEqual(12 + 1e-9)
      }
    }
  })
  test("es anotación: no se maquina", () => {
    expect(esAnotacion(CAPA_ROTULO)).toBe(true)
    expect(esAnotacion("corte")).toBe(false)
    expect(operacionDe({ pts: [[0, 0], [1, 1]], cerrado: false, capa: CAPA_ROTULO })).toBeNull()
  })
})
