// Pruebas: FUENTES_DIR=/ruta/@fontsource OPENTYPE_JS=/ruta/opentype.js npx tsx --tsconfig tsconfig.json --test src/lib/impresion/personalizados-laser.test.ts
import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { test } from "node:test"

import { letrasQueFaltan } from "@/lib/generador/adornosApellido"
import { FUENTES } from "@/lib/generador/fuentes"
import { ADORNO_CALADO_PERSONALIZADO, LETRAS_PERSONALIZADO, camposAdorno } from "./personalizados-laser"

const catalogo = JSON.parse(readFileSync(resolve(__dirname, "../../../../../docs/personalizados-laser/catalogo.json"), "utf8"))

test("el catálogo publicado está al día con la definición (si falla: corre scripts/generar-personalizados-laser.ts)", () => {
  const d = catalogo.find((x: { handle: string }) => x.handle === ADORNO_CALADO_PERSONALIZADO.handle)
  assert.ok(d)
  assert.deepEqual(d.campos, camposAdorno(ADORNO_CALADO_PERSONALIZADO))
  assert.deepEqual(d.tamanos.map((t: { valor: string; ancho: number; precio: number }) => [t.valor, t.ancho, t.precio]), ADORNO_CALADO_PERSONALIZADO.tamanos.map((t) => [t.valor, t.ancho, t.precio]))
  assert.equal(d.max_texto, ADORNO_CALADO_PERSONALIZADO.maxTexto)
  // el ejemplo de la ayuda cabe en el tamaño más chico (si no, el servidor lo rechazaría)
  const ejemplo = (camposAdorno(ADORNO_CALADO_PERSONALIZADO)[0].ayuda!.match(/\(([^)]+)\)/) || [])[1] || ""
  assert.ok(ejemplo && ejemplo.length <= Math.min(...ADORNO_CALADO_PERSONALIZADO.tamanos.map((t) => t.maxTexto || ADORNO_CALADO_PERSONALIZADO.maxTexto)), ejemplo)
  for (const t of ADORNO_CALADO_PERSONALIZADO.tamanos) {
    const j = d.tamanos.find((x: { valor: string }) => x.valor === t.valor)
    assert.deepEqual(j.campos, camposAdorno(ADORNO_CALADO_PERSONALIZADO, t.maxTexto || ADORNO_CALADO_PERSONALIZADO.maxTexto), t.valor)
    // con el peor nombre que se puede escribir, las letras no quedan chicas
    assert.ok(j.letra_min_mm >= 5.5, `${t.valor}: letras de ${j.letra_min_mm} mm`)
  }
})

const DIR = process.env.FUENTES_DIR || ""
const hay = !!DIR && !!process.env.OPENTYPE_JS && existsSync(join(DIR, "pacifico"))
test("cada letra que se ofrece trae todos los caracteres que acepta el servidor (letras, acentos, ñ, signos)", { skip: !hay }, () => {
  // los mismos que CARACTERES_LATINOS del API (packages/api/src/lib/personalizacion.ts)
  const aceptados = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,'&/!?¡¿:()-ÁÉÍÓÚÜÑáéíóúüñÀÈÌÒÙàèìòùÄËÏÖäëïöçÇâêîôû’"
  for (const l of LETRAS_PERSONALIZADO) {
    const t = FUENTES.find((f) => f.id === l.id)!
    const b = readFileSync(join(DIR, l.id, "files", `${l.id}-latin-${t.peso}-normal.woff`))
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const f = require(process.env.OPENTYPE_JS!).parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))
    assert.deepEqual(letrasQueFaltan(f, aceptados), [], l.nombre)
  }
})
