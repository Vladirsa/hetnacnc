// Pruebas de escritorio, religiosos y llaveros:
// `npx tsx --tsconfig tsconfig.json --test src/lib/generador/modelos3dRegalos.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import type { Modelo3D } from "./modelos3d"
import { caja, colgando, letrero, revisar, solido } from "./modelos3d.pruebas"
import { MODELOS_ESCRITORIO } from "./modelos3dEscritorio"
import { MODELOS_REGALOS } from "./modelos3dRegalos"
import type { P } from "./vectores"

const TODOS = [...MODELOS_ESCRITORIO, ...MODELOS_REGALOS]
const DOBLES = new Set(["porta-celular-figura", "soporte-audifonos", "cruz-mesa", "caja-rosario", "llavero-pareja"])
/** Con nombre cambian de tamaño a propósito: les sale un letrero o toman la forma del texto. */
const CRECEN = new Set(["llavero-nombre", "llavero-figura", "iman-recuerdo"])
const deId = (id: string): Modelo3D => TODOS.find((x) => x.id === id)!
const arma = (id: string, c: Record<string, number> = {}, n?: P[][]) => { const m = deId(id); return revisar(m, (DOBLES.has(id) ? 2 : 1) * Math.round(c.piezas ?? m.params.find((p) => p.k === "piezas")?.def ?? 1), c, n) }
/** Las dos piezas, la de menor x primero, cada una con su caja. */
const dos = async (id: string, c: Record<string, number> = {}) => (await Promise.all((await arma(id, c)).piezas.map(async (t) => ({ s: await solido(t), ...caja(t) })))).sort((p, q) => p.a[0] - q.a[0])

for (const m of TODOS)
  test(`${m.id}: de fábrica y con cada medida en sus dos topes, con y sin nombre`, async () => {
    const tope = (q: "min" | "max") => Object.fromEntries(m.params.map((p) => [p.k, p[q]]))
    const casos: Record<string, number>[] = [{}, ...m.params.flatMap((p) => (p.opciones ? p.opciones.map((_, i) => ({ [p.k]: i })) : [{ [p.k]: p.min }, { [p.k]: p.max }])), tope("min"), tope("max")]
    for (const c of casos) {
      const liso = await arma(m.id, c)
      assert.equal(liso.deNombre, 0)
      for (const n of [2, 12]) {
        const r = await arma(m.id, c, letrero(n))
        assert.ok(r.deNombre >= n * 12, `${m.id} ${JSON.stringify(c)}: el nombre no quedó marcado (${r.deNombre})`)
        if (CRECEN.has(m.id)) continue
        // la cruz de estas tres se hace más chica para dejarle lugar al nombre
        if (!["denario-bolsillo", "medalla-religiosa", "caja-rosario"].includes(m.id)) assert.ok(r.volumen > liso.volumen + 0.005, `${m.id} ${JSON.stringify(c)}: el nombre de ${n} letras no se ve`)
        r.medidas.forEach((x, i) => assert.ok(x - liso.medidas[i] < 1.3, `${m.id} ${JSON.stringify(c)}: el nombre se sale (${liso.medidas} → ${r.medidas})`))
      }
      const mal = colgando(liso.tris)
      assert.ok(mal < (m.id === "iman-recuerdo" ? 0.03 : 0.012), `${m.id} ${JSON.stringify(c)}: ${(mal * 100).toFixed(1)} % en el aire`)
    }
  })

test("las piezas de cada par embonan sin encimarse y sin quedar sueltas", async () => {
  for (const c of [{}, { grosor: 7 }, { alto: 180, letrero: 35 }] as Record<string, number>[]) {
    const [base, fig] = await dos("porta-celular-figura", c), g = c.grosor ?? 12
    // la figura se para inclinada 72° en su ranura, con la espalda contra ella
    const a = (72 * Math.PI) / 180, gs = g / Math.sin(a) + 0.8, ys = (c.letrero ?? 18) + 6 + 4 + gs, cx = (base.a[0] + base.b[0]) / 2
    const espiga = fig.a[1]
    // centro de la espiga: el corte de abajo de la pieza
    const corte = fig.s.trimByPlane([0, -1, 0], -(espiga + 3)).boundingBox(), ex = (corte.min[0] + corte.max[0]) / 2
    const parada = fig.s.translate([-ex, -espiga - 13 / Math.sin(a) + 0.4, -5]).rotate([72, 0, 0]).translate([cx, base.a[1] + ys, 17])
    assert.ok(base.s.intersect(parada).volume() < 0.5, `figura ${JSON.stringify(c)}: choca ${base.s.intersect(parada).volume()}`)
    assert.ok(parada.boundingBox().min[2] > 2 && parada.boundingBox().min[2] < 6, `figura: la espiga baja hasta ${parada.boundingBox().min[2]}`)
  }
  for (const c of [{}, { banda: 22 }, { banda: 60, base: 110 }, { holgura: 0.05 }] as Record<string, number>[]) {
    const [base, col] = await dos("soporte-audifonos", c), B = c.base ?? 130, T = (c.banda ?? 36) + 8, e = Math.min(T - 6, 26), h = c.holgura ?? 0.2
    const x = (col.a[0] + col.b[0]) / 2, metida = (dx: number) => col.s.translate([-x, -col.a[1], -e / 2]).rotate([90, 0, 0]).translate([base.a[0] + B / 2 + dx, base.a[1] + B * 0.62, 2.41])
    assert.ok(base.s.intersect(metida(0)).volume() < 0.01, `audífonos ${JSON.stringify(c)}: la columna no entra`)
    assert.ok(base.s.intersect(metida(h + 0.3)).volume() > 1, `audífonos ${JSON.stringify(c)}: la columna queda suelta`)
  }
  for (const c of [{}, { grosor: 16, holgura: 0.05 }, { estilo: 4, alto: 80 }, { estilo: 2, barra: 50, alto: 240 }] as Record<string, number>[]) {
    const [base, cruz] = await dos("cruz-mesa", c), H = c.alto ?? 150, g = c.grosor ?? 8, D = Math.max(40, H * 0.3), x = (cruz.a[0] + cruz.b[0]) / 2
    const metida = (dy: number) => cruz.s.translate([-x, -cruz.a[1], -g / 2]).rotate([90, 0, 0]).translate([(base.a[0] + base.b[0]) / 2, base.a[1] + D * 0.6 + dy, 8.51])
    assert.ok(base.s.intersect(metida(0)).volume() < 0.01, `cruz ${JSON.stringify(c)}: no entra en su base`)
    assert.ok(base.s.intersect(metida((c.holgura ?? 0.2) + 0.3)).volume() > 1, `cruz ${JSON.stringify(c)}: queda suelta`)
  }
  for (const c of [{}, { pared: 4 }, { pared: 1.6, holgura: 0.05 }, { alto: 14, diametro: 40 }] as Record<string, number>[]) {
    const [cajita, tapa] = await dos("caja-rosario", c), H = (c.alto ?? 26) + 2.4, w = c.pared ?? 2, h = c.holgura ?? 0.2, centro = (q: typeof tapa) => [-(q.a[0] + q.b[0]) / 2, -(q.a[1] + q.b[1]) / 2, 0]
    const puesta = (dz: number) => tapa.s.translate(centro(tapa)).translate([0, 0, H - Math.min(5, (c.alto ?? 26) * 0.3) - (w - 0.8) + 0.001 + dz]), C = cajita.s.translate(centro(cajita))
    assert.ok(C.intersect(puesta(0)).volume() < 0.05, `caja ${JSON.stringify(c)}: la tapa no baja`)
    assert.ok(C.intersect(puesta(-h - 0.4)).volume() > 1, `caja ${JSON.stringify(c)}: la tapa se hunde`)
  }
  for (const c of [{}, { ancho: 45, holgura: 0.05 }, { ancho: 120, holgura: 0.5 }] as Record<string, number>[]) {
    const [izq, der] = await dos("llavero-pareja", c), W = c.ancho ?? 62, junta = der.s.translate([-W * 0.34, 0, 0])
    assert.ok(izq.s.intersect(junta).volume() < 0.01, `pareja ${JSON.stringify(c)}: no embona`)
    // jalada hacia afuera, la perilla la detiene
    assert.ok(izq.s.intersect(junta.translate([W * 0.05, 0, 0])).volume() > 1, `pareja ${JSON.stringify(c)}: se suelta`)
  }
})

test("los soportes paran el equipo: el celular entra, no se va hacia atrás y el cable tiene por dónde salir", async () => {
  const { manifold } = await import("./modelos3d.pruebas"), { Manifold } = await manifold()
  for (const [id, c] of [["porta-celular-nombre", {}], ["porta-celular-nombre", { grosor: 7, angulo: 55 }], ["porta-celular-nombre", { grosor: 25, angulo: 78, repisa: 18 }], ["base-control", {}], ["base-control", { grosor: 75, angulo: 55, repisa: 20 }]] as [string, Record<string, number>][]) {
    const m = deId(id), v = (k: string) => c[k] ?? m.params.find((p) => p.k === k)!.def, r = await arma(id, c), s = await solido(r.tris), y = s.boundingBox().min[1], a = (v("angulo") * Math.PI) / 180
    const ys = y + 4 + v("grosor") / Math.sin(a) + 0.8
    // el equipo acostado sobre el respaldo, con la orilla en la repisa
    const equipo = Manifold.cube([v("ancho") + 20, 140, v("grosor")]).translate([-v("ancho") / 2 - 10, 0, 0]).rotate([v("angulo"), 0, 0]).translate([0, ys, v("repisa") + 0.02])
    const alto = equipo.boundingBox().min[2], puesto = equipo.translate([0, -0.02, v("repisa") + 0.02 - alto])
    assert.ok(s.intersect(puesto).volume() < 0.5, `${id} ${JSON.stringify(c)}: el equipo no entra (${s.intersect(puesto).volume()})`)
    // el centro de gravedad del equipo cae adentro de la base
    const medio = ys + (70 * Math.cos(a) - (v("grosor") / 2) * Math.sin(a))
    assert.ok(medio > y && medio < s.boundingBox().max[1], `${id}: se va para atrás (${medio} de ${s.boundingBox().max[1]})`)
    if (id === "porta-celular-nombre") {
      const cable = Manifold.cube([8, 200, 5]).translate([-4, ys - 4, 0.5])
      assert.ok(s.intersect(cable).volume() < 0.01, `${id} ${JSON.stringify(c)}: el cable no sale por atrás`)
    }
  }
})

test("ordenador: cada cable entra en su canal y la boca es más angosta que él", async () => {
  for (const c of [{}, { cable: 2.5, cables: 10 }, { cable: 10, cables: 2 }] as Record<string, number>[]) {
    const { manifold } = await import("./modelos3d.pruebas"), { Manifold } = await manifold(), r = await arma("ordenador-cables", c), s = await solido(r.tris), d = c.cable ?? 4.5, n = c.cables ?? 5, paso = Math.max(d + 7.4, 13), z = 14 + 1.5 + (d + 0.4) / 2
    const cable = (dz: number) => Manifold.cylinder(80, d / 2, d / 2, 40, true).rotate([90, 0, 0]).translate([-(n * paso) / 2 + paso / 2, 0, z + dz])
    assert.ok(s.intersect(cable(0)).volume() < 0.01, `${JSON.stringify(c)}: el cable no cabe`)
    assert.ok(s.intersect(cable(d * 0.45)).volume() > 0.05, `${JSON.stringify(c)}: el cable se sale solo`)
  }
})

/** Un nombre de verdad con cajas: cada renglón, una tira de `an` × `al` centrada en (x, y). */
const tiras = (t: [number, number, number, number][]): P[][] => t.map(([x, y, an, al]) => [[x - an / 2, y - al / 2], [x + an / 2, y - al / 2], [x + an / 2, y + al / 2], [x - an / 2, y + al / 2]])

test("llavero de pareja: una letra angosta al centro no queda volando sobre la muesca", async () => {
  // «Lili»: palitos altos, uno justo en medio
  const palitos = tiras([[-9, 0, 2, 20], [-3, 0, 2, 20], [0, 0, 1.5, 20], [4, 0, 2, 20], [9, 0, 2, 20]])
  for (const c of [{}, { ancho: 120, holgura: 0.5 }, { ancho: 45 }] as Record<string, number>[]) {
    const { tris } = await arma("llavero-pareja", c, palitos)
    assert.ok(colgando(tris) < 0.004, `${JSON.stringify(c)}: ${(colgando(tris) * 100).toFixed(2)} % en el aire`)
  }
})

test("llavero con la forma del nombre: la argolla queda unida aunque el primer renglón sea corto", async () => {
  for (const c of [{}, { largo: 100, alto: 36 }, { largo: 100, alto: 50 }] as Record<string, number>[]) await arma("llavero-nombre", c, tiras([[0, 14, 16, 20], [0, -8, 90, 12]]))
})
