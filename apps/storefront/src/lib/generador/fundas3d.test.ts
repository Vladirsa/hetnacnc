// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/generador/fundas3d.test.ts`
import assert from "node:assert/strict"
import { resolve } from "node:path"
import { test } from "node:test"

import { CELULARES, celularPorId, contornoCelular } from "./celulares"
import { FUNDA_FABRICA, type OpcionesFunda, PATRONES, hacerFunda, plantillaSVG, revisarCelular, ventanas, verEspalda } from "./fundas3d"
import { componerDiseno, zonaLibre } from "./fundasDiseno"
import { type Malla, type P, separarCuerpos, volumenMalla } from "./vectores"

const mm3 = (t: number[]) => volumenMalla(t) * 1000

let wasm: any = null
async function manifold() {
  if (!wasm) {
    const { default: Module } = await import("manifold-3d")
    wasm = await Module({ locateFile: () => resolve(__dirname, "../../../node_modules/manifold-3d/manifold.wasm") })
    wasm.setup()
  }
  return wasm
}
// Las 38 fundas de fábrica se arman una vez y las usan varias pruebas
const listas = new Map<string, Awaited<ReturnType<typeof hacerFunda>>>()
async function deFabrica(c: (typeof CELULARES)[number]) {
  if (!listas.has(c.id)) listas.set(c.id, await hacerFunda(c, FUNDA_FABRICA, await manifold()))
  return listas.get(c.id)!
}
const armar = async (id: string, o: Partial<OpcionesFunda> = {}) => hacerFunda(celularPorId(id)!, { ...FUNDA_FABRICA, ...o }, await manifold())

/** Cada arista la comparten exactamente dos triángulos: el STL entra sin errores. */
function sinHuecos(t: number[]) {
  const id = new Map<string, number>()
  const n = (i: number) => {
    const k = `${Math.round(t[i] * 1e4)},${Math.round(t[i + 1] * 1e4)},${Math.round(t[i + 2] * 1e4)}`
    if (!id.has(k)) id.set(k, id.size)
    return id.get(k)!
  }
  const a = new Map<string, number>()
  for (let i = 0; i < t.length; i += 9) {
    const [p, q, r] = [n(i), n(i + 3), n(i + 6)]
    if (p === q || q === r || p === r) continue
    for (const [x, y] of [[p, q], [q, r], [r, p]]) a.set(`${x}-${y}`, (a.get(`${x}-${y}`) || 0) + 1)
  }
  for (const [k, v] of a) {
    const [x, y] = k.split("-")
    if ((a.get(`${y}-${x}`) || 0) !== v) return false
  }
  return true
}
const primera = (m: Malla) => m.tris.slice(0, m.partes![0].triangulos * 9)

/** ¿El punto está dentro del sólido? (cruces de un rayo hacia +z) */
function dentro(t: number[], x: number, y: number, z: number) {
  let n = 0
  for (let i = 0; i < t.length; i += 9) {
    const ax = t[i], bx = t[i + 3], cx = t[i + 6]
    if ((ax < x && bx < x && cx < x) || (ax > x && bx > x && cx > x)) continue
    const ay = t[i + 1], az = t[i + 2], by = t[i + 4], bz = t[i + 5], cy = t[i + 7], cz = t[i + 8]
    const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
    if (Math.abs(d) < 1e-12) continue
    const u = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / d, w = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / d
    if (u >= 0 && w >= 0 && u + w <= 1 && u * az + w * bz + (1 - u - w) * cz > z) n++
  }
  return n % 2 === 1
}

test("la lista trae el POCO F6 Pro y el POCO F6, sin repetidos y con medidas sanas", () => {
  assert.equal(celularPorId("poco-f6-pro")!.largo, 160.86)
  assert.equal(celularPorId("poco-f6")!.ancho, 74.4)
  assert.equal(new Set(CELULARES.map((c) => c.id)).size, CELULARES.length)
  for (const c of CELULARES) {
    assert.equal(revisarCelular(c), "", c.id)
    const p = contornoCelular(c)
    assert.ok(Math.abs(Math.max(...p.map((q) => q[0])) - c.ancho) < 1e-6 && Math.abs(Math.max(...p.map((q) => q[1])) - c.largo) < 1e-6, c.id)
  }
})

test("cada celular: funda cerrada, de una pieza, en la cama y del tamaño correcto", async () => {
  for (const c of CELULARES) {
    const r = await deFabrica(c)
    assert.ok(r.cerrado && sinHuecos(r.malla.tris), `${c.id}: no cierra`)
    assert.equal(separarCuerpos(r.malla.tris).length, 1, c.id)
    // afuera = celular + 2 × (holgura + pared)
    assert.ok(Math.abs(r.medidas[0] - c.ancho - 3.6) < 0.05 && Math.abs(r.medidas[1] - c.largo - 3.6) < 0.05, `${c.id}: ${r.medidas}`)
    assert.ok(Math.abs(r.medidas[2] - (1.6 + c.grueso + 1.2)) < 0.01, c.id)
    assert.ok(mm3(r.malla.tris) > 5000 && mm3(r.malla.tris) < 45000, `${c.id}: ${mm3(r.malla.tris)}`)
  }
})

test("el celular cabe, la cámara queda libre y la ceja lo detiene", async () => {
  for (const c of CELULARES) {
    const t = (await deFabrica(c)).malla.tris
    const en = (x: number, y: number, z: number) => dentro(t, x - c.ancho / 2 + 0.0013, y - c.largo / 2 + 0.0017, z)
    // el contorno del celular, a media altura, no toca la funda
    for (const [x, y] of contornoCelular(c)) assert.ok(!en(x, y, 1.6 + c.grueso / 2), `${c.id}: la funda aprieta en ${x}, ${y}`)
    // cámara: centro y cuatro orillas de cada hueco, libres
    for (const k of c.camara) {
      const x0 = Math.max(k.x0, 3), x1 = Math.min(k.x1, c.ancho - 3), y0 = Math.max(k.y0, 3), cx = (x0 + x1) / 2, cy = (y0 + k.y1) / 2
      for (const [x, y] of [[cx, cy], [x0, cy], [x1, cy], [cx, y0], [cx, k.y1]]) assert.ok(!en(c.ancho - x, c.largo - y, 0.8), `${c.id}: tapa la cámara`)
    }
    // hay espalda abajo y ceja en las esquinas de abajo (a la izquierda, lejos de los botones)
    assert.ok(en(c.ancho / 2, c.largo * 0.2, 0.8), `${c.id}: sin espalda`)
    assert.ok(en(0.35, c.largo * 0.25, 1.6 + c.grueso + 0.9), `${c.id}: sin ceja`)
  }
})

test("los botones y el cargador quedan descubiertos", async () => {
  for (const c of CELULARES) {
    const t = (await deFabrica(c)).malla.tris
    const en = (x: number, y: number) => dentro(t, x - c.ancho / 2 + 0.0013, y - c.largo / 2 + 0.0017, 1.6 + c.grueso / 2)
    for (const b of c.izquierda) assert.ok(!en(-1, c.largo - b.c), `${c.id}: botón izquierdo`)
    for (const b of c.derecha) assert.ok(!en(c.ancho + 1, c.largo - b.c), `${c.id}: botón derecho`)
    assert.ok(!en(c.ancho / 2, -1), `${c.id}: cargador`)
    assert.ok(en(-1, c.largo * 0.2) && en(c.ancho + 1, c.largo * 0.2), `${c.id}: sin orilla`)
  }
})

test("ventanas: junta los postes delgados y abre las largas", () => {
  const r = ventanas([{ a: 10, z: 21, alto: 5 }, { a: 22.5, z: 33.5, alto: 5 }, { a: 40, z: 48, alto: 5 }])
  assert.equal(r.length, 2)
  assert.deepEqual([r[0].a, r[0].z, r[0].abierta, r[1].abierta], [10, 33.5, true, false])
})

// Una «L» viendo la espalda: el palo a la IZQUIERDA y la pata hacia la DERECHA
const ELE: P[] = [[25, 40], [45, 40], [45, 46], [31, 46], [31, 70], [25, 70]]
test("el diseño se lee bien por atrás (no sale en espejo)", async () => {
  const c = celularPorId("poco-f6-pro")!
  const r = await armar("poco-f6-pro", { diseno: [[ELE]], modoDiseno: "calado" })
  const t = verEspalda(r.malla.tris)
  const z = r.medidas[2] - 0.8
  const en = (x: number, y: number) => dentro(t, x - c.ancho / 2 + 0.0013, y - c.largo / 2 + 0.0017, z)
  assert.ok(!en(28, 65), "el palo de la L va a la izquierda")
  assert.ok(en(42, 65), "arriba a la derecha no hay nada")
  assert.ok(!en(42, 43), "la pata va a la derecha")
})

test("modos del diseño: hundido no atraviesa, dos colores queda al ras, calado avisa de los centros", async () => {
  const lisa = mm3((await armar("poco-f6")).malla.tris)
  const g = await armar("poco-f6", { diseno: [[ELE]] })
  const area = 20 * 6 + 6 * 24
  assert.ok(Math.abs(lisa - mm3(g.malla.tris) - area * 0.6) < 1, "hundido 0.6 mm")
  const col = await armar("poco-f6", { diseno: [[ELE]], modoDiseno: "color" })
  assert.deepEqual(col.malla.partes!.map((p) => p.nombre), ["Funda", "Diseño"])
  assert.ok(Math.abs(mm3(col.malla.tris) - lisa) < 1, "entre los dos colores suman la funda lisa")
  const o: P[][] = [[[20, 40], [50, 40], [50, 70], [20, 70]], [[28, 48], [42, 48], [42, 62], [28, 62]]]
  const cal = await armar("poco-f6", { diseno: [o], modoDiseno: "calado" })
  assert.ok(cal.cerrado && cal.avisos.some((a) => a.includes("centros sueltos")))
  const fuera = await armar("poco-f6", { diseno: [ELE.map(([x, y]) => [x + 45, y] as P)].map((x) => [x]) })
  assert.ok(fuera.avisos.some((a) => a.includes("fuera de la espalda")))
})

test("patrones, prueba de ajuste y extremos", async () => {
  for (const id of ["poco-f6-pro", "poco-f6", "iphone-17-pro-max", "iphone-16e", "galaxy-s24-ultra"]) {
    const lisa = mm3((await armar(id)).malla.tris)
    for (const p of PATRONES)
      for (const tamano of [5, 16]) {
        const r = await armar(id, { patron: p.id, tamano, diseno: [[ELE]], modoPatron: p.id === "panal" ? "color" : "calado", modoDiseno: "color" })
        assert.ok(r.cerrado && sinHuecos(primera(r.malla)), `${id} ${p.id} ${tamano}`)
        if (p.id !== "liso") assert.ok(mm3(primera(r.malla)) < lisa * 0.98, `${id} ${p.id}: no se marca`)
      }
    const pr = await armar(id, { prueba: true })
    assert.ok(pr.cerrado && sinHuecos(pr.malla.tris) && mm3(pr.malla.tris) < lisa * 0.55, `${id}: prueba ${mm3(pr.malla.tris) / lisa}`)
    for (const x of [0, 1]) {
      const e = [[1.2, 1.2, 0, 0.8], [2.4, 3, 0.6, 2]][x]
      const r = await armar(id, { espalda: e[0], pared: e[1], holgura: e[2], ceja: e[3] })
      assert.ok(r.cerrado && sinHuecos(r.malla.tris), `${id}: extremo ${x}`)
    }
  }
})

test("medidas a mano: avisa de las imposibles; plantilla a tamaño real", () => {
  const c = celularPorId("poco-f6")!
  assert.match(revisarCelular({ ...c, largo: NaN }), /largo/)
  assert.match(revisarCelular({ ...c, camara: [{ x0: 40, y0: 3, x1: 120, y1: 40, r: 5 }] }), /cámara/)
  assert.match(revisarCelular({ ...c, derecha: [{ c: 8, m: 5 }] }), /botones/)
  assert.match(plantillaSVG(c), /width="90\.40mm" height="192\.50mm" viewBox="0 0 90\.40 192\.50"/)
})

test("el diseño se acomoda solo debajo de la cámara en todos los celulares", () => {
  for (const c of CELULARES) {
    const z = zonaLibre(c)
    const [d] = componerDiseno(null, c, { texto: "", tamTexto: 70, parado: false, lugarTexto: null, icono: "corazon", logo: null, tamFigura: 100, lugarFigura: null })
    const xs = d.contornos.flat().map((p) => p[0]), ys = d.contornos.flat().map((p) => p[1])
    assert.ok(Math.min(...xs) >= z.x0 - 0.01 && Math.max(...xs) <= z.x1 + 0.01 && Math.min(...ys) >= z.y0 - 0.01 && Math.max(...ys) <= z.y1 + 0.01, c.id)
  }
})
