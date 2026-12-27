// Pruebas de las cosas útiles de la segunda tanda: que cierren, apoyen en la cama, no cuelguen y que
// lo que debe entrar, entre. Corre con: npx tsx --tsconfig tsconfig.json --test src/lib/generador/modelos3dUtiles.test.ts
import assert from "node:assert/strict"
import { test } from "node:test"

import type { Modelo3D } from "./modelos3d"
import { colgando, letrero, manifold, revisar, solido } from "./modelos3d.pruebas"
import { MODELOS_UTILES, medidasAbridor, medidasAutorriego, medidasClip, medidasEngrosador, medidasPastillero } from "./modelos3dUtiles"
import type { P } from "./vectores"

const deId = (id: string): Modelo3D => MODELOS_UTILES.find((x) => x.id === id)!
const v = (id: string, c: Record<string, number>) => ({ ...Object.fromEntries(deId(id).params.map((p) => [p.k, p.def])), ...c })
const DOS = new Set(["maceta-autorriego", "pastillero-semanal"])
const cuantas = (id: string, c: Record<string, number>) => (DOS.has(id) ? 2 : id === "tirador-cierre" ? Math.round(v(id, c).piezas) : 1)
const arma = (id: string, c: Record<string, number> = {}, n?: P[][]) => revisar(deId(id), cuantas(id, c), c, n)
const vol = (a: any, b: any): number => a.intersect(b).volume()
/** El modelo armado y devuelto a las coordenadas en que se dibuja: construirMalla lo centra en la cama. */
const lugar = async (id: string, c: Record<string, number> = {}) => {
  let caja: any
  const m = deId(id), r = await revisar({ ...m, construir: (p, k) => { const s = m.construir(p, k); caja = s.boundingBox(); return s } }, cuantas(id, c), c)
  return { q: v(id, c), r, s: (await solido(r.tris)).translate([(caja.min[0] + caja.max[0]) / 2, (caja.min[1] + caja.max[1]) / 2, caja.min[2]]) }
}
// lo que cruza de puente o cuelga a propósito: la orilla de la maceta de adentro, el ojo de cerradura, los ojos de los cordones y el canal de la tapa
const LIMITE: Record<string, number> = { "maceta-autorriego": 0.03, "maceta-pared": 0.03, "pastillero-semanal": 0.02 }

for (const m of MODELOS_UTILES)
  test(`${m.id}: de fábrica y con cada medida en sus dos topes, con y sin nombre`, async () => {
    const tope = (q: "min" | "max") => Object.fromEntries(m.params.map((p) => [p.k, p[q]]))
    const casos: Record<string, number>[] = [{}, ...m.params.flatMap((p) => (p.opciones ? p.opciones.map((_, i) => ({ [p.k]: i })) : [{ [p.k]: p.min }, { [p.k]: p.max }])), tope("min"), tope("max")]
    if (m.id === "engrane-recto") casos.push(...[1, 2, 3].flatMap((s): Record<string, number>[] => [{ sujecion: s }, { sujecion: s, maza: 12, barreno: 8, plano: 6 }, { sujecion: s, modulo: 1, dientes: 12, barreno: 30 }]))
    if (m.id === "maceta-pared") casos.push({ tipo: 0, fondo: 1 }, { tipo: 1, fondo: 1 }, { tipo: 1, ancho: 80, alto: 140 }, { tipo: 1, ancho: 180, alto: 60 })
    if (m.id === "engrosador-mango") casos.push({ hueco: 1, anchoHueco: 30, altoHueco: 20 }, { hueco: 1, diametro: 20, anchoHueco: 30, altoHueco: 20 }, { hueco: 0, diametro: 20, anchoHueco: 30 })
    for (const c of casos) {
      const liso = await arma(m.id, c)
      assert.equal(liso.deNombre, 0)
      for (const n of m.conNombre ? [2, 10] : []) {
        const r = await arma(m.id, c, letrero(n))
        assert.ok(r.deNombre >= n * 12, `${m.id} ${JSON.stringify(c)}: el nombre no quedó marcado (${r.deNombre})`)
        assert.ok(r.volumen > liso.volumen + 0.005, `${m.id} ${JSON.stringify(c)}: el nombre de ${n} letras no se ve`)
        r.medidas.forEach((x, i) => assert.ok(x - liso.medidas[i] < 1.3, `${m.id} ${JSON.stringify(c)}: el nombre se sale (${liso.medidas} → ${r.medidas})`))
      }
      const mal = colgando(liso.tris)
      assert.ok(mal < (LIMITE[m.id] ?? 0.012), `${m.id} ${JSON.stringify(c)}: ${(mal * 100).toFixed(1)} % en el aire`)
    }
  })

test("engrane: mide lo que dice su módulo, dos iguales engranan a su distancia y el eje entra", async () => {
  const { Manifold } = await manifold(), id = "engrane-recto"
  for (const c of [{}, { modulo: 1, dientes: 12, barreno: 3 }, { modulo: 3, dientes: 31, barreno: 10, sujecion: 1 }, { dientes: 24, sujecion: 2, barreno: 6, plano: 5 }, { dientes: 30, sujecion: 3, barreno: 8 }] as Record<string, number>[]) {
    const { q, r, s } = await lugar(id, c), que = `engrane ${JSON.stringify(c)}`, m = q.modulo, z = q.dientes
    assert.ok(Math.abs(Math.max(r.medidas[0], r.medidas[1]) - m * (z + 2)) < 0.35 * m + 0.2, `${que}: mide ${r.medidas} y debía ${m * (z + 2)}`)
    // el compañero, a módulo × (z + z) ÷ 2 y girado medio paso si hace falta: no se encajan y casi se tocan
    const otro = (g: number) => s.rotate([0, 0, g]).translate([m * z, 0, 0]), choque = Math.min(vol(s, otro(0)), vol(s, otro(180 / z)))
    assert.ok(choque < 1e-6, `${que}: dos iguales se enciman ${choque} mm³`)
    assert.ok(Math.min(vol(s, otro(0).translate([-0.6 * m, 0, 0])), vol(s, otro(180 / z).translate([-0.6 * m, 0, 0]))) > 0.5, `${que}: los dientes no llegan a engranar`)
    const d = q.barreno, eje = (dd: number) => Manifold.cylinder(60, dd / 2, dd / 2, 48).translate([0, 0, -5])
    if (q.sujecion === 2) {
      const enD = eje(d).subtract(Manifold.cube([d, d + 2, 80]).translate([q.plano - d / 2, -d / 2 - 1, -10]))
      assert.ok(vol(s, enD) < 1e-6 && vol(s, eje(d)) > 0.5, `${que}: el eje en D no entra o entra uno redondo`)
    } else assert.ok(vol(s, eje(d)) < 1e-6 && vol(s, eje(d + 0.8)) > 0.5, `${que}: el eje no entra o queda flojo`)
    if (q.sujecion === 3) assert.ok(r.medidas[2] >= q.grosor + 9 - 0.01, `${que}: el prisionero no tiene maza`)
  }
})

test("maceta con autorriego: la de adentro se sienta en la orilla, no toca el fondo y la boca queda libre", async () => {
  const { Manifold } = await manifold(), id = "maceta-autorriego"
  for (const c of [{}, { diametro: 80, alto: 70 }, { diametro: 160, alto: 150 }, { diametro: 160, alto: 70 }, { diametro: 80, alto: 150 }] as Record<string, number>[]) {
    const { q, r, s } = await lugar(id, c), que = `autorriego ${JSON.stringify(c)}`, M = medidasAutorriego(q)
    const [fuera, dentro]: any[] = s.decompose().sort((a: any, b: any) => b.boundingBox().max[2] - a.boundingBox().max[2])
    const puesta = (dz: number) => dentro.translate([-(2 * M.R + 8), 0, M.sube + dz])
    assert.ok(vol(fuera, puesta(0.05)) < 1e-6, `${que}: la de adentro no entra`)
    assert.ok(vol(fuera, puesta(-0.6)) > 0.5, `${que}: la de adentro no se sienta en la orilla`)
    assert.ok(Math.abs(puesta(0).boundingBox().max[2] - M.H) < 0.01 && M.sube > M.w + 0.4, `${que}: no queda al ras o toca el fondo`)
    // el agua entra por la boca, cabe abajo y avisa por el hoyo del costado
    const boca = (mas: number) => vol(puesta(0), Manifold.cylinder(M.H + 10, M.boca / 2 + mas, M.boca / 2 + mas, 32).translate([0, M.yb, 0]))
    assert.ok(boca(-0.1) < 1e-6 && boca(1) > 0.5, `${que}: la boca está tapada o no tiene tubo`)
    assert.ok(M.boca >= 10 && M.nivel > M.sube + 2 && M.nivel < M.sube + M.zc, `${que}: boca de ${M.boca} mm, nivel a ${M.nivel}`)
    const hoyo = (z: number) => vol(fuera, Manifold.cylinder(8, 2.5, 2.5, 24).rotate([0, 90, 0]).translate([M.R - 5, 0, z]))
    assert.ok(hoyo(M.nivel) < 1e-6 && hoyo(M.nivel + 9) > 5, `${que}: falta el hoyo de nivel`)
    // la tierra de la pata toca el agua por sus ranuras
    const ranura = (g: number) => vol(puesta(0), Manifold.cube([M.t + 1, 2, 2]).translate([M.rf - M.t - 0.5, -1, M.sube + M.t + 2]).rotate([0, 0, g]))
    assert.ok(ranura(30) < 1e-6 && ranura(90) < 1e-6 && ranura(0) > 2, `${que}: la pata no tiene ranuras`)
  }
})

test("maceta de pared o colgante: la pija entra por el ojo y se queda en el cuello; los cordones pasan", async () => {
  const { Manifold } = await manifold(), id = "maceta-pared"
  for (const c of [{}, { ancho: 80, alto: 60 }, { ancho: 180, alto: 140, fondo: 1 }] as Record<string, number>[]) {
    const { q, s } = await lugar(id, c), que = `maceta de pared ${JSON.stringify(c)}`, zk = q.alto + 8
    const pija = (d: number, z: number) => Manifold.cylinder(40, d / 2, d / 2, 32).rotate([-90, 0, 0]).translate([0, -5, z])
    assert.ok(vol(s, pija(8.5, zk)) < 1e-6, `${que}: la cabeza de la pija no entra`)
    assert.ok(vol(s, pija(4.2, zk + 10)) < 1e-6 && vol(s, pija(8, zk + 10)) > 0.5, `${que}: el cuello no detiene la cabeza`)
    assert.ok(Math.abs(s.boundingBox().max[1] - 14) < 0.01 && vol(s, Manifold.cube([q.ancho - 20, 1, q.alto - 10]).translate([-q.ancho / 2 + 10, 13, 5])) > (q.ancho - 20) * (q.alto - 10) - 1, `${que}: no es plana por atrás`)
  }
  for (const c of [{ tipo: 1 }, { tipo: 1, ancho: 80, alto: 60 }, { tipo: 1, ancho: 180, alto: 140, fondo: 1 }] as Record<string, number>[]) {
    const { q, s } = await lugar(id, c), que = `maceta colgante ${JSON.stringify(c)}`
    for (const i of [0, 1, 2]) {
      const cordon = (d: number) => Manifold.cylinder(60, d / 2, d / 2, 24).translate([q.ancho / 2 + 3.6, 0, q.alto - 40]).rotate([0, 0, 90 + 120 * i])
      assert.ok(vol(s, cordon(4)) < 1e-6 && vol(s, cordon(7)) > 0.5, `${que}: el cordón ${i} no pasa o no tiene ojo`)
    }
  }
})

test("base para laptop: la laptop entra en la ranura y la base es más ancha que alta", async () => {
  const { Manifold } = await manifold(), id = "base-laptop-vertical"
  for (const c of [{}, { grosor: 8, alto: 90, ancho: 90 }, { grosor: 40, alto: 35 }, { grosor: 40, alto: 90, ancho: 90, largo: 100 }] as Record<string, number>[]) {
    const { q, r, s } = await lugar(id, c), que = `base laptop ${JSON.stringify(c)}`
    const laptop = (g: number) => Manifold.cube([g, q.largo, 200]).translate([-g / 2, 0, 6.01])
    assert.ok(vol(s, laptop(q.grosor + 0.8)) < 1e-6 && vol(s, laptop(q.grosor + 1.6)) > 0.5, `${que}: la ranura no es del grosor`)
    assert.ok(vol(s, laptop(q.grosor).translate([0, 0, -3])) > q.grosor * q.largo * 2.9, `${que}: la ranura no tiene piso`)
    assert.ok(r.medidas[0] >= r.medidas[2] * 1.05 && r.medidas[0] >= q.grosor + 60, `${que}: se ladea (${r.medidas})`)
  }
})

test("clip de la visera: aprieta la visera y la patilla, y las dos entran", async () => {
  const { Manifold } = await manifold(), id = "clip-lentes-visera"
  for (const c of [{}, { visera: 10, patilla: 2 }, { visera: 32, patilla: 6, fondo: 60 }, { visera: 10, patilla: 6, fondo: 25 }] as Record<string, number>[]) {
    const { q, s } = await lugar(id, c), que = `clip ${JSON.stringify(c)}`, M = medidasClip(q)
    // la visera: cabe al fondo y la boca la aprieta
    const brazo = (x: number) => M.G - (M.sq * x) / M.D, tira = (x0: number, largo: number, y0: number, g: number) => vol(s, Manifold.cube([largo, g, q.ancho + 2]).translate([x0, y0, -1]))
    assert.ok(tira(0, 0.3 * M.D, M.t / 2 + 0.02, q.visera - 0.3 * M.sq - 0.1) < 1e-6, `${que}: la visera no cabe al fondo`)
    assert.ok(tira(M.D - 4, 4, M.t / 2 + 0.02, q.visera - M.sq - 0.1) < 1e-6 && tira(M.D - 4, 4, M.t / 2 + 0.02, q.visera - 0.05) > 0.05 && M.sq >= 1, `${que}: la boca no aprieta o cierra de más`)
    // la patilla: entra bajo la punta del dedo y queda apretada, sin que el dedo se pegue al brazo
    const y0 = brazo(M.D - M.dedo) + M.t / 2 + 0.05
    assert.ok(tira(M.D - M.dedo, 0.5, y0, q.patilla - M.pz - 0.2) < 1e-6 && tira(M.D - M.dedo, 0.5, y0, q.patilla + 0.3) > 0.05 && M.dedo >= 15, `${que}: el dedo no aprieta la patilla`)
    assert.ok(tira(M.D - 3, 0.5, brazo(M.D - 3) + M.t / 2 + 0.05, q.patilla - 0.4) < 1e-6, `${que}: el dedo se pega al brazo`)
  }
})

test("pastillero: las pastillas caben en sus siete espacios, la tapa corre, truena en cada día y destapa uno por uno", async () => {
  const { Manifold } = await manifold(), id = "pastillero-semanal"
  for (const c of [{}, { ancho: 18, largo: 14, hondo: 10, marcas: 1 }, { ancho: 40, largo: 32, hondo: 30 }] as Record<string, number>[]) {
    const { q, r, s } = await lugar(id, c), que = `pastillero ${JSON.stringify(c)}`, M = medidasPastillero(q)
    const [caja, tapa]: any[] = s.decompose().sort((a: any, b: any) => b.volume() - a.volume()), o = [0, 0]
    const espacio = (j: number, dz = 0) => Manifold.cube([M.W - 0.1, M.cl - 0.1, q.hondo + dz]).translate([o[0] + M.w + 0.05, o[1] + M.w + j * (M.cl + M.div) + 0.05, M.piso + 0.01])
    for (let j = 0; j < 7; j++) {
      assert.ok(vol(caja, espacio(j)) < 1e-6, `${que}: el espacio ${j} no mide lo pedido`)
      assert.ok(vol(caja, espacio(j).translate([0, 0, -1])) > 10 && vol(caja, espacio(j).translate([0, 1.5, 0])) > 1 && vol(caja, espacio(j).translate([0, -1.5, 0])) > 1 && vol(caja, espacio(j).translate([1.5, 0, 0])) > 1, `${que}: al espacio ${j} le falta fondo o pared`)
    }
    assert.equal(caja.trimByPlane([0, 0, 1], M.zc + M.T + 0.05).decompose().length, 7, `${que}: marcas de los días`)
    // la tapa en su lugar: cierra al ras, no se levanta y sólo sale por el frente
    const puesta = tapa.translate([-(M.Wo + 6), 0, M.zc + 0.002]), corrida = (dx: number, dy: number, dz: number) => vol(caja, puesta.translate([dx, dy, dz]))
    assert.ok(corrida(0, 0, 0) < 1e-6, `${que}: la tapa no cierra (${corrida(0, 0, 0)})`)
    assert.ok(Math.abs(puesta.boundingBox().min[1]) < 0.01 && Math.abs(caja.boundingBox().min[0]) < 0.01 && corrida(0, 0, 1) > 1 && corrida(1, 0, 0) > 1 && corrida(-1, 0, 0) > 1 && corrida(0, 1, 0) > 1, `${que}: la tapa se sale por donde no debe`)
    M.paradas.forEach((d, i) => {
      assert.ok(corrida(0, -d, 0) < 1e-6, `${que}: la tapa no truena en la parada ${i}`)
      if (i < 7) { const roce = corrida(0, -d - (M.cl + M.div) / 2, 0); assert.ok(roce > 0.05 && roce < 4, `${que}: entre paradas roza ${roce} mm³`) }
      // en la parada i quedan destapados los i espacios del fondo, y los demás siguen tapados
      const arriba = (j: number) => vol(puesta.translate([0, -d, 0]), espacio(j, 20))
      for (let j = 0; j < 7; j++) assert.ok(j >= 7 - i ? arriba(j) < 1e-6 : arriba(j) > (M.W - 0.1) * (M.cl - 0.1) * 1.5, `${que}: en la parada ${i} el espacio ${j} quedó ${j >= 7 - i ? "tapado" : "abierto"}`)
    })
    assert.ok(corrida(0, -(M.L + 2 * M.w + 3), 0) < 1e-6, `${que}: la tapa no sale`)
  }
})

test("abridor de frascos: cada tapa encaja hasta los dientes de los dos labios", async () => {
  const { Manifold } = await manifold(), id = "abridor-frascos"
  for (const c of [{}, { tapa: 60, mango: 60, grosor: 5 }, { tapa: 100, mango: 130, grosor: 9 }] as Record<string, number>[]) {
    const { q, r, s } = await lugar(id, c), que = `abridor ${JSON.stringify(c)}`, M = medidasAbridor(q)
    for (const d of [30, 45, (30 + q.tapa) / 2, q.tapa]) {
      const x = (d / 2 - (M.a0 / 2) * Math.cos(M.m)) / Math.sin(M.m), tapa = (rr: number) => Manifold.cylinder(30, rr, rr, 96).translate([x, 0, -5])
      assert.ok(vol(s, tapa(d / 2 - 1.35)) < 1e-6, `${que}: la tapa de ${d} mm no entra`)
      assert.ok(vol(s, tapa(d / 2 - 0.6)) > 0.2, `${que}: los dientes no muerden la tapa de ${d} mm`)
      // muerde de los dos lados
      const media = (lado: number) => vol(s, tapa(d / 2 - 0.6).intersect(Manifold.cube([400, 200, 60]).translate([-200, lado > 0 ? 0 : -200, -10])))
      assert.ok(media(1) > 0.08 && media(-1) > 0.08, `${que}: la tapa de ${d} mm sólo toca un labio`)
    }
    assert.ok(Math.abs(r.medidas[2] - q.grosor) < 0.01, `${que}: mide ${r.medidas}`)
    // el mango es macizo: una barra a lo largo lo llena
    assert.ok(vol(s, Manifold.cube([q.mango - 30, 20, q.grosor - 0.2]).translate([-q.mango - 6, -10, 0.1])) > (q.mango - 30) * 20 * (q.grosor - 0.2) - 30, `${que}: el mango no es macizo`)
  }
})

test("engrosador, etiqueta y tirador: lo que debe entrar, entra, y queda pared", async () => {
  const { Manifold } = await manifold()
  for (const c of [{}, { hueco: 1, anchoHueco: 14, altoHueco: 3 }, { diametro: 20, anchoHueco: 30 }, { hueco: 1, diametro: 40, anchoHueco: 30, altoHueco: 20 }, { hueco: 1, anchoHueco: 6, altoHueco: 20 }] as Record<string, number>[]) {
    const { q, r, s } = await lugar("engrosador-mango", c), que = `engrosador ${JSON.stringify(c)}`, M = medidasEngrosador(q)
    const mango = (mas: number) => (q.hueco === 0 ? Manifold.cylinder(q.largo + 10, (M.a + mas) / 2, (M.a + mas) / 2, 48).translate([0, 0, -5]) : Manifold.cube([M.a + mas, M.b + mas, q.largo + 10], true).translate([0, 0, q.largo / 2]))
    assert.ok(vol(s, mango(q.hueco === 0 ? -0.05 : -0.45 * Math.min(M.a, M.b))) < 1e-6 && vol(s, mango(1)) > 0.5, `${que}: el mango no entra o queda flojo`)
    const rr = q.hueco ? 0.45 * M.b : M.a / 2, lejos = Math.hypot(M.a / 2 - rr, M.b / 2 - rr) + rr
    assert.ok(M.b <= M.a + 1e-9 && M.R - lejos - 1.1 >= 2.3, `${que}: no queda pared (${M.a} × ${M.b} en ${2 * M.R})`)
    assert.ok(Math.abs(r.medidas[2] - q.largo) < 0.01 && Math.abs(r.medidas[1] - q.diametro) < 0.3, `${que}: mide ${r.medidas}`)
  }
  for (const c of [{}, { largo: 55, ancho: 28, ojal: 26 }, { largo: 120, ancho: 65, grosor: 5, ojal: 26 }] as Record<string, number>[]) {
    const { q, r, s } = await lugar("etiqueta-mochila", c), que = `etiqueta ${JSON.stringify(c)}`, oj = Math.min(q.ojal, q.ancho - 12)
    assert.ok(vol(s, Manifold.cube([3.6, oj - 2.4, 20]).translate([6.45, -(oj - 2.4) / 2, -5])) < 1e-6 && vol(s, Manifold.cube([3.6, oj + 1, 20]).translate([6.45, -(oj + 1) / 2, -5])) > 0.5, `${que}: la correa no pasa por el ojal`)
    assert.ok(oj >= 8 && Math.abs(r.medidas[0] - q.largo) < 0.01 && Math.abs(r.medidas[1] - q.ancho) < 0.01, `${que}: mide ${r.medidas}, ojal de ${oj}`)
    // entre el ojal y la orilla queda material para que no se troce
    assert.ok(vol(s, Manifold.cube([5.5, oj, q.grosor - 0.2]).translate([0.3, -oj / 2, 0.1])) > 5.5 * oj * (q.grosor - 0.2) - 0.3 * oj * q.grosor - 6, `${que}: el ojal queda en la orilla`)
  }
  for (const c of [{ piezas: 1 }, { piezas: 1, largo: 24, ancho: 9, hoyo: 5 }, { piezas: 1, largo: 50, ancho: 20, hoyo: 2 }] as Record<string, number>[]) {
    const { q, r, s } = await lugar("tirador-cierre", c), que = `tirador ${JSON.stringify(c)}`, d = Math.min(q.hoyo, q.ancho - 5), cx = q.ancho / 2
    assert.ok(vol(s, Manifold.cylinder(20, d / 2 - 0.05, d / 2 - 0.05, 32).translate([cx, 0, -5])) < 1e-6 && vol(s, Manifold.cylinder(20, d / 2 + 0.6, d / 2 + 0.6, 32).translate([cx, 0, -5])) > 0.5 && (q.ancho - d) / 2 >= 2.4, `${que}: el cordón no pasa o el ojo queda delgado`)
  }
})
