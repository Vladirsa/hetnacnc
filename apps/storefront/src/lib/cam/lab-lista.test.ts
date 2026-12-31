// Tiempo de cada trayectoria en la lista del Laboratorio CAM.
// Correr: `npx tsx --tsconfig tsconfig.json --test src/lib/cam/lab-lista.test.ts`
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import path from "node:path"
import test from "node:test"
import vm from "node:vm"

const ctx = vm.createContext({})
new vm.Script(readFileSync(path.join(process.cwd(), "public", "cam-lab", "lab-13-lista.js"), "utf-8")).runInContext(ctx)
type M = { t: string; tid: number; cum: number; rough?: boolean }
const mide = (m: M[], fin: number, det: number) => JSON.parse(vm.runInContext(`JSON.stringify(tiemposPorTrayectoria(${JSON.stringify(m)},${fin},${det}))`, ctx))

test("reparte todo el tiempo: el traslado es de la que empieza y la salida, de la última", () => {
  const m: M[] = [{ t: "R", tid: 2, cum: 1 }, { t: "F", tid: 2, cum: 5, rough: true }, { t: "R", tid: 1, cum: 6 }, { t: "F", tid: 1, cum: 16 }, { t: "R", tid: 3, cum: 17 }, { t: "F", tid: 3, cum: 20 }, { t: "R", tid: 3, cum: 21 }]
  assert.deepEqual(mide(m, 1, 3), { des: 5, fin: 11, det: 5, otra: 0 })
})
test("con la misma fresa para desbaste y acabado también los separa", () => {
  assert.deepEqual(mide([{ t: "R", tid: 1, cum: 0 }, { t: "F", tid: 1, cum: 4, rough: true }, { t: "R", tid: 1, cum: 5 }, { t: "F", tid: 1, cum: 9 }], 1, 0), { des: 4, fin: 5, det: 0, otra: 0 })
  assert.deepEqual(mide([], 1, 0), { des: 0, fin: 0, det: 0, otra: 0 })
})
