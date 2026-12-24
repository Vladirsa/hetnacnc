import { expect, test } from "bun:test"

import { capasSinOperacion, configMecanizado, operacionesDeCapas, rutasDeTrayectoria } from "./mecanizado"

test("una operación por capa de fabricación, con el corte al final", () => {
  const ops = operacionesDeCapas(["corte", "barrenos", "cajeado", "grabado"], 18)
  expect(ops.map((o) => o.tipo)).toEqual(["barrenado", "grabado_v", "cajeado", "corte"])
  expect(ops.map((o) => o.capa)).toEqual(["barrenos", "grabado", "cajeado", "corte"])
})

test("valores de fábrica iguales a los del CAM 2D", () => {
  const [b, g, c, k] = operacionesDeCapas(["corte", "barrenos", "cajeado", "grabado"], 18)
  expect(b).toEqual({ tipo: "barrenado", capa: "barrenos", diametro: 6, profundidad: 18 })
  expect(g).toEqual({ tipo: "grabado_v", capa: "grabado", diametro: 12, angulo: 90, profundidad: 4 })
  expect(c).toEqual({ tipo: "cajeado", capa: "cajeado", diametro: 6, profundidad: 3 })
  expect(k).toEqual({ tipo: "corte", capa: "corte", diametro: 6, profundidad: 18, pestanas: 4, con_pestanas: true })
})

test("en material delgado no baja más que el espesor", () => {
  const [g, c] = operacionesDeCapas(["cajeado", "grabado"], 2)
  expect(g.profundidad).toBe(2)
  expect(c.profundidad).toBe(2)
})

test("sólo las capas presentes; las desconocidas se avisan", () => {
  expect(operacionesDeCapas(["corte"], 12).length).toBe(1)
  expect(operacionesDeCapas(["dibujo", "0"], 12)).toEqual([])
  expect(capasSinOperacion(["corte", "dibujo", "dibujo", "0"])).toEqual(["dibujo", "0"])
})

test("la configuración lleva máquina de fábrica y el cero Z del proyecto", () => {
  const c = configMecanizado(["corte"], 18, "cama")
  expect(c.cero_z).toBe("cama")
  expect(c.maquina).toEqual({ tipo: "router", post: "mach3", seguridad: 5 })
  expect(c.operaciones.length).toBe(1)
})

test("rutas SVG separadas para corte y aire", () => {
  const r = rutasDeTrayectoria([{ corte: false, pts: [[0, 0], [10, 0]] }, { corte: true, pts: [[10, 0], [10, 5.123], [0, 5.123]] }, { corte: true, pts: [[1, 1]] }])
  expect(r.aire).toBe("M0 0L10 0")
  expect(r.corte).toBe("M10 0L10 5.12L0 5.12")
})
