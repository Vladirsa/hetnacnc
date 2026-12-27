// Pruebas de accesorios para el auto, baño y refacciones:
// `npx tsx --tsconfig tsconfig.json --test src/lib/generador/modelos3dAutoHogar.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { MODELOS, type Modelo3D } from "./modelos3d"
import { colgando, letrero, manifold, revisar, solido } from "./modelos3d.pruebas"
import { MODELOS_AUTO_HOGAR } from "./modelos3dAutoHogar"
import type { P } from "./vectores"

const TODOS = MODELOS_AUTO_HOGAR
const deId = (id: string): Modelo3D => TODOS.find((x) => x.id === id)!
const arma = (id: string, c: Record<string, number> = {}, n?: P[][]) => { const m = deId(id); return revisar(m, Math.round(c.piezas ?? m.params.find((p) => p.k === "piezas")?.def ?? 1), c, n) }
const v = (id: string, c: Record<string, number>, k: string) => c[k] ?? deId(id).params.find((p) => p.k === k)!.def
const RAD = Math.PI / 180

for (const m of TODOS)
  test(`${m.id}: de fábrica y con cada medida en sus dos topes, con y sin nombre`, async () => {
    const tope = (q: "min" | "max") => Object.fromEntries(m.params.map((p) => [p.k, p[q]]))
    const casos: Record<string, number>[] = [{}, ...m.params.flatMap((p) => (p.opciones ? p.opciones.map((_, i) => ({ [p.k]: i })) : [{ [p.k]: p.min }, { [p.k]: p.max }])), tope("min"), tope("max")]
    // los dos tipos con las dos formas, y la perilla de tornillo en chico y en grande
    if (m.id === "tapon-regaton") casos.push({ tipo: 1, forma: 1 }, { tipo: 0, forma: 1, dentro: 8, fuera: 10 }, { tipo: 1, forma: 1, dentro: 58, fuera: 60, hondo: 40 })
    if (m.id === "perilla-electrodomestico") casos.push({ eje: 1, diametro: 20, diametroEje: 10 }, { eje: 1, diametro: 60, alto: 35, hondo: 20 }, { eje: 0, plano: 9.5, diametroEje: 4 })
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

test("ningún modelo repite el id de otro del estudio", () => {
  const vistos = new Set<string>()
  for (const m of MODELOS) { assert.ok(!vistos.has(m.id), `${m.id} está dos veces`); vistos.add(m.id) }
})

test("adaptador de portavasos: entra en el hueco del coche y el termo entra en él", async () => {
  const { Manifold } = await manifold(), id = "adaptador-portavasos"
  for (const c of [{}, { hueco: 55, hondo: 30, termo: 115 }, { hueco: 90, hondo: 80, termo: 75, alto: 40 }, { asa: 40 }, { asa: 12, termo: 75 }] as Record<string, number>[]) {
    const q = (k: string) => v(id, c, k), r = await arma(id, c), s = await solido(r.tris), que = `adaptador ${JSON.stringify(c)}`
    const R = q("termo") / 2 + 0.75 + 2.8, sube = Math.max(0, R - (q("hueco") / 2 - 0.25)), zf = q("hondo") + sube + 0.5
    assert.ok(Math.abs(r.medidas[2] - (zf + q("alto"))) < 0.01, `${que}: mide ${r.medidas[2]} de alto`)
    const coche = (d: number) => Manifold.cylinder(q("hondo") - 0.02, 80, 80, 96).subtract(Manifold.cylinder(q("hondo") + 2, d / 2, d / 2, 96).translate([0, 0, -1]))
    assert.ok(s.intersect(coche(q("hueco"))).volume() < 0.01, `${que}: no entra en el portavasos`)
    assert.ok(s.intersect(coche(q("hueco") - 2)).volume() > 1, `${que}: queda bailando en el portavasos`)
    const termo = Manifold.cylinder(200, q("termo") / 2, q("termo") / 2, 96)
    assert.ok(s.intersect(termo.translate([0, 0, zf + 0.01])).volume() < 0.01, `${que}: el termo no entra`)
    assert.ok(s.intersect(termo.translate([0, 0, zf - 2])).volume() > 100, `${que}: el vaso no tiene fondo`)
    // el asa sale por su ranura (la pieza va girada 45°)
    if (q("asa") > 0) assert.ok(s.intersect(Manifold.cube([R + 5, q("asa") - 0.4, 300]).translate([0, -(q("asa") - 0.4) / 2, zf + 12.1]).rotate([0, 0, 45])).volume() < 0.01, `${que}: la ranura del asa está tapada`)
  }
})

test("gancho de cabecera: el tubo cabe en su hueco, no se sale solo y el gancho abre lo pedido", async () => {
  const { Manifold } = await manifold(), id = "gancho-cabecera"
  for (const c of [{}, { tubo: 9, abertura: 14, caida: 30, ancho: 8 }, { tubo: 16, abertura: 40, caida: 90, ancho: 20 }] as Record<string, number>[]) {
    const q = (k: string) => v(id, c, k), r = await arma(id, c), s = await solido(r.tris), b = s.boundingBox(), que = `cabecera ${JSON.stringify(c)}`
    const d = q("tubo"), Rb = d / 2 + 3.5, zc = 3.5 + d / 2, rr = q("abertura") / 2 + 3.5, C = q("caida"), X = b.min[0] + Rb, Y = b.max[1] - 16
    assert.ok(Math.abs(r.medidas[1] - (16 + C + rr + 3.5)) < 0.05, `${que}: mide ${r.medidas[1]} de largo`)
    // el tubo de la cabecera es largo: pasa de lado a lado sin topar con la tira del gancho
    const tubo = Manifold.cylinder(300, d / 2, d / 2, 96).rotate([-90, 0, 0]).translate([X, Y - 200, zc])
    assert.ok(s.intersect(tubo).volume() < 0.01, `${que}: el tubo no cabe`)
    // la boca es más angosta que el tubo: para sacarlo hay que abrirla
    assert.ok(s.intersect(tubo.translate([0, 0, 0.3 * d])).volume() > 0.3, `${que}: el tubo se sale solo (${s.intersect(tubo.translate([0, 0, 0.3 * d])).volume()})`)
    assert.ok(s.intersect(Manifold.cube([q("abertura") - 0.4, 8, q("ancho")]).translate([X + Rb + 6.7, Y - C + 1, 0])).volume() < 0.01, `${que}: el gancho abre menos de lo pedido`)
    assert.ok(s.intersect(Manifold.cube([q("abertura") + 1.5, 8, q("ancho")]).translate([X + Rb + 6.2, Y - C + 1, 0])).volume() > 1, `${que}: el gancho abre de más`)
  }
})

test("soporte de rejilla: el celular entra en la cuna y la aleta entre los dos dedos", async () => {
  const { Manifold } = await manifold(), id = "soporte-celular-rejilla"
  for (const c of [{}, { angulo: 0, aleta: 1.2, grosor: 8 }, { angulo: 30, aleta: 6, grosor: 18, alto: 120 }, { angulo: 30, alto: 60, ancho: 45 }] as Record<string, number>[]) {
    const q = (k: string) => v(id, c, k), s = await solido((await arma(id, c)).tris), b = s.boundingBox(), que = `rejilla ${JSON.stringify(c)}`
    const a = q("angulo") * RAD, g = q("grosor") + 1, A = q("ancho"), sep = Math.max(0.8, q("aleta") - 0.2), vf = q("alto") * 0.55, u0 = (vf + sep / 2 + 2.6) * Math.tan(a) + 3 / Math.cos(a) - 3
    // dónde quedó el origen del perfil: su punto más bajo y el de más a la izquierda son esquinas de la repisa
    const X = b.min[0] + (g + 3) * Math.cos(a) + 3 * Math.sin(a), Y = b.min[1] + 3 * (Math.sin(a) + Math.cos(a))
    const celular = (du: number) => Manifold.cube([q("grosor"), 80, A + 10]).translate([-q("grosor") - 0.5 + du, 0.05, -5]).rotate([0, 0, -q("angulo")]).translate([X, Y, 0])
    assert.ok(s.intersect(celular(0)).volume() < 0.01, `${que}: el celular no entra (${s.intersect(celular(0)).volume()})`)
    assert.ok(s.intersect(celular(2)).volume() > 5 && s.intersect(celular(-2)).volume() > 5, `${que}: la cuna no detiene al celular`)
    const aleta = (t: number) => Manifold.cube([34, t, A]).translate([X + u0 + 6, Y + vf - t / 2, 0])
    assert.ok(s.intersect(aleta(sep - 0.1)).volume() < 0.01, `${que}: la aleta no entra entre los dedos`)
    assert.ok(s.intersect(aleta(sep + 0.8)).volume() > 1, `${que}: los dedos no aprietan la aleta`)
    // los dedos salen 20 mm libres para agarrar la aleta
    assert.ok(b.max[0] - (X + u0 + 5) > 19.9, `${que}: los dedos salen ${b.max[0] - (X + u0 + 5)}`)
  }
})

test("jabonera y porta cepillos: el agua tiene por dónde salir y cada cosa entra", async () => {
  const { Manifold } = await manifold()
  for (const c of [{}, { largo: 100, ancho: 70, alto: 22, barras: 3 }, { largo: 180, ancho: 130, alto: 45, barras: 8 }] as Record<string, number>[]) {
    const id = "jabonera-drenaje", q = (k: string) => v(id, c, k), s = await solido((await arma(id, c)).tris), b = s.boundingBox(), que = `jabonera ${JSON.stringify(c)}`
    const L = q("largo"), W = q("ancho"), X = b.min[0] + 12, Y = b.min[1], yb = W / 2 - 8
    const jabon = Manifold.cube([L - 40, W - 30, 12]).translate([X + 20, Y + 15, 13.01])
    assert.ok(s.intersect(jabon).volume() < 0.01, `${que}: el jabón no entra`)
    assert.ok(s.intersect(jabon.translate([0, 0, -1])).volume() > 1, `${que}: el jabón no descansa en las barras`)
    // el piso baja hacia el pico y el pico está abierto
    const gota = Manifold.cube([1, 3, 0.5])
    assert.ok(s.intersect(gota.translate([X + 3, Y + 12, 5.3])).volume() < 1e-4, `${que}: el piso no baja del lado del pico`)
    assert.ok(s.intersect(gota.translate([X + L - 5, Y + 12, 5.3])).volume() > 0.5, `${que}: el piso no sube del otro lado`)
    assert.ok(s.intersect(Manifold.cube([16, 14, 4]).translate([X - 11.5, Y + yb + 1, 5.1])).volume() < 0.01, `${que}: el pico está tapado`)
    assert.ok(s.intersect(Manifold.cube([10, 14, 1]).translate([X - 11, Y + yb + 1, 0])).volume() > 100, `${que}: el pico no llega a la cama`)
  }
  for (const c of [{}, { cepillos: 2, hueco: 14, alto: 70 }, { cepillos: 6, hueco: 32, alto: 130 }] as Record<string, number>[]) {
    const id = "porta-cepillos", q = (k: string) => v(id, c, k), r = await arma(id, c), s = await solido(r.tris), d = q("hueco"), n = q("cepillos"), F = d + 7, W = n * (d + 3) + 3, que = `cepillos ${JSON.stringify(c)}`
    assert.ok(Math.abs(r.medidas[0] - W) < 0.01 && Math.abs(r.medidas[1] - F) < 0.01, `${que}: mide ${r.medidas}`)
    for (let i = 0; i < n; i++) {
      const x = 3 + d / 2 + i * (d + 3) - W / 2
      assert.ok(s.intersect(Manifold.cylinder(200, d / 2 - 0.2, d / 2 - 0.2, 64).translate([x, 0.5, 2.45])).volume() < 0.01, `${que}: el cepillo ${i} no entra`)
      assert.ok(s.intersect(Manifold.cube([4, F / 2, 3.5]).translate([x - 2, 0.5, 2.6])).volume() < 0.01, `${que}: el hueco ${i} no escurre`)
    }
  }
})

test("perilla: el eje en D entra y no patina; el redondo entra y el tornillo lo alcanza", async () => {
  const { Manifold } = await manifold(), id = "perilla-electrodomestico"
  for (const c of [{}, { marca: 1 }, { diametroEje: 4, plano: 2.5, diametro: 20, alto: 12 }, { diametroEje: 10, plano: 8, holgura: 0.5, hondo: 20, alto: 35 }, { eje: 1 }, { eje: 1, diametro: 20, diametroEje: 10, marca: 1 }, { eje: 1, diametro: 60, alto: 35, hondo: 20 }] as Record<string, number>[]) {
    const q = (k: string) => v(id, c, k), s = await solido((await arma(id, c)).tris), que = `perilla ${JSON.stringify(c)}`
    // el centro del eje es el de la cara de abajo (la muesca de la marca mueve la caja de la pieza entera)
    const cara = s.trimByPlane([0, 0, -1], -0.3).boundingBox(), cx = (cara.min[0] + cara.max[0]) / 2, cy = (cara.min[1] + cara.max[1]) / 2
    const de = q("diametroEje"), H = q("alto"), hondo = Math.min(q("hondo"), H - 3), redondo = Manifold.cylinder(hondo + 5, de / 2, de / 2, 64)
    const eje = q("eje") === 0 ? redondo.intersect(Manifold.cube([de, de + 2, hondo + 6]).translate([q("plano") - de / 2 - de, -de / 2 - 1, -0.5])) : redondo
    const puesto = (e: any, dz = 0) => s.intersect(e.translate([cx, cy, H - hondo + 0.03 + dz])).volume()
    assert.ok(puesto(eje) < 0.01, `${que}: el eje no entra (${puesto(eje)})`)
    assert.ok(puesto(eje, -1.5) > 0.5, `${que}: el hoyo no tiene fondo`)
    if (q("eje") === 0) {
      assert.ok(puesto(redondo) > 0.5, `${que}: el hoyo no tiene su lado plano`)
      assert.ok(puesto(eje.rotate([0, 0, 90])) > 0.5, `${que}: el eje en D patina`)
    } else {
      const zt = H - Math.max(4, hondo / 2), D = q("diametro")
      assert.ok(s.intersect(Manifold.cylinder(q("diametro"), 1.25, 1.25, 24).rotate([0, 90, 0]).translate([cx, cy, zt])).volume() < 0.01, `${que}: el tornillo no pasa`)
      assert.ok(zt > H - hondo + 1.3 && zt < H - 1.3, `${que}: el tornillo no cae en el eje (${zt})`)
      // la caja de la cabeza del tornillo no rompe la cara de atrás
      if (D / 2 - de / 2 - 6.5 > 3) { const techo = s.intersect(Manifold.cube([1, 1, 0.4], true).translate([cx + de / 2 + 8, cy, H - 0.3])).volume(); assert.ok(techo > 0.39, `${que}: la caja del tornillo rompe la cara (${techo})`) }
    }
  }
})

test("tapón, regatón y nivelador: la pieza corresponde a la medida del tubo y del tornillo", async () => {
  const { Manifold } = await manifold()
  for (const c of [{}, { forma: 1 }, { dentro: 8, fuera: 10, hondo: 8 }, { dentro: 58, fuera: 60, hondo: 40, forma: 1 }, { dentro: 30, fuera: 25 }] as Record<string, number>[]) {
    const id = "tapon-regaton", q = (k: string) => v(id, c, k), F = Math.max(q("fuera"), q("dentro") + 1.6), que = `tapón ${JSON.stringify(c)}`
    const r = await arma(id, { ...c, tipo: 0, piezas: 1 }), s = await solido(r.tris), cuerpo = s.trimByPlane([0, 0, 1], 3.3).boundingBox()
    // la cabeza tapa el tubo; el cuerpo entra y los dientes aprietan un cuarto de milímetro por lado
    assert.ok(Math.abs(r.medidas[0] - F) < 0.05 && Math.abs(r.medidas[2] - (q("hondo") + 3)) < 0.01, `${que}: mide ${r.medidas}`)
    assert.ok(Math.abs(cuerpo.max[0] - cuerpo.min[0] - (q("dentro") + 0.5)) < 0.05, `${que}: los dientes miden ${cuerpo.max[0] - cuerpo.min[0]}`)
    const liso = s.trimByPlane([0, 0, 1], 3.3).trimByPlane([0, 0, -1], -4.3).boundingBox()
    assert.ok(Math.abs(liso.max[0] - liso.min[0] - (q("dentro") - 1)) < 0.05, `${que}: el cuerpo mide ${liso.max[0] - liso.min[0]}`)
    const t = await arma(id, { ...c, tipo: 1, piezas: 1 }), funda = await solido(t.tris), tubo = q("forma") ? Manifold.cube([F, F, 100], true).intersect(Manifold.cube([F * Math.SQRT2 - 2.2, F * Math.SQRT2 - 2.2, 100], true).rotate([0, 0, 45])).translate([0, 0, 50]) : Manifold.cylinder(100, F / 2, F / 2, 64)
    assert.ok(Math.abs(t.medidas[0] - (F + 5.2)) < 0.05 && Math.abs(t.medidas[2] - (q("hondo") + 4)) < 0.01, `${que}: el regatón mide ${t.medidas}`)
    assert.ok(funda.intersect(tubo.translate([0, 0, 4.02])).volume() < 0.01, `${que}: el tubo no entra en el regatón (${funda.intersect(tubo.translate([0, 0, 4.02])).volume()})`)
    assert.ok(funda.intersect(tubo.translate([0, 0, 2])).volume() > 10, `${que}: el regatón no tiene fondo`)
  }
  const TORNILLOS = [[6, 10, 4], [8, 13, 5.3], [10, 17, 6.4], [6.35, 11.1, 4.2], [7.94, 12.7, 5.4], [9.53, 14.3, 6.2]]
  for (const [i, [cuerpo, caras, cabeza]] of TORNILLOS.entries())
    for (const c of [{}, { base: 25, alto: 12 }, { base: 80, alto: 50 }] as Record<string, number>[]) {
      const id = "nivelador-mueble", r = await arma(id, { ...c, tornillo: i, piezas: 1 }), s = await solido(r.tris), H = v(id, c, "alto"), que = `nivelador ${i} ${JSON.stringify(c)}`
      const tornillo = Manifold.cylinder(cabeza, caras / 2 / Math.cos(Math.PI / 6), caras / 2 / Math.cos(Math.PI / 6), 6).translate([0, 0, H - cabeza - 1.45]).add(Manifold.cylinder(30, cuerpo / 2, cuerpo / 2, 48).translate([0, 0, H - 2]))
      assert.ok(s.intersect(tornillo).volume() < 0.01, `${que}: el tornillo no entra (${s.intersect(tornillo).volume()})`)
      // la cabeza queda atrapada: no gira dentro de la pata ni se pasa de largo
      assert.ok(s.intersect(tornillo.rotate([0, 0, 30])).volume() > 0.5, `${que}: la cabeza gira dentro de la pata`)
      assert.ok(s.intersect(tornillo.translate([0, 0, -2])).volume() > 5, `${que}: la cabeza se pasa de largo`)
      // bajo la cabeza queda plástico macizo (3 mm o más) hasta el piso: ése carga el peso
      const piso = H - cabeza - 1.5, macizo = s.intersect(Manifold.cylinder(piso, cuerpo / 2, cuerpo / 2, 48)).volume()
      assert.ok(piso >= 3 && macizo > 0.99 * Math.PI * (cuerpo / 2) ** 2 * piso * 0.99, `${que}: bajo la cabeza quedan ${piso} mm y ${macizo} mm³`)
      assert.ok(Math.abs(r.medidas[0] - v(id, c, "base")) < 0.05 && Math.abs(r.medidas[2] - H) < 0.01, `${que}: mide ${r.medidas}`)
    }
})
