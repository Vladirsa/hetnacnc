import { describe, expect, test } from "bun:test"

import { HOJA_MELAMINA_16 } from "@/lib/cotizador/referencias-dueno"
import { HOJAS_TABLERO } from "@/lib/generador/acomodoHojas"
import { esIdPropio, esMaterialQuitado, materialDe, materialesPropios, registrarMaterialesPropios, versionMateriales, vieneEnGrosor } from "@/lib/generador/componentes"
import { GROSORES_PROYECTO } from "@/components/hetna/generador/programa/docEstudio"
import { baseDeGrupo, basesDePrecio, claveHoja, costoMaterial, hojaEnUso, hojasDeCompra, medidaHoja, medidasDeHoja, renglonesCosto } from "@/lib/generador/presupuestoMueble"

import { materialRouterDePiezas } from "@/lib/generador/aCotizador"

import { type EstadoMueble, GROSORES_NOMINALES, GROSOR_REAL, type OpcionesAcomodo, acomodarMueble, armar, estadoDe, estadoValido, paqueteMaquila } from "./estudio"
import { GROSOR_PROPIO, type Propios, aMateriales, aTexto, agregarDeLista, agregarHoja, aplicarCambios, baseDe, deTexto, grosorEnMueble, hojasPorAgregar, idPropioNuevo, mudarPrecios, ponerCanto, ponerPrecioHoja, precioEscrito, propioValido, propiosValidos, quitarHoja, quitarTablero, resumenTableros, tablerosDeLista, tablerosDelTaller, usarHoja } from "./misMateriales"
import { retazosDeAcomodo } from "./retazos"

const NOGAL = { nombre: "Nogal Neo, Arauco", tipo: "melamina", grosor: 18.3, veta: true, canto: true, color: "#96643A", creado: "2026-12-25" } as const
const ID = "propio-nogal001"
const propios: Propios = { [ID]: { ...NOGAL } }
/** El estado como lo deja el programa al guardarlo y abrirlo (nunca null en estas pruebas). */
const valido = (x: unknown): EstadoMueble => {
  const e = estadoValido(x)
  if (!e) throw new Error("estado inválido")
  return e
}
const HOJA_122: OpcionesAcomodo = { largo: 2440, ancho: 1220, separacion: 8, margen: 10, conVeta: true, etiquetas: false }
const cuadro = (material: string, grosor: number, lado = 1000, cantoLados: ("u0" | "u1" | "v0" | "v1")[] = []) => ({ material, grosor, contorno: [[0, 0], [lado, 0], [lado, lado], [0, lado]] as [number, number][], cantoLados })

describe("tableros propios", () => {
  test("los grosores que acepta son los que arma el programa", () => {
    expect(GROSOR_PROPIO).toEqual({ min: GROSORES_NOMINALES[0] - GROSOR_REAL.tolerancia, max: GROSORES_NOMINALES[GROSORES_NOMINALES.length - 1] + GROSOR_REAL.tolerancia })
    for (const t of Object.values(propiosValidos({ "propio-aaaa0001": { ...NOGAL, grosor: 13.5 }, "propio-aaaa0002": { ...NOGAL, grosor: 19.5 } }))) expect(GROSORES_PROYECTO).toContain(aMateriales({ "propio-x0000001": t })[0].grosores[0])
  })
  test("valida lo que escribe la persona y lo que llega de la cuenta", () => {
    expect(propioValido({ ...NOGAL, nombre: "  Nogal   Neo  ", grosor: 18.34, color: "#96643a" })).toEqual({ ...NOGAL, nombre: "Nogal Neo", grosor: 18.3 })
    expect(propioValido({ nombre: "MDF enchapado", tipo: "mdf", grosor: 15, veta: false, color: "#C9A77C" })).toEqual({ nombre: "MDF enchapado", tipo: "mdf", grosor: 15, veta: false, canto: false, color: "#C9A77C" })
    for (const malo of [null, [], { ...NOGAL, nombre: " " }, { ...NOGAL, grosor: 12 }, { ...NOGAL, grosor: 25 }, { ...NOGAL, grosor: "18" }, { ...NOGAL, tipo: "acero" }, { ...NOGAL, color: "cafe" }]) expect(propioValido(malo)).toBeNull()
    expect(Object.keys(propiosValidos({ [ID]: NOGAL, "melamina-blanca": NOGAL, "propio-x": NOGAL, "propio-bien0002": { ...NOGAL, grosor: 3 } }))).toEqual([ID])
    expect(propiosValidos([NOGAL])).toEqual({})
  })
  test("el id nuevo sirve de material propio", () => {
    for (const azar of [() => 0, () => 0.5, () => 0.999999999]) expect(esIdPropio(idPropioNuevo(azar))).toBe(true)
    expect(idPropioNuevo()).not.toBe(idPropioNuevo())
  })
  test("en Un mueble entra con el nominal más cercano y su grosor medido", () => {
    expect(grosorEnMueble(18.3)).toEqual({ grosor: 18, grosorReal: 18.3 })
    expect(grosorEnMueble(19)).toEqual({ grosor: 18, grosorReal: 19 })
    expect(grosorEnMueble(16)).toEqual({ grosor: 16, grosorReal: undefined })
    expect(grosorEnMueble(15.4)).toEqual({ grosor: 15, grosorReal: 15.4 })
  })
  test("el motor los conoce al registrarlos y avisa del que ya no está", () => {
    const antes = versionMateriales()
    registrarMaterialesPropios(aMateriales(propios))
    expect(versionMateriales()).toBe(antes + 1)
    expect(materialDe(ID)).toMatchObject({ id: ID, nombre: "Nogal Neo, Arauco", color: "#96643A", veta: true, canto: true, grosores: [18], grosorReal: 18.3 })
    expect(materialesPropios().map((m) => m.id)).toEqual([ID])
    const ido = materialDe("propio-quitado1")
    expect(ido.id).toBe("propio-quitado1")
    expect(esMaterialQuitado(ido)).toBe(true)
    expect(esMaterialQuitado(materialDe(ID))).toBe(false)
    // lo que no es de nadie sigue cayendo en melamina blanca, como siempre
    expect(materialDe("no-existe").id).toBe("melamina-blanca")
    registrarMaterialesPropios([])
    expect(esMaterialQuitado(materialDe(ID))).toBe(true)
  })
  test("viajan a la cuenta como texto y regresan iguales", () => {
    const t = aTexto(propios)
    expect(t[ID]).toBe('{"nombre":"Nogal Neo, Arauco","tipo":"melamina","grosor":18.3,"veta":true,"canto":true,"color":"#96643A","creado":"2026-12-25"}')
    expect(deTexto(t)).toEqual(propios)
    expect(deTexto({ [ID]: "{mal", "propio-bien0002": t[ID] })).toEqual({ "propio-bien0002": propios[ID] })
  })
})

describe("la lista del taller", () => {
  test("sale lo del proyecto, lo que tiene precio, lo agregado de la lista y lo propio", () => {
    const precios = { "melamina-nogal|16": "849", "t:mdf|15": "1", canto: "6", "h:Bisagra": "20", "v:margen": "30", "melamina-blanca|16|2440x1830": "", "c:melamina-blanca": "6.5", "inventado|16": "5", "melamina-blanca|16|9999x1": "7" }
    const f = tablerosDelTaller({ precios, propios, enProyecto: ["melamina-blanca|16", "hdf|3"] })
    expect(f.map((x) => x.base)).toEqual(["hdf|3", "melamina-blanca|16", `${ID}|18.3`, "mdf|15", "melamina-nogal|16"])
    const blanca = f[1]
    expect(blanca).toMatchObject({ nombre: "Melamina blanca", grosor: 16, familia: "melamina", propio: false, enProyecto: true, canto: { clave: "c:melamina-blanca", precio: 6.5 } })
    expect(blanca.hojas).toEqual([
      { hoja: "2440x1220", medida: "1.22 × 2.44 m", clave: "melamina-blanca|16", origen: "referencia", precio: HOJA_MELAMINA_16, enUso: true },
      { hoja: "2440x1830", medida: "1.83 × 2.44 m", clave: "melamina-blanca|16|2440x1830", origen: "falta", precio: 0, enUso: false },
    ])
    expect(f[0]).toMatchObject({ nombre: "HDF / fibracel", familia: "mdf", canto: null })
    // el fibracel trae el precio de referencia del cotizador, igual que en el costo
    expect(f[0].hojas[0]).toMatchObject({ origen: "referencia", precio: 190 })
    expect(f[2]).toMatchObject({ nombre: "Nogal Neo, Arauco", propio: true, enProyecto: false, familia: "melamina", veta: true })
    expect(f[4].hojas).toEqual([{ hoja: "2440x1220", medida: "1.22 × 2.44 m", clave: "melamina-nogal|16", origen: "tuyo", precio: 849, enUso: true }])
    // de referencia: el fibracel, la melamina blanca y el MDF de 15; sin precio: la hoja de 1.83 de la blanca y el tablero propio
    expect(resumenTableros(f)).toEqual({ tableros: 5, referencia: 3, sinPrecio: 2 })
  })
  test("un tablero propio quitado, o con el grosor de antes, no sale aunque queden sus precios", () => {
    const precios = { "propio-yanoesta|18": "900", [`${ID}|17.9`]: "800", [`${ID}|18.3|2500x1830`]: "1310" }
    const f = tablerosDelTaller({ precios, propios })
    expect(f.map((x) => x.base)).toEqual([`${ID}|18.3`])
    expect(f[0].hojas.map((h) => [h.medida, h.origen, h.precio])).toEqual([["1.22 × 2.44 m", "falta", 0], ["1.83 × 2.50 m", "tuyo", 1310]])
  })
  test("las medidas y los tableros que faltan por agregar", () => {
    const f = tablerosDelTaller({ precios: { "melamina-blanca|16|2440x1830": "1040" }, propios: {} })
    expect(hojasPorAgregar(f[0]).map((h) => h.id)).toEqual(HOJAS_TABLERO.map((h) => h.id).filter((id) => !["2440x1220", "2440x1830", "1300x900"].includes(id)))
    const lista = tablerosDeLista(f)
    expect(lista.some((t) => t.base === "melamina-blanca|16")).toBe(false)
    expect(lista.find((t) => t.base === "melamina-blanca|18")).toMatchObject({ material: "melamina-blanca", grosor: 18, nombre: "Melamina blanca", familia: "melamina" })
    expect(lista.find((t) => t.base === "hdf|3")?.familia).toBe("mdf")
  })
})

describe("cambios a los precios", () => {
  test("poner, borrar y agregar medidas", () => {
    expect(precioEscrito("$ 1,310.50")).toBe("1310.50")
    expect(precioEscrito("849,5")).toBe("849.5")
    expect(ponerPrecioHoja("melamina-blanca|16", "2440x1220", "$695")).toEqual({ "melamina-blanca|16": "695" })
    expect(ponerPrecioHoja("melamina-blanca|16", "2440x1830", "1,040")).toEqual({ "melamina-blanca|16|2440x1830": "1040" })
    // borrar el de 1.22 × 2.44 regresa al de referencia y el tablero sigue en la lista
    expect(ponerPrecioHoja("melamina-blanca|16", "2440x1220", "")).toEqual({ "melamina-blanca|16": null, "t:melamina-blanca|16": "1" })
    expect(ponerPrecioHoja("melamina-blanca|16", "2440x1830", "0")).toEqual({ "melamina-blanca|16|2440x1830": "" })
    expect(agregarHoja("mdf|15", "2500x1830")).toEqual({ "mdf|15|2500x1830": "" })
    expect(agregarHoja("mdf|15", "2440x1220")).toEqual({})
    expect(quitarHoja("mdf|15", "2500x1830")).toEqual({ "mdf|15|2500x1830": null })
    expect(agregarDeLista("mdf|15")).toEqual({ "t:mdf|15": "1" })
    expect(ponerCanto("melamina-nogal", "7.50")).toEqual({ "c:melamina-nogal": "7.50" })
    expect(ponerCanto("melamina-nogal", "")).toEqual({ "c:melamina-nogal": null })
  })
  test("quitar un tablero se lleva sus precios y nada más", () => {
    const precios = { "mdf|15": "540", "mdf|15|2500x1830": "800", "t:mdf|15": "1", "mdf|18": "600", canto: "6" }
    const f = tablerosDelTaller({ precios, propios: {} }).find((x) => x.base === "mdf|15")!
    expect(aplicarCambios(precios, quitarTablero(f))).toEqual({ "mdf|18": "600", canto: "6" })
  })
  test("corregir el grosor de un tablero propio muda sus precios", () => {
    const precios = { [`${ID}|18.3`]: "869", [`${ID}|18.3|2500x1830`]: "1310", [`t:${ID}|18.3`]: "1", "melamina-blanca|18": "780", [`c:${ID}`]: "7.5" }
    const c = mudarPrecios(precios, ID, 18.3, 18.1)
    expect(aplicarCambios(precios, c)).toEqual({ [`${ID}|18.1`]: "869", [`${ID}|18.1|2500x1830`]: "1310", [`t:${ID}|18.1`]: "1", "melamina-blanca|18": "780", [`c:${ID}`]: "7.5" })
    expect(mudarPrecios(precios, ID, 18.3, 18.3)).toEqual({})
  })
})

describe("la hoja de compra de cada tablero", () => {
  test("sin marcar es la de 1.22 × 2.44; lo que no sea una medida de tablero no cuenta", () => {
    expect(hojaEnUso({}, "melamina-blanca|16")).toBe("2440x1220")
    expect(hojaEnUso({ "hoja:melamina-blanca|16": "2440x1830" }, "melamina-blanca|16")).toBe("2440x1830")
    // la marca es de ese tablero y de ese grosor
    expect(hojaEnUso({ "hoja:melamina-blanca|16": "2440x1830" }, "melamina-blanca|18")).toBe("2440x1220")
    // la hoja de láser, una medida inventada, un número: no son hojas de tablero
    for (const mala of ["1300x900", "9999x1", "", "x", 2440]) expect(hojaEnUso({ "hoja:mdf|15": mala }, "mdf|15")).toBe("2440x1220")
    expect(medidasDeHoja("2750x1830")).toEqual({ id: "2750x1830", largo: 2750, ancho: 1830 })
    expect(medidasDeHoja("nada")).toEqual({ id: "2440x1220", largo: 2440, ancho: 1220 })
  })
  test("marcarla la mete a la tarjeta del tablero aunque todavía no tenga precio", () => {
    expect(usarHoja({}, "mdf|15", "2500x1830")).toEqual({ "hoja:mdf|15": "2500x1830", "mdf|15|2500x1830": "" })
    // si ya tenía precio en esa medida, el precio no se toca
    expect(usarHoja({ "mdf|15|2500x1830": "800" }, "mdf|15", "2500x1830")).toEqual({ "hoja:mdf|15": "2500x1830" })
    // volver a la de 1.22 × 2.44 es quitar la marca; lo que no es hoja de tablero no hace nada
    expect(usarHoja({ "hoja:mdf|15": "2500x1830" }, "mdf|15", "2440x1220")).toEqual({ "hoja:mdf|15": null })
    expect(usarHoja({}, "mdf|15", "1300x900")).toEqual({})
    const precios = aplicarCambios<string>({ "mdf|15": "540" }, usarHoja({ "mdf|15": "540" }, "mdf|15", "2500x1830") as Record<string, string | null>)
    const f = tablerosDelTaller({ precios, propios: {} })[0]
    expect(f.hojas.map((h) => [h.medida, h.origen, h.enUso])).toEqual([["1.22 × 2.44 m", "tuyo", false], ["1.83 × 2.50 m", "falta", true]])
    expect(resumenTableros([f]).sinPrecio).toBe(1)
  })
  test("la hoja marcada sale en la tarjeta aunque le hayan borrado su renglón", () => {
    const f = tablerosDelTaller({ precios: { "t:mdf|15": "1", "hoja:mdf|15": "2440x1830" }, propios: {} })[0]
    expect(f.hojas.map((h) => [h.hoja, h.enUso])).toEqual([["2440x1220", false], ["2440x1830", true]])
    expect(hojasPorAgregar(f).some((h) => h.id === "2440x1830")).toBe(false)
  })
  test("quitar la medida que se usaba regresa el tablero a la de 1.22 × 2.44", () => {
    const precios = { "mdf|15": "540", "mdf|15|2500x1830": "800", "hoja:mdf|15": "2500x1830" }
    expect(quitarHoja("mdf|15", "2500x1830", true)).toEqual({ "mdf|15|2500x1830": null, "hoja:mdf|15": null })
    expect(hojaEnUso(aplicarCambios(precios, quitarHoja("mdf|15", "2500x1830", true)), "mdf|15")).toBe("2440x1220")
    // la que no se usaba se quita sin tocar la marca
    expect(quitarHoja("mdf|15", "2750x1830")).toEqual({ "mdf|15|2750x1830": null })
  })
  test("quitar el tablero se lleva su marca, y corregir su grosor la muda", () => {
    const precios = { "mdf|15": "540", "mdf|15|2500x1830": "800", "hoja:mdf|15": "2500x1830", "t:mdf|15": "1", "hoja:mdf|18": "2440x1830" }
    const f = tablerosDelTaller({ precios, propios: {} }).find((x) => x.base === "mdf|15")!
    expect(aplicarCambios(precios, quitarTablero(f))).toEqual({ "hoja:mdf|18": "2440x1830" })
    const suyos = { [`${ID}|18.3`]: "869", [`${ID}|18.3|2500x1830`]: "1310", [`hoja:${ID}|18.3`]: "2500x1830", "hoja:mdf|18": "2440x1830" }
    expect(aplicarCambios(suyos, mudarPrecios(suyos, ID, 18.3, 18.1))).toEqual({ [`${ID}|18.1`]: "869", [`${ID}|18.1|2500x1830`]: "1310", [`hoja:${ID}|18.1`]: "2500x1830", "hoja:mdf|18": "2440x1830" })
  })
  test("el acomodo y el costo leen la misma hoja: no pueden dar medidas distintas", () => {
    const precios = { "hoja:melamina-blanca|18": "2440x1830", "hoja:hdf|3": "2500x1830", [`hoja:${ID}|18.3`]: "2750x1830" }
    const compra = hojasDeCompra(precios)
    expect(compra("melamina-blanca", 18)).toEqual({ id: "2440x1830", largo: 2440, ancho: 1830 })
    expect(compra.deGrupo("melamina-blanca|18")).toBe("2440x1830")
    expect(compra("hdf", 3).id).toBe(compra.deGrupo("hdf|3"))
    expect(compra("melamina-nogal", 18).id).toBe("2440x1220")
    // medido con vernier (17.6 de un «18»): es el tablero de 18 de Mis materiales
    const medido = hojasDeCompra(precios, 18)
    expect(medido("melamina-blanca", 17.6).id).toBe("2440x1830")
    expect(medido.deGrupo("melamina-blanca|17.6")).toBe("2440x1830")
    expect(baseDeGrupo("melamina-blanca|17.6", 18)).toBe("melamina-blanca|18")
    expect(baseDeGrupo("melamina-blanca|17.6")).toBe("melamina-blanca|17.6")
    // el propio se busca con su grosor medido, se dibuje con el que se dibuje
    registrarMaterialesPropios(aMateriales(propios))
    try {
      expect(baseDeGrupo(`${ID}|18`)).toBe(`${ID}|18.3`)
      expect(compra(ID, 18).id).toBe("2750x1830")
      expect(compra.deGrupo(`${ID}|15`)).toBe("2750x1830")
    } finally {
      registrarMaterialesPropios([])
    }
  })
  test("Un mueble: cada tablero en su hoja, y sin marcas queda idéntico al de una sola hoja", () => {
    const { mueble } = armar(valido({ ...estadoDe("ropero"), material: "melamina-blanca", grosor: 18 }))
    const una = acomodarMueble(mueble, HOJA_122)
    // sin marcas: la de 1.22 × 2.44 para todos, igual que siempre
    const sinMarcas = acomodarMueble(mueble, { ...HOJA_122, hojaDe: hojasDeCompra({}, 18) })
    expect(sinMarcas.grupos.map((g) => [g.nombre, g.hojas, g.aprovechamiento])).toEqual(una.grupos.map((g) => [g.nombre, g.hojas, g.aprovechamiento]))
    expect(sinMarcas.trazos).toEqual(una.trazos)
    for (const g of una.grupos) expect([g.largo, g.ancho, g.hojaId, g.noCaben]).toEqual([2440, 1220, undefined, []])
    for (const g of sinMarcas.grupos) expect([g.largo, g.ancho, g.hojaId]).toEqual([2440, 1220, "2440x1220"])
    // la melamina en 1.83 × 2.44 y el fondo se queda en su hoja
    const precios = { "hoja:melamina-blanca|18": "2440x1830" }
    const mixto = acomodarMueble(mueble, { ...HOJA_122, hojaDe: hojasDeCompra(precios, 18) })
    const blanca = (a: typeof una) => a.grupos.find((g) => g.clave === "melamina-blanca|18")!
    const fondo = (a: typeof una) => a.grupos.find((g) => g.clave !== "melamina-blanca|18")!
    expect([blanca(mixto).largo, blanca(mixto).ancho, blanca(mixto).hojaId]).toEqual([2440, 1830, "2440x1830"])
    expect(blanca(mixto).hojas.length).toBeLessThan(blanca(una).hojas.length)
    expect([fondo(mixto).ancho, fondo(mixto).hojas.length]).toEqual([1220, fondo(una).hojas.length])
    expect(fondo(mixto).hojas).toEqual(fondo(una).hojas)
    // ninguna pieza se sale de su hoja y las hojas del dibujo no se enciman
    for (const g of mixto.grupos) for (const h of g.hojas) for (const c of h.colocadas) expect(c.x + c.w <= g.largo + 0.01 && c.y + c.h <= g.ancho + 0.01).toBe(true)
    const orillas = mixto.trazos.filter((t) => t.capa === "hoja").map((t) => [Math.min(...t.pts.map((q) => q[1])), Math.max(...t.pts.map((q) => q[1]))]).sort((a, b) => b[1] - a[1])
    expect(orillas.length).toBe(mixto.hojas.length)
    for (let i = 1; i < orillas.length; i++) expect(orillas[i][1]).toBeLessThan(orillas[i - 1][0])
    // el costo cobra cada tablero en su medida: el renglón de la melamina dice la hoja y no hereda precio
    const hojas = Object.fromEntries(mixto.grupos.map((g) => [g.nombre, g.hojas.length]))
    const r = renglonesCosto(mueble, hojas, mueble.cantoMetros || 0, { ...precios, "melamina-blanca|18": "700" }, 18, hojasDeCompra(precios, 18).deGrupo).filter((x) => x.unidad === "hoja")
    expect(r.map((x) => [x.k, x.nombre, x.cantidad, x.origen])).toEqual([
      ["melamina-blanca|18|2440x1830", "Melamina blanca 18 mm, hoja de 1.83 × 2.44 m", blanca(mixto).hojas.length, "falta"],
      [fondo(mixto).clave, fondo(mixto).nombre, fondo(mixto).hojas.length, "inicio"],
    ])
    // los retazos de cada tablero se miden con su hoja
    const sobras = retazosDeAcomodo(mixto.grupos, { largo: 2440, ancho: 1220, separacion: 8 })
    for (const z of sobras.filter((x) => x.material === blanca(mixto).nombre)) expect(z.x + z.w <= 2440 && z.y + z.h <= 1830).toBe(true)
    expect(sobras.filter((x) => x.material === blanca(mixto).nombre)).toEqual(retazosDeAcomodo([blanca(mixto)], { largo: 2440, ancho: 1830, separacion: 8 }))
  })
})

describe("el costo con medida de hoja, tablero propio y canto por tablero", () => {
  const mueble = { piezas: [cuadro("melamina-blanca", 18), cuadro("hdf", 3)], compras: [] as { nombre: string; cantidad: number; precio?: number }[] }
  const hojas = { "Melamina blanca 18 mm": 3, "HDF / fibracel 3 mm": 1 }
  test("la hoja de 1.22 × 2.44 se cobra como siempre", () => {
    expect(medidaHoja("2440x1220")).toBe("1.22 × 2.44 m")
    expect(claveHoja("mdf|15", "2440x1220")).toBe("mdf|15")
    expect(costoMaterial(mueble, hojas, 0, { "hdf|3": "150" })).toEqual({ partidas: [{ concepto: "Melamina blanca 18 mm (3 hojas)", importe: 3 * HOJA_MELAMINA_16 }, { concepto: "HDF / fibracel 3 mm (1 hoja)", importe: 150 }], total: 3 * HOJA_MELAMINA_16 + 150, faltan: false })
    expect(costoMaterial(mueble, hojas, 0, { "hdf|3": "150" }, 18, "2440x1220").total).toBe(3 * HOJA_MELAMINA_16 + 150)
  })
  test("en otra medida de hoja ya no vale el precio de la de 1.22 × 2.44: pide el suyo", () => {
    const precios = { "melamina-blanca|18": "780", "hdf|3": "150" }
    const sin = renglonesCosto(mueble, { "Melamina blanca 18 mm": 2, "HDF / fibracel 3 mm": 1 }, 0, precios, 18, "2440x1830")
    expect(sin.map((r) => [r.k, r.nombre, r.origen, r.importe])).toEqual([
      ["melamina-blanca|18|2440x1830", "Melamina blanca 18 mm, hoja de 1.83 × 2.44 m", "falta", 0],
      ["hdf|3|2440x1830", "HDF / fibracel 3 mm, hoja de 1.83 × 2.44 m", "falta", 0],
    ])
    expect(costoMaterial(mueble, { "Melamina blanca 18 mm": 2, "HDF / fibracel 3 mm": 1 }, 0, precios, 18, "2440x1830")).toMatchObject({ total: 0, faltan: true })
    const con = { ...precios, "melamina-blanca|18|2440x1830": "1170", "hdf|3|2440x1830": "230" }
    expect(costoMaterial(mueble, { "Melamina blanca 18 mm": 2, "HDF / fibracel 3 mm": 1 }, 0, con, 18, "2440x1830")).toMatchObject({ total: 2 * 1170 + 230, faltan: false })
  })
  test("con el tablero medido (17.6 de un «18») el precio por hoja grande también se guarda con el nominal", () => {
    const medido = { piezas: [cuadro("melamina-blanca", 17.6)], compras: [] }
    const r = renglonesCosto(medido, { "Melamina blanca 17.6 mm": 2 }, 0, { "melamina-blanca|18|2440x1830": "1170" }, 18, "2440x1830")
    expect(r).toEqual([{ k: "melamina-blanca|18|2440x1830", nombre: "Melamina blanca 17.6 mm, hoja de 1.83 × 2.44 m", cantidad: 2, unidad: "hoja", precio: 1170, importe: 2340, origen: "guardado" }])
    expect(basesDePrecio(medido, 18)).toEqual(["melamina-blanca|18"])
  })
  test("un tablero propio se cobra con su precio, se dibuje con el grosor medido o con el nominal", () => {
    registrarMaterialesPropios(aMateriales(propios))
    const precios = { [`${ID}|18.3`]: "869", [`${ID}|18.3|2500x1830`]: "1310" }
    const enMueble = { piezas: [cuadro(ID, 18.3)], compras: [] }, enCuarto = { piezas: [cuadro(ID, 18)], compras: [] }
    expect(costoMaterial(enMueble, { "Nogal Neo, Arauco 18.3 mm": 2 }, 0, precios, 18).total).toBe(2 * 869)
    expect(costoMaterial(enCuarto, { "Nogal Neo, Arauco 18 mm": 2 }, 0, precios).total).toBe(2 * 869)
    expect(costoMaterial(enMueble, { "Nogal Neo, Arauco 18.3 mm": 1 }, 0, precios, 18, "2500x1830").total).toBe(1310)
    expect(basesDePrecio(enCuarto)).toEqual([baseDe(ID, 18.3)])
    expect(basesDePrecio(enMueble, 18)).toEqual([baseDe(ID, 18.3)])
    // sin precio propio no hereda el de referencia de la melamina
    expect(costoMaterial(enMueble, { "Nogal Neo, Arauco 18.3 mm": 2 }, 0, {}, 18)).toMatchObject({ total: 0, faltan: true })
    registrarMaterialesPropios([])
  })
  test("el canto con precio por tablero va aparte y el resto con el precio general", () => {
    // 4 m de canto en la blanca y 4 m en la nogal; la compra trae 9 m (con su 10 % extra)
    const m = { piezas: [cuadro("melamina-blanca", 18, 1000, ["u0", "u1", "v0", "v1"]), cuadro("melamina-nogal", 18, 1000, ["u0", "u1", "v0", "v1"])], compras: [{ nombre: "Canto de PVC (enchapado)", cantidad: 9 }] }
    const h = { "Melamina blanca 18 mm": 1, "Melamina nogal 18 mm": 1 }
    const solo = renglonesCosto(m, h, 8, { canto: "6" }).filter((r) => r.unidad === "m")
    expect(solo).toEqual([{ k: "canto", nombre: "Canto", cantidad: 9, unidad: "m", precio: 6, importe: 54, origen: "guardado" }])
    const dos = renglonesCosto(m, h, 8, { canto: "6", "c:melamina-nogal": "7.5" }).filter((r) => r.unidad === "m")
    expect(dos.map((r) => [r.k, r.nombre, r.cantidad, r.importe])).toEqual([["c:melamina-nogal", "Canto de Melamina nogal", 4.5, 33.75], ["canto", "Canto", 4.5, 27]])
    expect(costoMaterial(m, h, 8, { canto: "6", "c:melamina-nogal": "7.5" }).total).toBe(2 * HOJA_MELAMINA_16 + 33.75 + 27)
    // con precio propio en los dos tableros ya no hace falta el general
    const todos = renglonesCosto(m, h, 8, { "c:melamina-nogal": "7.5", "c:melamina-blanca": "6" }).filter((r) => r.unidad === "m")
    expect(todos.map((r) => [r.k, r.cantidad, r.origen])).toEqual([["c:melamina-blanca", 4.5, "guardado"], ["c:melamina-nogal", 4.5, "guardado"]])
    expect(todos.reduce((t, r) => t + r.cantidad, 0)).toBe(9)
  })
})

describe("un mueble completo con un tablero propio", () => {
  // el ropero con «Nogal Neo» de 18.3 mm, como queda al tocarlo en Material
  const conPropio = () => {
    registrarMaterialesPropios(aMateriales(propios))
    const estado = valido({ ...estadoDe("ropero"), material: ID, ...grosorEnMueble(18.3) })
    return { estado, ...armar(estado) }
  }
  test("el diseño guardado conserva el tablero aunque todavía no se hayan leído los del taller", () => {
    registrarMaterialesPropios([])
    expect(valido({ ...estadoDe("ropero"), material: ID, ...grosorEnMueble(18.3) })).toMatchObject({ material: ID, grosor: 18, grosorReal: 18.3 })
    // un material que no existe sí regresa al de la plantilla
    expect(valido({ ...estadoDe("ropero"), material: "inventado" }).material).toBe(estadoDe("ropero").material)
  })
  test("se arma con el grosor medido, lleva canto y su veta, y se acomoda en hojas con su nombre", () => {
    const { estado, mueble } = conPropio()
    const cuerpo = mueble.piezas.filter((p) => p.material === ID)
    expect(cuerpo.length).toBeGreaterThan(4)
    expect(new Set(cuerpo.map((p) => Math.round(p.grosor * 10) / 10))).toEqual(new Set([18.3]))
    expect(mueble.cantoMetros).toBeGreaterThan(0)
    const a = acomodarMueble(mueble, HOJA_122)
    const grupo = a.grupos.find((g) => g.nombre === "Nogal Neo, Arauco 18.3 mm")
    expect(grupo && grupo.hojas.length).toBeGreaterThan(0)
    // el costo: sin precio se dice; con el del taller se suma, y en la hoja grande pide el de esa medida
    const hojas = Object.fromEntries(a.grupos.map((g) => [g.nombre, g.hojas.length]))
    const fila = (precios: Record<string, unknown>, hoja?: string) => renglonesCosto(mueble, hojas, mueble.cantoMetros, precios, estado.grosor, hoja).find((r) => r.nombre.startsWith("Nogal Neo"))!
    expect(fila({})).toMatchObject({ k: `${ID}|18.3`, origen: "falta", importe: 0 })
    expect(fila({ [`${ID}|18.3`]: "869" })).toMatchObject({ origen: "guardado", precio: 869, importe: 869 * grupo!.hojas.length })
    expect(fila({ [`${ID}|18.3`]: "869" }, "2440x1830")).toMatchObject({ k: `${ID}|18.3|2440x1830`, nombre: "Nogal Neo, Arauco 18.3 mm, hoja de 1.83 × 2.44 m", origen: "falta" })
    expect(basesDePrecio(mueble, estado.grosor)).toContain(`${ID}|18.3`)
    registrarMaterialesPropios([])
  })
  test("al mandarlo a maquilar va como MDF de su grosor y se avisa", () => {
    const { mueble } = conPropio()
    expect(materialRouterDePiezas(mueble.piezas, 18)).toBe("MDF 18mm")
    const paq = paqueteMaquila(mueble, "Ropero", ["3 hojas de Nogal Neo, Arauco 18.3 mm"], 18)
    expect(paq.material).toBe("MDF 18mm")
    expect(paq.nota).toContain("no tiene tu tablero")
    expect(paq.nota).toContain("Nogal Neo, Arauco 18.3 mm")
    registrarMaterialesPropios([])
  })
  test("el tablero propio que es melamina avisa igual que la melamina con frentes de rebaje", () => {
    registrarMaterialesPropios(aMateriales(propios))
    expect(materialDe(ID).melamina).toBe(true)
    const aviso = (material: string, extra = {}) => armar(valido({ ...estadoDe("ropero"), material, disenoFrente: "shaker", ...extra })).mueble.avisos.some((x) => x.includes("dejan ver el aglomerado"))
    expect(aviso("melamina-blanca")).toBe(true)
    expect(aviso(ID, grosorEnMueble(18.3))).toBe(true)
    expect(aviso("mdf")).toBe(false)
    registrarMaterialesPropios(aMateriales({ [ID]: { ...NOGAL, tipo: "mdf", canto: false } }))
    expect(aviso(ID, grosorEnMueble(18.3))).toBe(false)
    registrarMaterialesPropios([])
  })
})

describe("las cajas de los cajones con un tablero propio", () => {
  const comoda = (material: string, extra = {}) => {
    const estado = valido({ ...estadoDe("comoda"), material, ...extra })
    const { mueble } = armar(estado)
    const a = acomodarMueble(mueble, HOJA_122)
    const hojas = Object.fromEntries(a.grupos.map((g) => [g.nombre, g.hojas.length]))
    return { estado, mueble, hojas, grupos: a.grupos.map((g) => g.nombre).sort() }
  }
  const cajas = (m: { piezas: { rol: string; material: string; grosor: number }[] }) => [...new Set(m.piezas.filter((p) => p.rol === "cajon" && p.material !== "hdf").map((p) => `${p.material}|${Math.round(p.grosor * 10) / 10}`))]
  test("con un tablero de la lista siguen saliendo del mismo color en 15 mm, como siempre", () => {
    const { mueble, grupos } = comoda("melamina-roble")
    expect(cajas(mueble)).toEqual(["melamina-roble|15"])
    expect(grupos).toEqual(["HDF / fibracel 3 mm", "Melamina roble 15 mm", "Melamina roble 18 mm"])
    expect(mueble.avisos.some((x) => x.includes("cajas de los cajones"))).toBe(false)
  })
  test("un tablero propio de 18.3 mm no viene en 15: las cajas van en melamina blanca y se avisa", () => {
    registrarMaterialesPropios(aMateriales(propios))
    const { estado, mueble, hojas, grupos } = comoda(ID, grosorEnMueble(18.3))
    expect(cajas(mueble)).toEqual(["melamina-blanca|15"])
    expect(grupos).toEqual(["HDF / fibracel 3 mm", "Melamina blanca 15 mm", "Nogal Neo, Arauco 18.3 mm"])
    expect(mueble.avisos).toContain("Las cajas de los cajones van en melamina blanca de 15 mm: «Nogal Neo, Arauco» sólo viene en 18.3 mm.")
    // los frentes de los cajones (lo que se ve) sí son del tablero propio
    expect(new Set(mueble.piezas.filter((p) => p.rol === "frente").map((p) => p.material))).toEqual(new Set([ID]))
    // el costo: cada tablero con su precio, sin repetir renglones
    const filas = renglonesCosto(mueble, hojas, mueble.cantoMetros, { [`${ID}|18.3`]: "869" }, estado.grosor).filter((r) => r.unidad === "hoja")
    expect(filas.map((r) => [r.k, r.nombre, r.origen])).toEqual([[`${ID}|18.3`, "Nogal Neo, Arauco 18.3 mm", "guardado"], ["hdf|3", "HDF / fibracel 3 mm", "inicio"], ["melamina-blanca|15", "Melamina blanca 15 mm", "inicio"]].sort((a, b) => filas.findIndex((r) => r.k === a[0]) - filas.findIndex((r) => r.k === b[0])))
    expect(new Set(filas.map((r) => r.k)).size).toBe(filas.length)
    expect(basesDePrecio(mueble, estado.grosor).sort()).toEqual([`${ID}|18.3`, "hdf|3", "melamina-blanca|15"].sort())
    registrarMaterialesPropios([])
  })
  test("un tablero propio de 15.2 mm sí da para las cajas: un solo renglón con todas sus hojas", () => {
    registrarMaterialesPropios(aMateriales({ [ID]: { ...NOGAL, grosor: 15.2 } }))
    const { estado, mueble, hojas, grupos } = comoda(ID, grosorEnMueble(15.2))
    expect(estado).toMatchObject({ grosor: 15, grosorReal: 15.2 })
    expect(cajas(mueble)).toEqual([`${ID}|15`])
    expect(grupos).toEqual(["HDF / fibracel 3 mm", "Nogal Neo, Arauco 15 mm", "Nogal Neo, Arauco 15.2 mm"])
    expect(mueble.avisos.some((x) => x.includes("cajas de los cajones"))).toBe(false)
    const filas = renglonesCosto(mueble, hojas, mueble.cantoMetros, { [`${ID}|15.2`]: "700" }, estado.grosor).filter((r) => r.unidad === "hoja")
    const suyas = filas.filter((r) => r.k === `${ID}|15.2`)
    expect(suyas.length).toBe(1)
    const total = hojas["Nogal Neo, Arauco 15 mm"] + hojas["Nogal Neo, Arauco 15.2 mm"]
    expect(suyas[0]).toMatchObject({ cantidad: total, precio: 700, importe: 700 * total, nombre: hojas["Nogal Neo, Arauco 15 mm"] > hojas["Nogal Neo, Arauco 15.2 mm"] ? "Nogal Neo, Arauco 15 mm" : "Nogal Neo, Arauco 15.2 mm" })
    // el total es el mismo que suma el presupuesto, grupo por grupo
    expect(filas.reduce((t, r) => t + r.importe, 0)).toBe(costoMaterial(mueble, hojas, 0, { [`${ID}|15.2`]: "700" }, estado.grosor).partidas.filter((x) => /hoja/.test(x.concepto)).reduce((t, x) => t + x.importe, 0))
    registrarMaterialesPropios([])
  })
  test("de la lista, medido con vernier (15.3 de un «15»): tampoco se repite el renglón", () => {
    const { estado, mueble, hojas } = comoda("melamina-roble", { grosor: 15, grosorReal: 15.3 })
    const filas = renglonesCosto(mueble, hojas, mueble.cantoMetros, { "melamina-roble|15": "800" }, estado.grosor).filter((r) => r.unidad === "hoja")
    expect(new Set(filas.map((r) => r.k)).size).toBe(filas.length)
    expect(filas.find((r) => r.k === "melamina-roble|15")).toMatchObject({ cantidad: hojas["Melamina roble 15 mm"] + hojas["Melamina roble 15.3 mm"], precio: 800 })
  })
  test("en el cuarto completo (grosores cerrados) pasa igual: 16 mm de un tablero de 15.8", () => {
    registrarMaterialesPropios(aMateriales({ [ID]: { ...NOGAL, grosor: 15.8 } }))
    expect(vieneEnGrosor(ID, 16)).toBe(true)
    expect(vieneEnGrosor(ID, 15.8)).toBe(true)
    expect(vieneEnGrosor(ID, 15)).toBe(false)
    expect(vieneEnGrosor(ID, 18)).toBe(false)
    // lo que no es un tablero propio registrado no se limita
    expect(vieneEnGrosor("melamina-roble", 15)).toBe(true)
    expect(vieneEnGrosor("propio-quitado1", 15)).toBe(true)
    registrarMaterialesPropios([])
  })
})
