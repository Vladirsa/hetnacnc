import { describe, expect, test } from "bun:test"
import { hojasParaFabricar } from "./hojasFabricar"
import { muebleCompleto } from "./componentes"
import { herrajeDe, leerHerraje } from "./herrajes"
import { escenaInicio, CAMPANA, CAMPANA_EMPOTRADA, CUARTO_INICIO, ESCENA_INICIO, ESTUFA, PARRILLA, RELLENO, anchoUtil, nombreEnMueble, deslizar, cambiosDeslizar, estirar, armarEscena, itemNuevo, type Cuarto, type ItemEscena } from "./escenaMuebles"
import { TABLEROS_INICIO } from "./tableros"
import { grosorPara, leerDoc } from "@/components/hetna/generador/programa/docEstudio"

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
    expect(tiene(e.avisos, /se viene 8 mm hacia el cuarto arriba/)).toBe(true)
    expect(tiene(e.avisos, /6 mm de desnivel/)).toBe(true)
    expect(tiene(e.avisos, /acostado no se puede parar/)).toBe(true)
    const bajo = escena([it("alacena", 600)], { reales: { A: { techo: 2050 } } })
    expect(tiene(bajo.avisos, /punto más bajo está a 2050 mm: no cabe/)).toBe(true)
  })
})

describe("columnas y sobrantes", () => {
  test("una columna en la fila de piso se compara también con la medida de arriba", () => {
    const e = escena([it("bajo-2p", 800), it("alacena", 600)], { ancho: 1500, reales: { A: { abajo: 1410, medio: 1410, arriba: 1395 } } })
    expect(tiene(e.avisos, /No cabe: los muebles de piso .*1395/)).toBe(true)
  })
  test("si sobra muy poco para un relleno, se deja como holgura", () => {
    const e = escena([it("bajo-2p", 800), it("bajo-2p", 800)], { ancho: 1700, reales: { A: { abajo: 1612 } } })
    expect(tiene(e.avisos, /sobran 12 mm .*déjalos como holgura/)).toBe(true)
  })
  test("sin muebles en una pared no avisa de sus medidas", () => {
    const e = escena([it("bajo-2p", 800)], { forma: "L", ladoL: "izq", reales: { izq: { abajo: 2400, arriba: 2380, desplome: 9 } } })
    expect(tiene(e.avisos, /pared izquierda/)).toBe(false)
  })
})

describe("relleno de ajuste", () => {
  test("en una pared de lado, junto a la cubierta del fondo no se ensancha", () => {
    const r = { ...it(RELLENO, 60), pared: "der" as const }
    const e = escena([it("bajo-2p", 800), r, { ...it("bajo-2p", 800), pared: "der" as const }], { forma: "L", ladoL: "der", der: 2400, reales: { der: { abajo: 2400, medio: 2390 } } })
    expect(e.tableros.find((t) => /^R1 .*Frente/.test(t.nombre))!.nombre).not.toContain("rebajar")
  })
  test("lo extra es la variación de su zona; toma el fondo y el zoclo del vecino", () => {
    const r = it(RELLENO, 60)
    const vecino = { ...it("bajo-2p", 800), fondo: 600 }
    const e = escena([vecino, r], { ancho: 2000, reales: { A: { abajo: 870, medio: 870, arriba: 840 } } })
    expect(e.tableros.find((t) => /^R1 .*Frente/.test(t.nombre))!.nombre).not.toContain("rebajar")
    const frente = e.tableros.find((t) => /^R1 .*Frente/.test(t.nombre))!
    const puerta = e.tableros.find((t) => /^M1 .*Puerta/.test(t.nombre))!
    expect(frente.y0).toBeCloseTo(puerta.y0, 5)
    expect(frente.z0).toBe(100)
    expect(e.tableros.some((t) => t.nombre === "R1 Relleno de ajuste: Zoclo")).toBe(true)
  })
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
    expect(tiene(e.avisos, /40 mm de grueso: con muesca se toparía/)).toBe(true)
  })
  test("un zoclo más alto que el piso de los muebles no lleva muesca: se separan", () => {
    const e = escena(items(), { zoclo: { alto: 120, grueso: 15, solucion: "muesca" } })
    expect(tiene(e.avisos, /120 mm de alto y el piso de los muebles está a 100 mm/)).toBe(true)
    expect(e.tableros.filter((t) => t.muesca).length).toBe(0)
    expect(Math.max(...e.tableros.filter((t) => /^M1 /.test(t.nombre)).map((t) => t.y1))).toBeCloseTo(e.W - 15, 5)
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

describe("estufas y campanas", () => {
  test("la estufa corta la cubierta y se dibuja; con campana arriba a buena altura no hay avisos de cocción", () => {
    const e = escena([it("bajo-2p", 800), it(ESTUFA, 760), it("bajo-2p", 800), it("alto-2p", 800), it(CAMPANA, 760), it("alto-2p", 800)], {})
    expect(e.tableros.filter((t) => t.rol === "cubierta").length).toBe(2)
    expect(e.aparatos.map((a) => a.tipo).sort()).toEqual(["campana", "chimenea", "estufa"])
    expect(tiene(e.avisos, /campana|estufa/i)).toBe(false)
    // la chimenea llega al techo
    expect(e.aparatos.find((a) => a.tipo === "chimenea")!.hi[2]).toBe(CUARTO_INICIO.alto)
  })
  test("estufa sin campana: consejo; con un alto encima: aviso", () => {
    expect(tiene(escena([it("bajo-2p", 800), it(ESTUFA, 760)], {}).avisos, /no tiene campana/)).toBe(true)
    const e = escena([it("bajo-2p", 800), it(ESTUFA, 760), it("alto-2p", 800), it("alto-2p", 800)], {})
    expect(tiene(e.avisos, /justo arriba de la estufa sin campana/)).toBe(true)
  })
  test("la parrilla lleva su recorte en la cubierta, al centro de su gabinete y dentro de la pieza", () => {
    const e = escena([it("bajo-2p", 800), it(PARRILLA, 800), it("bajo-2p", 800)], {})
    const cub = e.tableros.find((t) => t.rol === "cubierta")!
    expect(cub.aberturas?.length).toBe(1)
    const a = cub.aberturas![0]
    expect((a.u0 + a.u1) / 2 + cub.x0).toBeCloseTo(1200, 0)
    expect(a.u1 - a.u0).toBe(560)
    expect(a.v0).toBeGreaterThanOrEqual(10)
    expect(a.v1).toBeLessThanOrEqual(cub.y1 - cub.y0 - 10)
    // el hueco sí sale en la pieza de corte
    const pz = muebleCompleto(e.tableros, { ...TABLEROS_INICIO, union: "confirmat", grosor: 16, varios: true }).piezas.find((p) => p.nombre === cub.nombre)!
    expect(pz.huecos.length).toBe(1)
    expect(e.aparatos.some((x) => x.tipo === "parrilla")).toBe(true)
  })
  test("el recorte de la parrilla no cae sobre ningún tablero de su gabinete", () => {
    const e = escena([it("bajo-2p", 800), it(PARRILLA, 800), it("bajo-2p", 800)], {})
    const cub = e.tableros.find((t) => t.rol === "cubierta")!
    const a = cub.aberturas![0]
    const [x0, x1, y0, y1] = [cub.x0 + a.u0, cub.x0 + a.u1, cub.y0 + a.v0, cub.y0 + a.v1]
    const choca = e.tableros.filter((t) => /Bajo para parrilla/.test(t.nombre) && t.x1 > x0 && t.x0 < x1 && t.y1 > y0 && t.y0 < y1 && t.z1 > cub.z0 - 150)
    expect(choca.map((t) => t.nombre)).toEqual([])
  })
  test("una parrilla en un gabinete poco hondo no lleva recorte y avisa", () => {
    const e = escena([it("bajo-2p", 800), { ...it(PARRILLA, 800), fondo: 450 }], {})
    expect(e.tableros.some((t) => t.rol === "cubierta" && t.aberturas)).toBe(false)
    expect(tiene(e.avisos, /no cabe a lo hondo/)).toBe(true)
    expect(e.aparatos.some((x) => x.tipo === "parrilla")).toBe(false)
  })
  test("campana corrida y alto encima de la estufa aunque haya campana: avisa", () => {
    const e = escena([it("bajo-2p", 800), it(ESTUFA, 760), it("alto-2p", 1200), it(CAMPANA, 760)], {})
    expect(tiene(e.avisos, /corrida del centro de la estufa/)).toBe(true)
    expect(tiene(e.avisos, /queda en parte arriba de la estufa/)).toBe(true)
  })
  test("la chimenea que pasa por una ventana avisa", () => {
    const e = escena([it("bajo-2p", 800), it(ESTUFA, 760), it("alto-2p", 800), it(CAMPANA, 760)], { aberturas: [{ id: "v", pared: "A", tipo: "ventana", desde: 850, ancho: 600, alto: 600, sobrePiso: 1100 }] })
    expect(tiene(e.avisos, /Campana de pared tapa la ventana/)).toBe(true)
  })
  test("en la pared derecha el frente de la estufa mira hacia el cuarto (-x)", () => {
    const der = (m: string, a: number) => ({ ...it(m, a), pared: "der" as const })
    const e = escena([der("bajo-2p", 800), der(ESTUFA, 760)], { forma: "L", ladoL: "der" })
    expect(e.aparatos.find((a) => a.tipo === "estufa")!.frente).toBe("x-")
    const a = escena([it(ESTUFA, 760)], {})
    expect(a.aparatos[0].frente).toBe("y-")
  })
  test("una estufa en la pared del fondo empuja a los muebles del lado", () => {
    const e = escena([it(ESTUFA, 760), { ...it("bajo-2p", 800), pared: "izq" }], { forma: "L", ladoL: "izq" })
    expect(e.inicioLado).toBeGreaterThan(600)
  })
  test("una parrilla en un gabinete angosto no lleva recorte y avisa", () => {
    const e = escena([it("bajo-2p", 800), it(PARRILLA, 450)], {})
    expect(e.tableros.find((t) => t.rol === "cubierta")!.aberturas).toBeUndefined()
    expect(tiene(e.avisos, /la parrilla no cabe/)).toBe(true)
  })
  test("campana empotrada: recorte en el piso y ducto en el techo; muy alta, avisa la distancia", () => {
    const e = escena([it(PARRILLA, 800), it(CAMPANA_EMPOTRADA, 800)], {})
    const piso = e.tableros.find((t) => /Alto con campana empotrada: Piso$/.test(t.nombre))!
    const techo = e.tableros.find((t) => /Alto con campana empotrada: Techo$/.test(t.nombre))!
    expect(piso.aberturas?.length).toBe(1)
    expect(techo.aberturas?.length).toBe(1)
    expect(tiene(e.avisos, /no tiene campana/)).toBe(false)
    const alta = escena([it(PARRILLA, 800), { ...it(CAMPANA_EMPOTRADA, 800), alto: 360 }], {})
    expect(tiene(alta.avisos, /queda a \d+ mm de la parrilla/)).toBe(true)
  })
  test("campana sin estufa abajo y campana más angosta avisan", () => {
    expect(tiene(escena([it("bajo-2p", 800), it(CAMPANA, 760)], {}).avisos, /no tiene estufa ni parrilla abajo/)).toBe(true)
    expect(tiene(escena([it(ESTUFA, 900), it(CAMPANA, 600)], {}).avisos, /lo común es que la campana sea igual o más ancha/)).toBe(true)
  })
  test("estufa y campana en la pared izquierda se dibujan dentro del cuarto", () => {
    const izq = (m: string, a: number) => ({ ...it(m, a), pared: "izq" as const })
    const e = escena([izq("bajo-2p", 800), izq(ESTUFA, 760), izq(CAMPANA, 760)], { forma: "L", ladoL: "izq" })
    for (const a of e.aparatos) {
      expect(a.lo[0]).toBeGreaterThanOrEqual(-1)
      expect(a.hi[0]).toBeLessThan(1000)
    }
    expect(tiene(e.avisos, /no tiene campana|no tiene estufa/)).toBe(false)
  })
})

describe("piezas de cada mueble", () => {
  test("un mueble con su color y una pieza con otro; una pieza quitada no se corta", () => {
    const base = it("bajo-2p", 800)
    const sinCambios = escena([base], {})
    const b = { ...base, material: "melamina-nogal", piezas: { "Costado izquierdo": { material: "melamina-gris" }, Repisa: { quitar: true } } }
    const e = escena([b], {})
    const de = (n: string) => e.tableros.find((t) => nombreEnMueble(e, b, t.nombre) === n)
    expect(de("Costado izquierdo")?.material).toBe("melamina-gris")
    expect(de("Costado derecho")?.material).toBe("melamina-nogal")
    // las que ya traen su material (el fondo de HDF) no cambian
    expect(de("Fondo")?.material).toBe("hdf")
    const repisas = (x: typeof e) => x.tableros.filter((t) => /Repisa/.test(t.nombre)).length
    expect(repisas(e)).toBe(repisas(sinCambios) - 1)
    // y en las piezas de corte sale el material de cada una
    const m = muebleCompleto(e.tableros, { ...TABLEROS_INICIO, union: "confirmat", grosor: 16, varios: true, material: "melamina-blanca" })
    expect(m.piezas.find((p) => /Costado izquierdo$/.test(p.nombre))?.material).toBe("melamina-gris")
    expect(m.piezas.find((p) => /Costado derecho$/.test(p.nombre))?.material).toBe("melamina-nogal")
  })
  test("lo guardado conserva el color y las piezas, y descarta lo que no sirve", () => {
    const d = leerDoc({ items: [{ id: "a1", modelo: "bajo-2p", ancho: 800, alto: 720, fondo: 560, material: "melamina-roble", piezas: { "Costado izquierdo": { material: "nada" , quitar: true }, "__proto__": { quitar: true }, "Techo": { material: "melamina-gris" } } }], cuarto: {} })!
    expect(d.items[0].material).toBe("melamina-roble")
    expect(d.items[0].piezas).toEqual({ "Costado izquierdo": { quitar: true }, Techo: { material: "melamina-gris" } })
  })
})

describe("mover y estirar por la pared", () => {
  const a = { ...it("bajo-2p", 800), id: "a" }, b = { ...it("bajo-2p", 800), id: "b", separacion: 300 }
  const e = escena([a, b], {})
  test("al mover se pega a la orilla del vecino y el vecino se queda en su lugar", () => {
    expect(deslizar(e, [a, b], "a", 290, 20)).toEqual({ ds: 300, pego: true })
    expect(deslizar(e, [a, b], "a", 137, 20)).toEqual({ ds: 140, pego: false })
    expect(cambiosDeslizar(e, [a, b], "a", 140)).toEqual({ a: 140, b: 160 })
    // no se mete antes del inicio de la pared
    expect(deslizar(e, [a, b], "a", -500, 20).ds).toBe(0)
  })
  test("estirar del final cambia el ancho y el vecino no se mueve; del inicio, ancho y separación", () => {
    const r = estirar(e, [a, b], "a", "fin", 104)
    expect(r.ds).toBe(100)
    expect(r.cambios).toEqual({ a: { ancho: 900 }, b: { separacion: 200 } })
    expect(estirar(e, [a, b], "a", "fin", 900).cambios.a).toEqual({ ancho: 1200 })
    expect(estirar(e, [a, b], "b", "inicio", -100).cambios.b).toEqual({ ancho: 900, separacion: 200 })
    expect(estirar(e, [a, b], "b", "inicio", 900).cambios.b).toEqual({ ancho: 150, separacion: 950 })
  })
})

describe("herrajes de las uniones en el cuarto", () => {
  const armarCon = (items: ItemEscena[]) =>
    muebleCompleto(armarEscena(items, { ...ESCENA_INICIO }).tableros, { ...TABLEROS_INICIO, union: "biblioteca", herraje: herrajeDe("confirmat"), grosor: 16, varios: true })
  test("todo el proyecto con confirmat; un mueble con minifix lleva sus cajas y su compra", () => {
    const base = escenaInicio()
    const solo = armarCon(base)
    expect(solo.compras.some((c) => /confirmat/i.test(c.nombre))).toBe(true)
    expect(solo.compras.some((c) => /Minifix/.test(c.nombre))).toBe(false)
    const items = base.map((it, i) => (i === 0 ? { ...it, herraje: "minifix-taquete" } : it))
    const mix = armarCon(items)
    expect(mix.compras.some((c) => /Minifix/.test(c.nombre))).toBe(true)
    expect(mix.compras.some((c) => /confirmat/i.test(c.nombre))).toBe(true)
    // la caja del minifix (Ø15) sólo en las piezas de ese mueble
    const conCaja = mix.piezas.filter((p) => p.barrenos.some((b) => b.d === 15))
    expect(conCaja.length).toBeGreaterThan(0)
    const pre = items[0].id ? conCaja[0].nombre.split(" ")[0] : ""
    expect(conCaja.every((p) => p.nombre.startsWith(pre + " "))).toBe(true)
  })
  test("un herraje guardado se limpia al leerlo", () => {
    expect(leerHerraje({ id: "x<y>", nombre: "Mío", precio: -5, borde: 9999, caraP: { d: 900, prof: 12 } })).toEqual({
      id: "xy", nombre: "Mío", compra: "Mío", precio: 0, borde: 500, separacion: 320, sistema32: false, minimo: 1, caraP: { d: 40, prof: 12 },
    })
    expect(leerHerraje({ id: "__proto__", nombre: "x" })).toBeNull()
    expect(leerHerraje("nada")).toBeNull()
  })
})

describe("tablero y grosor del proyecto", () => {
  test("el grosor escogido llega a las piezas de la estructura", () => {
    const items = escenaInicio()
    const e18 = armarEscena(items, { ...ESCENA_INICIO, grosor: 18 })
    const m = muebleCompleto(e18.tableros, { ...TABLEROS_INICIO, union: "confirmat", grosor: 18, varios: true, material: "mdf" })
    const costados = m.piezas.filter((p) => /Costado/.test(p.nombre))
    expect(costados.length).toBeGreaterThan(0)
    expect(costados.every((p) => p.grosor === 18 && p.material === "mdf")).toBe(true)
  })
  test("grosorPara usa el grosor que sí tiene el material", () => {
    expect(grosorPara("mdf", 16)).toBe(15)
    expect(grosorPara("mdf", 18)).toBe(18)
    expect(grosorPara("encino", 18)).toBe(19)
    expect(grosorPara("triplay-pino", 25)).toBe(18)
    expect(grosorPara("no-existe", 18)).toBe(16)
  })
  test("leerDoc solo acepta grosores de la lista", () => {
    expect(leerDoc({ items: [], cuarto: {}, grosor: 18 })!.grosor).toBe(18)
    expect(leerDoc({ items: [], cuarto: {}, grosor: 3 })!.grosor).toBeUndefined()
    expect(leerDoc({ items: [], cuarto: {}, grosor: "18" })!.grosor).toBeUndefined()
    // al final, como lo deja cambiarDoc: si no, «sin guardar» no se apaga al guardar
    expect(Object.keys(leerDoc({ items: [], cuarto: {}, grosor: 18 })!).at(-1)).toBe("grosor")
  })
})

describe("canto por orilla", () => {
  const armar = (items: ItemEscena[]) => muebleCompleto(armarEscena(items, ESCENA_INICIO).tableros, { ...TABLEROS_INICIO, union: "confirmat", grosor: 16, varios: true, material: "melamina-blanca" })
  test("a mano: todo el contorno, ninguna orilla o el automático", () => {
    const base = escenaInicio()
    const auto = armar(base)
    const costado = (m: ReturnType<typeof armar>) => m.piezas.find((p) => /^M1 .*Costado izquierdo/.test(p.nombre))!
    expect(costado(auto).cantoLados?.length).toBe(1)
    const todo = armar(base.map((it, i) => (i === 0 ? { ...it, piezas: { "Costado izquierdo": { canto: ["u0", "u1", "v0", "v1"] } } } : it)))
    expect(costado(todo).cantoLados).toEqual(["u0", "u1", "v0", "v1"])
    expect(todo.cantoMetros).toBeGreaterThan(auto.cantoMetros)
    const nada = armar(base.map((it, i) => (i === 0 ? { ...it, piezas: { "Costado izquierdo": { canto: [] } } } : it)))
    expect(costado(nada).cantoLados).toEqual([])
    expect(nada.cantoMetros).toBeLessThan(auto.cantoMetros)
  })
  test("la lista de corte dice el canto de cada pieza", () => {
    const base = escenaInicio()
    const m = armar(base.map((it, i) => (i === 0 ? { ...it, piezas: { "Costado izquierdo": { canto: ["u0", "u1", "v0", "v1"] } } } : it)))
    const hp = hojasParaFabricar(m.piezas, { proyecto: "x" })
    expect(hp.lista.find((r) => /^M1 .*Costado izquierdo/.test(r.nombre))!.canto).toBe("2L 2C (todo)")
    expect(hp.lista.find((r) => /^M1 .*Costado derecho/.test(r.nombre))!.canto).toBe("1L (frente)")
  })
  test("una puerta sin canto y un costado solo atrás (la lista dice dónde)", () => {
    const base = escenaInicio()
    const m = armar(base.map((it, i) => (i === 1 ? { ...it, piezas: { "Puerta izquierda": { canto: [] }, "Costado derecho": { canto: ["u1"] } } } : it)))
    const puerta = m.piezas.find((p) => /^M2 .*Puerta izquierda/.test(p.nombre))!
    expect(puerta.cantoLados).toEqual([])
    const hp = hojasParaFabricar(m.piezas, { proyecto: "x" })
    expect(hp.lista.find((r) => /^M2 .*Costado derecho/.test(r.nombre))!.canto).toBe("1L (atrás)")
    expect(hp.lista.find((r) => /^M2 .*Puerta izquierda/.test(r.nombre))!.canto).toBe("")
  })
  test("un material sin canto no lleva canto aunque se haya escogido", () => {
    const base = escenaInicio()
    const m = armar(base.map((it, i) => (i === 0 ? { ...it, piezas: { "Costado izquierdo": { material: "mdf", canto: ["u0", "u1"] } } } : it)))
    expect(m.piezas.find((p) => /^M1 .*Costado izquierdo/.test(p.nombre))!.cantoLados).toBeUndefined()
  })
  test("un canto raro (de un archivo) no tumba el cálculo", () => {
    const e = armarEscena(escenaInicio(), ESCENA_INICIO)
    const ts = e.tableros.map((t, i) => (i === 0 ? { ...t, canto: {} as unknown as never } : t))
    expect(() => muebleCompleto(ts, { ...TABLEROS_INICIO, union: "confirmat", grosor: 16, varios: true })).not.toThrow()
  })
  test("leerDoc guarda el canto a mano y descarta lo raro", () => {
    const d = leerDoc({ items: [{ id: "a1", modelo: "bajo-2p", ancho: 800, alto: 720, fondo: 560, piezas: { Techo: { canto: ["u0", "x", "v1", 3] }, Piso: { canto: [] }, Puerta: { canto: "u0" } } }], cuarto: {} })!
    expect(d.items[0].piezas).toEqual({ Techo: { canto: ["u0", "v1"] }, Piso: { canto: [] } })
  })
})

describe("repisas a mano (repisasEn)", () => {
  const base = { ...itemNuevo("abierto-bajo")!, frente: "nada" as const }
  const repisas = (it: Record<string, unknown>) => {
    const e = armarEscena([{ ...base, ...it } as never], ESCENA_INICIO)
    return e.tableros.filter((t) => /Repisa/.test(t.nombre)).map((t) => Math.round(t.z0))
  }
  test("las alturas dadas mandan sobre el reparto parejo", () => {
    expect(repisas({ repisas: 3, repisasEn: [300, 500] })).toEqual([300, 500])
  })
  test("se acomodan dentro del hueco y no se pegan", () => {
    const zs = repisas({ repisasEn: [-50, 5000, 5000] })
    expect(zs.length).toBe(2)
    expect(zs[0]).toBeLessThan(zs[1])
    expect(zs[1]).toBeLessThan(720)
  })
  test("sin alturas se reparten parejo", () => {
    expect(repisas({ repisas: 2 }).length).toBe(2)
  })
  test("leerDoc limpia las alturas de las repisas", () => {
    const d = leerDoc({ items: [{ id: "abc", modelo: "abierto-bajo", ancho: 300, alto: 720, fondo: 560, repisasEn: [500, "x", -20, 99999, null, 200] }], cuarto: {} })!
    expect(d.items[0].repisasEn).toEqual([0, 200, 500, 2600])
    expect(leerDoc({ items: [{ id: "abc", modelo: "abierto-bajo", ancho: 300, alto: 720, fondo: 560 }], cuarto: {} })!.items[0].repisasEn).toBeUndefined()
  })
  test("closet con colgador sin lugar: las repisas a mano también se apagan", () => {
    const c = { ...itemNuevo("closet-colgar")!, alto: 1300, repisasEn: [300, 600] }
    const e = armarEscena([c], ESCENA_INICIO)
    expect(e.tableros.filter((t) => /Repisa/.test(t.nombre)).length).toBe(0)
  })
  test("avisa cuando una repisa no cabe donde se pidió", () => {
    const e = armarEscena([{ ...itemNuevo("abierto-bajo")!, repisasEn: [300, 305] }], ESCENA_INICIO)
    expect(e.avisos.some((a) => /repisas no caben/.test(a.texto ?? String(a)))).toBe(true)
  })
  test("divisiones verticales: una pieza por división y repisas por hueco", () => {
    const e = armarEscena([{ ...itemNuevo("abierto-bajo")!, ancho: 800, repisasEn: [300], divisionesX: [400] }], ESCENA_INICIO)
    const n = (re: RegExp) => e.tableros.filter((t) => re.test(t.nombre)).length
    expect(n(/División/)).toBe(1)
    expect(n(/Repisa/)).toBe(2)
  })
  test("divisiones: sin lugar o en mueble con cajones se avisan y se quitan", () => {
    const c = armarEscena([{ ...itemNuevo("cajonera-3")!, divisionesX: [300] }], ESCENA_INICIO)
    expect(c.tableros.some((t) => /División/.test(t.nombre))).toBe(false)
    expect(c.avisos.length).toBeGreaterThan(0)
    const j = armarEscena([{ ...itemNuevo("abierto-bajo")!, ancho: 800, divisionesX: [400, 410] }], ESCENA_INICIO)
    expect(j.tableros.filter((t) => /División/.test(t.nombre)).length).toBe(1)
  })
  test("leerDoc limpia las divisiones", () => {
    const d = leerDoc({ items: [{ id: "abc", modelo: "abierto-bajo", ancho: 800, alto: 720, fondo: 560, divisionesX: [500, "x", null, 200] }], cuarto: {} })!
    expect(d.items[0].divisionesX).toEqual([200, 500])
  })
  test("las divisiones no atraviesan los travesaños del techo", () => {
    const e = armarEscena([{ ...itemNuevo("bajo-2p")!, divisionesX: [400] }], ESCENA_INICIO)
    const d = e.tableros.find((t) => /División 1/.test(t.nombre))!
    const tr = e.tableros.find((t) => /Travesaño del frente/.test(t.nombre))!
    expect(d.z1).toBeLessThanOrEqual(tr.z0 + 0.01)
  })
  test("sin lugar para una división, cambio de frente la quita con aviso", () => {
    const e = armarEscena([{ ...itemNuevo("bajo-2p")!, frente: "abatible" as never, divisionesX: [400] }], ESCENA_INICIO)
    expect(e.tableros.some((t) => /División/.test(t.nombre))).toBe(false)
  })
  test("el desplome dice cuánto se separa cada fila según su altura", () => {
    const e = escena([it("bajo-2p", 800), it("alto-2p", 800)], { reales: { A: { desplome: 25 } } })
    const a = e.avisos.find((x) => /se viene 25 mm/.test(typeof x === "string" ? x : x.texto))!
    const t = typeof a === "string" ? a : a.texto
    const m = t.match(/muebles de piso \(hasta (\d+) mm de alto\): (\d+) mm y los altos \(hasta (\d+) mm de alto\): (\d+) mm/)!
    expect(m).toBeTruthy()
    expect(Number(m[4])).toBeGreaterThan(Number(m[2])) // arriba el muro se corre más
    const atras = escena([it("alto-2p", 800)], { reales: { A: { desplome: -25 } } })
    expect(tiene(atras.avisos, /se va 25 mm hacia atrás arriba: quedan huecos detrás de los altos/)).toBe(true)
  })
  test("desplome con isla: avisa cuánto pierde el pasillo", () => {
    const e = escena([it("bajo-2p", 800)], { isla: true, reales: { A: { desplome: 25 } } } as never)
    expect(tiene(e.avisos, /El pasillo a la isla pierde \d+ mm/)).toBe(true)
    const sin = escena([it("bajo-2p", 800)], { reales: { A: { desplome: 25 } } })
    expect(tiene(sin.avisos, /pasillo a la isla/)).toBe(false)
  })
})
