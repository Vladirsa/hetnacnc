// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/disenador/reparador.test.ts`
import { describe, test } from "node:test"
import { expect } from "./expect-nodo"
import { type Forma, areaPts, aplanar, circulo, linea, rectangulo } from "./geometria"
import { cruce, identificarProblemas, repararVectores, seleccionarVectores } from "./reparador"

const ids = (fs: Forma[]) => fs.map((f) => f.id)
const corbata = (): Forma => linea([[0, 0], [10, 10], [10, 0], [0, 10]], true) // dos triángulos: el 8 acostado

describe("seleccionar vectores", () => {
  const abierto = linea([[0, 0], [30, 0]], false)
  const cuadro = rectangulo(0, 0, 10, 10) // antihorario
  const grande = rectangulo(0, 0, 50, 50)
  const horario = { ...rectangulo(0, 0, 4, 4), nodos: [...rectangulo(0, 0, 4, 4).nodos].reverse() }
  const todos = [abierto, cuadro, grande, horario]
  test("abiertos y cerrados", () => {
    expect(seleccionarVectores(todos, { tipo: "abiertos" })).toEqual([abierto.id])
    expect(seleccionarVectores(todos, { tipo: "cerrados" })).toEqual(ids([cuadro, grande, horario]))
  })
  test("sentido horario y antihorario", () => {
    expect(seleccionarVectores(todos, { tipo: "horario" })).toEqual([horario.id])
    expect(seleccionarVectores(todos, { tipo: "antihorario" })).toEqual(ids([cuadro, grande]))
  })
  test("por área y por largo", () => {
    expect(seleccionarVectores(todos, { tipo: "cerradosMenoresQue", valor: 50 })).toEqual([horario.id])
    expect(seleccionarVectores(todos, { tipo: "cerradosMayoresQue", valor: 1000 })).toEqual([grande.id])
    expect(seleccionarVectores(todos, { tipo: "masCortosQue", valor: 20 })).toEqual([horario.id])
    expect(seleccionarVectores(todos, { tipo: "masLargosQue", valor: 100 })).toEqual([grande.id])
  })
  test("duplicados deja uno y marca el repetido", () => {
    const copia = { ...cuadro, id: "otro" }
    expect(seleccionarVectores([cuadro, copia], { tipo: "duplicados" })).toEqual(["otro"])
  })
})

describe("cruces", () => {
  test("sólo cuenta los cruces de verdad", () => {
    expect(cruce([0, 0], [10, 10], [0, 10], [10, 0])).toEqual([5, 5])
    expect(cruce([0, 0], [10, 0], [10, 0], [10, 10])).toBeNull() // se tocan en el extremo
    expect(cruce([0, 0], [10, 0], [0, 5], [10, 5])).toBeNull() // paralelas
  })
})

describe("identificar problemas", () => {
  test("puntos que se encima­n dentro de un vector", () => {
    const f = linea([[0, 0], [10, 0], [10.001, 0], [10, 10]], false)
    const r = identificarProblemas([f], { puntosCoincidentes: true, tolerancia: 0.01, cruces: false, tolCurva: 0.01 })
    expect(r.marcas.length).toBe(1)
    expect(r.marcas[0].tipo).toBe("coincidente")
  })
  test("un vector que se cruza a sí mismo y dos vectores que se cruzan", () => {
    const solo = identificarProblemas([corbata()], { puntosCoincidentes: false, tolerancia: 0.01, cruces: true, tolCurva: 0.01 })
    expect(solo.marcas.map((m) => m.p)).toEqual([[5, 5]])
    const dos = identificarProblemas([linea([[0, 0], [10, 10]], false), linea([[0, 10], [10, 0]], false)], { puntosCoincidentes: false, tolerancia: 0.01, cruces: true, tolCurva: 0.01 })
    expect(dos.marcas.length).toBe(1)
  })
  test("un cuadro limpio no tiene problemas", () => {
    const r = identificarProblemas([rectangulo(0, 0, 10, 10), circulo(50, 50, 5)], { puntosCoincidentes: true, tolerancia: 0.01, cruces: true, tolCurva: 0.01 })
    expect(r.marcas).toEqual([])
  })
})

describe("reparar", () => {
  test("junta puntos encimados y conserva el resto", () => {
    const f = linea([[0, 0], [10, 0], [10.001, 0], [10, 10]], false)
    const r = repararVectores([f], { tolerancia: 0.01, quitarBucles: false, tolCurva: 0.01 })
    expect(r.formas[0].nodos.length).toBe(3)
    expect(r.puntosQuitados).toBe(1)
    expect(repararVectores([rectangulo(0, 0, 5, 5)], { tolerancia: 0.01, quitarBucles: true, tolCurva: 0.01 }).tocadas).toBe(0)
  })
  test("cierre repetido: el último punto igual al primero se quita", () => {
    const f = linea([[0, 0], [10, 0], [10, 10], [0, 0]], true)
    const r = repararVectores([f], { tolerancia: 0.01, quitarBucles: false, tolCurva: 0.01 })
    expect(r.formas[0].nodos.length).toBe(3)
  })
  test("bucle en una ruta abierta: se corta en el cruce", () => {
    // sube, hace un lazo y sigue
    const f = linea([[0, 0], [10, 0], [10, 10], [5, 10], [5, -5], [20, -5]], false)
    const antes = identificarProblemas([f], { puntosCoincidentes: false, tolerancia: 0.01, cruces: true, tolCurva: 0.01 }).marcas.length
    expect(antes).toBeGreaterThan(0)
    const r = repararVectores([f], { tolerancia: 0.01, quitarBucles: true, tolCurva: 0.01 })
    expect(r.buclesQuitados).toBe(1)
    const despues = identificarProblemas(r.formas, { puntosCoincidentes: false, tolerancia: 0.01, cruces: true, tolCurva: 0.01 }).marcas.length
    expect(despues).toBe(0)
  })
  test("forma cerrada en moño: se queda con el lazo mayor y queda sin cruces", () => {
    const f = linea([[0, 0], [20, 20], [20, 0], [0, 20]], true)
    const r = repararVectores([f], { tolerancia: 0.01, quitarBucles: true, tolCurva: 0.01 })
    expect(r.buclesQuitados).toBeGreaterThanOrEqual(1)
    expect(identificarProblemas(r.formas, { puntosCoincidentes: false, tolerancia: 0.01, cruces: true, tolCurva: 0.01 }).marcas).toEqual([])
    expect(Math.abs(areaPts(aplanar(r.formas[0], 0.01)))).toBeGreaterThan(10)
  })
})
