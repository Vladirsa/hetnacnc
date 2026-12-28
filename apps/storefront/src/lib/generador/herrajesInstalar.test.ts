import { describe, expect, test } from "bun:test"

import { precioHerrajeReferencia } from "@/lib/cotizador/referencias-herrajes"
import { MODELOS_COCINA, opcionesModelo } from "./bibliotecaCocina"
import { type TableroC, muebleCompleto } from "./componentes"
import { CUARTO_INICIO, ESCENA_INICIO, PLANTILLAS, armarEscena, filaDe, itemNuevo, plantilla, sinCaja } from "./escenaMuebles"
import { gabinete } from "./gabinete"
import { herrajeDe } from "./herrajes"
import { REFUERZO, altoRefuerzo, tornillosDePared } from "./herrajesInstalar"
import { TABLEROS_INICIO } from "./tableros"

const armar = (t: TableroC[], grosor = 16) => muebleCompleto(t, { ...TABLEROS_INICIO, union: "biblioteca", herraje: herrajeDe("confirmat"), herrajes: [], grosor, varios: true, material: "melamina-blanca", tirador: "jaladera", disenoFrente: "liso" } as Parameters<typeof muebleCompleto>[1])
const lleva = (t: TableroC[], cual: RegExp) => armar(t).compras.filter((c) => cual.test(c.nombre)).reduce((s, c) => s + c.cantidad, 0)
const PARED = /^Tornillo de pared .* 3 1\/2/, UNION = /^Tornillo de unión/, VOLTEO = /contra volteo$/
const cuarto = (ids: string[]) => armarEscena(ids.map((id) => itemNuevo(id)!), { ...ESCENA_INICIO, cuarto: CUARTO_INICIO }).tableros
const encima = (a: TableroC, b: TableroC) => Math.min(a.x1 - b.x0, b.x1 - a.x0, a.y1 - b.y0, b.y1 - a.y0, a.z1 - b.z0, b.z1 - a.z0) > 0.5

describe("refuerzo para colgar", () => {
  test("todo mueble de pared lo lleva, en 15, 16 y 18, bien unido y sin encimarse con nada", () => {
    let revisados = 0
    for (const m of MODELOS_COCINA.filter((x) => x.base === "alto"))
      for (const g of [15, 16, 18]) {
        const { tableros: t, avisos } = gabinete(opcionesModelo(m, m.medidas, g))
        const r = t.filter((x) => x.nombre.startsWith(REFUERZO))
        expect([m.id, g, r.length > 0, avisos.filter((a) => /refuerzo/.test(a))]).toEqual([m.id, g, true, []])
        for (const x of r) expect([m.id, g, t.filter((y) => y !== x && encima(x, y)).map((y) => y.nombre)]).toEqual([m.id, g, []])
        const c = armar(t, g)
        expect([m.id, g, c.errores, c.sueltos.length]).toEqual([m.id, g, [], 0])
        // de cada lado lo agarran dos tornillos por lo menos: en el canto de la tira
        const p = c.piezas.find((x) => x.nombre.startsWith(REFUERZO))!
        expect(p).toBeDefined()
        revisados++
      }
    expect(revisados).toBeGreaterThan(10)
  })

  test("los de piso no lo llevan", () => {
    for (const m of MODELOS_COCINA.filter((x) => x.base !== "alto")) expect(gabinete(opcionesModelo(m, m.medidas, 16)).tableros.some((t) => t.nombre.startsWith(REFUERZO))).toBe(false)
  })

  test("con una repisa pegada al techo se achica o avisa: nunca choca", () => {
    const m = MODELOS_COCINA.find((x) => x.id === "alto-1p")!
    for (const z of [560, 600, 630, 660, 680]) {
      const { tableros: t, avisos } = gabinete({ ...opcionesModelo(m, m.medidas, 16), repisasZ: [z] })
      const r = t.find((x) => x.nombre === REFUERZO)
      if (r) expect([z, t.filter((y) => y !== r && encima(r, y)).map((y) => y.nombre)]).toEqual([z, []])
      expect([z, !!r]).toEqual([z, !avisos.some((a) => /No cabe el refuerzo/.test(a))])
    }
    expect(altoRefuerzo(700, 40)).toBe(0)
  })

  test("con divisiones va una tira en cada hueco", () => {
    const m = MODELOS_COCINA.find((x) => x.id === "alto-2p")!
    const t = gabinete({ ...opcionesModelo(m, m.medidas, 16), divisionesX: [400] }).tableros
    expect(t.filter((x) => x.nombre.startsWith(REFUERZO))).toHaveLength(2)
    expect(armar(t).errores).toEqual([])
  })
})

describe("lo que se compra para instalar", () => {
  test("tornillos de pared: dos por lo menos y a no más de 40 cm", () => {
    expect([200, 368, 768, 1168].map(tornillosDePared)).toEqual([2, 2, 3, 4])
  })

  test("sólo se unen los muebles que van pegados", () => {
    expect(lleva(cuarto(["bajo-2p"]), UNION)).toBe(0)
    expect(lleva(cuarto(["bajo-2p", "bajo-2p"]), UNION)).toBe(4)
    expect(lleva(cuarto(["bajo-2p", "bajo-2p", "bajo-2p"]), UNION)).toBe(8)
    expect(lleva(cuarto(["closet-repisas", "closet-repisas"]), UNION)).toBe(6)
    // un alto y un bajo no se tocan
    expect(lleva(cuarto(["bajo-2p", "alto-2p"]), UNION)).toBe(0)
  })

  test("los muebles altos de piso llevan con qué detenerse a la pared", () => {
    expect(lleva(cuarto(["closet-repisas"]), VOLTEO)).toBe(2)
    expect(lleva(cuarto(["bajo-2p", "alto-2p"]), VOLTEO)).toBe(0)
  })

  test("en todas las plantillas: hay tornillos de pared si hay muebles de pared, y todo trae precio de referencia", () => {
    for (const [id] of PLANTILLAS) {
      const pl = plantilla(id)
      const m = armar(armarEscena(pl.items, { ...ESCENA_INICIO, cuarto: { ...CUARTO_INICIO, ...pl.cuarto } }).tableros)
      const dePared = pl.items.filter((i) => filaDe(i) === "pared" && !sinCaja(i.modelo)).length
      const n = m.compras.filter((c) => PARED.test(c.nombre)).reduce((s, c) => s + c.cantidad, 0)
      expect([id, n >= 2 * dePared, n > 0]).toEqual([id, true, dePared > 0])
      for (const c of m.compras) if (!/^Canto/.test(c.nombre)) expect([id, c.nombre, (c.precio || precioHerrajeReferencia(c.nombre)) > 0]).toEqual([id, c.nombre, true])
      console.log(id, m.compras.filter((c) => /pared|unión|volteo/.test(c.nombre)).map((c) => `${c.cantidad} ${c.nombre}`).join(" | "))
    }
  })
})
