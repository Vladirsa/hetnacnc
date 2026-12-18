import { describe, expect, test } from "bun:test"
import { muebleCompleto } from "./componentes"
import { CUARTO_INICIO, ESCENA_INICIO, RELLENO, anchoUtil, armarEscena, itemNuevo, type Cuarto, type ItemEscena } from "./escenaMuebles"
import { TABLEROS_INICIO } from "./tableros"
import { leerDoc } from "@/components/hetna/generador/programa/docEstudio"

const it = (modelo: string, ancho: number): ItemEscena => ({ ...itemNuevo(modelo)!, ancho })
const escena = (items: ItemEscena[], cuarto: Partial<Cuarto>) => armarEscena(items, { ...ESCENA_INICIO, cuarto: { ...CUARTO_INICIO, ...cuarto } })
const tiene = (avisos: string[], re: RegExp) => avisos.some((a) => re.test(a))

describe("medidas reales de la pared", () => {
  test("cada fila usa la medida más chica de su zona", () => {
    expect(anchoUtil(3600, { abajo: 3590, medio: 3595, arriba: 3570 }, "piso")).toBe(3590)
    expect(anchoUtil(3600, { abajo: 3590, medio: 3595, arriba: 3570 }, "pared")).toBe(3570)
    expect(anchoUtil(3600, undefined, "piso")).toBe(3600)
  })
  test("los altos no caben donde la pared se cierra arriba; los de piso sí", () => {
    const items = [it("bajo-2p", 800), it("bajo-2p", 800), it("bajo-2p", 800), it("bajo-2p", 800), it("bajo-1p", 390)]
    const altos = [it("alto-2p", 800), it("alto-2p", 800), it("alto-2p", 800), it("alto-2p", 800), it("alto-1p", 395)]
    const e = escena([...items, ...altos], { ancho: 3600, reales: { A: { abajo: 3605, medio: 3605, arriba: 3590 } } })
    expect(tiene(e.avisos, /No cabe: los altos .*punto más angosto la pared mide 3590/)).toBe(true)
    expect(tiene(e.avisos, /No cabe: los muebles de piso/)).toBe(false)
    expect(tiene(e.avisos, /varía 15 mm/)).toBe(true)
  })
  test("lo que sobra pide un relleno y sin holgura avisa", () => {
    const e = escena([it("bajo-2p", 800), it("bajo-2p", 800)], { ancho: 1700, reales: { A: { abajo: 1680, medio: 1690 } } })
    expect(tiene(e.avisos, /sobran 80 mm .*Relleno de ajuste» de 77 mm/)).toBe(true)
    const justo = escena([it("bajo-2p", 800), it("bajo-2p", 800)], { ancho: 1700, reales: { A: { abajo: 1602 } } })
    expect(tiene(justo.avisos, /quedan a 2 mm de la pared/)).toBe(true)
  })
  test("desplome, desnivel y techo bajo avisan", () => {
    const e = escena([it("alacena", 600)], { reales: { A: { desplome: 8, desnivel: -6, techo: 2150 } } })
    expect(tiene(e.avisos, /se viene 8 mm hacia el cuarto/)).toBe(true)
    expect(tiene(e.avisos, /6 mm de desnivel/)).toBe(true)
    expect(tiene(e.avisos, /acostado no se puede parar/)).toBe(true)
    const bajo = escena([it("alacena", 600)], { reales: { A: { techo: 2050 } } })
    expect(tiene(bajo.avisos, /punto más bajo está a 2050 mm: no cabe/)).toBe(true)
  })
})

describe("relleno de ajuste", () => {
  test("pegado a una pared que varía se corta más ancho, del lado de la pared", () => {
    const r = it(RELLENO, 60)
    const e = escena([it("bajo-2p", 800), r], { ancho: 2000, reales: { A: { abajo: 870, medio: 862 } } })
    const frente = e.tableros.find((t) => /^R1 Relleno de ajuste: Frente/.test(t.nombre))!
    expect(frente.nombre).toContain("+8 mm")
    expect(frente.x0).toBe(800)
    expect(frente.x1).toBe(868)
    expect(e.tableros.some((t) => t.nombre === "R1 Relleno de ajuste: Costilla")).toBe(true)
    expect(e.prefijo[r.id]).toBe("R1 ")
  })
})

describe("zoclo de la pared", () => {
  const items = () => [it("bajo-2p", 800), it("alto-2p", 800)]
  test("separar: los de piso se despegan el grueso; la cubierta llega a la pared; los altos no se mueven", () => {
    const sin = escena(items(), {})
    const con = escena(items(), { zoclo: { alto: 80, grueso: 15, solucion: "separar" } })
    const atras = (e: typeof sin, re: RegExp) => Math.max(...e.tableros.filter((t) => re.test(t.nombre)).map((t) => t.y1))
    expect(atras(con, /^M1 /)).toBeCloseTo(atras(sin, /^M1 /) - 15, 5)
    expect(atras(con, /^M2 /)).toBeCloseTo(atras(sin, /^M2 /), 5)
    expect(con.tableros.find((t) => t.rol === "cubierta")!.y1).toBe(con.W)
  })
  test("muesca: los costados de los de piso quedan con la esquina recortada", () => {
    const e = escena(items(), { zoclo: { alto: 80, grueso: 15, solucion: "muesca" } })
    const m = muebleCompleto(e.tableros, { ...TABLEROS_INICIO, union: "confirmat", grosor: 16, varios: true })
    const costados = m.piezas.filter((p) => /^M1 .*Costado/.test(p.nombre))
    expect(costados.length).toBe(2)
    for (const p of costados) {
      expect(p.contorno.length).toBe(6)
      const u1 = Math.max(...p.contorno.map((q) => q[0])), v0 = Math.min(...p.contorno.map((q) => q[1]))
      expect(p.contorno.some(([u, v]) => Math.abs(u - (u1 - 18)) < 0.01 && Math.abs(v - (v0 + 83)) < 0.01)).toBe(true)
    }
    // los altos no llevan muesca
    expect(m.piezas.filter((p) => /^M2 .*Costado/.test(p.nombre)).every((p) => p.contorno.length === 4)).toBe(true)
  })
  test("un zoclo muy grueso para muesca se separa con aviso", () => {
    const e = escena(items(), { zoclo: { alto: 80, grueso: 40, solucion: "muesca" } })
    expect(tiene(e.avisos, /muy grande para pasarlo con una muesca/)).toBe(true)
  })
})

describe("lo guardado", () => {
  test("medidas reales y zoclo se leen y se limpian", () => {
    const d = leerDoc({ items: [], cuarto: { ...CUARTO_INICIO, reales: { A: { abajo: 3590, desplome: -7, techo: 99999, raro: 5 }, isla: { abajo: 1 } }, zoclo: { alto: 80, grueso: 12, solucion: "muesca" } } })!
    expect(d.cuarto.reales).toEqual({ A: { abajo: 3590, desplome: -7, techo: 4000 } })
    expect(d.cuarto.zoclo).toEqual({ alto: 80, grueso: 12, solucion: "muesca" })
    expect(leerDoc({ items: [], cuarto: {} })!.cuarto.reales).toBeUndefined()
  })
  test("un relleno guardado conserva su ancho angosto", () => {
    const d = leerDoc({ items: [{ id: "abc", modelo: RELLENO, ancho: 40, alto: 720, fondo: 560 }], cuarto: {} })!
    expect(d.items[0].ancho).toBe(40)
  })
})
