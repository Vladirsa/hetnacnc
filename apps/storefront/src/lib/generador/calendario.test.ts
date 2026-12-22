// Pruebas: FUENTE_TTF=/ruta/fuente.ttf OPENTYPE_JS=/ruta/opentype.js npx tsx --tsconfig tsconfig.json --test src/lib/generador/calendario.test.ts
// Sin la letra se saltan las que escriben texto.
import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { test } from "node:test"

import { CALENDARIO_INICIO as I, CUBO_A, CUBO_B, type OpcionesCalendario, cabeTrazo, carasCaja, columnaVisible, cubosDelDia, diaEnRegla, hacerCalendario, vistaCalendario } from "./calendario"
import { type P, dentro } from "./geo2d"
import { area, caja, exteriores, restarC } from "./poligonos"
import { REGLAS_PROCESO } from "./procesoCorte"

const ruta = process.env.FUENTE_TTF || ""
const skip = !(process.env.OPENTYPE_JS && existsSync(ruta))
// eslint-disable-next-line @typescript-eslint/no-require-imports
const fuente = () => { const b = readFileSync(ruta); return require(process.env.OPENTYPE_JS!).parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)) }

test("cubos: salen los 31 días y nunca se piden dos cifras del mismo cubo", () => {
  assert.equal(CUBO_A.length, 6)
  assert.equal(CUBO_B.length, 6)
  for (let d = 1; d <= 31; d++) {
    const c = cubosDelDia(d)
    assert.ok(c && c[0] !== c[1], `día ${d}`)
  }
})

test("cajas: cada punto de la pared es de una sola cara (ni huecos ni encimes)", () => {
  for (const [X, Y, Z, e] of [[50, 50, 50, 3], [100, 16.3, 16.3, 3], [60, 60, 60, 6], [120, 19.7, 19.7, 6]]) {
    const [z, , y, , x] = carasCaja(X, Y, Z, e)
    const paso = e / 2.63 // para no caer justo en una orilla
    for (let a = paso * 0.41; a < X; a += paso) for (let b = paso * 0.41; b < Y; b += paso) for (let c = paso * 0.41; c < Z; c += paso) {
      if (a > e && a < X - e && b > e && b < Y - e && c > e && c < Z - e) continue
      let n = 0
      if ((c < e || c > Z - e) && dentro([a, b], z)) n++
      if ((b < e || b > Y - e) && dentro([a, c], y)) n++
      if ((a < e || a > X - e) && dentro([b, c], x)) n++
      if (n !== 1) assert.fail(`${X}×${Y}×${Z} de ${e}: ${n} caras en ${[a, b, c].map((v) => v.toFixed(1))}`)
    }
  }
})

test("ventana: en cualquier mes cada día cae en su columna, una sola vez", () => {
  for (let anio = 2024; anio <= 2031; anio++) for (let mes = 0; mes < 12; mes++) {
    const del1 = (new Date(Date.UTC(anio, mes, 1)).getUTCDay() + 6) % 7
    const s = columnaVisible(del1)
    assert.ok(s >= 0 && s <= 6)
    const vistos = new Map<number, number>()
    for (let r = 0; r < 6; r++) for (let k = 0; k < 7; k++) {
      const d = diaEnRegla(r, s + k)
      if (!d) continue
      assert.ok(!vistos.has(d), "repetido")
      vistos.set(d, k)
    }
    assert.equal(vistos.size, 31)
    for (const [d, k] of vistos) assert.equal(k, (del1 + d - 1) % 7)
  }
})

const enteras = (r: ReturnType<typeof hacerCalendario>) => {
  assert.deepEqual(r.errores, [])
  for (const p of r.piezas) {
    assert.equal(exteriores(p.corte).length, 1, `${p.nombre}: sale en una pieza`)
    // lo grabado no se sale de la pieza
    const fuera = restarC(p.grabado, p.corte).reduce((s, q) => s + Math.abs(area(q)), 0)
    assert.ok(fuera < 0.05, `${p.nombre}: grabado fuera (${fuera.toFixed(2)} mm²)`)
  }
  // y ninguna se encima con otra
  const cs = r.piezas.map((p) => caja(p.corte))
  for (let i = 0; i < cs.length; i++) for (let j = 0; j < i; j++) assert.ok(cs[i].x0 >= cs[j].x1 || cs[j].x0 >= cs[i].x1 || cs[i].y0 >= cs[j].y1 || cs[j].y0 >= cs[i].y1, "encimadas")
}

test("los tres modelos, en cada máquina: piezas enteras y grabado adentro", { skip }, () => {
  const f = fuente()
  const casos: [Partial<OpcionesCalendario>, number][] = [
    [{ modelo: "cubos" }, 34],
    [{ modelo: "cubos", tam: 60, espesor: 6, fresa: 3.175, holgura: 0.15, minimo: 3 }, 34],
    [{ modelo: "cubos", nombre: "", idioma: "en" }, 34],
    [{ modelo: "ventana", tam: 16 }, 7],
    [{ modelo: "ventana", tam: 30, espesor: 6, fresa: 3.175, inicio: "domingo", idioma: "en" }, 7],
    [{ modelo: "ventana", tam: 12, espesor: 0.91, holgura: 0.05 }, 7],
    [{ modelo: "fichas", tam: 70 }, 34],
    [{ modelo: "fichas", tam: 70, semana: false }, 27],
    ...[1.52, 1.9, 3.42].map((e): [Partial<OpcionesCalendario>, number] => [{ modelo: "fichas", tam: 110, espesor: e, calado: true, holgura: 0.8, minimo: REGLAS_PROCESO.plasma.minimoMm(e) }, 34]),
    [{ modelo: "fichas", tam: 50, calado: true, minimo: 1.2 }, 34],
  ]
  for (const [o, n] of casos) {
    const r = hacerCalendario(f, { ...I, ...o })
    enteras(r)
    assert.equal(r.piezas.length, n, JSON.stringify(o))
    if (o.calado) assert.equal(r.dibujo.trazos.filter((t) => t.capa === "grabado").length, 0)
  }
})

test("soporte de los cubos: las lengüetas entran en las ranuras y los cubos caben", { skip }, () => {
  const r = hacerCalendario(fuente(), I)
  const base = r.piezas.find((p) => p.nombre === "Base")!
  const huecos = base.corte.filter((p) => area(p) < 0).map((p) => { const k = caja([p]); return [k.x1 - k.x0, k.y1 - k.y0].sort((a, b) => a - b) })
  assert.equal(huecos.length, 3)
  for (const [ancho] of huecos) assert.ok(Math.abs(ancho - (I.espesor + 2 * I.holgura)) < 0.01)
  const lengua = (n: string) => { const c = r.piezas.find((p) => p.nombre === n)!.corte[0]; const y = caja([c]).y0; const xs = c.filter((p: P) => p[1] < y + 0.01).map((p) => p[0]); return Math.max(...xs) - Math.min(...xs) }
  const largos = huecos.map((h) => h[1]).sort((a, b) => a - b)
  assert.ok(Math.abs(largos[0] - 2 * I.holgura - lengua("Costado 1")) < 0.01)
  assert.ok(Math.abs(largos[2] - 2 * I.holgura - lengua("Respaldo")) < 0.01)
})

test("ventana: la clavija entra en su hueco y la regla corre entre los rieles", { skip }, () => {
  const r = hacerCalendario(fuente(), { ...I, modelo: "ventana", tam: 16 })
  const alto = (n: string) => { const k = caja(r.piezas.find((p) => p.nombre === n)!.corte); return k.y1 - k.y0 }
  const paso = alto("Fondo") - alto("Riel de abajo") - alto("Riel de arriba")
  assert.ok(Math.abs(paso - alto("Regla de días") - 1) < 0.02)
  assert.equal(r.piezas[0].corte.filter((p) => area(p) < 0).length, 1 + 2 + 12) // ventana, colgar y meses
})

test("avisa cuando no se puede", { skip }, () => {
  const f = fuente()
  assert.match(hacerCalendario(f, { ...I, espesor: 6 }).errores[0], /55 mm o más/)
  assert.ok(hacerCalendario(f, { ...I, tam: 500 }).errores.length)
  assert.ok(!cabeTrazo([[[0, 0], [20, 0], [20, 1], [0, 1]]], 3))
  assert.match(hacerCalendario(f, { ...I, modelo: "fichas", tam: 50, calado: true, minimo: 5 }).avisos.join(" "), /mínimo de tu máquina/)
})

test("vista armada: hay dibujo en cualquier fecha", { skip }, () => {
  const f = fuente()
  for (const modelo of ["cubos", "ventana", "fichas"] as const) for (const [mes, dia] of [[0, 1], [1, 29], [11, 31]]) {
    const v = vistaCalendario(f, { ...I, modelo, tam: modelo === "ventana" ? 16 : 60 }, { anio: 2028, mes, dia })!
    assert.ok(v.figuras.length > 4)
    const k = caja(v.figuras.flatMap((x) => x.pts))
    assert.ok(k.x0 >= -0.1 && k.x1 <= v.ancho + 0.1 && k.y0 >= -0.1 && k.y1 <= v.alto + 0.1, modelo)
  }
})
