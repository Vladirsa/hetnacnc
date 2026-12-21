import { describe, expect, test } from "bun:test"
import { PLANTILLAS, estadoDe, plantillaDe } from "@/lib/muebles/estudio"
import { ESCENA_INICIO, armarEscena, escenaInicio, itemNuevo, modeloDe } from "./escenaMuebles"
import { MODELO_DE_PLANTILLA, NOTA_EQUIVALENCIA, esCocinaDeMuestra, estadoDesdeItem, itemDesdeMueble, perdidasAlEditarSolo, puedeEditarSolo, tieneEquivalenteEnCuarto } from "./muebleACuarto"

describe("Un mueble → Cuarto completo", () => {
  test("cada equivalencia apunta a una plantilla y a un modelo que existen", () => {
    for (const [plantilla, modelo] of Object.entries(MODELO_DE_PLANTILLA)) {
      expect(PLANTILLAS.some((p) => p.id === plantilla)).toBe(true)
      expect(modeloDe(modelo)).toBeDefined()
    }
  })

  test("el ropero llega con sus medidas, repisas y material", () => {
    const e = { ...estadoDe("ropero"), ancho: 1100, alto: 2100, fondo: 550, material: "melamina-roble" }
    const it = itemDesdeMueble(e, "melamina-blanca")!
    expect(it.modelo).toBe("ropero-2p")
    expect([it.ancho, it.alto, it.fondo]).toEqual([1100, 2100, 550])
    expect(it.material).toBe("melamina-roble")
    expect(it.repisas).toBe(e.repisas)
  })

  test("si el material es el del proyecto no se repite en el mueble", () => {
    const e = estadoDe("ropero")
    expect(itemDesdeMueble(e, e.material)!.material).toBeUndefined()
  })

  test("la cómoda lleva sus cajones y lo que no tiene equivalente da null", () => {
    const c = itemDesdeMueble({ ...estadoDe("comoda"), frente: "cajones", cajones: 5 })!
    expect(c.cajones).toBe(5)
    expect(tieneEquivalenteEnCuarto("cama")).toBe(false)
    expect(itemDesdeMueble(estadoDe("cama"))).toBeNull()
    expect(itemDesdeMueble(estadoDe("cocina-recta"))).toBeNull()
  })

  test("el librero con puertas usa su modelo", () => {
    expect(itemDesdeMueble({ ...estadoDe("librero"), frente: "puertas" })!.modelo).toBe("librero-puertas")
    expect(itemDesdeMueble({ ...estadoDe("librero"), frente: "nada" })!.modelo).toBe("librero-abierto")
  })

  test("la alacena es un mueble alto de pared, no la columna de piso", () => {
    const a = itemDesdeMueble({ ...estadoDe("alacena"), frente: "puertas" })!
    expect(modeloDe(a.modelo)?.base).toBe("alto")
    expect(modeloDe(itemDesdeMueble({ ...estadoDe("alacena"), frente: "abatible" })!.modelo)?.base).toBe("alto")
    expect(tieneEquivalenteEnCuarto("alacena")).toBe(true)
  })

  test("solo es cocina de muestra si no se tocó nada", () => {
    const muestra = escenaInicio()
    expect(esCocinaDeMuestra(escenaInicio(), muestra)).toBe(true)
    const tocada = escenaInicio()
    tocada[1] = { ...tocada[1], ancho: tocada[1].ancho + 50 }
    expect(esCocinaDeMuestra(tocada, muestra)).toBe(false)
    const frente = escenaInicio()
    frente[0] = { ...frente[0], frente: "puertas" }
    expect(esCocinaDeMuestra(frente, muestra)).toBe(false)
    expect(esCocinaDeMuestra(escenaInicio().slice(1), muestra)).toBe(false)
  })

  test("aparador, herramientas, anaquel y vitrina ya tienen equivalente y conservan su frente y medidas", () => {
    for (const id of ["aparador", "herramientas", "anaquel", "vitrina"]) {
      expect(tieneEquivalenteEnCuarto(id)).toBe(true)
      const e = estadoDe(id)
      const it = itemDesdeMueble(e)!
      expect(it).not.toBeNull()
      expect(it.ancho).toBe(Math.round(e.ancho))
      expect(it.alto).toBe(Math.round(e.alto))
      expect(it.frente).toBe(e.frente)
      expect(modeloDe(it.modelo)).toBeTruthy()
    }
    expect(itemDesdeMueble({ ...estadoDe("vitrina"), frente: "puertas" })!.modelo).toBe("librero-puertas")
  })

  test("cada nota de equivalencia es de una plantilla que sí tiene equivalente", () => {
    for (const id of Object.keys(NOTA_EQUIVALENCIA)) expect(tieneEquivalenteEnCuarto(id)).toBe(true)
  })
  test("los demás frentes de aparador, herramientas y vitrina también se arman", () => {
    for (const [id, frente] of [["aparador", "puertas"], ["aparador", "cajones"], ["herramientas", "puertas"], ["herramientas", "cajon-puertas"], ["vitrina", "puerta"]] as const) {
      const it = itemDesdeMueble({ ...estadoDe(id), frente })!
      expect(it.frente).toBe(frente)
      expect(armarEscena([it], ESCENA_INICIO).tableros.length).toBeGreaterThan(5)
      // los cajones sólo viajan si el frente los lleva
      expect(it.cajones !== undefined).toBe(frente === "cajones" || frente === "cajon-puertas")
    }
  })
})

describe("Cuarto completo → Un mueble (camino de vuelta)", () => {
  test("ida y vuelta conserva medidas, frente, repisas, cajones y material", () => {
    const e0 = { ...estadoDe("comoda"), ancho: 1100, alto: 800, fondo: 480, frente: "cajones" as const, cajones: 5, material: "melamina-roble" }
    const it = itemDesdeMueble(e0, "melamina-blanca")!
    const e1 = estadoDesdeItem(it, "melamina-blanca")!
    expect(e1.plantilla).toBe("comoda")
    expect([e1.ancho, e1.alto, e1.fondo, e1.frente, e1.cajones, e1.material]).toEqual([1100, 800, 480, "cajones", 5, "melamina-roble"])
  })

  test("sin material propio usa el del proyecto, y las medidas se acotan a la plantilla", () => {
    const it = itemDesdeMueble(estadoDe("ropero"), "melamina-blanca")!
    expect(estadoDesdeItem(it, "melamina-roble")!.material).toBe("melamina-roble")
    expect(estadoDesdeItem({ ...it, ancho: 99999 }, "melamina-blanca")!.ancho).toBeLessThan(99999)
  })

  test("el librero con puertas vuelve con puertas y la alacena según su modelo", () => {
    const l = itemDesdeMueble({ ...estadoDe("librero"), frente: "puertas" })!
    expect(estadoDesdeItem({ ...l, frente: undefined })!.frente).toBe("puertas")
    expect(estadoDesdeItem({ ...l, modelo: "alto-2p" })!.plantilla).toBe("alacena")
  })

  test("lo de cocina y los accesorios no vuelven, y se avisa lo que no viaja", () => {
    const it = itemDesdeMueble(estadoDe("ropero"))!
    expect(puedeEditarSolo({ modelo: "refri" })).toBe(false)
    expect(estadoDesdeItem({ ...it, modelo: "refri" })).toBeNull()
    // las repisas y divisiones puestas a mano sí viajan, de ida y de vuelta, con su lugar
    const conLugar = { ...it, repisasEn: [300], divisionesX: [400] }
    expect(perdidasAlEditarSolo(conLugar)).toEqual([])
    const e = estadoDesdeItem(conLugar)!
    expect([e.repisas, e.repisasEn, e.divisiones, e.divisionesEn]).toEqual([1, [300], 1, [400]])
    const otra = itemDesdeMueble(e)!
    expect([otra.repisasEn, otra.divisionesX]).toEqual([[300], [400]])
    // a la cajonera no le caben divisiones: eso sí se avisa
    expect(perdidasAlEditarSolo({ ...itemDesdeMueble(estadoDe("comoda"))!, divisionesX: [400] })).toEqual(["las divisiones verticales"])
    expect(perdidasAlEditarSolo(it)).toEqual([])
  })

  test("los muebles con modelo propio vuelven a su plantilla; los que comparten modelo (aparador, vitrina…) no", () => {
    for (const plantilla of Object.keys(MODELO_DE_PLANTILLA)) {
      const it = itemDesdeMueble(estadoDe(plantilla))!
      const vuelta = estadoDesdeItem(it)
      if (puedeEditarSolo(it)) expect(vuelta).not.toBeNull()
      else expect(vuelta).toBeNull()
    }
    for (const p of ["gabinete", "ropero", "comoda", "buro", "zapatera", "closet", "librero", "centro-tv", "repisa", "archivero", "bano"]) {
      expect(estadoDesdeItem(itemDesdeMueble(estadoDe(p))!)!.plantilla).toBe(p)
    }
  })

  test("una pieza nueva del cuarto (sin frente ni repisas) vuelve con los de su receta", () => {
    const vuelta = (m: string) => estadoDesdeItem(itemNuevo(m)!)!
    expect(vuelta("alto-1p").frente).toBe("puerta")
    expect(vuelta("alto-abatible").frente).toBe("abatible")
    expect(vuelta("alto-abierto").frente).toBe("nada")
    for (const m of ["alto-1p", "alto-2p", "alto-abierto", "ropero-2p", "closet-colgar", "bajo-2p", "comoda-4", "librero-abierto", "librero-puertas"]) {
      const r = modeloDe(m)!.receta
      const e = vuelta(m)
      if (r.repisas !== undefined) expect(e.repisas).toBe(Math.min(r.repisas, plantillaDe(e.plantilla).limites.repisas?.max ?? r.repisas))
      if (r.frente && plantillaDe(e.plantilla).frentes.includes(r.frente)) expect(e.frente).toBe(r.frente)
    }
  })

  test("avisa de los cajones interiores", () => {
    expect(perdidasAlEditarSolo({ ...itemNuevo("closet-colgar")!, cajonesInt: 2 })).toContain("los cajones interiores")
  })
})
