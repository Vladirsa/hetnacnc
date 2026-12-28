import { describe, expect, it } from "bun:test"

import { MODELOS_COCINA, opcionesModelo } from "./bibliotecaCocina"
import { type TableroC, esEstructura, muebleCompleto } from "./componentes"
import { ejeDelgado, hi, lo } from "./editorTableros"
import { gabinete } from "./gabinete"
import { TABLEROS_INICIO } from "./tableros"
import { empujarConVecinas, vecinas } from "./vecinas"

const modelo = (id: string): TableroC[] => {
  const x = MODELOS_COCINA.find((m) => m.id === id)!
  return gabinete(opcionesModelo(x, x.medidas, 18)).tableros
}
const busca = (ts: TableroC[], nombre: string) => ts.findIndex((t) => t.nombre === nombre)
const de = (ts: TableroC[], nombre: string) => ts[busca(ts, nombre)]
const caja: TableroC[] = [
  { nombre: "Costado izquierdo", plano: "lateral", x0: 0, x1: 18, y0: 0, y1: 400, z0: 0, z1: 720 },
  { nombre: "Costado derecho", plano: "lateral", x0: 782, x1: 800, y0: 0, y1: 400, z0: 0, z1: 720 },
  { nombre: "Piso", plano: "horizontal", x0: 18, x1: 782, y0: 0, y1: 400, z0: 0, z1: 18 },
  { nombre: "Techo", plano: "horizontal", x0: 18, x1: 782, y0: 0, y1: 400, z0: 702, z1: 720 },
]

describe("las piezas vecinas siguen", () => {
  it("subir el techo 45 mm estira los costados y no toca el piso", () => {
    const n = empujarConVecinas(caja, 3, 45)
    expect(n.map((t) => [t.z0, t.z1])).toEqual([[0, 765], [0, 765], [0, 18], [747, 765]])
  })
  it("abrir el costado derecho alarga todo lo que llega a él y las dos puertas quedan iguales", () => {
    const a = modelo("bajo-2p"), n = empujarConVecinas(a, busca(a, "Costado derecho"), 100)
    for (const x of ["Piso", "Zoclo", "Zoclo trasero", "Travesaño del frente", "Travesaño de atrás", "Repisa"]) expect([x, de(n, x).x0, de(n, x).x1]).toEqual([x, 18, 882])
    expect(de(n, "Fondo").x1).toBe(de(a, "Fondo").x1 + 100)
    const [i, d] = [de(n, "Puerta izquierda"), de(n, "Puerta derecha")]
    expect([i.x0, d.x1]).toEqual([1, 899])
    expect(Math.abs(i.x1 - i.x0 - (d.x1 - d.x0))).toBeLessThanOrEqual(0.2)
    expect(d.x0 - i.x1).toBeCloseTo(3, 1)
    expect(de(n, "Costado izquierdo")).toEqual(de(a, "Costado izquierdo"))
  })
  it("los cajones se ensanchan sin perder la holgura de la corredera", () => {
    const a = modelo("cajonera-3"), n = empujarConVecinas(a, busca(a, "Costado derecho"), 60)
    for (let c = 1; c <= 3; c++) {
      const l = de(n, `Cajón ${c}: lado derecho`)
      expect(de(n, "Costado derecho").x0 - l.x1).toBeCloseTo(12.7, 1)
      expect(l.x1 - l.x0).toBeCloseTo(15, 1)
      expect(de(n, `Cajón ${c}: trasera`).x1).toBeCloseTo(l.x0, 1)
      expect(de(n, `Cajón ${c}: fondo`).x1).toBeCloseTo(l.x1, 1)
      expect(de(n, `Cajón ${c}: frente`).x1).toBe(659)
    }
  })
  it("subir el techo de una cajonera reparte el alto entre todos los cajones", () => {
    const a = modelo("cajonera-3"), n = empujarConVecinas(a, busca(a, "Travesaño del frente"), 60)
    const alto = (ts: TableroC[], x: string) => de(ts, x).z1 - de(ts, x).z0
    for (let c = 1; c <= 3; c++) {
      expect(alto(n, `Cajón ${c}: frente`)).toBeCloseTo(224, 1)
      expect(alto(n, `Cajón ${c}: lado derecho`) - alto(a, `Cajón ${c}: lado derecho`)).toBeCloseTo(20, 0)
      expect(alto(n, `Cajón ${c}: fondo`)).toBeCloseTo(3, 1)
      // el fondo sigue pegado a su caja
      expect(de(n, `Cajón ${c}: fondo`).z1).toBeCloseTo(de(n, `Cajón ${c}: trasera`).z0, 1)
      if (c > 1) expect(de(n, `Cajón ${c}: frente`).z0 - de(n, `Cajón ${c - 1}: frente`).z1).toBeCloseTo(3, 1)
    }
    expect([de(n, "Cajón 1: frente").z0, de(n, "Cajón 3: frente").z1]).toEqual([101, 779])
  })
  it("subir el piso de una cajonera también encoge parejo, sin mover la orilla de arriba", () => {
    const a = modelo("cajonera-4"), n = empujarConVecinas(a, busca(a, "Piso"), 40)
    const altos = [1, 2, 3, 4].map((c) => de(n, `Cajón ${c}: frente`)).map((t) => t.z1 - t.z0)
    expect(Math.max(...altos) - Math.min(...altos)).toBeLessThanOrEqual(0.2)
    expect(altos.reduce((x, y) => x + y, 0)).toBeCloseTo(4 * 152.25 - 40, 0)
    expect(de(n, "Cajón 4: frente").z1).toBe(719)
  })
  it("al bajar mucho el techo se encogen todos y ninguna caja baja de 40 mm", () => {
    const a = modelo("cajonera-3"), n = empujarConVecinas(a, busca(a, "Travesaño del frente"), -900)
    const cajas = [1, 2, 3].map((c) => de(n, `Cajón ${c}: trasera`)).map((t) => t.z1 - t.z0)
    for (const h of cajas) expect(h).toBeCloseTo(40, 0)
  })
  it("los cajones de distinto alto conservan su diferencia", () => {
    const a = modelo("cajonera-3").map((t) => ({ ...t }))
    // el de arriba 60 mm más bajo y el de en medio 60 más alto
    for (const t of a) {
      if (t.nombre.startsWith("Cajón 2") && !t.nombre.endsWith("fondo")) t.z1 += 60
      if (t.nombre.startsWith("Cajón 3")) { t.z0 += 60; if (t.nombre.endsWith("fondo")) t.z1 += 60 }
    }
    const n = empujarConVecinas(a, busca(a, "Travesaño del frente"), 30)
    for (let c = 1; c <= 3; c++) {
      const x = `Cajón ${c}: frente`
      expect(de(n, x).z1 - de(n, x).z0 - (de(a, x).z1 - de(a, x).z0)).toBeCloseTo(10, 1)
    }
  })
  it("con un entrepaño entre dos cajones sólo cambia el del hueco que se mueve", () => {
    const a = [...modelo("cajonera-3"), { nombre: "Entrepaño", plano: "horizontal", rol: "estructura", x0: 18, x1: 582, y0: 0, y1: 540, z0: 504, z1: 522 } as TableroC]
    const n = empujarConVecinas(a, busca(a, "Travesaño del frente"), 60)
    expect(de(n, "Cajón 1: frente")).toEqual(de(a, "Cajón 1: frente"))
    expect(de(n, "Cajón 3: frente").z1).toBe(779)
  })
  it("la calza de los cajones interiores se lleva sus cajones con la misma holgura", () => {
    const a = modelo("closet-cajones-int"), n = empujarConVecinas(a, busca(a, "Costado izquierdo"), 50)
    const aire = (ts: TableroC[]) => de(ts, "Cajón interior 1: lado izquierdo").x0 - de(ts, "Calza izquierda de cajones").x1
    expect(aire(n)).toBeCloseTo(aire(a), 1)
  })
  it("recorrer el zoclo no cambia el fondo del mueble", () => {
    const a = modelo("bajo-2p"), n = empujarConVecinas(a, busca(a, "Zoclo"), -45)
    expect(de(n, "Zoclo").y0).toBe(5)
    expect([de(n, "Costado izquierdo").y0, de(n, "Piso").y0]).toEqual([0, 0])
  })
  it("subir el travesaño del frente sube el de atrás, el fondo y las puertas", () => {
    const a = modelo("bajo-2p"), n = empujarConVecinas(a, busca(a, "Travesaño del frente"), 80)
    expect(de(n, "Costado izquierdo").z1).toBe(800)
    expect(de(n, "Travesaño de atrás").z1).toBe(800)
    expect(de(n, "Fondo").z1).toBe(799)
    expect(de(n, "Puerta izquierda").z1).toBe(799)
    expect(de(n, "Repisa").z0).toBe(410)
  })
  it("un travesaño colgado sube completo; una división apoyada en el piso se estira", () => {
    const ts: TableroC[] = [...caja, { nombre: "Travesaño", plano: "frontal", x0: 18, x1: 782, y0: 382, y1: 400, z0: 602, z1: 702 }, { nombre: "División", plano: "lateral", x0: 400, x1: 418, y0: 0, y1: 380, z0: 18, z1: 702 }]
    const n = empujarConVecinas(ts, 3, 50)
    expect([n[4].z0, n[4].z1]).toEqual([652, 752])
    expect([n[5].z0, n[5].z1]).toEqual([18, 752])
  })
  it("no atraviesa otro tablero ni aplasta una pieza", () => {
    const ts: TableroC[] = [...caja, { nombre: "Repisa", plano: "horizontal", x0: 18, x1: 782, y0: 0, y1: 380, z0: 350, z1: 368 }]
    expect(empujarConVecinas(ts, 4, 900)[4].z1).toBe(702)
    expect(empujarConVecinas(ts, 4, -900)[4].z0).toBe(18)
    const con: TableroC[] = [...ts, { nombre: "División", plano: "lateral", x0: 400, x1: 418, y0: 0, y1: 380, z0: 368, z1: 702 }]
    const n = empujarConVecinas(con, 4, 900)
    expect(n[5].z1 - n[5].z0).toBe(40)
  })
  it("el hueco del costado se queda en su lugar si crece por abajo", () => {
    const ts = caja.map((t, i) => (i === 0 ? { ...t, aberturas: [{ u0: 100, v0: 300, u1: 200, v1: 360 }] } : t))
    const n = empujarConVecinas(ts, 2, -30)
    expect(n[0].z0).toBe(-30)
    expect(n[0].aberturas![0].v0 + n[0].z0).toBe(300)
  })
  it("mover una puerta o la cubierta no arrastra nada", () => {
    const a = modelo("bajo-2p")
    expect(vecinas(a, busca(a, "Puerta derecha"))).toEqual([])
  })

  it("en todos los modelos: mover cualquier tablero no deja piezas sueltas y de regreso queda igual", () => {
    let casos = 0
    for (const x of MODELOS_COCINA) {
      const a = gabinete(opcionesModelo(x, x.medidas, 18)).tableros as TableroC[]
      const o = { ...TABLEROS_INICIO, grosor: 18, union: "confirmat" } as Parameters<typeof muebleCompleto>[1]
      const sueltosAntes = muebleCompleto(a, o).sueltos.length
      a.forEach((t, i) => {
        if (!esEstructura(t)) return
        for (const d of [10, -10, 50]) {
          const n = empujarConVecinas(a, i, d)
          if (n === a) continue
          casos++
          const donde = `${x.id} · ${t.nombre} ${d}`
          // jalar el zoclo de atrás o el refuerzo más allá del costado sí los saca del mueble: se ve en rojo
          if (!(/^(Zoclo trasero|Refuerzo para colgar)/.test(t.nombre) && d === 50)) expect([donde, muebleCompleto(n, o).sueltos.length]).toEqual([donde, sueltosAntes])
          for (const p of n) for (const k of [0, 1, 2] as const) expect([donde, p.nombre, hi(p, k) > lo(p, k)]).toEqual([donde, p.nombre, true])
          // el grosor de ninguna pieza cambia
          n.forEach((p, j) => {
            const k = ejeDelgado(a[j])
            expect([donde, p.nombre, Math.round((hi(p, k) - lo(p, k)) * 10)]).toEqual([donde, p.nombre, Math.round((hi(a[j], k) - lo(a[j], k)) * 10)])
          })
          const k = ejeDelgado(t), real = lo(n[i], k) - lo(t, k)
          const vuelta = empujarConVecinas(n, i, -real)
          vuelta.forEach((p, j) => { if (p.nombre.startsWith("Refuerzo para colgar") && /^Repisa/.test(t.nombre) && d === 50) return /* la repisa subió hasta tocar el refuerzo: al bajar se lleva su orilla */; for (const e of [0, 1, 2] as const) expect([donde, p.nombre, e, Math.abs(lo(p, e) - lo(a[j], e)) <= 0.3 && Math.abs(hi(p, e) - hi(a[j], e)) <= 0.3]).toEqual([donde, p.nombre, e, true]) })
        }
      })
    }
    expect(casos).toBeGreaterThan(200)
  })
})
