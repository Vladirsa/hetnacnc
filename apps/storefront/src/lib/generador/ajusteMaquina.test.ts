import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { test } from "node:test"

import { CALADO_INICIO, ADORNO_INICIO, hacerAdornos } from "./adornosApellido"
import { ENCASTRE_DE, avisoEsfera, avisoMinimos, avisosDeMaterial } from "./ajusteMaquina"
import { LETRERO_FIESTA_INICIO, hacerLetreroFiesta } from "./fiestas"
import type { Fuente } from "./letreros"
import { ARBOL_INICIO, COPO_INICIO, DISCOS_INICIO, anchoRanura, hacerArbol, hacerCopo, hacerDiscos } from "./navidad2d"
import { PICADO_INICIO, hacerPapelPicado } from "./papelPicado"
import { circulo, exteriores, rect } from "./poligonos"
import { REGLAS_PROCESO, type ProcesoCorte } from "./procesoCorte"

const TTF = process.env.FUENTE_TTF, OT = process.env.OPENTYPE_JS
const fuente = (): Fuente => {
  const b = readFileSync(TTF!)
  return createRequire(import.meta.url)(OT!).parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))
}
const TODAS: [ProcesoCorte, number][] = [["co2", 3], ["fibra", 1.21], ["router", 6], ["plasma", 1.9], ["plasma", 4.76], ["3d", 3]]

test("avisoMinimos: cuenta los huecos que se cierran y las partes delgadas, y no se queja de lo que sí sale", () => {
  const placa = rect(0, 0, 60, 40)
  const hueco = (r: number) => [...circulo(30, 20, r)].reverse()
  assert.deepEqual(avisoMinimos([[placa, hueco(4)]], 3), [])
  assert.match(avisoMinimos([[placa, hueco(1)]], 3)[0], /^Hay 1 hueco de menos de 3 mm/)
  assert.match(avisoMinimos([[rect(0, 0, 60, 2)]], 3)[0], /partes de menos de 3 mm/)
  assert.match(avisoMinimos([[placa, rect(80, 0, 99, 20)]], 3)[0], /queda en partes/)
})

test("los consejos de MDF no salen en metal ni en 3D", () => {
  const a = ["Para pastel: el MDF no es apto para alimentos. X", "otro"]
  assert.deepEqual(avisosDeMaterial(a, "co2"), a)
  assert.match(avisosDeMaterial(a, "plasma")[0], /inoxidable/)
  assert.equal(avisosDeMaterial(a, "3d")[1], "otro")
  assert.ok(!avisosDeMaterial(a, "3d").join().includes("MDF"))
})

test("esferas: pide crecer sólo cuando la máquina no puede con la pared", () => {
  assert.deepEqual(avisoEsfera(90, 1.5), [])
  assert.match(avisoEsfera(90, 3)[0], /120 mm/)
  assert.deepEqual(avisoEsfera(120, 3), [])
})

test("copo, discos y árbol salen de una pieza en las cinco máquinas", () => {
  for (const [p, e] of TODAS) {
    const m = REGLAS_PROCESO[p].minimoMm(e), k = ENCASTRE_DE[p]
    const enc = { espesor: e, kerf: Number(k.kerf), holgura: Number(k.holgura), puente: Math.max(m, Number(k.puente)), herramienta: p === "router" ? { tipo: "fresa" as const, diametro: 3.175 } : p === "co2" || p === "fibra" ? { tipo: "laser" as const } : { tipo: "directa" as const } }
    const copo = hacerCopo({ ...COPO_INICIO, diametro: 120, trazo: Math.max(m, 3) })
    const discos = hacerDiscos({ ...DISCOS_INICIO, ...enc, diametro: 150 })
    const arbol = hacerArbol({ ...ARBOL_INICIO, ...enc, alto: 300, ancho: 200 })
    for (const r of [copo, discos, arbol]) {
      assert.deepEqual(r.errores, [], `${p} ${e}`)
      for (const z of r.piezas) assert.equal(exteriores(z.contornos).length, 1, `${p} ${z.nombre}`)
    }
    // la lámina entra en la ranura (el láser se come el kerf al cortar)
    const s = anchoRanura(e, enc.kerf, enc.holgura, enc.herramienta)
    assert.ok(s + enc.kerf >= e + 0.09, `${p}: ranura ${s}`)
    assert.ok(![...discos.avisos, ...arbol.avisos].some((a) => /kerf 0/i.test(a)), p)
  }
})

test("letrero, papel picado y adorno calado salen de una pieza con el mínimo de cada máquina", { skip: !TTF || !OT }, () => {
  const f = fuente()
  for (const [p, e] of TODAS) {
    const m = REGLAS_PROCESO[p].minimoMm(e)
    const l = hacerLetreroFiesta(f, { ...LETRERO_FIESTA_INICIO, ancho: 400, puente: Math.min(8, Math.max(2, m)) })
    const pi = hacerPapelPicado(f, { ...PICADO_INICIO, ancho: 400, alto: 300, figura: 50, puente: Math.min(8, Math.max(2.5, m)) })
    const a = hacerAdornos(f, ["Rivera"], { ...ADORNO_INICIO, ancho: 200 }, { ...CALADO_INICIO, puente: Math.max(2, m) })
    for (const r of [l, pi, a]) {
      assert.deepEqual(r.errores, [], `${p} ${e}`)
      // (en placa muy gruesa algo puede soltarse: entonces se avisa)
      for (const z of r.piezas) if (exteriores(z.corte).length !== 1) assert.ok(e > 3 && avisoMinimos([z.corte], m).some((a) => a.includes("en partes")), `${p} ${e}`)
    }
    if (process.env.VER) console.log(p, e, [l, pi, a].map((r) => avisoMinimos(r.piezas.map((z) => z.corte), m).length))
  }
})
