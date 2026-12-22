import { describe, expect, test } from "bun:test"
import { INICIO_DE_FABRICA, LLAVE_INICIO_CAM2D, guardarInicio, inicioValido, leerInicio, maquinaDeInicio } from "./inicio-cam2d"

const almacen = () => {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m }
}

describe("valores de inicio del corte 2D", () => {
  test("lo que se guarda es lo que se lee", () => {
    const a = almacen()
    const v = { maquinaId: "m-123", rampa: false, arcos: true, ordenOptimo: false }
    guardarInicio(a, v)
    expect(leerInicio(a)).toEqual(v)
  })
  test("sin nada guardado regresa null; un dato dañado no truena", () => {
    const a = almacen()
    expect(leerInicio(a)).toBeNull()
    a.m.set(LLAVE_INICIO_CAM2D, "{roto")
    expect(leerInicio(a)).toBeNull()
  })
  test("campos malos vuelven a fábrica; los arcos nunca se encienden solos", () => {
    expect(inicioValido({ maquinaId: "<script>", rampa: "sí", arcos: 1 })).toEqual(INICIO_DE_FABRICA)
    expect(INICIO_DE_FABRICA.arcos).toBe(false)
  })
  test("abre con la máquina recordada sólo si todavía existe", () => {
    const propias = [{ id: "mia-1" }, { id: "mia-2" }], fabrica = [{ id: "base-mach3" }, { id: "base-grbl" }]
    expect(maquinaDeInicio("mia-2", propias, fabrica)).toBe("mia-2")
    expect(maquinaDeInicio("base-grbl", propias, fabrica)).toBe("base-grbl")
    expect(maquinaDeInicio("borrada", propias, fabrica)).toBe("mia-1") // la primera de su cuenta
    expect(maquinaDeInicio("borrada", [], fabrica)).toBe("base-mach3")
    expect(maquinaDeInicio(undefined, propias, fabrica)).toBe("mia-1")
  })
})
