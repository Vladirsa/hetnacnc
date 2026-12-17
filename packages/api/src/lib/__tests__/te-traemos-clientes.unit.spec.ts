import { cpEnTexto, estadoDeTaller, estadoEnTexto, estadoPorCp, estadoPorLada, normalizarEstado } from "../estado-mx"
import { elegirTalleres, textoAviso, type TallerApp } from "../te-traemos-clientes"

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

describe("te traemos clientes", () => {
  const t = (id: string, estado: string | null, plan = "gratis", correo = ""): TallerApp => ({ id, nombre: id, correo, plan, estado })
  it("sólo del mismo estado, primero quien paga, sin repetir correos ya avisados", () => {
    const lista = [t("a", "Puebla"), t("b", "Puebla", "pro"), t("c", "Tlaxcala", "pro"), t("d", "Puebla", "prueba", "ya@taller.mx"), t("e", null), t("f", "Puebla", "taller")]
    const r = elegirTalleres(lista, "Puebla", new Set(["ya@taller.mx"]))
    expect(r.map((x) => x.id)).toEqual(["b", "f", "a"])
    expect(elegirTalleres(lista, "Puebla", new Set(), 2)).toHaveLength(2)
  })
  it("el aviso dice el estado y el folio, sin datos del cliente", () => {
    const a = textoAviso("HET-00012", "Puebla", { servicio: "Corte láser", material: "MDF 6 mm", ciudad: "Cholula" })
    expect(a.titulo).toBe("Cliente nuevo en Puebla: HET-00012")
    expect(a.cuerpo).toContain("Corte láser · MDF 6 mm · Cholula")
    expect(a.cuerpo).toContain("cotizar es gratis")
  })
})

describe("nadie ha cotizado: estados vecinos", () => {
  const { ESTADOS_MX, VECINOS_MX } = require("../estado-mx")
  const { claveRecordatorio, textoSinPropuestas } = require("../te-traemos-clientes")
  const t = (id: string, estado: string | null, plan = "gratis", correo = ""): TallerApp => ({ id, nombre: id, correo, plan, estado })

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

  it("primero los del estado del cliente, luego los vecinos; nunca los lejanos", () => {
    const lista = [t("v1", "Puebla", "pro"), t("m1", "Tlaxcala"), t("lejos", "Sonora", "pro"), t("m2", "Tlaxcala", "pro")]
    expect(elegirTalleres(lista, "Tlaxcala", new Set(), 40, true).map((x) => x.id)).toEqual(["m2", "m1", "v1"])
    expect(elegirTalleres(lista, "Tlaxcala", new Set()).map((x) => x.id)).toEqual(["m2", "m1"])
  })

  it("textos: recordatorio a los suyos y aviso a los vecinos", () => {
    expect(textoSinPropuestas("SOL-1", "Tlaxcala", { servicio: "Corte láser" }, false).titulo).toBe("Nadie ha cotizado: SOL-1")
    const cerca = textoSinPropuestas("SOL-1", "Tlaxcala", {}, true)
    expect(cerca.titulo).toContain("Tlaxcala")
    expect(cerca.cuerpo).toContain("la tuya sería la primera")
    expect(claveRecordatorio("sol_1")).not.toBe("sol_1")
  })
})
