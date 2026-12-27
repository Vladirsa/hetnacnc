import { expect, test } from "bun:test"
import { MODELOS_AUTO_HOGAR } from "../lib/generador/modelos3dAutoHogar"
import { MODELOS_DETALLES } from "../lib/generador/modelos3dDetalles"
import { MODELOS_JUEGOS } from "../lib/generador/modelos3dJuegos"
import { MODELOS_JUGUETES } from "../lib/generador/modelos3dJuguetes"
import { MODELOS_UTILES } from "../lib/generador/modelos3dUtiles"
import { consejoImpresion } from "../lib/generador/modelos3d"
import { HERRAMIENTAS_DISENO } from "../lib/hetna/disenar"
import { GUIAS_3D, MUESTRAS_3D } from "../lib/hetna/guia-herramientas-3d"
import { EN, REGLAS } from "./diccionario"
import { EN as EN_SRV, REGLAS as REGLAS_SRV } from "./diccionario-servidor"
import { traducirTexto } from "./traducir"

// Las categorías, los títulos de Herramienta.tsx, las pestañas y los módulos ya los revisa en-celular-dron.test.ts
test("juegos, auto, baño y refacciones, y regalos con nombre: nada se queda en español", () => {
  const x: string[] = []
  for (const m of [...MODELOS_JUEGOS, ...MODELOS_AUTO_HOGAR, ...MODELOS_DETALLES, ...MODELOS_JUGUETES, ...MODELOS_UTILES]) x.push(`${m.nombre}: modelo 3D a tu medida`, m.nombre, m.texto, consejoImpresion(m), ...m.params.flatMap((p) => [p.nombre, ...(p.opciones ?? [])]))
  x.push("Los dos nombres", "Escribe los dos nombres con una diagonal en medio: «Ana / Luis», de hasta 10 letras cada uno. Si uno es más corto, se completa con corazones.", "Si no escribes nada, sale sólo la base.")
  const srv: string[] = []
  for (const s of ["juegos-3d", "auto-3d", "hogar-3d", "regalos-nombre-3d"]) {
    const h = HERRAMIENTAS_DISENO.find((y) => y.slug === s)!, g = GUIAS_3D[s]
    srv.push(h.nombre, h.texto, h.titulo, h.descripcion, h.meta!)
    x.push(g.que, ...g.pasos, ...g.ejemplos.flatMap((e) => [e.titulo, e.texto]), MUESTRAS_3D[s].alt)
  }
  const iguales = new Set(["M6", "M8", "M10", "Hexagonal"]) // se escriben igual
  expect(x.filter((y) => !iguales.has(y) && traducirTexto(y, EN, REGLAS) === null)).toEqual([])
  expect(srv.filter((y) => traducirTexto(y, EN_SRV, REGLAS_SRV) === null)).toEqual([])
})

test("la página de cada modelo nuevo sale con su nombre en inglés", () => {
  expect(traducirTexto("Torre de dados con nombre: modelo 3D a tu medida", EN, REGLAS)).toContain("Dice tower")
  expect(traducirTexto("Dos nombres en uno: modelo 3D a tu medida", EN, REGLAS)).toContain("Two names in one")
  expect(traducirTexto("Pastillero semanal con nombre: modelo 3D a tu medida", EN, REGLAS)).toContain("Weekly pill box")
  expect(traducirTexto("Serpiente articulada con nombre: modelo 3D a tu medida", EN, REGLAS)).toContain("Articulated snake")
})
