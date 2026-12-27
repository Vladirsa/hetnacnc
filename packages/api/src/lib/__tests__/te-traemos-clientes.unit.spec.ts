import { cpEnTexto, estadoDeTaller, estadoEnTexto, estadoPorCp, estadoPorLada, normalizarEstado } from "../estado-mx"
import { claveRecordatorio, elegirTalleres, lugarDelCliente, ordenarTalleres, textoAviso, type TallerApp } from "../te-traemos-clientes"

describe("estado del taller (estado-mx)", () => {
  it("por código postal", () => {
    expect(estadoPorCp("90300")).toBe("Tlaxcala")
    expect(estadoPorCp("66350")).toBe("Nuevo León")
    expect(estadoPorCp("06600")).toBe("Ciudad de México")
    expect(estadoPorCp("72000")).toBe("Puebla")
    expect(estadoPorCp("1234")).toBeNull()
    expect(cpEnTexto("Av. Juárez 12, Col. Centro, C.P. 90300, Apizaco")).toBe("90300")
    expect(cpEnTexto("Calle 5 #12345")).toBeNull()
  })
  it("por nombre o abreviatura en el domicilio, sin confundir 'Col.' ni 'México' solo", () => {
    expect(estadoEnTexto("Santa Catarina, Nuevo León")).toBe("Nuevo León")
    expect(estadoEnTexto("Calle 3, Col. Centro, Apizaco, Tlax.")).toBe("Tlaxcala")
    expect(estadoEnTexto("La Paz, Baja California Sur")).toBe("Baja California Sur")
    expect(estadoEnTexto("Mexicali, Baja California")).toBe("Baja California")
    expect(estadoEnTexto("Ecatepec, Estado de México")).toBe("Estado de México")
    expect(estadoEnTexto("Coyoacán, CDMX")).toBe("Ciudad de México")
    expect(estadoEnTexto("Col. Reforma, México")).toBeNull()
    expect(estadoEnTexto("")).toBeNull()
  })
  it("por lada (+52, 52 o 10 dígitos)", () => {
    expect(estadoPorLada("8110313446")).toBe("Nuevo León")
    expect(estadoPorLada("+52 221 707 6014")).toBe("Puebla")
    expect(estadoPorLada("5212461234567")).toBe("Tlaxcala")
    expect(estadoPorLada("123")).toBeNull()
  })
  it("el C.P. manda sobre el texto y el texto sobre la lada", () => {
    expect(estadoDeTaller({ cpFiscal: "90300", direccion: "Puebla", telefonos: ["8110313446"] })).toEqual({ estado: "Tlaxcala", fuente: "cp" })
    expect(estadoDeTaller({ direccion: "Monterrey, N.L.", telefonos: ["2221234567"] })).toEqual({ estado: "Nuevo León", fuente: "texto" })
    expect(estadoDeTaller({ telefonos: [null, "8112345678"] })).toEqual({ estado: "Nuevo León", fuente: "lada" })
    expect(estadoDeTaller({})).toBeNull()
    expect(normalizarEstado("nuevo leon")).toBe("Nuevo León")
  })
})

describe("dónde está el cliente", () => {
  it("lo que escribió, su C.P. o su ciudad", () => {
    expect(lugarDelCliente({ estado_mx: "yucatan" })).toEqual({ estado: "Yucatán", fuera: false })
    expect(lugarDelCliente({ cp: "90300" })).toEqual({ estado: "Tlaxcala", fuera: false })
    expect(lugarDelCliente({ ciudad: "Apizaco, Tlaxcala" })).toEqual({ estado: "Tlaxcala", fuera: false })
    expect(lugarDelCliente({ ciudad: "Apizaco" })).toEqual({ estado: null, fuera: false })
    expect(lugarDelCliente({})).toEqual({ estado: null, fuera: false })
  })
  it("Estados Unidos no es fuera, y su código postal no se confunde con uno de México", () => {
    expect(lugarDelCliente({ estado_mx: "Texas, EE. UU.", ciudad: "Laredo", cp: "78040" })).toEqual({ estado: "Texas, EE. UU.", fuera: false })
  })
  it("un estado que no es de México ni de Estados Unidos es fuera (no se avisa)", () => {
    expect(lugarDelCliente({ estado_mx: "Ontario, Canada" }).fuera).toBe(true)
    expect(lugarDelCliente({ estado_mx: "Texas", ciudad: "Laredo" }).fuera).toBe(true)
    expect(lugarDelCliente({ estado_mx: "Fuera de México" }).fuera).toBe(true)
  })
})

describe("te traemos clientes", () => {
  const t = (id: string, estado: string | null, plan = "gratis", correo = ""): TallerApp => ({ id, nombre: id, correo, plan, estado })
  const ids = (l: { id: string }[]) => l.map((x) => x.id)
  const lista = [t("lejos", "Sonora", "pro"), t("vecino", "Puebla", "pro"), t("a", "Tlaxcala"), t("nose", null), t("b", "Tlaxcala", "pro"), t("ya", "Tlaxcala", "pro", "ya@taller.mx")]
  const orden = ordenarTalleres(lista, "Tlaxcala", new Set(["ya@taller.mx"]))

  it("del más cercano al más lejano, primero quien paga, sin repetir correos ya avisados", () => {
    expect(ids(orden)).toEqual(["b", "a", "vecino", "lejos", "nose"])
    expect(orden.map((x) => x.nivel)).toEqual([0, 0, 1, 2, 2])
  })
  it("si en el estado hay suficientes no se aleja; si no, completa con los siguientes", () => {
    expect(ids(elegirTalleres(orden, 2))).toEqual(["b", "a"])
    expect(ids(elegirTalleres(orden, 1))).toEqual(["b", "a"])
    expect(ids(elegirTalleres(orden, 3))).toEqual(["b", "a", "vecino"])
    expect(elegirTalleres(orden, 15)).toHaveLength(5)
    expect(elegirTalleres(orden, 15, 1)).toHaveLength(1)
  })
  it("sin talleres en el estado ni cerca, llega al resto del país (antes: a nadie)", () => {
    expect(elegirTalleres(ordenarTalleres(lista, "Yucatán", new Set()), 15)).toHaveLength(6)
  })
  it("si el cliente no acepta envío, sólo su estado y los vecinos", () => {
    expect(ids(ordenarTalleres(lista, "Tlaxcala", new Set(["ya@taller.mx"]), false))).toEqual(["b", "a", "vecino"])
    expect(ordenarTalleres(lista, "Yucatán", new Set(), false)).toHaveLength(0)
  })
  it("sin estado del cliente, todos cuentan como resto del país", () => {
    expect(ordenarTalleres(lista, null, new Set()).every((x) => x.nivel === 2)).toBe(true)
  })

  it("el aviso dice el estado y el folio, sin datos del cliente", () => {
    const a = textoAviso("HET-00012", "Puebla", { servicio: "Corte láser", material: "MDF 6 mm", ciudad: "Cholula" })
    expect(a.titulo).toBe("Cliente nuevo en Puebla: HET-00012")
    expect(a.cuerpo).toContain("Corte láser · MDF 6 mm · Cholula")
    expect(a.cuerpo).toContain("cotizar es gratis")
  })
  it("a los lejanos no les dice «cerca de ti» ni «de tu estado»", () => {
    for (const sin of [false, true]) {
      const lejos = textoAviso("H", "Yucatán", {}, 2, sin)
      expect(lejos.titulo).toContain("Yucatán")
      expect(`${lejos.titulo} ${lejos.cuerpo}`).not.toMatch(/cerca de ti|tu estado/)
      expect(textoAviso("H", "Yucatán", {}, 1, sin).titulo).toContain("Cliente cerca de ti")
    }
    expect(textoAviso("H", "Yucatán", {}, 0, true).titulo).toBe("Nadie ha cotizado: H")
  })
  it("sin estado visible no lo dice", () => {
    for (const n of [0, 1, 2] as const) for (const sin of [false, true]) expect(JSON.stringify(textoAviso("H", null, {}, n, sin))).not.toMatch(/null|cerca de ti|tu estado/)
  })
  it("el recordatorio se registra aparte", () => expect(claveRecordatorio("sol_1")).not.toBe("sol_1"))
})

describe("estados vecinos", () => {
  const { ESTADOS_MX, VECINOS_MX } = require("../estado-mx")
  it("todos los estados tienen vecinos válidos y la frontera va en los dos sentidos", () => {
    for (const e of ESTADOS_MX) {
      const v = VECINOS_MX[e]
      expect(Array.isArray(v)).toBe(true)
      for (const x of v) {
        expect(ESTADOS_MX).toContain(x)
        expect(VECINOS_MX[x]).toContain(e)
      }
    }
  })
})
