// Pruebas de las reglas de uso del Laboratorio CAM que no necesitan navegador (public/cam-lab/lab-01-motor.js).
// Correr: `npx tsx --tsconfig tsconfig.json --test src/lib/cam/lab-uso.test.ts`
//
// - revisaMalla: qué archivos se aceptan como pieza. Antes pasaban como «pieza lista» un solo punto, una figura sin
//   espesor y un archivo con coordenadas dañadas; el problema salía hasta calcular (o no salía).
// - ajustaRango: un número fuera del rango de su campo se lleva al límite. Antes pasaban 0 filos (25 billones de minutos
//   de maquinado), una fresa de 0 mm o un avance máximo negativo.
// - toastDura: cuánto dura un aviso en pantalla. Antes 2.2 s fijos, aunque el texto tuviera 150 letras.
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import path from "node:path"
import test from "node:test"
import vm from "node:vm"

const FUENTE = new vm.Script(readFileSync(path.join(process.cwd(), "public", "cam-lab", "lab-01-motor.js"), "utf-8"), { filename: "lab-01-motor.js" })
function motor() {
  const ctx = vm.createContext({ location: { search: "" }, window: {}, console, URLSearchParams, performance })
  FUENTE.runInContext(ctx)
  return <T>(codigo: string, datos: unknown = null): T => JSON.parse(vm.runInContext(`JSON.stringify((function(e){${codigo}})(${JSON.stringify(datos)}))`, ctx))
}
const lab = motor()
/** Motivo por el que no se acepta la malla, o null si es una pieza. */
const revisa = (puntos: number[], factor?: number) => lab<string | null>("return revisaMalla(new Float32Array(e.p.map(v=>v===null?NaN:v)),e.f)", { p: puntos.map((v) => (Number.isNaN(v) ? null : v)), f: factor ?? 0 })
/** Tetraedro de lado L: la pieza cerrada más simple. */
const tetra = (L: number) => [0, 0, 0, L, 0, 0, 0, L, 0, 0, 0, 0, L, 0, 0, 0, 0, L, 0, 0, 0, 0, L, 0, 0, 0, L, L, 0, 0, 0, L, 0, 0, 0, L]

test("una pieza normal se acepta", () => {
  assert.equal(revisa(tetra(120)), null)
  assert.equal(revisa(tetra(2440)), null, "una hoja completa de 2.44 m es una pieza válida")
  assert.equal(revisa(tetra(6)), null, "6 unidades se toman como pulgadas (152 mm), igual que al abrir")
})
test("sin triángulos, o con coordenadas dañadas, no es una pieza", () => {
  assert.match(revisa([]) ?? "", /no contiene triángulos/)
  assert.match(revisa([0, 0, 0, 1, 0, 0]) ?? "", /no contiene triángulos/)
  const rota = tetra(50); rota[7] = NaN
  assert.match(revisa(rota) ?? "", /coordenadas dañadas/)
  // (JSON no puede llevar «infinito»: se escribe ya dentro del motor)
  assert.match(lab<string>("const a=new Float32Array(e);a[4]=Infinity;return revisaMalla(a,0)", tetra(50)), /coordenadas dañadas/)
})
test("un punto, una línea y una figura sin espesor se rechazan diciendo qué son", () => {
  assert.match(revisa([5, 5, 5, 5, 5, 5, 5, 5, 5]) ?? "", /no tiene tamaño/)
  assert.match(revisa([0, 0, 0, 40, 0, 0, 80, 0, 0]) ?? "", /es una línea/)
  assert.match(revisa([0, 0, 0, 80, 0, 0, 80, 60, 0, 0, 0, 0, 80, 60, 0, 0, 60, 0]) ?? "", /plana, no tiene espesor/)
  // plana aunque esté levantada o inclinada sobre un eje: lo que cuenta es que una medida sea cero
  assert.match(revisa([0, 0, 25, 80, 0, 25, 80, 60, 25]) ?? "", /plana, no tiene espesor/)
})
test("una placa delgada de verdad sí se acepta", () => {
  // lámina de 600 × 400 × 0.5 mm: delgada, pero con espesor
  const lamina = [0, 0, 0, 600, 0, 0, 600, 400, 0, 0, 0, 0.5, 600, 0, 0.5, 600, 400, 0.5]
  assert.equal(revisa(lamina), null)
})
test("medidas imposibles se explican como error de unidades", () => {
  assert.match(revisa(tetra(5e8)) ?? "", /mide 500,000 m de largo.*error de unidades/)
  assert.match(revisa(tetra(60000)) ?? "", /mide 60 m de largo/)
  assert.equal(revisa(tetra(40000)), null, "40 m todavía se deja pasar: se puede corregir con la escala")
  assert.match(revisa(tetra(1e-4)) ?? "", /mide 0\.003 mm.*error de unidades/)
  // con la escala elegida en «Nuevo trabajo» manda esa escala, no la regla de las pulgadas
  assert.equal(revisa(tetra(6), 1), null)
  assert.match(revisa(tetra(0.01), 1) ?? "", /error de unidades/)
  assert.match(revisa(tetra(100), 1000) ?? "", /mide 100 m de largo/)
})
test("un aviso dura lo que se tarda en leerlo", () => {
  const dura = (t: string) => lab<number>("return toastDura(e)", t)
  assert.equal(dura("Copiado"), 2600, "nunca menos de 2.6 s")
  const largo = "Plantilla de escultura lista para Router 4 ejes. El material deja 12 mm de sobra en cada extremo. Revisa las fresas y pulsa «Calcular trayectoria»."
  assert.equal(dura(largo), 9000, "nunca más de 9 s")
  const medio = "No se pudo abrir «pieza.stl». El STL está dañado o incompleto." // 61 letras
  assert.ok(dura(medio) > 4000 && dura(medio) < 5000, `un aviso de ${medio.length} letras: ${dura(medio)} ms`)
  assert.ok(dura("a".repeat(80)) > dura("a".repeat(40)), "más texto, más tiempo")
})

test("un número fuera del rango de su campo se lleva al límite y se dice cuál", () => {
  const ajusta = (v: number, min: number | null, max: number | null) => lab<{ v: number; limite: string | null }>("return ajustaRango(e.v,e.min,e.max)", { v, min, max })
  assert.deepEqual(ajusta(0, 1, null), { v: 1, limite: "min" }, "0 filos → 1")
  assert.deepEqual(ajusta(-100, 10, null), { v: 10, limite: "min" }, "avance máximo negativo → 10")
  assert.deepEqual(ajusta(0, 0.1, null), { v: 0.1, limite: "min" }, "fresa de 0 mm → 0.1")
  assert.deepEqual(ajusta(250, 1, 100), { v: 100, limite: "max" })
  assert.deepEqual(ajusta(6.35, 0.1, null), { v: 6.35, limite: null }, "un valor válido no se toca")
  assert.deepEqual(ajusta(0.1, 0.1, 100), { v: 0.1, limite: null }, "el límite mismo es válido")
  assert.deepEqual(ajusta(-45, null, null), { v: -45, limite: null }, "sin límites declarados (un ángulo, un desfase) se respeta")
})
