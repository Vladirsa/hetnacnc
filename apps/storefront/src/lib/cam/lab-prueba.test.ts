// Pruebas de «Comprueba tu máquina» del Laboratorio CAM.
// Correr: `npx tsx --tsconfig tsconfig.json --test src/lib/cam/lab-prueba.test.ts`
//
// Se inventa una máquina con un defecto conocido, se calcula lo que mediría cada parte de la pieza y se revisa que el
// diagnóstico encuentre ESE defecto y diga cuánto corregir.
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import path from "node:path"
import test from "node:test"
import vm from "node:vm"

type R = { sev: string; titulo: string; causa: string; arreglo: string }
type Med = Record<string, number>
const ctx = vm.createContext({ localStorage: undefined })
new vm.Script(readFileSync(path.join(process.cwd(), "public", "cam-lab", "lab-11-prueba.js"), "utf-8")).runInContext(ctx)
const dice = (k: string, m: Med) => JSON.parse(vm.runInContext(`JSON.stringify(pruebaDiagnostico(${JSON.stringify(k)},${JSON.stringify(m)}))`, ctx)) as R[]
const texto = (k: string, m: Med, min?: number) => vm.runInContext(`pruebaTexto(${JSON.stringify(k)},${JSON.stringify(m)},${min ?? 0})`, ctx) as string
const r2 = (v: number) => Math.round(v * 100) / 100

/** Pieza de 3 ejes cortada en una máquina con escalas (sx, sy, sz) y una fresa `df` mm más delgada de lo capturado. */
const corta3 = ({ sx = 1, sy = 1, sz = 1, df = 0 } = {}): Med => ({ fondo: r2(8 * sz), bajo: r2(6 * sz), medio: r2(4 * sz), alto: r2(2 * sz), bx: r2(20.1 * sx + df), by: r2(20.1 * sy + df) })
/** Pieza de 4 ejes: escala de Z, cero de Z `z0` mm arriba del centro, contrapunto `cp` mm bajo, fresa `df` más delgada. */
const corta4 = ({ sz = 1, z0 = 0, cp = 0, df = 0, juego = 0 } = {}): Med => { const d = (n: number, baja = 0) => r2(n * sz + 2 * z0 + 2 * baja); return { c13: d(24), c24: r2(d(24) + juego), d1: d(30), g: d(18, cp / 2), d2: d(30, cp), ag: r2(24.96 - df) } }

test("máquina buena: todo sale bien en las dos piezas", () => {
  for (const [k, m] of [["ej3", corta3()], ["ej4", corta4()]] as [string, Med][]) { const r = dice(k, m); assert.ok(r.length >= 2 && r.every((x) => x.sev === "ok"), JSON.stringify(r)) }
})
test("3 ejes: pasos por milímetro de Z, y el número por el que hay que multiplicar", () => {
  for (const sz of [1.05, 0.96]) {
    const x = dice("ej3", corta3({ sz })).find((q) => /eje Z avanza/.test(q.titulo))
    assert.ok(x && x.sev === "err"); const f = Number(/por (0\.\d+|1\.\d+)\./.exec(x.arreglo)![1])
    assert.ok(Math.abs(f * sz - 1) < 0.003, `factor ${f} para una escala de ${sz}`)
  }
})
test("3 ejes: fresa más delgada de lo capturado contra un eje mal calibrado", () => {
  const f = dice("ej3", corta3({ df: 0.5 })); assert.ok(f.some((x) => /en las dos direcciones/.test(x.titulo) && /más angosto/.test(x.causa) && /0\.4 mm abajo/.test(x.arreglo)), JSON.stringify(f))
  const y = dice("ej3", corta3({ sy: 1.03 })).find((x) => /El eje Y no mide/.test(x.titulo))!
  assert.ok(y); assert.ok(Math.abs(Number(/por (0\.\d+)\./.exec(y.arreglo)![1]) * 1.03 - 1) < 0.003)
})
test("4 ejes: cero de Z fuera del centro de giro, con el número que hay que escribir", () => {
  const a = dice("ej4", corta4({ z0: 0.3 })).find((x) => /cero de Z/.test(x.causa))!
  assert.match(a.titulo, /0\.6 mm más grandes/); assert.match(a.causa, /0\.3 mm más arriba/); assert.match(a.arreglo, /20\.30 en vez de 20/)
  const b = dice("ej4", corta4({ z0: -0.25 })).find((x) => /cero de Z/.test(x.causa))!
  assert.match(b.causa, /0\.25 mm más abajo/); assert.match(b.arreglo, /19\.75 en vez de 20/)
})
test("4 ejes: contrapunto desalineado, escala de Z, juego en A y fresa delgada no se confunden entre sí", () => {
  const uno = (m: Med, si: RegExp) => { const r = dice("ej4", m), malos = r.filter((x) => x.sev !== "ok"); assert.equal(malos.length, 1, JSON.stringify(malos)); assert.match(malos[0].titulo + " " + malos[0].causa + " " + malos[0].arreglo, si) }
  uno(corta4({ cp: 0.2 }), /0\.2 mm más bajo del lado del contrapunto.*Sube el contrapunto/)
  uno(corta4({ cp: -0.2 }), /más alto del lado del contrapunto.*Baja el contrapunto/)
  uno(corta4({ sz: 1.03 }), /eje Z avanza 3 % más/)
  uno(corta4({ juego: 0.4 }), /0\.4 mm distinto.*juego/)
  uno(corta4({ df: 0.4 }), /más angosta.*más delgada/)
})
test("con pocas medidas no inventa: pide la que falta; un número absurdo se señala antes que nada", () => {
  assert.deepEqual(dice("ej3", {}), [])
  assert.match(dice("ej3", { fondo: 8.6 })[0].arreglo, /Mide también los escalones/)
  assert.match(dice("ej3", { bx: 20.8 })[0].arreglo, /otra dirección/)
  const r = dice("ej4", { ...corta4(), g: 81 }); assert.equal(r.length, 1); assert.match(r[0].titulo, /Revisa «Garganta/)
})
test("el resultado se puede mandar por mensaje", () => {
  const t = texto("ej3", corta3({ sz: 1.05 }), 17.5)
  assert.match(t, /^Prueba de 3 ejes/); assert.match(t, /Fondo: 8\.4 mm \(programa 8\)/); assert.match(t, /Tiempo real: 17\.5 min/); assert.match(t, /Corregir: El eje Z avanza 5 % más/)
})
