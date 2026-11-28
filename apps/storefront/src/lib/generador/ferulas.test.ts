// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/generador/ferulas.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { MEDIDAS_INICIALES, anchoEn, hacerFerula, type OpcionesFerula, type TipoFerula } from "./ferulas"
import { volumenMalla } from "./vectores"

const base = (tipo: TipoFerula, extra: Partial<OpcionesFerula> = {}): OpcionesFerula => {
  const m = MEDIDAS_INICIALES[tipo]
  return { tipo, lado: "derecho", circunferencias: m.circunferencias, largos: m.largos, cobertura: m.cobertura, holgura: 6, grosor: 3, margen: m.margen, ventilacion: "hexagonos", hueco: m.hueco, puente: 4, correas: m.correas, anchoCorrea: m.anchoCorrea, ...extra }
}

test("el ancho se interpola entre las estaciones", () => {
  const e: [number, number][] = [[0, 100], [100, 60], [150, 80]]
  assert.equal(anchoEn(0, e), 100)
  assert.equal(anchoEn(50, e), 80)
  assert.equal(anchoEn(125, e), 70)
  assert.equal(anchoEn(999, e), 80)
})

for (const tipo of ["antebrazo", "dedo", "pata", "brazo", "pierna", "rodilla"] as TipoFerula[]) {
  test(`${tipo}: sale una malla cerrada con el ancho y el largo esperados`, () => {
    const o = base(tipo)
    const r = hacerFerula(o)
    assert.deepEqual(r.errores, [])
    assert.ok(r.malla.tris.length > 0)
    assert.equal(r.malla.tris.length % 9, 0)
    assert.equal(r.largo, o.largos.reduce((a, b) => a + b, 0))
    const esperado = (Math.max(...o.circunferencias) + o.holgura) * o.cobertura
    assert.ok(Math.abs(r.ancho - esperado) < 0.01)
    assert.ok(r.huecos > 0, "tiene ventilación")
    assert.equal(r.correas, o.correas)
    // volumen positivo y menor que la placa sin huecos
    const v = Math.abs(volumenMalla(r.malla.tris))
    assert.ok(v > 0 && v < r.largo * r.ancho * o.grosor)
  })
}

test("los huecos bajan el volumen y sin ventilación no hay huecos", () => {
  const con = hacerFerula(base("antebrazo"))
  const sin = hacerFerula(base("antebrazo", { ventilacion: "ninguna" }))
  assert.equal(sin.huecos, 0)
  assert.ok(Math.abs(volumenMalla(sin.malla.tris)) > Math.abs(volumenMalla(con.malla.tris)))
})

test("el hueco del pulgar cambia de lado", () => {
  const xs = (lado: "derecho" | "izquierdo") => {
    const r = hacerFerula(base("antebrazo", { lado, ventilacion: "ninguna", correas: 0 }))
    return r.dibujo.trazos[0].pts
  }
  // a la altura del pulgar, el borde del lado elegido se mete hacia dentro
  const o = base("antebrazo")
  const yPulgar = o.largos[0] + 31
  const borde = (pts: [number, number][], signo: number) => Math.max(...pts.filter(([, y]) => Math.abs(y - yPulgar) < 2).map(([x]) => signo * x))
  const der = xs("derecho"), izq = xs("izquierdo")
  assert.ok(borde(der, 1) < borde(der, -1) - 5, "derecho: el borde derecho tiene la muesca")
  assert.ok(borde(izq, -1) < borde(izq, 1) - 5, "izquierdo: el borde izquierdo tiene la muesca")
})

test("medidas fuera de rango dan error en vez de una pieza rara", () => {
  assert.ok(hacerFerula(base("dedo", { circunferencias: [10, 5] })).errores.length)
  assert.ok(hacerFerula(base("pata", { largos: [900] })).errores.length)
  assert.ok(hacerFerula(base("antebrazo", { cobertura: 1 })).errores.length)
  assert.ok(hacerFerula(base("antebrazo", { grosor: 10 })).errores.length)
})

test("avisa si la pieza no cabe en una cama común", () => {
  const r = hacerFerula(base("antebrazo", { largos: [260, 80] }))
  assert.ok(r.avisos.some((a) => /cama/.test(a)))
})

// ── Con forma ───────────────────────────────────────────────────────────────
import { FERULAS, MAX_TRIANGULOS, TALLAS, formaFerula, hacerFerula3D, ladosAbiertos as abiertos, medidasDeTalla, subdividirCon, tipoFerula } from "./ferulas"

const TODOS = FERULAS.map((f) => f.id)
const piezasDe = (r: ReturnType<typeof hacerFerula3D>) => {
  const out: number[][] = []
  let i = 0
  for (const p of r.malla.partes || []) out.push(r.malla.tris.slice(i, (i += p.triangulos * 9)))
  return out
}
const volumen = (t: number[]) => { let v = 0; for (let i = 0; i < t.length; i += 9) v += (t[i] * (t[i + 4] * t[i + 8] - t[i + 5] * t[i + 7]) - t[i + 1] * (t[i + 3] * t[i + 8] - t[i + 5] * t[i + 6]) + t[i + 2] * (t[i + 3] * t[i + 7] - t[i + 4] * t[i + 6])) / 6; return v }
test("hay férulas de brazo, de pierna y de animal, y cada una trae sus medidas de partida", () => {
  assert.ok(TODOS.length >= 9)
  for (const g of ["brazo", "pierna", "animal"]) assert.ok(FERULAS.some((f) => f.grupo === g), g)
  for (const id of TODOS) {
    const d = tipoFerula(id)
    assert.equal(d.largos.length, d.circ.length - 1, id)
    assert.deepEqual(hacerFerula3D(base(id)).errores, [], id)
  }
})

// Todo lo que la pantalla puede pedir de arranque: cada tipo, en cada talla, con cada ventilación
// y la separación con la que abre la pantalla (3.5); los ángulos mínimo, de partida y máximo.
for (const tipo of TODOS) {
  test(`${tipo} con forma: en todas las tallas y ventilaciones salen piezas cerradas, con las caras hacia afuera y con su correa`, () => {
    const d = tipoFerula(tipo), art = d.articulacion
    for (const talla of TALLAS[d.grupo === "animal" ? "animal" : "persona"]) {
      for (const ventilacion of ["hexagonos", "ovalos", "circulos", "ninguna"] as const) {
        for (const angulo of art ? (ventilacion === "hexagonos" ? [art.min, art.angulo, art.max] : [art.angulo]) : [undefined]) {
          const caso = `${talla.id} ${ventilacion} ${angulo ?? ""}`
          const o = base(tipo, { ...medidasDeTalla(tipo, talla.factor), ventilacion, angulo, puente: 3.5 })
          const r = hacerFerula3D(o)
          assert.deepEqual(r.errores, [], caso)
          if (art) assert.ok(r.piezas >= 1 && r.piezas <= 3, caso)
          else assert.equal(r.piezas, 2, caso)
          assert.ok(r.malla.tris.length / 9 <= MAX_TRIANGULOS, `${caso}: ${r.malla.tris.length / 9} triángulos`)
          const piezas = piezasDe(r)
          piezas.forEach((p, k) => {
            assert.ok(volumen(p) > 50, `${caso}: volumen ${volumen(p)}`)
            assert.equal(abiertos(p), 0, `${caso}: pieza ${k} abierta`)
          })
          // ninguna pieza se queda sin de dónde sujetarse; si salen menos piezas o correas, se avisa
          assert.ok(r.correasPorPieza.every((c) => c >= 1), `${caso}: correas por pieza ${r.correasPorPieza}`)
          if (r.piezas < (art ? 3 : 2)) assert.ok(r.avisos.some((a) => /no lleva pieza/.test(a)), `${caso}: falta el aviso de la pieza`)
          if (r.correas < o.correas) assert.ok(r.avisos.some((a) => /sólo caben/.test(a)), `${caso}: falta el aviso de las correas`)
          if (talla.factor === 1 && angulo === art?.angulo) {
            assert.equal(r.piezas, art ? 3 : 2, caso)
            assert.equal(r.correas, o.correas, caso)
          }
        }
      }
    }
  })
}

test("la sección mide por dentro la circunferencia del paciente más la holgura", () => {
  for (const tipo of TODOS) {
    const o = base(tipo)
    const F = formaFerula(o)
    let y = 0
    o.circunferencias.forEach((c, i) => {
      const { a, b } = F.seccionEn(y)
      let per = 0
      for (let k = 0; k < 2000; k++) { const t0 = (k * 2 * Math.PI) / 2000, t1 = ((k + 1) * 2 * Math.PI) / 2000; per += Math.hypot(a * (Math.sin(t1) - Math.sin(t0)), b * (Math.cos(t1) - Math.cos(t0))) }
      assert.ok(Math.abs(per - (c + o.holgura)) < 0.6, `${tipo} estación ${i}: ${per} vs ${c + o.holgura}`)
      y += o.largos[i] || 0
    })
  }
})

test("el ancho medido manda en la forma de la sección", () => {
  const o = base("antebrazo", { anchos: [0, 0, 95] })
  const F = formaFerula(o)
  const L = o.largos.reduce((s, v) => s + v, 0)
  assert.ok(Math.abs(2 * F.seccionEn(L).a - (95 + 6 / Math.PI)) < 1, `${2 * F.seccionEn(L).a}`)
})

test("con articulación, doblar no estira ni encoge la línea de atrás y el doblez da el ángulo pedido", () => {
  for (const tipo of TODOS) {
    const art = tipoFerula(tipo).articulacion
    if (!art) continue
    const largos = [art.min, art.angulo, art.max].map((angulo) => {
      const F = formaFerula(base(tipo, { angulo }))
      const atras = (y: number) => { const m = F.marco(y), b = F.seccionEn(y).b; return [m.cy - b * Math.sin(m.giro), m.cz - b * Math.cos(m.giro)] }
      let largo = 0
      const N = 4000
      for (let k = 0; k < N; k++) { const p = atras((F.L * k) / N), q = atras((F.L * (k + 1)) / N); largo += Math.hypot(q[0] - p[0], q[1] - p[1]) }
      // por atrás se suma el cambio de grosor del miembro: por eso mide un poco más que la suma de los tramos
      assert.ok(largo >= F.L - 0.5 && largo < F.L * 1.03, `${tipo} a ${angulo}°: ${largo} vs ${F.L}`)
      assert.ok(Math.abs(Math.abs(F.marco(F.L).giro - F.marco(0).giro) - ((180 - angulo) * Math.PI) / 180) < 1e-6)
      return largo
    })
    assert.ok(Math.max(...largos) - Math.min(...largos) < 1, `${tipo}: ${largos}`)
  }
})

test("con articulación, las dos piezas de adelante no se enciman en el pliegue", () => {
  for (const tipo of TODOS) {
    const art = tipoFerula(tipo).articulacion
    if (!art) continue
    const p = piezasDe(hacerFerula3D(base(tipo, { ventilacion: "ninguna" })))
    assert.equal(p.length, 3, tipo)
    const C = 3
    const celdas = new Set<string>()
    for (let i = 0; i < p[1].length; i += 3) celdas.add(`${Math.floor(p[1][i] / C)},${Math.floor(p[1][i + 1] / C)},${Math.floor(p[1][i + 2] / C)}`)
    let cerca = 0
    for (let i = 0; i < p[2].length; i += 3) {
      const x = Math.floor(p[2][i] / C), y = Math.floor(p[2][i + 1] / C), z = Math.floor(p[2][i + 2] / C)
      for (let a = -1; a <= 1 && !cerca; a++) for (let b = -1; b <= 1 && !cerca; b++) for (let c = -1; c <= 1; c++) if (celdas.has(`${x + a},${y + b},${z + c}`)) { cerca++; break }
    }
    assert.equal(cerca, 0, `${tipo}: las piezas de adelante se tocan`)
  }
})

test("las tallas escalan las medidas de partida", () => {
  const ch = medidasDeTalla("pierna", 0.7), g = medidasDeTalla("pierna", 1.12)
  assert.ok(ch.circunferencias[0] < g.circunferencias[0] && ch.largos[0] < g.largos[0])
  assert.deepEqual(hacerFerula3D(base("pierna", ch)).errores, [])
})

test("antebrazo con forma: dos mitades, una arriba y otra abajo, pegadas al óvalo de la medida", () => {
  const o = base("antebrazo", { ventilacion: "ninguna" })
  const r = hacerFerula3D(o)
  const F = formaFerula(o)
  const [A, B] = piezasDe(r)
  const { a, b } = F.seccionEn(0)
  const zs = r.malla.tris.filter((_, i) => i % 3 === 2)
  const medio = (zs.reduce((m, v) => Math.max(m, v), -Infinity) + zs.reduce((m, v) => Math.min(m, v), Infinity)) / 2
  // cerca del codo (y ≈ 0) ningún punto queda dentro del óvalo de la medida
  let n = 0
  for (const t of [A, B]) for (let i = 0; i < t.length; i += 3) {
    if (t[i + 1] > 3) continue
    n++
    const e = (t[i] / a) ** 2 + ((t[i + 2] - medio) / b) ** 2
    assert.ok(e > 0.9 && e < (1 + (o.grosor + 1.5) / Math.min(a, b)) ** 2, `punto fuera de la pared: ${e}`)
  }
  assert.ok(n > 50)
  const zA = A.filter((_, i) => i % 3 === 2), zB = B.filter((_, i) => i % 3 === 2)
  assert.ok(zA.reduce((m, v) => Math.min(m, v), Infinity) > medio - 8 && zB.reduce((m, v) => Math.max(m, v), -Infinity) < medio + 8)
})

test("partir los triángulos deja la malla cerrada y ningún lado pasa del máximo", () => {
  // un tetraedro: 4 caras que comparten todos sus lados
  const A = [0, 0, 0], B = [40, 0, 0], C = [0, 30, 0], D = [0, 0, 20]
  const tetra = [...A, ...C, ...B, ...A, ...B, ...D, ...B, ...C, ...D, ...C, ...A, ...D]
  assert.equal(abiertos(tetra), 0)
  const fina = subdividirCon(tetra, (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by) / 5)
  assert.ok(fina.length > tetra.length)
  assert.equal(abiertos(fina), 0)
  for (let i = 0; i < fina.length; i += 9) for (let e = 0; e < 3; e++) { const p = i + e * 3, q = i + ((e + 1) % 3) * 3; assert.ok(Math.hypot(fina[p] - fina[q], fina[p + 1] - fina[q + 1]) <= 5 + 1e-9) }
})

// Lo que encontró la auditoría: medidas reales (no las de partida) que dejaban la malla abierta sin avisar
test("con medidas cualesquiera sale una malla cerrada o un error claro, nunca una pieza rota", () => {
  const casos: [TipoFerula, Partial<OpcionesFerula>][] = [
    ["pierna", { circunferencias: [293, 389, 224], largos: [66, 185], ventilacion: "circulos", hueco: 16, margen: 7, anchoCorrea: 20 }],
    ["pierna", { circunferencias: [308, 481, 244], largos: [83, 223] }],
    ["rodilla", { circunferencias: [527, 328, 404], largos: [145, 181] }],
    ["antebrazo", { circunferencias: [249, 189, 177], largos: [145, 77] }],
    ["antebrazo", { correas: 6 }],
    ["dedo", { largos: [38] }],
    ["brazo", { circunferencias: [399, 428], margen: 3, correas: 0 }],
  ]
  // y medidas al azar (con semilla fija) a ±25 % de las de partida
  let semilla = 12345
  const azar = () => ((semilla = (Math.imul(semilla, 1103515245) + 12345) >>> 0) / 4294967296)
  for (const tipo of TODOS) for (let k = 0; k < 6; k++) {
    const m = MEDIDAS_INICIALES[tipo]
    const v = (x: number) => Math.round(x * (0.75 + 0.5 * azar()))
    casos.push([tipo, { circunferencias: m.circunferencias.map(v), largos: m.largos.map(v), ventilacion: (["hexagonos", "circulos", "ovalos"] as const)[k % 3], correas: 1 + Math.floor(azar() * 5) }])
  }
  for (const [tipo, extra] of casos) {
    const o = base(tipo, extra)
    const caso = `${tipo} ${JSON.stringify(extra)}`
    const r3 = hacerFerula3D(o)
    if (!r3.errores.length) for (const p of piezasDe(r3)) assert.equal(abiertos(p), 0, `con forma: ${caso}`)
    else assert.equal(r3.malla.tris.length, 0, caso)
    if (!tipoFerula(tipo).articulacion) {
      const r = hacerFerula(o)
      if (!r.errores.length) assert.equal(abiertos(r.malla.tris), 0, `plana: ${caso}`)
      else assert.equal(r.malla.tris.length, 0, caso)
    }
  }
})

test("valores a medio teclear o absurdos dan error en vez de trabar o romper la pieza", () => {
  const malos: Partial<OpcionesFerula>[] = [
    { hueco: 1 }, { hueco: NaN }, { puente: 0 }, { puente: -16 }, { margen: -20 }, { margen: 0 }, { holgura: -165 }, { holgura: 1e9 },
    { anchoCorrea: -8 }, { anchoCorrea: 1e7 }, { correas: 99 }, { grosor: NaN },
  ]
  for (const extra of malos) {
    const t0 = Date.now()
    for (const r of [hacerFerula(base("pierna", extra)), hacerFerula3D(base("pierna", extra))]) {
      assert.ok(r.errores.length, JSON.stringify(extra))
      assert.equal(r.malla.tris.length, 0)
    }
    assert.ok(Date.now() - t0 < 1000, `tardó de más: ${JSON.stringify(extra)}`)
  }
  // con forma no se pide cobertura (el campo ni se ve)
  assert.deepEqual(hacerFerula3D(base("pierna", { cobertura: 0.95 })).errores, [])
  // el ángulo fuera de rango se recorta y se avisa
  const r = hacerFerula3D(base("codo", { angulo: 30 }))
  assert.equal(r.angulo, 60)
  assert.ok(r.avisos.some((a) => /se hizo a 60°/.test(a)))
})
