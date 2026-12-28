// Pruebas de las teclas del simulador y del aviso de trabajo sin guardar (public/cam-lab/lab-09-atajos.js).
// Correr: `npx tsx --tsconfig tsconfig.json --test src/lib/cam/lab-atajos.test.ts`
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import path from "node:path"
import test from "node:test"
import vm from "node:vm"

const ctx = vm.createContext({})
vm.runInContext(readFileSync(path.join(process.cwd(), "public", "cam-lab", "lab-09-atajos.js"), "utf-8"), ctx, { filename: "lab-09-atajos.js" })
const usa = <R>(nombre: string) => vm.runInContext(nombre, ctx) as (...a: unknown[]) => R
const accion = usa<string | null>("accionDeTecla"), paso = usa<number>("tiempoDePaso"), sinGuardar = usa<boolean>("haySinGuardar")

test("cada tecla pide lo suyo, y las combinaciones del navegador se respetan", () => {
  const q = (key: string, extra = {}) => accion({ key, ...extra })
  assert.equal(q(" "), "jugar")
  assert.deepEqual([q("ArrowRight"), q("ArrowLeft")], ["paso+", "paso-"])
  assert.deepEqual([q("ArrowRight", { shiftKey: true }), q("ArrowLeft", { shiftKey: true })], ["salto+", "salto-"])
  assert.deepEqual([q("Home"), q("End"), q("+"), q("-"), q("c"), q("C")], ["inicio", "final", "rapido", "lento", "comparar", "comparar"])
  assert.equal(q("+", { shiftKey: true }), "rapido", "en muchos teclados el + va con Shift")
  // Ctrl+C copia, Alt+← regresa de página, ⌘← va al inicio del renglón
  for (const m of ["ctrlKey", "altKey", "metaKey"]) for (const k of ["c", "ArrowLeft", " ", "-"]) assert.equal(q(k, { [m]: true }), null, `${m} + ${k}`)
  for (const k of ["a", "Enter", "Tab", "Escape", "ArrowUp", "ArrowDown", "0", "F5"]) assert.equal(q(k), null, k)
})

test("avanzar y regresar va de movimiento en movimiento", () => {
  const mv = [0, 1, 1.5, 1.5, 1.5, 4].map((cum) => ({ cum })) // dos movimientos que no tardan nada
  assert.deepEqual([paso(mv, 0, 1), paso(mv, 1, 1), paso(mv, 1.5, 1), paso(mv, 4, 1)], [1, 1.5, 4, 4], "se salta los que no tardan y se detiene al final")
  assert.deepEqual([paso(mv, 4, -1), paso(mv, 1.5, -1), paso(mv, 1, -1), paso(mv, 0, -1)], [1.5, 1, 0, 0])
  // a medio movimiento: adelante lo termina, atrás regresa a donde empezó
  assert.deepEqual([paso(mv, 2, 1), paso(mv, 2, -1)], [4, 1.5])
  assert.equal(paso([], 3, 1), 0)
  assert.equal(paso(null as never, 3, -1), 0)
})
test("en un programa largo, ir y volver recorre todos los movimientos sin atorarse", () => {
  let t = 0; const mv = [{ cum: 0 }]
  for (let i = 1; i < 5000; i++) mv.push({ cum: (t += 0.00007 + (i % 7) * 0.00001) })
  let x = 0, n = 0
  while (x < t && n < 9999) { const y = paso(mv, x, 1); assert.ok(y > x); x = y; n++ }
  assert.equal(n, 4999)
  while (x > 0 && n > 0) { const y = paso(mv, x, -1); assert.ok(y < x); x = y; n-- }
  assert.equal(n, 0)
})

test("trabajo sin guardar: sólo con pieza propia y si algo cambió o se calculó", () => {
  const m1 = [1], m2 = [2], base = { pieza: [0], muestra: null, calculando: false, huella: "a", base: "a", movs: null, movsBase: null }
  assert.equal(sinGuardar(base), false, "recién abierta")
  assert.equal(sinGuardar({ ...base, huella: "b" }), true, "cambió un ajuste")
  assert.equal(sinGuardar({ ...base, movs: m1 }), true, "calculó una trayectoria")
  assert.equal(sinGuardar({ ...base, movs: m1, movsBase: m1 }), false, "ya la guardó o la descargó")
  assert.equal(sinGuardar({ ...base, movs: m2, movsBase: m1 }), true, "volvió a calcular después de guardar")
  assert.equal(sinGuardar({ ...base, calculando: true }), true, "a medio cálculo")
  assert.equal(sinGuardar({ ...base, muestra: "relieve", huella: "b", movs: m1 }), false, "una pieza de muestra no se pierde")
  assert.equal(sinGuardar({ ...base, pieza: null, huella: "b" }), false, "sin pieza")
})
