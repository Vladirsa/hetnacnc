// Pruebas: `cd apps/storefront && bun test src/lib/muebles/fabricable.test.ts`
// Cada mueble del catálogo, en sus medidas de inicio y en sus extremos, se tiene que poder fabricar:
// que ningún tablero ocupe el lugar de otro, que ningún barreno traspase su pieza y que todo quepa en la hoja.
import assert from "node:assert/strict"
import { test } from "node:test"

import type { TableroC } from "@/lib/generador/componentes"

import { type EstadoMueble, PLANTILLAS, acomodarMueble, armar, estadoDe } from "./estudio"
import { revisarRapido } from "./revisor"

const HOJA = { id: "2440x1220", largo: 2440, ancho: 1220 }
const TOLERANCIA = 0.6 // mm

function variantes(id: string): Partial<EstadoMueble>[] {
  const p = PLANTILLAS.find((x) => x.id === id)!, L = p.limites
  const v: Partial<EstadoMueble>[] = [{}, { grosor: 15 }, { grosor: 16 }, { union: "confirmat" }, { union: "minifix" }, { union: "taquete" }, { union: "espiga" }]
  for (const m of ["ancho", "alto", "fondo", "repisas", "cajones", "zoclo"] as const) if (L[m]) v.push({ [m]: L[m]!.min }, { [m]: L[m]!.max })
  for (const f of p.frentes) v.push({ frente: f })
  return v
}

function choques(ts: TableroC[]): string[] {
  const s: string[] = []
  const libres = ts.filter((t) => !t.enRanura && !t.aberturas?.length)
  libres.forEach((a, i) => libres.slice(i + 1).forEach((b) => {
    const d = [Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0), Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0)]
    if (Math.min(...d) > TOLERANCIA) s.push(`${a.nombre} × ${b.nombre}`)
  }))
  return s
}

for (const p of PLANTILLAS)
  test(`${p.nombre}: se puede fabricar en todas sus medidas`, () => {
    for (const cambio of variantes(p.id)) {
      const { mueble } = armar({ ...estadoDe(p.id), ...cambio }), donde = JSON.stringify(cambio)
      assert.deepEqual(mueble.errores, [], donde)
      assert.ok(mueble.piezas.length, donde)
      assert.deepEqual(choques(mueble.tablerosFinales), [], `piezas que chocan ${donde}`)
      for (const q of mueble.piezas) for (const b of q.barrenos) assert.ok(b.prof <= q.grosor + 0.01, `${q.nombre}: barreno de ${b.prof} en ${q.grosor} ${donde}`)
      assert.deepEqual(acomodarMueble(mueble, { ...HOJA, separacion: 8.35, margen: 10, conVeta: false, etiquetas: false }).noCaben, [], donde)
    }
  })

test("cama con cajones: el frente queda delante de los costados y con espiga se calcula con confirmat", () => {
  const e = estadoDe("cama-cajones")
  const t = armar(e).mueble.tablerosFinales
  assert.equal(t.find((x) => x.nombre === "Cajón 1: frente")!.y1, t.find((x) => x.nombre === "Costado izquierdo")!.y0)
  const conEspiga = armar({ ...e, union: "espiga" })
  assert.ok(conEspiga.avisos.some((a) => a.startsWith("Esta cama no se arma con caja y espiga")))
  assert.deepEqual(conEspiga.mueble.piezas.map((x) => x.nombre), armar({ ...e, union: "confirmat" }).mueble.piezas.map((x) => x.nombre))
})

test("repisas de más de 1 m en tablero de 18: el clóset de 1.20 avisa y ofrece la división; el mostrador, un refuerzo", () => {
  const ver = (e: EstadoMueble) => {
    const { mueble, avisos } = armar(e)
    return revisarRapido({ estado: e, mueble, avisos, acomodo: null, hoja: HOJA, conVeta: false }).find((s) => s.id === "pandeo")
  }
  const closet = ver(estadoDe("closet"))
  assert.deepEqual(closet?.aplicar?.accion, { tipo: "estado", cambio: { divisiones: 1 }, etiqueta: "Divisiones 1" })
  assert.equal(ver({ ...estadoDe("closet"), divisiones: 1 }), undefined, "con la división ya no avisa")
  const mostrador = ver(estadoDe("mostrador"))
  assert.match(mostrador?.detalle || "", /listón de 40 mm/)
  assert.equal(mostrador?.aplicar, undefined)
  assert.equal(ver(estadoDe("ropero")), undefined, "el ropero de 1 m no avisa")
})
