import { describe, expect, test } from "bun:test"

import { MAT_TORNO, OPERACIONES, TORNO, TORNOS, calcTorno } from "../lib/calculadora/torno"
import { PROCESOS } from "../lib/calculadora"
import { EN, REGLAS } from "./diccionario"
import { traducirTexto } from "./traducir"

// Un texto cuenta como traducido si el diccionario lo traduce o si es sólo números y unidades.
const soloNumeros = /^[\d.,\s·×÷≈%+–—-]*(rpm|m\/min|mm|mm\/min|mm\/rev|kW|min|s|h|µm)?([\d.,\s·×÷≈%+–—-]|rpm|m\/min|mm|kW|min|s|h|µm)*$/
const faltantes = (textos: Iterable<string>) => {
  const sin = new Set<string>()
  for (const t of textos) if (t && !soloNumeros.test(t.trim()) && traducirTexto(t, EN, REGLAS) === null && EN[t.trim()] !== t.trim()) sin.add(t)
  return [...sin]
}

describe("torno en inglés", () => {
  test("campos, opciones, tornos, materiales y operaciones", () => {
    const t: string[] = [TORNO.resumen]
    for (const c of TORNO.campos) {
      t.push(c.etiqueta, c.ayuda ?? "", c.explica ?? "")
      for (const o of c.opciones ?? []) t.push(o.t, o.grupo ?? "")
    }
    for (const x of Object.values(TORNOS)) t.push(x.nombre, x.nota)
    for (const x of Object.values(OPERACIONES)) t.push(x.nombre)
    for (const x of Object.values(MAT_TORNO)) t.push(x.nombre, x.grupo, x.inserto, x.nota)
    for (const p of PROCESOS.filter((p) => p.id === "torno")) t.push(p.nombre, p.corto, p.texto, p.presetEtiqueta)
    expect(faltantes(t)).toEqual([])
  })
  test("todo lo que escribe el resultado, en todos los casos", () => {
    const t: string[] = []
    for (const maquina of Object.keys(TORNOS))
      for (const material of Object.keys(MAT_TORNO))
        for (const operacion of Object.keys(OPERACIONES))
          for (const herramienta of ["carburo", "hss"])
            for (const apoyo of ["ninguno", "contrapunto"])
              for (const [diametro, final, longitud] of [[30, 20, 100], [12, 10, 140], [200, 190, 60], [20, 28, 90]]) {
                const R = calcTorno({ maquina, material, operacion, herramienta, apoyo, acabado: "si", diametro, diametro_final: operacion === "barrenado" ? final + 10 : final, longitud, sobrante: 1, potencia_kw: 0.3 })
                t.push(R.titulo, ...R.avisos, ...R.consejos, ...R.supuestos, ...R.faltan)
                if (R.recomendacion) t.push(R.recomendacion.titulo, R.recomendacion.nombre, R.recomendacion.porque)
                for (const b of R.bloques) {
                  t.push(b.titulo)
                  for (const f of b.filas) t.push(f.etiqueta, f.valor, f.nota ?? "")
                }
              }
    for (const x of calcTorno({ maquina: "taller", material: "acero_dulce", operacion: "cilindrado", diametro: 30 }).faltan) t.push(x)
    for (const x of calcTorno({ maquina: "taller", material: "acero_dulce", operacion: "barrenado" }).faltan) t.push(x)
    expect(faltantes(t)).toEqual([])
  })
  test("ejemplos con números", () => {
    const t = (s: string) => traducirTexto(s, EN, REGLAS)
    expect(t("Refrigerante: taladrina abundante.")).toBe("Coolant: plenty of cutting fluid.")
    expect(t("0.3 mm de radio a 0.143 mm/vuelta")).toBe("0.3 mm radius at 0.143 mm/rev")
    expect(t("79 % de tu motor (0.5 kW)")).toBe("79 % of your motor (0.5 kW)")
  })
})
