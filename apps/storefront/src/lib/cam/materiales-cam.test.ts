import { describe, expect, test } from "bun:test"

import { MATERIALES_FABRICA, avisosDeMaterial, copiaDeFabrica, esMaterialPropio, filaParaDiametro, idPropio, paraElMotor, resumenMaterial } from "./materiales-cam"

describe("materiales-cam", () => {
  test("los de fábrica coinciden con el archivo del motor", async () => {
    const motor = JSON.parse(await Bun.file("../../infra/cam/materiales.json").text())
    for (const m of motor.materiales) {
      const mio = MATERIALES_FABRICA.find((x) => x.id === m.clave)
      expect(mio).toBeDefined()
      for (const [d, r] of Object.entries(m.por_diametro) as [string, any][]) {
        const fila = mio!.tabla.find((x) => x.diametro === Number(d))
        expect(fila).toEqual({ diametro: Number(d), avance: r.avance, penetracion: r.penetracion, pasada: r.profundidad_pasada, rpm: r.rpm })
      }
    }
    expect(MATERIALES_FABRICA.length).toBe(motor.materiales.length)
  })

  test("la copia de fábrica no comparte filas con el original", () => {
    const c = copiaDeFabrica("mdf")!
    c.tabla[0].avance = 1
    expect(MATERIALES_FABRICA[0].tabla[0].avance).toBe(1800)
    expect(c.id).toBe("")
    expect(copiaDeFabrica("no_existe")).toBeUndefined()
  })

  test("elige el diámetro igual o el menor más cercano", () => {
    const m = MATERIALES_FABRICA[0]
    expect(filaParaDiametro(m, 6)?.diametro).toBe(6)
    expect(filaParaDiametro(m, 7)?.diametro).toBe(6)
    expect(filaParaDiametro(m, 2)?.diametro).toBe(3)
    // más delgada que todas las de la tabla: avance, bajada y pasada en proporción
    const [f1, f3] = [filaParaDiametro(m, 1)!, filaParaDiametro(m, 3)!]
    expect([f1.avance, f1.pasada]).toEqual([Math.round(f3.avance / 3), Math.round((f3.pasada / 3) * 100) / 100])
    expect(filaParaDiametro({ ...m, tabla: [] }, 6)).toBeUndefined()
  })

  test("lo que se manda al motor usa los nombres del motor", () => {
    const e = paraElMotor(MATERIALES_FABRICA[0])
    expect(e.por_diametro["6"]).toEqual({ avance: 2400, penetracion: 800, profundidad_pasada: 4, rpm: 16000 })
  })

  test("avisos de una tabla dudosa", () => {
    const m = { ...MATERIALES_FABRICA[0], nombre: "", tabla: [{ diametro: 3, avance: 100, penetracion: 500, pasada: 10, rpm: 1000 }, { diametro: 3, avance: 100, penetracion: 50, pasada: 1, rpm: 1000 }] }
    const a = avisosDeMaterial(m).join(" | ")
    expect(a).toContain("nombre")
    expect(a).toContain("repetido")
    expect(a).toContain("más rápida")
    expect(a).toContain("2 veces")
    expect(avisosDeMaterial({ ...MATERIALES_FABRICA[0], tabla: [] }).join()).toContain("al menos una fila")
  })

  test("prefijo y resumen", () => {
    expect(esMaterialPropio("propio:abc")).toBe(true)
    expect(esMaterialPropio("mdf")).toBe(false)
    expect(idPropio("propio:abc")).toBe("abc")
    expect(resumenMaterial(MATERIALES_FABRICA[0])).toBe("MDF · 3 fresas (Ø3, Ø6, Ø8)")
  })
})
