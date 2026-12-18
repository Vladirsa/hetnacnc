// Fase B3: el taller desglosa su precio por partes (corte, canto, herrajes, armado, instalación, flete).
import { desgloseVigente, leerDesglose, limpiarDesglose } from "../licitacion-propuesta"
import { cambio, diferencias } from "../licitacion-versiones"

describe("desglose de la propuesta por partes", () => {
  it("guarda sólo las partes conocidas con monto", () => {
    expect(limpiarDesglose({ corte: "4,500", canto: 800, armado: 0, robo: 99, flete: "-3" })).toEqual({ corte: 4500, canto: 800 })
    expect(limpiarDesglose(null)).toBeNull()
    expect(limpiarDesglose([1, 2])).toBeNull()
    expect(limpiarDesglose({ corte: "abc" })).toBeNull()
    expect(limpiarDesglose({ corte: 1e9 })).toBeNull()
  })
  it("la suma tiene que dar el precio total", () => {
    expect(leerDesglose({ corte: 4500, canto: 800, flete: 700 }, 6000)).toEqual({ desglose: { corte: 4500, canto: 800, flete: 700 } })
    expect(leerDesglose({ corte: 4500.4, flete: 1500 }, 6000).error).toBeUndefined()
    const mal = leerDesglose({ corte: 4500, canto: 800 }, 6000)
    expect(mal.desglose).toBeNull()
    expect(mal.error).toMatch(/suma \$5,300.*\$6,000/)
    expect(leerDesglose(undefined, 6000)).toEqual({ desglose: null })
  })
  it("no se muestra un desglose que ya no suma el precio (p. ej. tras una contraoferta)", () => {
    expect(desgloseVigente('{"corte":5000,"flete":1000}', 6000)).toEqual({ corte: 5000, flete: 1000 })
    expect(desgloseVigente({ corte: 5000, flete: 1000 }, 5500)).toBeNull()
    expect(desgloseVigente("no es json", 6000)).toBeNull()
  })
  it("cambiar sólo el desglose crea versión y se explica al cliente", () => {
    const antes = { precio: 6000, dias: 5, desglose: { corte: 5000, flete: 1000 } }
    expect(cambio(antes, { ...antes, desglose: '{"flete":1000,"corte":5000}' })).toBe(false)
    const despues = { ...antes, desglose: JSON.stringify({ corte: 4000, armado: 2000 }) }
    expect(cambio(antes, despues)).toBe(true)
    expect(diferencias(antes, despues)).toEqual([{ campo: "Precio por partes", antes: "corte y tablero $5,000, flete $1,000", despues: "corte y tablero $4,000, armado $2,000" }])
  })
})
