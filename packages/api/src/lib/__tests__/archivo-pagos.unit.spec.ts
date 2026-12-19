import { archivoACsv, armarArchivoPagos, clabeValida } from "../archivo-pagos"

// CLABE de ejemplo con dígito verificador correcto (calculada con los pesos 3,7,1)
const calc = (b17: string) => {
  const p = [3, 7, 1]
  const s = b17.split("").reduce((a, x, i) => a + ((Number(x) * p[i % 3]) % 10), 0)
  return b17 + String((10 - (s % 10)) % 10)
}
const CLABE = calc("01218000123456789")

const taller = (o: any = {}) => ({
  seller_id: "s1", moneda: "mxn", pendiente: 0, disponible: 23.77, pagado: 0, retenido: 0, descuentos: 0,
  nombre: "Taller Ñandú", email: "a@b.mx", titular: "Juan Pérez", cuenta: CLABE, paypal: null, pais_envio: null, tarjeta_verificada: true, ...o,
})

describe("archivo de pagos", () => {
  it("valida la CLABE con su dígito verificador", () => {
    expect(clabeValida(CLABE)).toBe(true)
    expect(clabeValida(CLABE.slice(0, 17) + String((Number(CLABE[17]) + 1) % 10))).toBe(false)
    expect(clabeValida("123")).toBe(false)
    expect(clabeValida(null)).toBe(false)
  })
  it("arma filas, total y CSV; deja fuera a quien no se le puede transferir con su motivo", () => {
    const r = armarArchivoPagos([
      taller(),
      taller({ seller_id: "s2", nombre: "Sin cuenta", cuenta: null }),
      taller({ seller_id: "s3", nombre: "CLABE mala", cuenta: "123456789012345678" }),
      taller({ seller_id: "s4", nombre: "Extranjero", cuenta: null, paypal: "x@y.com", pais_envio: "China" }),
      taller({ seller_id: "s5", nombre: "En contra", disponible: -5 }),
      taller({ seller_id: "s6", nombre: "Dólares", moneda: "usd" }),
      taller({ seller_id: "s7", nombre: "Sin titular", titular: null }),
    ], new Date("2026-12-19T12:00:00Z"))
    expect(r.filas).toHaveLength(1)
    expect(r.total).toBe(23.77)
    expect(r.omitidos.map((o) => o.nombre)).toEqual(["Sin cuenta", "CLABE mala", "Extranjero", "Dólares", "Sin titular"])
    const csv = archivoACsv(r.filas)
    expect(csv.split("\n")[0]).toBe("clabe,titular,monto,concepto,referencia,correo")
    expect(csv).toContain(`${CLABE},Juan Pérez,23.77,HETNA ventas 2026-12-19,0000001,a@b.mx`)
  })
})
