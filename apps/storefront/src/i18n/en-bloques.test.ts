import { expect, test } from "bun:test"
import { readFileSync } from "node:fs"

import { GUIAS_3D, MUESTRAS_3D } from "../lib/hetna/guia-herramientas-3d"
import { HERRAMIENTAS_DISENO } from "../lib/hetna/disenar"
import { EN, REGLAS } from "./diccionario"
import { EN as EN_SRV, REGLAS as REGLAS_SRV } from "./diccionario-servidor"
import { traducirTexto } from "./traducir"

const lee = (r: string) => readFileSync(new URL(`../${r}`, import.meta.url), "utf8")
test("STL a bloques: nada se queda en español", () => {
  const ui = lee("components/hetna/generador/GeneradorBloques3D.tsx"), motor = lee("lib/generador/bloques3d.ts") + lee("lib/generador/bloques3dPiezas.ts"), pdf = lee("lib/generador/bloques3dArchivos.ts"), x: string[] = []
  // lo que va escrito entre <T>…</T>, en etiquetas, notas, avisos y dentro del PDF
  for (const m of ui.matchAll(/<T>([^<{]+)<\/T>/g)) x.push(m[1])
  for (const m of ui.matchAll(/<T>\{([^}]*(?:`[^`]*`)?[^}]*)\}<\/T>/g)) for (const s of m[1].matchAll(/"([^"]{2,})"/g)) x.push(s[1])
  for (const m of ui.matchAll(/(?:etiqueta|titulo|nota|alt|setError\(|setAviso\(|tr\(|setCargando\(ext[^?]*\? "[^"]*" :)[=: ({]*"([^"]{3,})"/g)) x.push(m[1])
  for (const m of ui.matchAll(/<Casilla[^>]*>([^<]+)<\/Casilla>/g)) x.push(m[1])
  for (const m of ui.matchAll(/id: "[a-z]+", nombre: "([^"]+)", nota/g)) x.push(m[1])
  for (const m of motor.matchAll(/(?:Error\(|avisos\.push\(|return )"([A-Z][^"]+)"/g)) x.push(m[1])
  for (const m of pdf.matchAll(/ t\([^")]*"([^"]{4,})"(?: : "([^"]+)")?/g)) x.push(m[1], ...(m[2] ? [m[2]] : []))
  x.push("Bloque¦Normal", "Bloque¦Cubo", "Bloque¦Bajo (un tercio)", "Bloque¦liso", "Bloque¦Bloques", "Armado mide", "Filamento", "Pernos", "Bloque¦Imanes", "Tipos de bloque", "6 botones", "Pared de 1", "Pared de 2", "Franja 2", "Capa 1 de 9", "36 bloques en 10 capas", "2 de 1 × 4", "≈ 26 g de PLA",
    "3 bloques no quedan amarrados al resto (salen en rojo).", "Un bloque no queda amarrado al resto (sale en rojo).", "Pégalos, o usa una imagen con fondo: las partes separadas no tienen con qué unirse.", "Pégalos o haz el modelo más grande.", "Pégalos, haz el modelo más grande o activa los apoyos.", "Pégalos, haz el modelo más grande o ponle placa.", "Pégalos, haz el modelo más grande, ponle placa o activa los apoyos.", "Placa de abajo", "Se agregaron 4 bloques de apoyo debajo de lo que quedaba en el aire.", "Ese imán no cabe en un botón de 8 mm: usa uno más chico o un bloque más grande.", "STL a bloques", "Corazón", "Tu modelo o tu foto en bloques, con instructivo.", "Osito (imagen)")
  const h = HERRAMIENTAS_DISENO.find((y) => y.slug === "stl-a-bloques")!, g = GUIAS_3D["stl-a-bloques"]
  x.push(g.que, ...g.pasos, ...g.ejemplos.flatMap((e) => [e.titulo, e.texto]), MUESTRAS_3D["stl-a-bloques"].alt)
  expect(x.length).toBeGreaterThan(90)
  expect([...new Set(x)].filter((y) => !["Color", "imanes"].includes(y) && traducirTexto(y, EN, REGLAS) === null)).toEqual([])
  expect([h.nombre, h.texto, h.titulo, h.descripcion, h.meta!].filter((y) => traducirTexto(y, EN_SRV, REGLAS_SRV) === null)).toEqual([])
})
