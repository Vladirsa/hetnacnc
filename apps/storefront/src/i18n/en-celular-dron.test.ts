import { expect, test } from "bun:test"
import { MODELOS_DRON } from "../lib/generador/modelos3dDron"
import { CATEGORIAS, consejoImpresion } from "../lib/generador/modelos3d"
import { MODOS_DISENO, PATRONES } from "../lib/generador/fundas3d"
import { ESTUDIOS, HERRAMIENTAS_DISENO } from "../lib/hetna/disenar"
import { GUIAS_3D, MUESTRAS_3D } from "../lib/hetna/guia-herramientas-3d"
import { EN, REGLAS } from "./diccionario"
import { EN as EN_SRV, REGLAS as REGLAS_SRV } from "./diccionario-servidor"
import { traducirTexto } from "./traducir"

test("fundas de celular y piezas para dron: nada se queda en español", () => {
  const x = [...CATEGORIAS, ...PATRONES].map((c) => c.nombre)
  for (const m of MODELOS_DRON) x.push(m.nombre, m.texto, consejoImpresion(m), ...m.params.map((p) => p.nombre))
  for (const m of MODOS_DISENO) x.push(m.nombre, m.nota)
  x.push("Funda para POCO F6 Pro", "Funda compatible con iPhone 17", ...ESTUDIOS["3d"].herramientas.map((h) => h.corto))
  const srv: string[] = []
  for (const s of ["fundas-celular", "piezas-dron"]) {
    const h = HERRAMIENTAS_DISENO.find((y) => y.slug === s)!, g = GUIAS_3D[s]
    srv.push(h.nombre, h.texto, h.titulo, h.descripcion, h.meta!)
    x.push(g.que, ...g.pasos, ...g.ejemplos.flatMap((e) => [e.titulo, e.texto]), MUESTRAS_3D[s].alt)
  }
  expect(x.filter((y) => traducirTexto(y, EN, REGLAS) === null)).toEqual([])
  expect(srv.filter((y) => traducirTexto(y, EN_SRV, REGLAS_SRV) === null)).toEqual([])
})
