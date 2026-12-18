// Fase B3: el taller desglosa su precio por partes (corte, canto, herrajes, armado, instalación, flete).
import { leerDesglose, limpiarDesglose } from "../licitacion-propuesta"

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
})
