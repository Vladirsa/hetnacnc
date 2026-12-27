// Pruebas de juegos de mesa y videojuegos:
// `npx tsx --tsconfig tsconfig.json --test src/lib/generador/modelos3dJuegos.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import type { Modelo3D } from "./modelos3d"
import { caja, colgando, letrero, manifold, revisar, solido } from "./modelos3d.pruebas"
import { MODELOS_JUEGOS } from "./modelos3dJuegos"
import type { P } from "./vectores"

const TODOS = MODELOS_JUEGOS
/** Piezas sueltas de cada modelo (por cada copia): el spinner trae dos tapas y el llavero gira dentro de su aro. */
const SUELTAS: Record<string, number> = { "spinner-nombre": 3, "llavero-giratorio": 2 }
const deId = (id: string): Modelo3D => TODOS.find((x) => x.id === id)!
const arma = (id: string, c: Record<string, number> = {}, n?: P[][]) => { const m = deId(id); return revisar(m, (SUELTAS[id] ?? 1) * Math.round(c.piezas ?? m.params.find((p) => p.k === "piezas")?.def ?? 1), c, n) }
const v = (id: string, c: Record<string, number>, k: string) => c[k] ?? deId(id).params.find((p) => p.k === k)!.def

for (const m of TODOS)
  test(`${m.id}: de fábrica y con cada medida en sus dos topes, con y sin nombre`, async () => {
    const tope = (q: "min" | "max") => Object.fromEntries(m.params.map((p) => [p.k, p[q]]))
    const casos: Record<string, number>[] = [{}, ...m.params.flatMap((p) => (p.opciones ? p.opciones.map((_, i) => ({ [p.k]: i })) : [{ [p.k]: p.min }, { [p.k]: p.max }])), tope("min"), tope("max")]
    for (const c of casos) {
      const liso = await arma(m.id, c)
      assert.equal(liso.deNombre, 0)
      for (const n of m.conNombre ? [2, 12] : []) {
        const r = await arma(m.id, c, letrero(n))
        assert.ok(r.deNombre >= n * 12, `${m.id} ${JSON.stringify(c)}: el nombre no quedó marcado (${r.deNombre})`)
        assert.ok(r.volumen > liso.volumen + 0.005, `${m.id} ${JSON.stringify(c)}: el nombre de ${n} letras no se ve`)
        r.medidas.forEach((x, i) => assert.ok(x - liso.medidas[i] < 1.3, `${m.id} ${JSON.stringify(c)}: el nombre se sale (${liso.medidas} → ${r.medidas})`))
      }
      const mal = colgando(liso.tris)
      assert.ok(mal < 0.012, `${m.id} ${JSON.stringify(c)}: ${(mal * 100).toFixed(1)} % en el aire`)
    }
  })

test("torre de dados: el dado pasa por cada rampa, rueda por la salida y cabe por la puerta", async () => {
  const { Manifold } = await manifold()
  for (const c of [{}, { dado: 12, rampas: 4 }, { dado: 20, rampas: 2 }, { dado: 12, rampas: 2 }, { dado: 20, rampas: 4 }] as Record<string, number>[]) {
    const d = c.dado ?? 16, n = c.rampas ?? 3, w = 2.4, a = 3 * d, b = 3.2 * d, W = a + 2 * w, D = b + 2 * w, L = 1.4 * d, paso = 2.1 * d, piso = 2, pico = piso + 1.7 * d + a / 2, z0 = Math.max(4.05 * d + 4.8, pico + 6)
    const s = await solido((await arma("torre-dados", c)).tris)
    // una bola tan ancha como la diagonal de una cara del dado
    const bola = (y: number, z: number) => s.intersect(Manifold.sphere(0.72 * d, 48).translate([0, y - D / 2, z])).volume()
    for (let j = 0; j < n; j++) {
      const y = w + L + 0.9 * d, z = z0 + j * paso - L
      assert.ok(bola(j % 2 ? D - y : y, z) < 0.01, `torre ${JSON.stringify(c)}: el dado no pasa junto a la rampa ${j}`)
      // y la rampa sí está: en su mitad la bola choca
      assert.ok(bola(j % 2 ? D - w - L / 2 : w + L / 2, z + L / 2) > 5, `torre ${JSON.stringify(c)}: falta la rampa ${j}`)
    }
    const sube = (piso + b * 0.47 - piso) / (D - w + 0.5), sobre = (y: number) => piso + sube * y + (0.72 * d) / Math.cos(Math.atan(sube)) + 0.3
    assert.ok(bola(w + L, sobre(w + L)) < 0.01, `torre ${JSON.stringify(c)}: el dado se atora bajo la primera rampa`)
    assert.ok(bola(w / 2, sobre(w / 2)) < 0.01, `torre ${JSON.stringify(c)}: el dado no cabe por la puerta`)
    assert.ok(bola(-0.6 * d, piso + 0.72 * d + 0.2) < 0.01, `torre ${JSON.stringify(c)}: el dado no sale`)
  }
})

test("porta barajas y repisa: cada pila de cartas y cada caja entra en su lugar", async () => {
  const { Manifold } = await manifold()
  for (const c of [{}, { pilas: 4, ancho: 40, largo: 60, mazo: 12 }, { pilas: 1, ancho: 95, largo: 130, mazo: 60 }] as Record<string, number>[]) {
    const s = await solido((await arma("porta-barajas", c)).tris), n = v("porta-barajas", c, "pilas"), A = v("porta-barajas", c, "ancho"), La = v("porta-barajas", c, "largo"), mz = v("porta-barajas", c, "mazo"), w = 2.4, cw = A + 1.5, W = n * cw + (n + 1) * w, F = La + 1.5 + 2 * w
    for (let i = 0; i < n; i++) {
      const pila = Manifold.cube([A, La, mz]).translate([w + i * (cw + w) + 0.75 - W / 2, w + 0.75 - F / 2, 2.01])
      assert.ok(s.intersect(pila).volume() < 0.01, `barajas ${JSON.stringify(c)}: la pila ${i} no entra`)
      // la muesca de atrás deja meter el dedo hasta el piso
      assert.ok(s.intersect(Manifold.cube([20, 6, mz]).translate([w + i * (cw + w) + cw / 2 - 10 - W / 2, F / 2 - 5, 2.01])).volume() < 0.01, `barajas ${JSON.stringify(c)}: la muesca ${i} está tapada`)
    }
  }
  for (const c of [{}, { cajas: 2, grosor: 40 }, { cajas: 14, grosor: 8 }, { cajas: 14, grosor: 40, fondo: 160, alto: 60 }] as Record<string, number>[]) {
    const r = await arma("repisa-juegos", c), s = await solido(r.tris), g0 = v("repisa-juegos", c, "grosor"), g = g0 + 0.8, w = 3, n = Math.round((r.medidas[0] - w) / (g + w)), F = v("repisa-juegos", c, "fondo")
    assert.ok(r.medidas[0] <= 300.01 && n >= 1 && n <= v("repisa-juegos", c, "cajas"), `repisa ${JSON.stringify(c)}: mide ${r.medidas[0]} con ${n} ranuras`)
    for (let i = 0; i < n; i++) assert.ok(s.intersect(Manifold.cube([g0, F - 7, 80]).translate([w + i * (g + w) + 0.4 - r.medidas[0] / 2, 3.5 - F / 2, 3.01])).volume() < 0.01, `repisa ${JSON.stringify(c)}: la caja ${i} no entra`)
  }
})

test("atril de cartas: una carta entra recargada en cada ranura", async () => {
  const { Manifold } = await manifold()
  for (const c of [{}, { filas: 1, ranura: 1.5 }, { filas: 3, ranura: 5, largo: 300 }] as Record<string, number>[]) {
    const s = await solido((await arma("atril-cartas", c)).tris), n = v("atril-cartas", c, "filas"), q = v("atril-cartas", c, "ranura"), D = n * 14 + 4
    for (let j = 0; j < n; j++) {
      // una carta de 0.4 mm menos que la ranura, inclinada igual, a medio milímetro del fondo
      const carta = Manifold.cube([60, q - 0.4, 60]).translate([-30, 0.2, 0.5]).rotate([-12, 0, 0]).translate([0, j * 14 + 5.5 - D / 2, 14 + j * 9 - 9])
      assert.ok(s.intersect(carta).volume() < 0.01, `atril ${JSON.stringify(c)}: la carta no entra en la fila ${j}`)
      assert.ok(s.intersect(carta.translate([0, 0, -3])).volume() > 1, `atril ${JSON.stringify(c)}: la ranura ${j} no tiene fondo`)
    }
  }
})

test("spinner: el balero 608 entra justo y las tapas caben en su hoyo", async () => {
  const { Manifold } = await manifold()
  for (const c of [{}, { holgura: 0.4, largo: 64 }, { largo: 120, holgura: 0.05 }] as Record<string, number>[]) {
    const r = await arma("spinner-nombre", c), R = v("spinner-nombre", c, "largo") / 2, piezas = r.piezas.map((t) => ({ t, ...caja(t) })).sort((p, q) => q.b[0] - q.a[0] - (p.b[0] - p.a[0]))
    const cuerpo = await solido(piezas[0].t), cx = (piezas[0].a[0] + piezas[0].b[0]) / 2
    assert.ok(Math.abs(piezas[0].b[0] - piezas[0].a[0] - 2 * R) < 0.01, `spinner ${JSON.stringify(c)}: mide ${piezas[0].b[0] - piezas[0].a[0]}`)
    const balero = (d: number) => cuerpo.intersect(Manifold.cylinder(7, d / 2, d / 2, 96).translate([cx, 0, 0])).volume()
    assert.ok(balero(21.9) < 0.01, `spinner ${JSON.stringify(c)}: el balero no entra`)
    assert.ok(balero(23.2) > 1, `spinner ${JSON.stringify(c)}: el balero queda bailando`)
    for (const tapa of piezas.slice(1)) {
      // el perno entra en el hoyo de 8 mm y no pasa de la mitad del balero
      const perno = (await solido(tapa.t)).trimByPlane([0, 0, 1], 2.7).boundingBox()
      assert.ok(perno.max[0] - perno.min[0] < 7.95 && perno.max[2] - 2.6 <= 3.5, `spinner: el perno mide ${perno.max[0] - perno.min[0]} × ${perno.max[2] - 2.6}`)
    }
  }
})

test("llavero giratorio: el disco gira libre dentro del aro y no se sale", async () => {
  for (const c of [{}, { diametro: 36, grosor: 8, juego: 0.3 }, { diametro: 70, grosor: 5, juego: 0.8 }, { grosor: 8 }] as Record<string, number>[]) {
    const r = await arma("llavero-giratorio", c), [aro, disco] = (await Promise.all(r.piezas.map(async (t) => ({ s: await solido(t), ...caja(t) })))).sort((p, q) => q.b[1] - q.a[1] - (p.b[1] - p.a[1])), que = `giratorio ${JSON.stringify(c)}`
    assert.ok(aro.s.intersect(disco.s).volume() < 1e-4, `${que}: el disco está pegado al aro`)
    // lo detienen sus dos puntas: ni de lado, ni de frente, ni hacia arriba se sale
    for (const [x, y, z] of [[2, 0, 0], [-2, 0, 0], [0, 2, 0], [0, -2, 0], [0, 0, 2.5], [0, 0, -2.5]]) assert.ok(aro.s.intersect(disco.s.translate([x, y, z])).volume() > 0.05, `${que}: el disco se sale hacia ${[x, y, z]}`)
    // y da la vuelta completa sobre su eje (a lo ancho) sin rozar
    const T = v("llavero-giratorio", c, "grosor"), cy = (disco.a[1] + disco.b[1]) / 2
    for (const g of [30, 60, 90, 135]) assert.ok(aro.s.intersect(disco.s.translate([0, -cy, -T / 2]).rotate([g, 0, 0]).translate([0, cy, T / 2])).volume() < 0.02, `${que}: roza al girar ${g}°`)
  }
})

test("soporte de consola: entra, no se va hacia atrás y el cable tiene por dónde salir", async () => {
  const { Manifold } = await manifold()
  for (const c of [{}, { grosor: 12, angulo: 55 }, { grosor: 45, angulo: 78, repisa: 20 }, { ancho: 90, cable: 24 }] as Record<string, number>[]) {
    const id = "soporte-consola", q = (k: string) => v(id, c, k), s = await solido((await arma(id, c)).tris), y = s.boundingBox().min[1], a = (q("angulo") * Math.PI) / 180, ys = y + 4 + q("grosor") / Math.sin(a) + 0.8
    const equipo = Manifold.cube([q("ancho") + 20, 110, q("grosor")]).translate([-q("ancho") / 2 - 10, 0, 0]).rotate([q("angulo"), 0, 0]).translate([0, ys, q("repisa") + 0.02])
    const puesto = equipo.translate([0, -0.02, q("repisa") + 0.02 - equipo.boundingBox().min[2]])
    assert.ok(s.intersect(puesto).volume() < 0.5, `consola ${JSON.stringify(c)}: no entra (${s.intersect(puesto).volume()})`)
    const medio = ys + (55 * Math.cos(a) - (q("grosor") / 2) * Math.sin(a))
    assert.ok(medio > y && medio < s.boundingBox().max[1], `consola ${JSON.stringify(c)}: se va para atrás`)
    assert.ok(s.intersect(Manifold.cube([8, 200, 5]).translate([-4, ys - 4, 0.5])).volume() < 0.01, `consola ${JSON.stringify(c)}: el cable no sale por atrás`)
  }
})

test("gancho bajo el escritorio: queda lugar para colgar y las dos pijas pasan", async () => {
  const { Manifold } = await manifold()
  for (const c of [{}, { largo: 30, caida: 25, ancho: 16 }, { largo: 110, caida: 80, ancho: 40 }] as Record<string, number>[]) {
    const r = await arma("gancho-bajo-escritorio", c), s = await solido(r.tris), L = v("gancho-bajo-escritorio", c, "largo"), ca = v("gancho-bajo-escritorio", c, "caida"), A = v("gancho-bajo-escritorio", c, "ancho"), que = `gancho ${JSON.stringify(c)}`
    // en las medidas del modelo: la placa arriba (y = 0), el brazo abajo
    const dx = -(L - 4) / 2, dy = r.medidas[1] / 2
    assert.ok(Math.abs(r.medidas[1] - (5 + ca + 8)) < 0.01 && Math.abs(r.medidas[0] - (L + 52)) < 0.01, `${que}: mide ${r.medidas}`)
    assert.ok(s.intersect(Manifold.cube([L - 25, ca - 0.6, A]).translate([16.5 + dx, -5 - ca + 0.3 + dy, 0])).volume() < 0.01, `${que}: no queda lugar para colgar`)
    for (const x of [-18, L + 14]) {
      assert.ok(s.intersect(Manifold.cube([3, 9, 3]).translate([x - 1.5 + dx, -7 + dy, A / 2 - 1.5])).volume() < 0.01, `${que}: la pija de x = ${x} no pasa`)
      // la cabeza se esconde: abajo el hoyo es más ancho
      assert.ok(s.intersect(Manifold.cube([8, 0.6, 1]).translate([x - 4 + dx, -5 + dy, A / 2 - 0.5])).volume() < 0.4, `${que}: sin avellanado en x = ${x}`)
    }
    // la punta sube para que no se resbale lo colgado
    assert.ok(s.intersect(Manifold.cube([2, 6, A]).translate([L - 1 + dx, -5 - ca + 1 + dy, 0])).volume() > 5, `${que}: sin punta`)
  }
})
