// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/generador/simulacion.test.ts`
import assert from "node:assert/strict"
import { describe, test } from "node:test"

import { circulo, dibujo, rect } from "./geo2d"
import { dibujoPorOperacion, MAQUINA_INICIO, operacionDe, profundidades, rasterizar, simular, velocidadesDe, type Velocidades } from "./simulacion"

const V: Velocidades = { corte: 10, grabado: 100, marcado: 50, viaje: 250, paso: 0.5, perforar: 0.3, kerf: 0.15 }

// placa de 200 × 120 con dos barrenos, un grabado de 100 × 20 y un marco marcado
const placa = () =>
  dibujo([
    rect(0, 0, 200, 120, 0, "corte"),
    circulo(20, 20, 3, "corte"),
    circulo(180, 20, 3, "corte"),
    rect(50, 50, 150, 70, 0, "grabado"),
    rect(5, 5, 195, 115, 0, "marcar"),
    rect(-10, -10, 210, 130, 0, "hoja"),
  ])

describe("simulación del corte", () => {
  test("clasifica capas sin importar mayúsculas", () => {
    assert.equal(operacionDe({ pts: [], cerrado: true, capa: "CORTE" }), "corte")
    assert.equal(operacionDe({ pts: [], cerrado: true, capa: "GRABADO" }), "grabado")
    assert.equal(operacionDe({ pts: [], cerrado: false, capa: "grabado" }), "marcado")
    assert.equal(operacionDe({ pts: [], cerrado: false, capa: "doblez" }), "marcado")
    assert.equal(operacionDe({ pts: [], cerrado: true, capa: "hoja" }), null)
  })

  test("los huecos van antes que el contorno que los encierra", () => {
    const cortes = [rect(0, 0, 200, 120), circulo(20, 20, 3), rect(60, 30, 140, 90), circulo(100, 60, 5)]
    assert.deepEqual(profundidades(cortes), [0, 1, 1, 2])
    const s = simular(dibujo(cortes), V)
    const prof = s.trabajos.flatMap((j) => (j.tipo === "trazo" ? [j.prof] : []))
    assert.deepEqual(prof, [2, 1, 1, 0])
  })

  test("orden: marcado, grabado, corte; la hoja no se maquina", () => {
    const s = simular(placa(), V)
    const ops = s.trabajos.flatMap((j) => (j.tipo === "viaje" ? [] : [j.op]))
    assert.deepEqual(ops, ["marcado", "grabado", "corte", "corte", "corte"])
    assert.equal(s.encendidos, 4)
    // el contorno de 200 × 120 es lo último que se corta
    const ultimo = s.trabajos.filter((j) => j.tipo === "trazo").pop()
    assert.ok(ultimo && ultimo.tipo === "trazo" && Math.abs(ultimo.largo - 640) < 0.01)
  })

  test("tiempos y largos", () => {
    const s = simular(placa(), V)
    assert.ok(Math.abs(s.largoMarcado - 2 * (190 + 110)) < 0.01)
    // corte: 640 del contorno + dos círculos de radio 3
    assert.ok(Math.abs(s.largoCorte - (640 + 2 * 2 * Math.PI * 3)) < 0.5)
    assert.ok(Math.abs(s.porCapa.corte - (s.largoCorte / 10 + 3 * 0.3)) < 0.01)
    // grabado de 20 mm de alto con paso de 0.5 → 40 líneas
    assert.equal(s.cuantos.grabado, 40)
    assert.ok(Math.abs(s.areaGrabada - 100 * 20) < 1)
    const suma = s.porCapa.marcado + s.porCapa.grabado + s.porCapa.corte
    assert.ok(s.total > suma) // más los movimientos sin cortar
    assert.ok(Math.abs(s.total - (suma + s.viaje / V.viaje)) < 0.01)
  })

  test("apagar una capa la quita del tiempo", () => {
    const s = simular(placa(), V, new Set(["corte"]))
    assert.equal(s.porCapa.marcado, 0)
    assert.equal(s.porCapa.grabado, 0)
    assert.ok(s.porCapa.corte > 0)
  })

  test("raster par-impar: el hueco de una letra no se graba", () => {
    const r = rasterizar([rect(0, 0, 10, 10, 0, "grabado"), rect(3, 3, 7, 7, 0, "grabado")], 1)
    const conHueco = r.lineas.find((l) => l.y > 3 && l.y < 7)
    assert.equal(conHueco?.segs.length, 2)
    assert.ok(Math.abs(r.quemado - (100 - 16)) < 0.01)
  })

  test("archivo por operación: capas y orden", () => {
    const d = dibujoPorOperacion(placa(), V)
    assert.deepEqual(
      d.trazos.map((t) => t.capa),
      ["MARCADO", "GRABADO", "CORTE", "CORTE", "CORTE"],
    )
    assert.ok(d.trazos.every((t) => t.cerrado))
  })

  test("velocidades de referencia de la Calculadora CNC", () => {
    const v = velocidadesDe(MAQUINA_INICIO)
    // MDF 3 mm: 20 mm/s con 100 W; tubo de 80 W rinde 75 W reales
    assert.equal(v.corte, 15)
    assert.equal(v.kerf, 0.15)
    assert.ok(Math.abs(v.paso - 25.4 / 300) < 0.001)
  })
})
