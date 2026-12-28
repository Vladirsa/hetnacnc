// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/generador/modelos3dMascotas.test.ts`
import assert from "node:assert/strict"
import { resolve } from "node:path"
import { test } from "node:test"

import { construirMalla, limpiarValores, valoresIniciales } from "./modelos3d"
import { contornosNombre } from "./contornosTexto"
import { DIBUJOS_NOMBRE } from "./dibujosNombre"
import { MODELOS_MASCOTAS } from "./modelos3dMascotas"
import { type P, separarCuerpos, volumenMalla } from "./vectores"

let wasm: any = null
async function manifold() {
  if (!wasm) {
    const { default: Module } = await import("manifold-3d")
    wasm = await Module({ locateFile: () => resolve(__dirname, "../../../node_modules/manifold-3d/manifold.wasm") })
    wasm.setup()
  }
  return wasm
}
const rect = (x: number, y: number, w: number, h: number): P[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]
/** Letras de mentira: `n` cajas de 12 × 20 con hueco, y una tilde suelta arriba de la primera */
const letrero = (n: number): P[][] => [rect(2, 23, 8, 3), ...Array.from({ length: n }, (_, i) => [rect(i * 15, 0, 12, 20), rect(i * 15 + 4, 6, 4, 8).reverse()]).flat()]
const caja = (t: number[]) => {
  const a = [Infinity, Infinity, Infinity], b = [-Infinity, -Infinity, -Infinity]
  t.forEach((n, i) => { a[i % 3] = Math.min(a[i % 3], n); b[i % 3] = Math.max(b[i % 3], n) })
  return { a, b, m: b.map((x, i) => x - a[i]) }
}

async function revisar(id: string, cambios: Record<string, number> = {}, nombre?: P[][]) {
  const m = MODELOS_MASCOTAS.find((x) => x.id === id)!
  const v = limpiarValores(m, { ...valoresIniciales(m), ...cambios }), que = `${id} ${JSON.stringify(cambios)} ${nombre ? "con nombre" : ""}`
  const r = await construirMalla(m, v, await manifold(), nombre)
  assert.ok(r.cerrado, `${que}: no cierra`)
  const piezas = separarCuerpos(r.tris)
  assert.equal(piezas.length, id === "porta-bolsas-correa" ? 2 : 1, `${que}: número de piezas`)
  for (const t of piezas) {
    assert.ok(volumenMalla(t) > 0.05, `${que}: una pieza casi sin volumen`)
    assert.ok(Math.abs(caja(t).a[2]) < 1e-6, `${que}: una pieza no apoya en la cama`)
  }
  return { ...r, piezas, volumen: piezas.reduce((s, t) => s + volumenMalla(t), 0) }
}

for (const m of MODELOS_MASCOTAS)
  test(`${m.id}: de fábrica y con cada medida en sus dos topes, con y sin nombre`, async () => {
    const casos: Record<string, number>[] = [{}, ...m.params.flatMap((p) => [{ [p.k]: p.min }, { [p.k]: p.max }]), Object.fromEntries(m.params.map((p) => [p.k, p.min])), Object.fromEntries(m.params.map((p) => [p.k, p.max]))]
    for (const c of casos) {
      const liso = await revisar(m.id, c)
      if (!m.conNombre) continue
      assert.equal(liso.deNombre, 0)
      for (const n of [2, 12]) {
        const r = await revisar(m.id, c, letrero(n))
        assert.ok(r.deNombre >= n * 12 && r.deNombre < r.tris.length / 9, `${m.id}: el nombre no quedó marcado (${r.deNombre})`)
        assert.ok(r.volumen > liso.volumen + 0.005, `${m.id} ${JSON.stringify(c)}: el nombre de ${n} letras no se ve`)
        // el nombre va sobre la pieza: no la hace más ancha ni más alta que su propio relieve
        r.medidas.forEach((x, i) => assert.ok(x - liso.medidas[i] < 1.3, `${m.id} ${JSON.stringify(c)}: el nombre se sale (${liso.medidas} → ${r.medidas})`))
      }
    }
  })

test("los modelos sin nombre no cambian aunque les llegue un texto", async () => {
  for (const m of MODELOS_MASCOTAS.filter((x) => !x.conNombre)) assert.equal((await revisar(m.id)).volumen, (await revisar(m.id, {}, letrero(3))).volumen)
})

/** Área del corte horizontal a la altura z, por anillos (los huecos restan). */
async function corte(tris: number[], z: number) {
  const { Manifold, Mesh } = await manifold()
  const malla = new Mesh({ numProp: 3, vertProperties: Float32Array.from(tris), triVerts: Uint32Array.from({ length: tris.length / 3 }, (_, i) => i) })
  malla.merge()
  return new Manifold(malla).slice(z)
}

test("pala de croquetas: le caben los mililitros pedidos", async () => {
  for (const ml of [60, 240, 500]) {
    const r = await revisar("pala-croquetas", { ml, pared: 2 }), h = r.medidas[2] - 2
    const c = await corte(r.tris, 2 + h - 1) // arriba del mango: sólo la pared y su hueco
    const [fuera, hueco] = (c.toPolygons() as [number, number][][]).map((p) => Math.abs(p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + (x * v - u * y) / 2 }, 0))).sort((a, b) => b - a)
    assert.ok(fuera > hueco && Math.abs((hueco * h) / 1000 - ml) < ml * 0.01, `${ml} ml: salen ${(hueco * h) / 1000}`)
  }
})

test("base del plato: por arriba entra el plato pedido y el borde se queda afuera", async () => {
  for (const plato of [70, 130, 240]) {
    const r = await revisar("base-plato-mascota", { plato, ensancha: 0 })
    const radios: number[] = []
    for (let i = 0; i < r.tris.length; i += 3) radios.push(Math.hypot(r.tris[i], r.tris[i + 1]))
    const dentro = Math.min(...radios.filter((x) => x > 1)) * 2
    assert.ok(dentro > plato + 0.5 && dentro < plato + 2, `${plato}: ${dentro}`)
  }
})

test("porta bolsas: la tapa entra en el tubo y su aro truena en el canal", async () => {
  for (const holgura of [0.1, 0.2, 0.5]) {
    const { piezas } = await revisar("porta-bolsas-correa", { holgura })
    const [tapa, tubo] = [...piezas].sort((a, b) => caja(a).m[2] - caja(b).m[2]).map(caja)
    const t = [...piezas].sort((a, b) => caja(a).m[2] - caja(b).m[2])[0], cx = (tapa.a[0] + tapa.b[0]) / 2, cy = (tapa.a[1] + tapa.b[1]) / 2
    let espiga = 0, aro = 0
    for (let i = 0; i < t.length; i += 3) {
      const r = Math.hypot(t[i] - cx, t[i + 1] - cy)
      if (t[i + 2] > tapa.b[2] - 0.01) espiga = Math.max(espiga, r)
      if (Math.abs(t[i + 2] - 7) < 0.01) aro = Math.max(aro, r)
    }
    assert.ok(Math.abs(18 - espiga - holgura) < 0.05, `espiga ${espiga}`) // rollo de 33 + 3 de juego: 18 mm de radio
    assert.ok(Math.abs(aro - 18.3) < 0.05, `aro ${aro}`)
    assert.ok(tapa.b[2] < tubo.b[2])
  }
})

test("juguete: siempre tiene dos aberturas, para que no haga vacío", async () => {
  for (const c of [{}, { salida: 14, diametro: 120, pared: 8 }, { salida: 30, diametro: 60, pared: 8 }] as Record<string, number>[]) {
    const r = await revisar("juguete-premios", c)
    for (const z of [1, r.medidas[2] - 1]) assert.equal((await corte(r.tris, z)).toPolygons().length, 2, `${JSON.stringify(c)} z ${z}`)
    const boca = Math.min(...((await corte(r.tris, r.medidas[2] - 1)).toPolygons() as [number, number][][]).map((p) => Math.max(...p.map(([x]) => x)) * 2))
    assert.ok(Math.abs(boca - (c.salida ?? 24)) < 0.1, `boca ${boca}`)
  }
})

test("casita: la puerta mide lo pedido y deja pared alrededor", async () => {
  for (const c of [{ puerta: 70 }, { puerta: 90, ancho: 130, muro: 40 }, { puerta: 40, ancho: 220 }] as Record<string, number>[]) {
    const r = await revisar("casita-hamster", c), y0 = caja(r.tris).a[1]
    const alFrente = r.tris.filter((_, i) => Math.abs(r.tris[i - (i % 3) + 1] - y0) < 1e-3)
    const xs = alFrente.filter((_, i) => i % 3 === 0), zs = alFrente.filter((_, i) => i % 3 === 2)
    const puerta = xs.filter((x, i) => Math.abs(x) < caja(r.tris).b[0] - 5 && zs[i] < 1)
    assert.ok(Math.abs(Math.max(...puerta) - Math.min(...puerta) - c.puerta) < 0.1, `${JSON.stringify(c)}: ${Math.max(...puerta) - Math.min(...puerta)}`)
  }
})

test("protector de cable: el cable cabe adentro y entra a presión", async () => {
  for (const cable of [3, 6, 15]) {
    const r = await revisar("protector-cable-mascota", { cable }), xs = r.tris.map((_, i) => i).filter((i) => i % 3 === 1 && r.tris[i + 1] > r.medidas[2] - 0.01).map((i) => Math.abs(r.tris[i]))
    const entrada = Math.min(...xs) * 2
    assert.ok(Math.abs(entrada - cable * 0.85) < 0.05, `cable ${cable}: entrada ${entrada}`)
  }
})

test("base del plato: abajo mide por lo menos lo mismo que de alto", async () => {
  for (const c of [{ plato: 70, alto: 160, ensancha: 0, pared: 2.4 }, { plato: 70, alto: 160, ensancha: 50 }, { plato: 130, alto: 160 }] as Record<string, number>[]) {
    const { a, b } = caja((await revisar("base-plato-mascota", c)).tris)
    assert.ok(b[0] - a[0] > c.alto * 0.99, `${JSON.stringify(c)}: ${b[0] - a[0]}`)
  }
})

test("inserto lento: siempre quedan 10 mm libres entre obstáculos", async () => {
  const { CrossSection } = await manifold()
  for (const diametro of [90, 110, 230])
    for (const brazos of [3, 5, 6])
      for (const grueso of [6, 8, 11]) {
        const que = `${diametro}/${brazos}/${grueso}`, r = await revisar("plato-lento-mascota", { diametro, brazos, grueso })
        const c = await corte(r.tris, 4), islas = c.decompose()
        assert.equal(islas.length, brazos + 1, `${que}: obstáculos sueltos`)
        // si a cada uno se le suman 5 mm alrededor y siguen separados, hay 10 mm libres entre ellos
        assert.equal(CrossSection.union(islas.map((x: any) => x.offset(4.95, "Round"))).decompose().length, brazos + 1, `${que}: se juntan`)
        for (const x of islas) assert.ok(x.area() > 60, `${que}: obstáculo muy chico`)
      }
})

test("el alto del nombre se mide, para avisar si sale muy chico", async () => {
  const corto = await revisar("porta-bolsas-correa", {}, letrero(2)), largo = await revisar("porta-bolsas-correa", {}, letrero(12))
  assert.ok(corto.altoNombre > 10 && largo.altoNombre < 6 && (await revisar("porta-bolsas-correa")).altoNombre === 0, `${corto.altoNombre} ${largo.altoNombre}`)
})

test("cada dibujo, sin nombre, queda pegado en las seis piezas", async () => {
  for (const d of DIBUJOS_NOMBRE)
    for (const m of MODELOS_MASCOTAS.filter((x) => x.conNombre)) {
      const r = await revisar(m.id, {}, contornosNombre(null, "", d.id))
      assert.ok(r.deNombre > 20 && r.altoNombre >= 6, `${m.id} con ${d.id}: ${r.deNombre} triángulos, ${r.altoNombre} mm`)
    }
})
