import { describe, expect, test } from "bun:test"

import { HOJA_MELAMINA_16 } from "@/lib/cotizador/referencias-dueno"
import { CANTO_METRO } from "@/lib/cotizador/referencias-herrajes"
import { type MuebleCompleto, type PiezaMueble, materialDe, muebleCompleto, registrarMaterialesPropios } from "@/lib/generador/componentes"
import { CUARTO_INICIO, ESCENA_INICIO, PLANTILLAS, type Plantilla, armarEscena, plantilla } from "@/lib/generador/escenaMuebles"
import { herrajeDe } from "@/lib/generador/herrajes"
import { cuentaDeHojas, hojasParaFabricar } from "@/lib/generador/hojasFabricar"
import { baseDeGrupo, claveGrupo, claveHojaEnUso } from "@/lib/generador/presupuestoMueble"
import { TABLEROS_INICIO } from "@/lib/generador/tableros"

import { type SumaCobros, guardarCobro, metrosDeCubierta, partidasCobros, sumarCobros } from "./cobros"
import { aMateriales, usarHoja } from "./misMateriales"
import { pedidoCotizador, ventaValida } from "./precioCliente"
import { type PrecioCuarto, hojaDondeCaben, opcionesCuarto, precioCuarto, precioUnSoloMaterial } from "./precioCuarto"

/** Una tabla suelta de w × h (mm), como la deja el motor: sin huecos ni barrenos. */
const tabla = (material: string, grosor: number, w = 1000, h = 1000, nombre = `Tabla ${w}x${h}`): PiezaMueble => ({ nombre, plano: "frontal", contorno: [[0, 0], [w, 0], [w, h], [0, h]], huecos: [], desfase: 0, grosor, origen: 0, indice: 0, barrenos: [], cantos: [], rol: "estructura", material, ranuras: [] })
const cocina = {
  piezas: [tabla("melamina-blanca", 18), tabla("melamina-blanca", 18), tabla("melamina-blanca", 18), tabla("encino", 28)],
  compras: [{ nombre: "Canto de PVC 1 mm", cantidad: 11 }, { nombre: "Bisagra", cantidad: 4, precio: 20 }, { nombre: "Tirador raro", cantidad: 2 }],
  cantoMetros: 10,
}
const escenaDe = (cual: Plantilla) => {
  const pl = plantilla(cual)
  return armarEscena(pl.items, { ...ESCENA_INICIO, cuarto: { ...CUARTO_INICIO, ...pl.cuarto } })
}
/** El cuarto de una plantilla, armado igual que en la pantalla (ProgramaMuebles.tsx). */
const cuarto = (cual: Plantilla, material = "melamina-blanca"): MuebleCompleto => {
  const e = escenaDe(cual)
  return muebleCompleto(e.tableros, { ...TABLEROS_INICIO, union: "biblioteca", herraje: herrajeDe("confirmat"), herrajes: [], grosor: 16, varios: true, material, tirador: "jaladera", disenoFrente: "liso" } as Parameters<typeof muebleCompleto>[1])
}
const HOJA_183 = "2440x1830"

describe("precio de Cuarto completo", () => {
  test("sin precios del taller usa la referencia y dice lo que falta", () => {
    const p = precioCuarto(cocina, {})
    // tres tablas de 1 × 1 m: dos caben en la primera hoja de 1.22 × 2.44 y la tercera abre otra
    expect(p.tableros).toBe(2 * HOJA_MELAMINA_16)
    expect(p.herrajes).toBe(80)
    expect(p.canto).toBe(11 * CANTO_METRO)
    expect(p.total).toBe(2 * HOJA_MELAMINA_16 + 80 + 11 * CANTO_METRO)
    expect(p.hojas).toBe(3)
    expect(p.aparte).toHaveLength(2)
    expect(p.aparte).toContain("Tirador raro")
    expect(p.faltan).toBe(2)
    expect(p.noCaben).toEqual([])
  })

  test("los precios que guardó el taller mandan sobre la referencia", () => {
    const p = precioCuarto(cocina, { "melamina-blanca|18": "900", "encino|28": "3000", canto: "6", "h:Tirador raro": "50" })
    expect(p.tableros).toBe(2 * 900 + 3000)
    expect(p.canto).toBe(66)
    expect(p.herrajes).toBe(180)
    expect(p.total).toBe(5046)
    expect(p.aparte).toEqual([])
    expect(p.faltan).toBe(0)
  })

  test("los renglones suman lo mismo que el total", () => {
    const p = precioCuarto(cocina, { canto: "6" })
    expect(p.renglones.reduce((t, r) => t + r.importe, 0)).toBe(p.total)
  })
})

describe("una sola cuenta: las hojas del costo son las del acomodo real", () => {
  test("sin marcar nada, cada tablero se cuenta en hoja de 1.22 × 2.44", () => {
    const p = precioCuarto(cuarto("recta"), {})
    expect(p.porTablero.length).toBeGreaterThan(1)
    for (const t of p.porTablero) expect([t.nombre, t.hoja, t.medida]).toEqual([t.nombre, "2440x1220", "1.22 × 2.44 m"])
    expect(p.porTablero.reduce((n, t) => n + t.hojas, 0)).toBe(p.hojas)
    expect(p.noCaben).toEqual([])
    // cada tablero trae su renglón del costo: juntos suman lo de «Tableros», y dicen cuál va de referencia y cuál falta
    expect(p.porTablero.reduce((n, t) => n + t.importe, 0)).toBe(p.tableros)
    expect(p.porTablero.map((t) => t.k).sort()).toEqual(p.renglones.filter((r) => r.unidad === "hoja").map((r) => r.k).sort())
    expect(p.porTablero.find((t) => t.base === "melamina-blanca|16")).toMatchObject({ k: "melamina-blanca|16", precio: HOJA_MELAMINA_16, origen: "inicio" })
    expect(p.porTablero.find((t) => t.base === "encino|28")).toMatchObject({ precio: 0, importe: 0, origen: "falta" })
  })

  test("el costo, las etiquetas y los archivos de maquila dan las mismas hojas en las 8 plantillas", () => {
    const casos: Record<string, unknown>[] = [
      {},
      // la melamina de 16 en hoja de 1.83 × 2.44 y el fondo en la de siempre
      { [claveHojaEnUso("melamina-blanca|16")]: HOJA_183 },
      // todo lo que se pueda en hoja grande
      { [claveHojaEnUso("melamina-blanca|16")]: "2750x1830", [claveHojaEnUso("melamina-blanca|15")]: HOJA_183, [claveHojaEnUso("hdf|3")]: HOJA_183 },
    ]
    let comparadas = 0
    for (const [id] of PLANTILLAS) {
      const m = cuarto(id)
      for (const precios of casos)
        for (const reglas of [{}, { gruesoCanto: 1, separacion: 8.35 }]) {
          const p = precioCuarto(m, precios, reglas)
          const hp = hojasParaFabricar(m.piezas, { proyecto: "Proyecto", numeros: true, ...opcionesCuarto(precios, reglas) })
          expect([id, p.hojas]).toEqual([id, hp.hojas])
          // tablero por tablero: las mismas hojas, de la misma medida
          expect(p.porTablero.map((t) => [t.nombre, t.hojas, t.hoja])).toEqual(hp.grupos.map((g) => [g.nombre, g.hojas, `${g.largo}x${g.ancho}`]))
          expect(p.noCaben).toEqual(hp.noCaben)
          comparadas++
        }
    }
    expect(comparadas).toBe(8 * 3 * 2)
  })

  test("al marcar la hoja de 1.83 × 2.44 en un tablero, sólo ese tablero cambia de hoja y de precio", () => {
    const m = cuarto("recta")
    const chica = precioCuarto(m, { "melamina-blanca|16": "700" })
    const blanca16 = (p: ReturnType<typeof precioCuarto>) => p.porTablero.find((t) => t.base === "melamina-blanca|16")!
    const cambios = usarHoja({ "melamina-blanca|16": "700" }, "melamina-blanca|16", HOJA_183)
    expect(cambios).toEqual({ [claveHojaEnUso("melamina-blanca|16")]: HOJA_183, [`melamina-blanca|16|${HOJA_183}`]: "" })
    const precios = { "melamina-blanca|16": "700", ...cambios }
    const grande = precioCuarto(m, precios)
    expect(blanca16(grande).hoja).toBe(HOJA_183)
    expect(blanca16(grande).medida).toBe("1.83 × 2.44 m")
    expect(blanca16(grande).hojas).toBeLessThan(blanca16(chica).hojas)
    // los demás tableros siguen en su hoja y con sus hojas
    const resto = (p: ReturnType<typeof precioCuarto>) => p.porTablero.filter((t) => t.base !== "melamina-blanca|16").map((t) => [t.base, t.hoja, t.hojas])
    expect(resto(grande)).toEqual(resto(chica))
    // la hoja grande no hereda el precio de la chica ni el de referencia: mientras no tenga el suyo, falta y se dice
    const fila = grande.renglones.find((r) => r.k === `melamina-blanca|16|${HOJA_183}`)!
    expect(fila).toMatchObject({ nombre: "Melamina blanca 16 mm, hoja de 1.83 × 2.44 m", cantidad: blanca16(grande).hojas, origen: "falta", importe: 0 })
    expect(grande.aparte).toContain("Melamina blanca 16 mm, hoja de 1.83 × 2.44 m")
    // con su precio, se cobra por las hojas grandes
    const conPrecio = precioCuarto(m, { ...precios, [`melamina-blanca|16|${HOJA_183}`]: "1050" })
    expect(conPrecio.renglones.find((r) => r.k === `melamina-blanca|16|${HOJA_183}`)).toMatchObject({ precio: 1050, importe: 1050 * blanca16(grande).hojas, origen: "guardado" })
    expect(conPrecio.tableros - chica.tableros).toBe(1050 * blanca16(grande).hojas - 700 * blanca16(chica).hojas)
  })

  test("una pieza más grande que su hoja se avisa y no se calla; con una hoja más larga, cabe", () => {
    const alto = { piezas: [tabla("melamina-blanca", 18, 2600, 580, "Costado alto"), tabla("melamina-blanca", 18, 600, 580, "Piso")], compras: [], cantoMetros: 0 }
    const p = precioCuarto(alto, {})
    expect(p.noCaben).toEqual(["Costado alto (2600 × 580 mm)"])
    // y se dice en cuál hoja de la lista sí cabría (la más chica que alcanza)
    expect(p.porTablero[0]).toMatchObject({ hojas: 1, noCaben: ["Costado alto (2600 × 580 mm)"], sugerida: "2750x1830" })
    expect(hojaDondeCaben(["Fondo (2502 × 882 mm)", "Costado (2600 × 600 mm)"], "2440x1220")).toBe("2750x1830")
    expect(hojaDondeCaben(["Tapa (2300 × 1500 mm)"], "2440x1220")).toBe("2440x1830")
    // 2460 de largo ya no cabe en la de 2.44 ni con la de 1.83 de ancho; sí en la de 2.50
    expect(hojaDondeCaben(["Costado (2460 × 600 mm)"], "2440x1830")).toBe("2500x1830")
    // más larga que cualquier hoja, o ya en la más grande: ninguna
    expect(hojaDondeCaben(["Viga (3000 × 300 mm)"], "2440x1220")).toBeNull()
    expect(hojaDondeCaben(["Costado (2790 × 600 mm)"], "2800x2070")).toBeNull()
    expect(hojaDondeCaben([], "2440x1220")).toBeNull()
    expect(p.aparte).toEqual([])
    expect(p.faltan).toBe(1)
    const larga = precioCuarto(alto, usarHoja({}, "melamina-blanca|18", "2750x1830") as Record<string, unknown>)
    expect(larga.noCaben).toEqual([])
    expect(larga.porTablero[0]).toMatchObject({ hoja: "2750x1830", medida: "1.83 × 2.75 m", hojas: 1, piezas: 2 })
    expect(larga.porTablero[0].sugerida).toBeUndefined()
  })

  test("un tablero propio se busca por su grosor medido aunque el cuarto se arme con el cerrado", () => {
    const ID = "propio-nogal001"
    registrarMaterialesPropios(aMateriales({ [ID]: { nombre: "Nogal Neo", tipo: "melamina", grosor: 18.3, veta: true, canto: true, color: "#96643A" } }))
    try {
      // con veta no se giran: de 580 de ancho caben dos en la hoja de 1.22 y las tres en la de 1.83
      const m = { piezas: [tabla(ID, 18, 2000, 580), tabla(ID, 18, 2000, 580), tabla(ID, 18, 2000, 580)], compras: [], cantoMetros: 0 }
      const chica = precioCuarto(m, { [`${ID}|18.3`]: "900" })
      expect(chica.porTablero).toEqual([{ base: `${ID}|18.3`, nombre: "Nogal Neo 18 mm", hoja: "2440x1220", medida: "1.22 × 2.44 m", hojas: 2, piezas: 3, noCaben: [], k: `${ID}|18.3`, precio: 900, importe: 1800, origen: "guardado" }])
      expect(chica.tableros).toBe(1800)
      const grande = precioCuarto(m, { [`${ID}|18.3`]: "900", [claveHojaEnUso(`${ID}|18.3`)]: HOJA_183, [`${ID}|18.3|${HOJA_183}`]: "1400" })
      expect(grande.porTablero[0]).toMatchObject({ hoja: HOJA_183, hojas: 1, k: `${ID}|18.3|${HOJA_183}`, precio: 1400, importe: 1400, origen: "guardado" })
      expect(grande.tableros).toBe(1400)
    } finally {
      registrarMaterialesPropios([])
    }
  })

  test("la cuenta sin dibujar da lo mismo que con números en las piezas", () => {
    const m = cuarto("L", "melamina-nogal")
    const o = opcionesCuarto({ [claveHojaEnUso("melamina-nogal|16")]: HOJA_183 }, { gruesoCanto: 1, separacion: 8.35 })
    expect(o.separacion).toBe(8.35)
    expect(opcionesCuarto({}).separacion).toBeUndefined()
    const cuenta = cuentaDeHojas(m.piezas, o)
    const hp = hojasParaFabricar(m.piezas, { proyecto: "x", numeros: true, ...o })
    expect(cuenta.tableros.map((t) => [t.nombre, t.hojas, t.piezas])).toEqual(hp.grupos.map((g) => [g.nombre, g.hojas, g.piezas]))
    expect(materialDe("melamina-nogal").veta).toBe(true)
    // y el costo acepta la cuenta ya hecha (para no acomodar dos veces)
    expect(precioCuarto(m, {}, { cuenta }).hojas).toBe(cuenta.hojas)
  })
})

describe("cubierta de otro material: la de madera del diseño no se compra", () => {
  const cubierta = (w = 2000): PiezaMueble => ({ ...tabla("encino", 28, w, 600, "Cubierta"), rol: "cubierta" })
  const bajo = { piezas: [tabla("melamina-blanca", 18), cubierta()], compras: [], cantoMetros: 0 }

  test("ya no pide precio de la madera ni pone el «+»", () => {
    const con = precioCuarto(bajo, {}), sin = precioCuarto(bajo, {}, { sinCubierta: true })
    expect([con.aparte, con.faltan]).toEqual([["Madera de encino 28 mm"], 1])
    expect([sin.aparte, sin.faltan]).toEqual([[], 0])
    // las hojas son las mismas: los archivos de corte la siguen sacando de madera
    expect([sin.total, sin.hojas]).toEqual([con.total, con.hojas])
    expect(sin.porTablero.map((t) => [t.nombre, t.hojas, !!t.sinSumar])).toEqual([["Melamina blanca 18 mm", 1, false], ["Madera de encino 28 mm", 1, true]])
  })
  test("si la madera ya tenía precio, sale del total y los renglones siguen sumando", () => {
    const precios = { "melamina-blanca|18": "900", "encino|28": "3000" }
    const con = precioCuarto(bajo, precios), sin = precioCuarto(bajo, precios, { sinCubierta: true })
    expect([con.total, sin.total]).toEqual([3900, 900])
    expect(sin.porTablero.reduce((t, x) => t + x.importe, 0)).toBe(sin.tableros)
    expect(sin.renglones.reduce((t, x) => t + x.importe, 0)).toBe(sin.total)
    // el precio que puso el taller no se pierde: vuelve al apagar el cobro
    expect(sin.porTablero[1]).toMatchObject({ precio: 3000, importe: 0, sinSumar: true })
  })
  test("lo demás que falta se sigue diciendo", () => {
    const m = { ...bajo, compras: [{ nombre: "Tirador raro", cantidad: 2 }] }
    expect(precioCuarto(m, {}, { sinCubierta: true })).toMatchObject({ aparte: ["Tirador raro"], faltan: 1 })
  })
  test("una cubierta que no cabe en la hoja deja de estorbar; otra pieza que no cabe, no", () => {
    const larga = { ...bajo, piezas: [tabla("melamina-blanca", 18), cubierta(2440)] }
    expect(precioCuarto(larga, {}).faltan).toBe(2)
    expect(precioCuarto(larga, {}, { sinCubierta: true })).toMatchObject({ noCaben: [], faltan: 0 })
    const dos = { ...bajo, piezas: [tabla("melamina-blanca", 18, 2600, 580, "Costado alto"), cubierta(2440)] }
    expect(precioCuarto(dos, {}, { sinCubierta: true })).toMatchObject({ noCaben: ["Costado alto (2600 × 580 mm)"], faltan: 1 })
  })
  test("si de esa madera también salen otras piezas, el tablero se compra", () => {
    const m = { ...bajo, piezas: [...bajo.piezas, { ...tabla("encino", 28, 500, 400, "Entrepaño"), rol: "repisa" as const }] }
    expect(precioCuarto(m, {}, { sinCubierta: true })).toEqual(precioCuarto(m, {}))
  })
  test("sin cubierta en el diseño, o sin cobrar otra, nada cambia", () => {
    const m = cuarto("L"), precios = { "encino|28": "2500", canto: "12" }
    expect(precioCuarto(m, precios, { sinCubierta: false })).toEqual(precioCuarto(m, precios))
    const pelon = { ...m, piezas: m.piezas.filter((p) => p.rol !== "cubierta") }
    expect(precioCuarto(pelon, precios, { sinCubierta: true })).toEqual(precioCuarto(pelon, precios))
  })
  test("la comparación con un solo material tampoco la cuenta", () => {
    const m = cuarto("recta", "melamina-nogal")
    expect(precioUnSoloMaterial(m, "melamina-nogal", {}, { sinCubierta: true })).toEqual(precioCuarto(m, {}, { sinCubierta: true }))
  })

  // Lo que se manda al Cotizador no puede moverse: así se descontaba la madera antes, en la pantalla del precio al cliente
  const comoAntes = (m: MuebleCompleto, p: PrecioCuarto, s: SumaCobros) => {
    const r = { material: p.total, faltan: p.faltan }
    if (!s.lineas.some((l) => l.id === "cub" && l.si)) return r
    let noCaben = 0
    for (const t of p.porTablero) {
      const suyas = m.piezas.filter((x) => baseDeGrupo(claveGrupo(x.material, x.grosor)) === t.base)
      if (!suyas.length || suyas.some((x) => x.rol !== "cubierta")) continue
      r.material -= t.importe
      if (t.origen === "falta") r.faltan--
      noCaben += t.noCaben.length
    }
    if (noCaben && noCaben === p.noCaben.length) r.faltan--
    return r
  }
  test("la cotización sale igual que antes, peso por peso", () => {
    const conCubierta = new Set<string>()
    let vistas = 0
    for (const [id] of PLANTILLAS)
      for (const precios of [{}, { "encino|28": "2489.90", canto: "12" }, { "encino|28": "3150", [claveHojaEnUso("encino|28")]: HOJA_183, [`encino|28|${HOJA_183}`]: "4100.55" }] as Record<string, unknown>[])
        for (const cobra of [true, false]) {
          const m = cuarto(id)
          const g = guardarCobro(guardarCobro({ margen: 35, iva: true, anticipo: 50 }, "mo", { si: true, forma: "mueble", tarifa: 1200 }, "mueble"), "cub", { si: cobra, forma: "granito", tarifa: 1590 }, "granito")
          const metrosCubierta = metrosDeCubierta(escenaDe(id).cubiertas)
          if (metrosCubierta > 0) conCubierta.add(id)
          const s = sumarCobros(g, { muebles: 5, metros: 2.9, metrosCubierta })
          const pedido = (material: number) => pedidoCotizador("Cocina", material, g, "", { ...s, partidas: partidasCobros(s, ventaValida(g).margen) })
          const antes = comoAntes(m, precioCuarto(m, precios), s), hoy = precioCuarto(m, precios, { sinCubierta: cobra && metrosCubierta > 0 })
          expect(hoy.faltan).toBe(antes.faltan)
          expect(pedido(hoy.total)).toEqual(pedido(antes.material))
          vistas++
        }
    expect(vistas).toBe(PLANTILLAS.length * 6)
    // cocinas, baño y escritorio la llevan; los closets no
    expect([...conCubierta]).toEqual(["recta", "L", "U", "isla", "bano", "oficina"])
  })
})
