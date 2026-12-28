// Pruebas del borrador automático del Laboratorio CAM (public/cam-lab/lab-10-borrador.js): cuál se ofrece y cuál se borra.
// Correr: `npx tsx --tsconfig tsconfig.json --test src/lib/cam/lab-borrador.test.ts`
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import path from "node:path"
import test from "node:test"
import vm from "node:vm"

const ctx = vm.createContext({})
vm.runInContext(readFileSync(path.join(process.cwd(), "public", "cam-lab", "lab-10-borrador.js"), "utf-8"), ctx, { filename: "lab-10-borrador.js" })
type B = { id: string; ts: number }
const vigentes = (l: unknown, ahora: number, abiertos?: string[]) => {
  const r = (vm.runInContext("borradoresVigentes", ctx) as (...a: unknown[]) => { ofrece: B[]; borra: string[] })(l, ahora, abiertos)
  return { ofrece: Array.from(r.ofrece, (b) => b.id), borra: Array.from(r.borra) }
}
const hace = vm.runInContext("haceCuanto", ctx) as (ms: number, en?: boolean) => string
const DIA = 864e5, HOY = 1000 * DIA, b = (id: string, dias: number): B => ({ id, ts: HOY - dias * DIA })

test("se ofrece el más reciente; los vencidos y los que pasan de tres se borran", () => {
  assert.deepEqual(vigentes([b("viejo", 5), b("nuevo", 0.1), b("medio", 2)], HOY), { ofrece: ["nuevo", "medio", "viejo"], borra: [] })
  assert.deepEqual(vigentes([b("a", 1), b("b", 2), b("c", 3), b("d", 4), b("e", 5)], HOY), { ofrece: ["a", "b", "c"], borra: ["d", "e"] })
  assert.deepEqual(vigentes([b("a", 1), b("vencido", 31)], HOY), { ofrece: ["a"], borra: ["vencido"] })
})
test("lo que está abierto en otra pestaña ni se ofrece ni se borra", () => {
  assert.deepEqual(vigentes([b("abierto", 0), b("otro", 1)], HOY, ["abierto"]), { ofrece: ["otro"], borra: [] })
  assert.deepEqual(vigentes([b("abierto", 90)], HOY, ["abierto"]), { ofrece: [], borra: [] })
})
test("una lista vacía o dañada no truena", () => {
  for (const l of [[], null, undefined, [null, {}, { id: "x" }, { ts: 5 }]]) assert.deepEqual(vigentes(l, HOY), { ofrece: [], borra: [] })
})
test("hace cuánto, en español y en inglés", () => {
  const M = 6e4
  assert.deepEqual([10e3, M, 5 * M, 60 * M, 150 * M, 26 * 60 * M, 72 * 60 * M].map((v) => hace(v)), ["hace un momento", "hace 1 minuto", "hace 5 minutos", "hace 1 hora", "hace 3 horas", "hace 1 día", "hace 3 días"])
  assert.deepEqual([10e3, M, 180 * M, 48 * 60 * M].map((v) => hace(v, true)), ["just now", "1 minute ago", "3 hours ago", "2 days ago"])
  assert.equal(hace(-5000), "hace un momento", "si el reloj se atrasó")
})
