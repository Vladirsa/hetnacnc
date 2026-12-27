// Pruebas de los regalos con nombre:
// `npx tsx --tsconfig tsconfig.json --test src/lib/generador/modelos3dDetalles.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { CELDA_LETRA, letrasDeDosNombres } from "./dibujosNombre"
import type { Modelo3D } from "./modelos3d"
import { colgando, letrero, manifold, revisar, solido } from "./modelos3d.pruebas"
import { MODELOS_DETALLES } from "./modelos3dDetalles"
import type { P } from "./vectores"

const deId = (id: string): Modelo3D => MODELOS_DETALLES.find((x) => x.id === id)!
const arma = (id: string, c: Record<string, number> = {}, n?: P[][]) => { const m = deId(id); return revisar(m, Math.round(c.piezas ?? m.params.find((p) => p.k === "piezas")?.def ?? 1), c, n) }
const v = (id: string, c: Record<string, number>, k: string) => c[k] ?? deId(id).params.find((p) => p.k === k)!.def

for (const m of MODELOS_DETALLES.filter((x) => !x.porLetra))
  test(`${m.id}: de fábrica y con cada medida en sus dos topes, con y sin nombre`, async () => {
    const tope = (q: "min" | "max") => Object.fromEntries(m.params.map((p) => [p.k, p[q]]))
    const casos: Record<string, number>[] = [{}, ...m.params.flatMap((p) => (p.opciones ? p.opciones.map((_, i) => ({ [p.k]: i })) : [{ [p.k]: p.min }, { [p.k]: p.max }])), tope("min"), tope("max")]
    if (m.id === "dije-inicial") casos.push({ forma: 1, tamano: 16, grosor: 1.6 }, { forma: 1, tamano: 45 }, { forma: 2, tamano: 16 }, { forma: 2, tamano: 45, piezas: 5 })
    if (m.id === "base-exhibicion") casos.push({ orilla: 0, alto: 12, ancho: 60 }, { orilla: 4, alto: 12, fondo: 40 })
    for (const c of casos) {
      const liso = await arma(m.id, c)
      assert.equal(liso.deNombre, 0)
      for (const n of [1, 2, 12]) {
        const r = await arma(m.id, c, letrero(n))
        assert.ok(r.deNombre >= n * 12, `${m.id} ${JSON.stringify(c)}: el nombre no quedó marcado (${r.deNombre})`)
        // (el volumen va en cm³: en el anillo y el dije una letra pesa menos de 5 mm³)
        assert.ok(r.volumen > liso.volumen + Math.min(0.005, liso.volumen * 0.001), `${m.id} ${JSON.stringify(c)}: el nombre de ${n} letras no se ve`)
        // (en un lote cada copia se separa lo que creció con su nombre)
        r.medidas.forEach((x, i) => assert.ok(x - liso.medidas[i] < 1.3 * Math.round(c.piezas ?? 1), `${m.id} ${JSON.stringify(c)}: el nombre se sale (${liso.medidas} → ${r.medidas})`))
      }
      const mal = colgando(liso.tris)
      assert.ok(mal < 0.012, `${m.id} ${JSON.stringify(c)}: ${(mal * 100).toFixed(1)} % en el aire`)
    }
  })

test("base, luz y anillo: la pieza cabe en su lugar, la vela entra y la talla es la pedida", async () => {
  const { Manifold } = await manifold()
  for (const c of [{}, { orilla: 4, alto: 12 }, { orilla: 0 }, { ancho: 250, fondo: 200, alto: 40 }] as Record<string, number>[]) {
    const id = "base-exhibicion", q = (k: string) => v(id, c, k), r = await arma(id, c), s = await solido(r.tris), b = s.boundingBox(), H = q("alto"), yb = (H - 2) / Math.tan((55 * Math.PI) / 180), que = `base ${JSON.stringify(c)}`
    assert.ok(Math.abs(r.medidas[1] - (q("fondo") + yb)) < 0.01 && Math.abs(r.medidas[2] - H) < 0.01, `${que}: mide ${r.medidas}`)
    // lo que se exhibe descansa en todo el fondo pedido, dentro de la orilla
    const figura = Manifold.cube([q("ancho") - 11, q("fondo") - 11, 30]).translate([b.min[0] + 5.5, b.min[1] + yb + 5.5, H - q("orilla") + 0.01])
    assert.ok(s.intersect(figura).volume() < 0.01, `${que}: la figura no cabe`)
    assert.ok(s.intersect(figura.translate([0, 0, -1])).volume() > 100, `${que}: la figura no tiene piso`)
    if (q("orilla") > 0) assert.ok(s.intersect(figura.translate([3, 0, 0])).volume() > 1, `${que}: la orilla no detiene`)
  }
  for (const c of [{}, { diametro: 50, alto: 50, pared: 1.6 }, { diametro: 120, alto: 150, pared: 0.8 }] as Record<string, number>[]) {
    const id = "luz-noche-nombre", q = (k: string) => v(id, c, k), r = await arma(id, c), s = await solido(r.tris), R = q("diametro") / 2, H = q("alto"), que = `luz ${JSON.stringify(c)}`
    assert.ok(Math.abs(r.medidas[0] - 2 * R) < 0.05 && Math.abs(r.medidas[2] - (H + R - 5)) < 0.01, `${que}: mide ${r.medidas}`)
    const vela = Manifold.cylinder(H - 2, R - q("pared") - 0.3, R - q("pared") - 0.3, 96)
    assert.ok(s.intersect(vela).volume() < 0.01, `${que}: la vela no entra`)
    // respira por arriba y el cable (o el dedo, para el botón) pasa por abajo
    assert.ok(s.intersect(Manifold.cylinder(40, 4.5, 4.5, 48).translate([0, 0, H + R - 25])).volume() < 0.01, `${que}: sin respiradero`)
    assert.ok(s.intersect(Manifold.cube([6, 8, 4]).translate([-3, R - q("pared") - 3, 0]).rotate([0, 0, 45])).volume() < 0.01, `${que}: sin paso de cable`)
    // la pared es delgada para que pase la luz
    assert.ok(Math.abs(s.trimByPlane([0, 0, 1], 12).trimByPlane([0, 0, -1], -H + 5).volume() - Math.PI * (R * R - (R - q("pared")) ** 2) * (H - 17)) < 0.02 * Math.PI * R * R, `${que}: la pared no mide lo pedido`)
  }
  for (const c of [{}, { interior: 14, banda: 4, grosor: 1.4 }, { interior: 23, banda: 12, grosor: 3 }] as Record<string, number>[]) {
    const id = "anillo-nombre", q = (k: string) => v(id, c, k), r = await arma(id, c), s = await solido(r.tris), d = q("interior"), que = `anillo ${JSON.stringify(c)}`
    assert.ok(Math.abs(r.medidas[0] - (d + 2 * q("grosor"))) < 0.05 && Math.abs(r.medidas[2] - q("banda")) < 0.01, `${que}: mide ${r.medidas}`)
    const dedo = (x: number) => s.intersect(Manifold.cylinder(40, x / 2, x / 2, 128).translate([0, 0, -5])).volume()
    assert.ok(dedo(d - 0.1) < 0.01, `${que}: por dentro mide menos`)
    assert.ok(dedo(d + 0.6) > 1, `${que}: por dentro mide de más`)
  }
})

test("dije: el ojo queda abierto, bien agarrado y la letra dentro del marco", async () => {
  const { Manifold } = await manifold()
  for (const forma of [0, 1, 2])
    for (const c of [{}, { tamano: 16, grosor: 1.6 }, { tamano: 45, grosor: 4 }] as Record<string, number>[]) {
      const id = "dije-inicial", W = v(id, c, "tamano"), T = v(id, c, "grosor"), que = `dije ${forma} ${JSON.stringify(c)}`
      const liso = await arma(id, { ...c, forma }), s = await solido(liso.tris), b = s.boundingBox()
      assert.ok(Math.abs(liso.medidas[0] - W) < 0.3 && Math.abs(liso.medidas[2] - (T + 0.79)) < 0.01, `${que}: mide ${liso.medidas}`)
      // el centro de la forma, medido desde su punto más bajo; el ojo va arriba, centrado (en el corazón grande, dentro de la hendidura)
      const y0 = b.min[1] + (forma === 1 ? (14.45 * W) / 32 : forma === 2 ? W * 0.433 : W / 2), yo = y0 + 2.4 + (forma === 1 ? (7.55 * W) / 32 : forma === 2 ? W * 0.433 : W / 2)
      assert.ok(s.intersect(Manifold.cylinder(20, 1.2, 1.2, 32).translate([0, yo, -5])).volume() < 1e-4, `${que}: el ojo está tapado`)
      const aro = s.intersect(Manifold.cylinder(T, 3.4, 3.4, 48).translate([0, yo, 0]))
      assert.ok(aro.volume() > Math.PI * (3.4 ** 2 - 1.3 ** 2) * T * 0.9, `${que}: al ojo le falta material (${aro.volume()})`)
      // con una y con dos letras: nada se sale del marco ni se encima con el ojo
      for (const n of [1, 2]) {
        const r = await arma(id, { ...c, forma }, letrero(n)), con = await solido(r.tris), letra = con.subtract(s).trimByPlane([0, 0, 1], T + 0.1), q = letra.boundingBox()
        assert.ok(letra.volume() > 0.3, `${que}: no hay letra`)
        const cy = y0 + (forma === 1 ? W / 32 : 0)
        const adentro = con.trimByPlane([0, 0, 1], T + 0.1).intersect(Manifold.cube([q.max[0] - q.min[0] + 0.5, q.max[1] - q.min[1] + 0.5, 5]).translate([q.min[0] - 0.25, q.min[1] - 0.25, T]))
        assert.ok(Math.abs(adentro.volume() - letra.volume()) < 0.02, `${que}: la letra de ${n} toca el marco`)
        assert.ok(q.max[1] < yo - 3.5 && Math.abs((q.min[0] + q.max[0]) / 2) < 0.6 && Math.abs((q.min[1] + q.max[1]) / 2 - cy) < W * 0.12, `${que}: la letra de ${n} quedó fuera de lugar (${[q.min, q.max]}, centro ${cy})`)
      }
    }
})

/** Letras de mentira para «dos nombres»: cada una en su celda, con el pie en el renglón de su nombre. */
const forma = (c: string): P[][] => {
  const r = (x: number, y: number, w: number, h: number): P[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]
  if (c === "I") return [r(0, 0, 4, 20)]
  if (c === "L") return [[[0, 0], [11, 0], [11, 4], [4, 4], [4, 20], [0, 20]]]
  if (c === "T") return [[[4, 0], [8, 0], [8, 16], [12, 16], [12, 20], [0, 20], [0, 16], [4, 16]]]
  if (c === "O") return [r(0, 0, 12, 20), r(4, 4, 4, 12).reverse()]
  if (c === "Í") return [r(0, 0, 4, 20), r(0, 22, 4, 3)] // con su acento suelto
  if (c === "'") return [r(0, 14, 3, 6)] // no llega al piso
  return [r(0, 0, 12, 20)]
}
const dos = (texto: string): P[][] => letrasDeDosNombres(texto).flatMap((nombre, fila) => nombre.flatMap((c, i) => forma(c).map((q) => q.map(([x, y]): P => [x + i * CELDA_LETRA, y + fila * CELDA_LETRA]))))

test("dos nombres: parte el texto en dos renglones de mayúsculas sin espacios", () => {
  assert.deepEqual(letrasDeDosNombres("Ana / Luis"), [["A", "N", "A"], ["L", "U", "I", "S"]])
  assert.deepEqual(letrasDeDosNombres("ana maría/josé"), [["A", "N", "A", "M", "A", "R", "Í", "A"], ["J", "O", "S", "É"]])
  assert.deepEqual(letrasDeDosNombres("Vale"), [["V", "A", "L", "E"], []])
  assert.equal(letrasDeDosNombres("abcdefghijklmnop / x")[0].length, 10)
})

test("dos nombres: una sola pieza apoyada en la cama, con cada par de letras agarrado a la base", async () => {
  const id = "dos-nombres"
  const liso = await arma(id)
  assert.equal(liso.deNombre, 0)
  assert.deepEqual(liso.medidas.map((x) => Math.round(x * 10) / 10), [80, 24, 3])
  for (const c of [{}, { alto: 20, base: 2 }, { alto: 50, base: 6 }] as Record<string, number>[]) {
    const H = v(id, c, "alto"), t = v(id, c, "base")
    for (const texto of ["LOT / TIO", "OTIL / LO", "IL / TOTO", "TOTO", "/ LIO", "TÍO / LOL", "T'O / LIO", "I / I", "LOLITOTLIO / OTILOLTIOL"]) {
      const r = await arma(id, c, dos(texto)), que = `dos nombres «${texto}» ${JSON.stringify(c)}`
      assert.ok(r.deNombre > 0, `${que}: sin letras`)
      // las letras salen del alto pedido (0.6 hundidas en la base) y nada queda por encima: el acento se quita
      assert.ok(Math.abs(r.medidas[2] - (t + H - 0.6)) < 0.01, `${que}: mide ${r.medidas[2]} de alto`)
      // sobre la base hay tantos cuerpos como lugares con letra: ninguno se partió ni quedó flotando
      const [a, b] = letrasDeDosNombres(texto), lugares = Math.max(a.length, b.length), s = await solido(r.tris), arriba = s.trimByPlane([0, 0, 1], t + 0.2).decompose()
      assert.equal(arriba.length, lugares, `${que}: ${arriba.length} cuerpos sobre la base para ${lugares} lugares`)
      for (const cuerpo of arriba) assert.ok(cuerpo.boundingBox().min[2] < t + 0.21 && cuerpo.volume() > 1, `${que}: una letra no toca la base`)
      // y la base es más larga mientras más letras lleva
      assert.ok(Math.max(r.medidas[0], r.medidas[1]) > lugares * 0.3 * H, `${que}: la base mide ${r.medidas}`)
    }
  }
})

test("dos nombres: de frente a cada lado se lee su nombre completo", async () => {
  const { Manifold } = await manifold(), id = "dos-nombres", H = 30, t = 3
  // «L / T»: la sombra hacia un lado es la L y hacia el otro la T (la pieza sale girada 45°)
  const r = await arma(id, {}, dos("L / T")), s = (await solido(r.tris)).rotate([0, 0, 45]).trimByPlane([0, 0, 1], t + 0.2), b = s.boundingBox(), f = H / 20
  const sombra = (eje: 0 | 1) => { const p = s.project().bounds(); return eje ? p.max[1] - p.min[1] : p.max[0] - p.min[0] }
  // la L mide 11 de ancho y la T 12 (a escala del alto pedido)
  assert.ok(Math.abs(sombra(0) - 11 * f) < 0.05 && Math.abs(sombra(1) - 12 * f) < 0.05, `sombras ${sombra(0)} × ${sombra(1)}`)
  // vista desde el frente (−Y) es una L: llena abajo y a la izquierda, vacía arriba a la derecha
  const rayoY = (x: number, z: number) => s.intersect(Manifold.cube([0.6, 200, 0.6]).translate([b.min[0] + x * f - 0.3, -100, t - 0.6 + z * f - 0.3])).volume() > 1e-4
  assert.ok(rayoY(2, 10) && rayoY(8, 2) && !rayoY(8, 10), "de frente no se lee la L")
  // y de costado es una T: llena arriba a todo lo ancho y en medio, vacía abajo a los lados
  const rayoX = (y: number, z: number) => s.intersect(Manifold.cube([200, 0.6, 0.6]).translate([-100, b.min[1] + y * f - 0.3, t - 0.6 + z * f - 0.3])).volume() > 1e-4
  assert.ok(rayoX(6, 5) && rayoX(1.5, 18) && rayoX(10.5, 18) && !rayoX(1.5, 5) && !rayoX(10.5, 5), "de costado no se lee la T")
})
