// Pruebas: `cd apps/storefront && bun test src/lib/generador/numeroPiezaDocs.test.ts`
// Los planos y las etiquetas en PDF deben llevar el mismo número que va grabado en la hoja de corte.
import assert from "node:assert/strict"
import { test } from "node:test"

import { acomodarMueble, armar, estadoDe } from "@/lib/muebles/estudio"

import { htmlEtiquetas, htmlPlanos } from "./planosTaller"

const HOJA = { largo: 2440, ancho: 1220, separacion: 8.35, margen: 10, conVeta: false, etiquetas: true }

function caso(retazos?: { id: string; material: string; largo: number; ancho: number }[]) {
  const { mueble } = armar(estadoDe("ropero"))
  const a = acomodarMueble(mueble, { ...HOJA, retazos })
  const grabado = new Map<number, number>()
  for (const h of [...a.hojas, ...a.enRetazos.map((r) => r.hoja)]) for (const c of h.colocadas) grabado.set(Number(c.id.slice(1)), c.n)
  return { mueble, grabado, numero: (i: number) => grabado.get(i) ?? i + 1 }
}
const escapar = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

for (const [titulo, retazos] of [["sin retazos", undefined], ["con un retazo", [{ id: "r", material: "Melamina blanca 18 mm", largo: 1866, ancho: 1220 }]]] as const) {
  test(`${titulo}: cada etiqueta lleva el número grabado en la hoja`, () => {
    const { mueble, grabado, numero } = caso(retazos ? [...retazos] : undefined)
    assert.ok([...grabado].some(([i, n]) => n !== i + 1), "el caso sirve: hay piezas cuyo número grabado no es su lugar en la lista")
    const html = htmlEtiquetas({ nombre: "Ropero", m: mueble, union: "x", numero })
    mueble.piezas.forEach((p, i) => {
      const n = grabado.get(i)!
      assert.match(html, new RegExp(`<span class="n">#${n}</span><span class="p">${escapar(p.nombre)}</span>`), `${p.nombre} debe decir #${n}`)
    })
  })

  test(`${titulo}: el plano de cada pieza y la lista de corte del PDF usan ese número`, () => {
    const { mueble, grabado, numero } = caso(retazos ? [...retazos] : undefined)
    const html = htmlPlanos({ nombre: "Ropero", m: mueble, union: "x", numero })
    mueble.piezas.forEach((p, i) => assert.ok(html.includes(`<h3>#${grabado.get(i)} · ${p.nombre} `), `${p.nombre} debe decir #${grabado.get(i)}`))
    // en la lista, los costados (dos piezas iguales) salen con sus dos números grabados, en orden
    const costados = [0, 1].map((i) => grabado.get(i)!).sort((x, y) => x - y)
    assert.ok(html.includes(`<tr><td>${costados.join(", ")}</td><td>Costado izquierdo / Costado derecho`), `costados ${costados}`)
  })
}

test("sin la función de número, todo sigue como antes (lugar en la lista)", () => {
  const { mueble } = caso()
  const html = htmlEtiquetas({ nombre: "Ropero", m: mueble, union: "x" })
  mueble.piezas.forEach((p, i) => assert.ok(html.includes(`<span class="n">#${i + 1}</span><span class="p">${p.nombre}</span>`)))
})
