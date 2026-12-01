// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/components/hetna/generador/ListaNombresZip.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { carpetasDe } from "./ListaNombresZip"

test("una carpeta por nombre, sin acentos ni signos y sin repetirse", () => {
  assert.deepEqual(carpetasDe(["Sofía", "José Ñúñez", "Ana", "Ana", "ana", "🎄", "../etc"]), ["sofia", "jose-nunez", "ana", "ana-2", "ana-3", "nombre", "etc"])
})
