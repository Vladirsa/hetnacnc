import { describe, expect, test } from "bun:test"
import { marcasBisagras, nBisagras, posicionesBisagras } from "./bisagras"
import { armarEscena, escenaInicio, ESCENA_INICIO } from "./escenaMuebles"

describe("bisagras en el dibujo", () => {
  test("cantidad y posiciones: primera y última a 100 mm de las puntas", () => {
    expect([700, 900, 901, 1600, 2000, 2400].map(nBisagras)).toEqual([2, 2, 3, 3, 4, 5])
    expect(posicionesBisagras(700)).toEqual([100, 600])
    expect(posicionesBisagras(1300)).toEqual([100, 650, 1200])
  })
  test("del lado donde cuelga la puerta, a 21.5 mm de la orilla", () => {
    const izq = marcasBisagras({ x0: 1, x1: 399, z0: 100, z1: 800, bisagra: "izq" })
    expect(izq.map((b) => b.x)).toEqual([22.5, 22.5])
    expect(izq.map((b) => b.z)).toEqual([200, 700])
    expect(marcasBisagras({ x0: 1, x1: 399, z0: 100, z1: 800, bisagra: "der" })[0].x).toBe(377.5)
    const arriba = marcasBisagras({ x0: 0, x1: 700, z0: 0, z1: 400, bisagra: "arriba" })
    expect(arriba.map((b) => b.x)).toEqual([100, 600])
    expect(arriba[0].z).toBe(378.5)
  })
  test("la escena trae las puertas de cada mueble con su lado", () => {
    const items = escenaInicio()
    const e = armarEscena(items, ESCENA_INICIO)
    const dosPuertas = items.find((i) => i.modelo === "bajo-2p")!
    expect(e.puertas[dosPuertas.id].map((p) => p.bisagra)).toEqual(["izq", "der"])
    const cajonera = items.find((i) => i.modelo === "cajonera-3")!
    expect(e.puertas[cajonera.id]).toEqual([])
    // una puerta quitada a mano ya no se marca
    const sinPuerta = armarEscena(items.map((i) => (i.id === dosPuertas.id ? { ...i, piezas: { "Puerta izquierda": { quitar: true } } } : i)), ESCENA_INICIO)
    expect(sinPuerta.puertas[dosPuertas.id].map((p) => p.bisagra)).toEqual(["der"])
    for (const id of Object.keys(e.puertas)) for (const p of e.puertas[id]) expect(p.x1).toBeGreaterThan(p.x0)
  })
})
