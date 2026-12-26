// Que ningún plano de la biblioteca salga a medias en español en /us/planos.
import { expect, test } from "bun:test"

import { acomodoPorMaterial, hojasNecesarias, listaCorte } from "@/lib/planos/calculo"
import { MATERIALES_PLANO, PLANOS } from "@/lib/planos/modelos"
import { conRanuras, unionesDe } from "@/lib/planos/uniones"

import { EN, REGLAS } from "./diccionario-servidor"
import { crearT } from "./traducir"

const t = crearT(EN, REGLAS)
// Palabras que delatan español dentro del resultado
const ESPANOL = /[áéíóúñ¿¡]|\b(de|del|la|el|los|las|con|para|y|costado|repisa|piso|techo|cubierta|respaldo|cajón|frente|trasera|tornillos?|clavos?|hojas?|triplay|pared|puerta|fondo|izq|der)\b/i
const IGUAL_EN_INGLES = new Set(["Base", "Panel"])

test("todos los textos de los planos están en inglés", () => {
  const faltan = new Set<string>()
  const ver = (x: string) => {
    if (IGUAL_EN_INGLES.has(x)) return
    const en = t(x)
    if (en === x ? /[a-záéíóúñ]{3}/i.test(x) : ESPANOL.test(en)) faltan.add(`${x} => ${en}`)
  }
  const base = (n: string) => n.replace(/\s\d+(?=\s·|$)/, "").trim()
  for (const original of PLANOS) {
    for (const pl of [original, conRanuras(original)]) {
      ;[pl.nombre, pl.resumen, pl.descripcion, pl.nivel, pl.horas, ...pl.herrajes, ...pl.herramientas, ...pl.notas].forEach(ver)
      pl.pasos.forEach((p) => [p.titulo, p.nota].forEach(ver))
      const { filas } = listaCorte(pl)
      filas.forEach((f) => ver(f.nombre))
      new Set(filas.map((f) => MATERIALES_PLANO[f.material].nombre)).forEach(ver)
      hojasNecesarias(acomodoPorMaterial(filas)).forEach((h) => ver(`${h.hojas} ${h.hojas === 1 ? "hoja" : "hojas"} de ${h.nombre}`))
      ver(`Plano gratis: ${pl.nombre} (lista de corte y DXF)`)
      if (pl.juego) ver(` · se cortan ${pl.juego.cantidad} ${pl.juego.nombre}`)
      for (const u of unionesDe(pl).uniones)
        ver(`${base(pl.piezas[u.a].nombre)} → ${base(pl.piezas[u.b].nombre)}: ${u.fijacion === "tornillo" ? `tornillo de ${u.largoTornillo}` : "clavo o grapa"}`)
      for (const r of pl.unionesRanura || []) ver(`${base(pl.piezas[r.b].nombre)} → ${base(pl.piezas[r.a].nombre)}: ranura de ${r.prof} mm con pegamento`)
    }
  }
  expect([...faltan]).toEqual([])
}, 60_000)
