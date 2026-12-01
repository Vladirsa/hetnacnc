// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/generador/zip-nombres.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { nombresDeArchivo, nombresUnicos } from "./aCotizador"
import { armarZipNombres, nombresDeTexto, problemaDeLista } from "./zip-nombres"

test("carpetas limpias y únicas: un sufijo no pisa a quien ya se llama así", () => {
  assert.deepEqual(nombresUnicos(["Sofía", "José Ñúñez", "Ana", "Ana", "ana", "🎄", "../etc"], "nombre"), ["sofia", "jose-nunez", "ana", "ana-2", "ana-3", "nombre", "etc"])
  assert.deepEqual(nombresUnicos(["Ana", "Ana", "Ana 2"]), ["ana", "ana-2", "ana-2-2"])
  assert.deepEqual(nombresUnicos(["Ana-2", "Ana", "Ana"]), ["ana-2", "ana", "ana-3"])
  assert.deepEqual(nombresDeArchivo(["Lateral", "Lateral"], "dxf"), ["lateral.dxf", "lateral-2.dxf"])
})

test("la lista: renglones, tope y largo", () => {
  assert.deepEqual(nombresDeTexto(" Ana \n\n Luis\r\n"), ["Ana", "Luis"])
  assert.match(problemaDeLista([]), /al menos/)
  assert.match(problemaDeLista(Array.from({ length: 21 }, () => "A")), /20/)
  assert.match(problemaDeLista(["x".repeat(61)]), /60 letras/)
  assert.equal(problemaDeLista(["Ana"]), "")
})

test("un nombre que falla no detiene a los demás y dice por qué", async () => {
  const r = await armarZipNombres(["Ana", "Falla", "Ana"], (n) => {
    if (n === "Falla") throw new Error("La letra no trae esas letras.")
    return [{ nombre: "pieza.dxf", datos: n }]
  })
  assert.deepEqual(Object.keys(r.archivos), ["ana/pieza.dxf", "ana-2/pieza.dxf"])
  assert.deepEqual(r.hechos, ["Ana", "Ana"])
  assert.deepEqual(r.fallaron, [{ nombre: "Falla", motivo: "La letra no trae esas letras." }])
})
