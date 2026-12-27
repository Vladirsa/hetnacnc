// Pruebas de la serpiente articulada, la caja para mazo, las bases, las losetas y el silbato:
// `npx tsx --tsconfig tsconfig.json --test src/lib/generador/modelos3dJuguetes.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { type Modelo3D, limpiarValores, valoresIniciales } from "./modelos3d"
import { colgando, letrero, manifold, revisar, solido } from "./modelos3d.pruebas"
import { MODELOS_JUGUETES, medidasSerpiente, medidasSilbato } from "./modelos3dJuguetes"
import type { P } from "./vectores"

const TODOS = MODELOS_JUGUETES
const deId = (id: string): Modelo3D => TODOS.find((x) => x.id === id)!
const v = (id: string, c: Record<string, number>, k: string) => c[k] ?? deId(id).params.find((p) => p.k === k)!.def
/** Cuántos cuerpos sueltos debe traer: los eslabones, la caja con su tapa y sus dos ruedas, o las piezas del lote. */
const cuantas = (id: string, c: Record<string, number>) => (id === "serpiente-articulada" ? v(id, c, "eslabones") : id === "caja-mazo-contador" ? 4 : Math.round(c.piezas ?? deId(id).params.find((p) => p.k === "piezas")?.def ?? 1))
const arma = (id: string, c: Record<string, number> = {}, n?: P[][]) => revisar(deId(id), cuantas(id, c), c, n)
const RAD = Math.PI / 180
const vol = (a: any, b: any): number => a.intersect(b).volume()
/** Las 26 direcciones de un cubo: para ver que una pieza no se zafa hacia ningún lado. */
const RUMBOS = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z) => [x, y, z]))).filter((d) => d.some(Boolean)).map((d) => { const l = Math.hypot(...d); return d.map((q) => q / l) })

for (const m of TODOS)
  test(`${m.id}: de fábrica y con cada medida en sus dos topes, con y sin nombre`, async () => {
    const tope = (q: "min" | "max") => Object.fromEntries(m.params.map((p) => [p.k, p[q]]))
    const casos: Record<string, number>[] = [{}, ...m.params.flatMap((p) => (p.opciones ? p.opciones.map((_, i) => ({ [p.k]: i })) : [{ [p.k]: p.min }, { [p.k]: p.max }])), tope("min"), tope("max")]
    if (m.id === "bases-miniaturas") casos.push({ forma: 1, tapa: 1, iman: 5 }, { forma: 2, tapa: 1, iman: 10, diametro: 20 }, { forma: 2, iman: 6, alto: 2.4 })
    for (const c of casos) {
      const liso = await arma(m.id, c)
      assert.equal(liso.deNombre, 0)
      for (const n of m.conNombre ? [2, 10] : []) {
        const r = await arma(m.id, c, letrero(n))
        assert.ok(r.deNombre >= n * 12, `${m.id} ${JSON.stringify(c)}: el nombre no quedó marcado (${r.deNombre})`)
        assert.ok(r.volumen > liso.volumen + 0.005, `${m.id} ${JSON.stringify(c)}: el nombre de ${n} letras no se ve`)
        r.medidas.forEach((x, i) => assert.ok(x - liso.medidas[i] < 1.3, `${m.id} ${JSON.stringify(c)}: el nombre se sale (${liso.medidas} → ${r.medidas})`))
      }
      // lo único que cruza de puente: en el silbato, el techo de la cámara (8 mm), el del canal (1.5 mm) y el de la ventana; las muescas de la tapa del mazo, y el hueco del imán
      const mal = colgando(liso.tris), limite = m.id === "bases-miniaturas" && (c.iman ?? 0) > 0 ? 0.08 : m.id === "silbato-nombre" ? 0.035 : 0.012
      assert.ok(mal < limite, `${m.id} ${JSON.stringify(c)}: ${(mal * 100).toFixed(1)} % en el aire`)
    }
  })

test("serpiente: los eslabones no se funden, giran a los dos lados y no se zafan", async () => {
  const id = "serpiente-articulada", m = deId(id)
  for (const c of [{}, { eslabones: 4, ancho: 12, holgura: 0.6 }, { eslabones: 20, ancho: 22, holgura: 0.3 }, { ancho: 12, holgura: 0.3 }, { ancho: 22, holgura: 0.6 }] as Record<string, number>[]) {
    const q = medidasSerpiente(limpiarValores(m, { ...valoresIniciales(m), ...c })), r = await arma(id, c), s = await solido(r.tris), que = `serpiente ${JSON.stringify(c)}`
    const cuerpos: any[] = s.decompose().sort((a: any, b: any) => b.volume() - a.volume())
    assert.equal(cuerpos.length, q.n, `${que}: cuerpos`)
    assert.ok(q.tope >= 15 && q.giro <= q.tope - 5, `${que}: gira ${q.tope}° y sale doblada ${q.giro}°`)
    // la cabeza (el cuerpo más grande) queda derecha: de ahí sale dónde quedó cada eje
    const b = cuerpos[0].boundingBox(), fin = -q.rumbo[q.n - 1] * RAD, gira = ([x, y]: number[]) => [x * Math.cos(fin) - y * Math.sin(fin), x * Math.sin(fin) + y * Math.cos(fin)]
    // (por atrás la boca le quita la punta al círculo: empieza en los dos cuernos)
    const cabeza = gira(q.origen[q.n - 1]), dx = b.min[0] + (q.W / 2) * Math.cos(q.boca * RAD) - cabeza[0], dy = (b.min[1] + b.max[1]) / 2 - cabeza[1]
    const ejes = q.origen.slice(1).map((o) => { const [x, y] = gira(o); return [x + dx, y + dy] })
    const { Manifold } = await manifold(), eslabon = (i: number) => (i === q.n - 1 ? cuerpos[0] : cuerpos.find((x) => vol(x, Manifold.cylinder(q.T, q.r1 / 2, q.r1 / 2, 16).translate([ejes[i][0], ejes[i][1], 0])) > 0.1))
    const girado = (x: any, [ex, ey]: number[], grados: number) => x.translate([-ex, -ey, 0]).rotate([0, 0, grados]).translate([ex, ey, 0])
    for (let i = 0; i < q.n - 1; i++) {
      const a = eslabon(i), z = eslabon(i + 1), eje = ejes[i], junta = `${que}, junta ${i}`
      assert.ok(a && z && a !== z, `${junta}: no encuentro los dos eslabones`)
      assert.ok(vol(a, z) < 1e-6, `${junta}: se enciman`)
      const aire = a.minGap(z, 3)
      assert.ok(aire > q.g - 0.03 && aire < q.g + 0.2, `${junta}: entre los dos quedan ${aire} mm`)
      // gira libre hasta 3° antes de su tope hacia los dos lados, y el tope lo para
      for (const lado of [1, -1]) {
        for (const t of [0.5, 1]) assert.ok(vol(a, girado(z, eje, lado * t * (q.tope - 3) - q.giro)) < 1e-6, `${junta}: no gira ${lado * t * (q.tope - 3)}°`)
        assert.ok(vol(a, girado(z, eje, lado * (q.tope + 6) - q.giro)) > 0.01, `${junta}: no tiene tope`)
      }
      for (const d of RUMBOS) assert.ok(vol(a, z.translate(d.map((x) => 3 * x) as [number, number, number])) > 0.01, `${junta}: se zafa hacia ${d}`)
    }
  }
  // de fábrica cabe en una cama de 220 mm
  assert.ok(Math.max(...(await arma(id)).medidas) < 200)
})

test("caja para mazo: las cartas caben, la tapa corre, cierra y truena, y las ruedas giran sin salirse", async () => {
  const { Manifold } = await manifold(), id = "caja-mazo-contador"
  for (const c of [{}, { ancho: 56, largo: 80, cartas: 20, grosor10: 3 }, { ancho: 95, largo: 130, cartas: 110, grosor10: 9 }] as Record<string, number>[]) {
    const q = (k: string) => v(id, c, k), r = await arma(id, c), s = await solido(r.tris), que = `mazo ${JSON.stringify(c)}`
    const [caja, tapa, ...ruedas]: any[] = s.decompose().sort((a: any, b: any) => b.volume() - a.volume())
    const W = q("ancho") + 1.5, L = q("largo") + 1.5, mazo = (q("cartas") * q("grosor10")) / 10, w = 4.4, T = 4, zc = 2 + mazo + 2, Wo = W + 2 * w, o = caja.boundingBox().min
    assert.ok(Math.abs(r.medidas[2] - (zc + T)) < 0.01, `${que}: mide ${r.medidas}`)
    const cartas = Manifold.cube([q("ancho"), q("largo"), mazo + 1.9]).translate([o[0] + w + 0.75, o[1] + w + 0.75, 2.01])
    assert.ok(vol(caja, cartas) < 1e-6, `${que}: las cartas no caben`)
    assert.ok(vol(caja, cartas.translate([0, 0, -1])) > 100 && vol(caja, cartas.translate([1.5, 0, 0])) > 1 && vol(caja, cartas.translate([0, 1.5, 0])) > 1, `${que}: la caja no tiene fondo o paredes`)
    // la tapa en su lugar: no estorba a las cartas ni a la caja, y sólo sale por el frente
    const puesta = tapa.translate([-(Wo + 6), 0, zc]), cerrada = (dx: number, dy: number, dz: number) => vol(caja, puesta.translate([dx, dy, dz]))
    assert.ok(cerrada(0, 0, 0) < 1e-6 && vol(puesta, cartas) < 1e-6, `${que}: la tapa no cierra (${cerrada(0, 0, 0)})`)
    assert.ok(vol(puesta, Manifold.cube([20, 2, 0.2]).translate([o[0] + Wo / 2 - 10, o[1] + 0.5, zc + T - 0.21])) > 7.99 && puesta.boundingBox().max[2] < zc + T + 3.1 && Math.abs(puesta.boundingBox().min[1] - o[1]) < 0.01, `${que}: la tapa no queda al ras`)
    assert.ok(cerrada(0, 0, 1) > 1 && cerrada(1, 0, 0) > 1 && cerrada(-1, 0, 0) > 1 && cerrada(0, 1, 0) > 1, `${que}: la tapa se sale por donde no debe`)
    // al correrla, lo único que roza es el bordo que la detiene cerrada (truena al entrar en su muesca)
    for (const d of [3, 20, L / 2, L + w]) { const roce = cerrada(0, -d, 0); assert.ok(roce > 0.05 && roce < 4, `${que}: al correrla ${d} mm roza ${roce} mm³`) }
    assert.ok(cerrada(0, -(L + 2 * w + 3), 0) < 1e-6, `${que}: la tapa no sale`)
    assert.equal(ruedas.length, 2)
    for (const rueda of ruedas) {
      const b = rueda.boundingBox(), cx = (b.min[0] + b.max[0]) / 2, cy = (b.min[1] + b.max[1]) / 2, gira = (g: number) => rueda.translate([-cx, -cy, 0]).rotate([0, 0, g]).translate([cx, cy, 0])
      assert.ok(Math.abs(b.max[0] - b.min[0] - (b.max[1] - b.min[1])) < 0.05 && b.max[0] - b.min[0] > 22, `${que}: la rueda mide ${b.max[0] - b.min[0]}`)
      for (const g of [0, 18, 36, 90, 201]) assert.ok(vol(tapa, gira(g)) < 1e-6, `${que}: la rueda no gira ${g}°`)
      const aire = rueda.minGap(tapa, 2)
      assert.ok(aire > 0.3 && aire < 0.5, `${que}: entre la rueda y la tapa quedan ${aire} mm`)
      for (const d of RUMBOS) assert.ok(vol(tapa, rueda.translate(d.map((x) => 2 * x) as [number, number, number])) > 0.01, `${que}: la rueda se zafa hacia ${d}`)
      // arriba lleva sus diez números y la perilla, cada uno por su lado
      assert.equal(rueda.trimByPlane([0, 0, 1], T + 0.05).decompose().length, 11, `${que}: números de la rueda`)
    }
  }
})

test("bases para miniaturas: miden lo pedido, la pestaña pasa por la ranura y el imán entra por abajo", async () => {
  const { Manifold } = await manifold(), id = "bases-miniaturas"
  for (const c of [{ tapa: 1, iman: 5 }, { forma: 1, tapa: 1, iman: 3 }, { forma: 2, diametro: 40, alto: 4 }, { forma: 0, diametro: 80, alto: 6, tapa: 1, ranura: 4, iman: 10 }, { forma: 2, diametro: 20, alto: 2.4, tapa: 1, ranura: 1, iman: 6 }, { iman: 8 }] as Record<string, number>[]) {
    const q = (k: string) => v(id, c, k), r = await arma(id, { ...c, piezas: 1 }), s = await solido(r.tris), D = q("diametro"), H = q("alto"), que = `base ${JSON.stringify(c)}`
    // la hexagonal se mide entre caras: de punta a punta es más ancha
    assert.ok(Math.abs(r.medidas[1] - D) < 0.05 && Math.abs(r.medidas[0] - (q("forma") === 1 ? D / Math.cos(Math.PI / 6) : D)) < 0.05 && Math.abs(r.medidas[2] - H) < 0.01, `${que}: mide ${r.medidas}`)
    const arriba = s.trimByPlane([0, 0, 1], H - 0.02).boundingBox()
    assert.ok(Math.abs(arriba.max[1] - arriba.min[1] - (D - 0.8 * H)) < 0.1, `${que}: arriba mide ${arriba.max[1] - arriba.min[1]}`)
    const mata = 0.4 * H, largo = D - 2 * mata - 5
    if (q("tapa")) {
      const pestana = (ancho: number) => Manifold.cube([largo - 2 * q("ranura"), ancho, 20], true)
      assert.ok(vol(s, pestana(q("ranura") - 0.1)) < 1e-6, `${que}: la pestaña no pasa`)
      assert.ok(vol(s, pestana(q("ranura") + 0.6)) > 0.5, `${que}: la ranura quedó más ancha`)
    } else assert.ok(vol(s, Manifold.cube([D / 3, D / 3, 0.5], true).translate([0, 0, H - 0.3])) > (D * D) / 18 - 0.01, `${que}: la tapa no es lisa`)
    const libre = q("tapa") ? D / 2 - mata - q("ranura") / 2 - 2.4 : D - 2 * mata - 3, iman = Math.min(q("iman"), libre)
    if (iman >= 2) {
      const y = q("tapa") ? q("ranura") / 2 + 1.2 + iman / 2 : 0, hondo = Math.min(2.2, H - 1), disco = Manifold.cylinder(hondo, iman / 2, iman / 2, 48).translate([0, y, -0.01])
      assert.ok(vol(s, disco) < 1e-6, `${que}: el imán no entra`)
      assert.ok(vol(s, disco.translate([0, 0, 1])) > 0.5 && H - hondo >= 0.99, `${que}: el hueco del imán no tiene techo`)
      assert.ok(vol(s, Manifold.cylinder(hondo, iman / 2 + 0.7, iman / 2 + 0.7, 48).translate([0, y, 0])) > 0.5, `${que}: el imán queda flojo`)
    }
  }
})

test("losetas hexagonales: cada una embona con sus seis vecinas y no se sale de lado", async () => {
  const id = "losetas-hexagonales"
  for (const c of [{}, { caras: 30, alto: 2.4, holgura: 0.1 }, { caras: 100, alto: 10, holgura: 0.4, orilla: 1 }, { orilla: 1 }] as Record<string, number>[]) {
    const q = (k: string) => v(id, c, k), r = await arma(id, { ...c, piezas: 1 }), s = await solido(r.tris), F = q("caras"), g = q("holgura"), que = `loseta ${JSON.stringify(c)}`
    assert.ok(Math.abs(r.medidas[2] - q("alto")) < 0.01, `${que}: mide ${r.medidas}`)
    for (let i = 0; i < 6; i++) {
      const a = (30 + 60 * i) * RAD, d = [Math.cos(a), Math.sin(a)], vecina = (lejos: number, lado: number) => s.translate([d[0] * (F + lejos) - d[1] * lado, d[1] * (F + lejos) + d[0] * lado, 0])
      assert.ok(vol(s, vecina(0, 0)) < 1e-6, `${que}: no embona con la vecina ${i} (${vol(s, vecina(0, 0))})`)
      const aire = s.minGap(vecina(0, 0), 3)
      assert.ok(aire > 0.8 * g && aire < 1.2 * g, `${que}: con la vecina ${i} quedan ${aire} mm`)
      // la cola de milano la detiene: no se separa ni se corre de lado
      assert.ok(vol(s, vecina(1.5, 0)) > 0.05 && vol(s, vecina(0, 1.5)) > 0.05 && vol(s, vecina(0, -1.5)) > 0.05, `${que}: la vecina ${i} se sale`)
    }
  }
  // el lote sale con todas las losetas separadas
  await arma(id, { piezas: 12 })
})

test("silbato: el aire pasa por el canal, sale por la ventana y el filo lo parte a media altura", async () => {
  const { Manifold } = await manifold(), id = "silbato-nombre", m = deId(id)
  for (const c of [{}, { camara: 14, boquilla: 18, ancho: 7 }, { camara: 24, boquilla: 36, ancho: 12 }] as Record<string, number>[]) {
    const q = medidasSilbato(limpiarValores(m, { ...valoresIniciales(m), ...c })), s = await solido((await arma(id, c)).tris), b = s.boundingBox(), que = `silbato ${JSON.stringify(c)}`
    const X = b.min[0], Y = b.max[1] - q.hw - q.t, caja = (x: number, y: number, z: number, dx: number, dy: number, dz: number) => Manifold.cube([dx, dy, dz]).translate([X + x, Y + y, z])
    const lleno = (x: any) => vol(s, x) / x.volume()
    assert.ok(Math.abs(b.max[2] - q.W) < 0.01 && q.techo >= 3, `${que}: mide ${b.max[2]} de ancho`)
    assert.ok(vol(s, caja(-1, 0.05, q.piso + 0.1, q.uw + 1.5, q.hw - 0.1, q.hs - 0.2)) < 1e-6, `${que}: el canal está tapado`)
    assert.ok(lleno(caja(1, -1.2, q.piso + 0.1, q.uw - 3, 1, q.hs - 0.2)) > 0.999 && lleno(caja(1, q.hw + 0.2, q.piso + 0.1, q.uw - 2, 1, q.hs - 0.2)) > 0.999, `${que}: el canal no tiene piso o techo`)
    assert.ok(vol(s, caja(q.uw + 0.05, q.hw / 2 + 0.3, q.piso + 0.1, q.lv - 0.9, 12, q.hs - 0.2)) < 1e-6, `${que}: la ventana está tapada`)
    // justo después de la ventana, el filo ocupa parte del alto del chorro: ni lo deja pasar entero ni lo tapa
    const filo = lleno(caja(q.uw + q.lv + 0.3, 0, q.piso + 0.1, 1.2, q.hw, q.hs - 0.2))
    assert.ok(filo > 0.12 && filo < 0.6, `${que}: el filo ocupa ${filo} del chorro`)
    assert.ok(lleno(caja(q.uw + q.lv + 0.05, q.hw / 2 + 0.35, q.piso + 0.1, 0.3, 0.3, q.hs - 0.2)) < 0.01 && lleno(caja(q.uw + q.lv + 0.05, -0.1, q.piso + 0.1, 0.3, 0.3, q.hs - 0.2)) < 0.01, `${que}: el filo no acaba en punta a media altura`)
    // la cámara: hueca, con piso, techo y pared
    const camara = (r: number, z0: number, h: number) => Manifold.cylinder(h, r, r, 64).translate([X + q.cx, Y + q.cy, z0])
    assert.ok(vol(s, camara(q.rc - 0.1, q.piso + 0.02, q.hs)) < 1e-6 && vol(s, camara(3.9, q.piso, q.hs + q.techo - 0.02)) < 1e-6, `${que}: la cámara no está hueca`)
    assert.ok(lleno(camara(q.rc, 0.05, q.piso - 0.1)) > 0.999 && lleno(camara(q.rc, q.W - q.piso + 0.05, q.piso - 0.1)) > 0.999, `${que}: la cámara no tiene piso o techo`)
    assert.ok(lleno(caja(q.cx - 1, q.cy - q.rc - q.t + 0.1, 0.1, 2, q.t - 0.3, q.W - 0.2)) > 0.999, `${que}: la cámara no tiene pared`)
    // y el cordón pasa por su ojo
    assert.ok(vol(s, Manifold.cylinder(20, 2, 2, 24).translate([X + q.cx + q.rc + q.t + 4.6, Y + q.cy, -5])) < 1e-6, `${que}: el ojo del cordón está tapado`)
    assert.ok(b.max[0] - b.min[0] < 85, `${que}: mide ${b.max[0] - b.min[0]} de largo`)
  }
})
