import { describe, expect, test } from "bun:test"
import { CAMPOS_AJUSTE } from "../lib/calculadora/comun"
import { EN, REGLAS } from "./diccionario"
import { traducirTexto } from "./traducir"

describe("ajustes en inglés", () => {
  test("campos y bloque del apartado", () => {
    const t = ["Ajustes con tus datos", "Ajuste del tiempo", "los tiempos ya traen tu ajuste", "la velocidad ya trae tu ajuste"]
    for (const c of CAMPOS_AJUSTE) t.push(c.etiqueta, c.ayuda ?? "", c.explica ?? "", c.seccion ?? "")
    const sin = t.filter((x) => x && traducirTexto(x, EN, REGLAS) === null)
    expect(sin).toEqual([])
  })
})
