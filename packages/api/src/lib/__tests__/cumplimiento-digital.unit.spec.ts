import { aNumero, puedeCerrarseDigital, renglonesSinCumplir } from "../cumplimiento-digital"

describe("cumplimiento digital", () => {
  it("lee la cantidad de detail.quantity cuando el renglón no trae quantity", () => {
    expect(renglonesSinCumplir([{ id: "x", detail: { quantity: 1, fulfilled_quantity: 0 } }])).toEqual([{ id: "x", quantity: 1 }])
  })

  it("sólo cierra pedidos con entrega digital y una opción de envío", () => {
    expect(puedeCerrarseDigital([{ name: "Entrega digital", shipping_option_id: "so_1" }])).toBe(true)
    expect(puedeCerrarseDigital([])).toBe(false)
    expect(puedeCerrarseDigital([{ name: "Entrega digital" }])).toBe(false)
    expect(puedeCerrarseDigital([{ name: "Estafeta Express", shipping_option_id: "so_2" }])).toBe(false)
    expect(
      puedeCerrarseDigital([
        { name: "Entrega digital", shipping_option_id: "so_1" },
        { name: "Estafeta Express", shipping_option_id: "so_2" },
      ])
    ).toBe(false)
  })

  it("cuenta sólo las piezas que faltan por cumplir", () => {
    expect(
      renglonesSinCumplir([
        { id: "a", quantity: 2, detail: { fulfilled_quantity: 0 } },
        { id: "b", quantity: 1, detail: { fulfilled_quantity: 1 } },
        { id: "c", quantity: 3, detail: { fulfilled_quantity: 1 } },
        { id: "d", quantity: 1 },
      ])
    ).toEqual([
      { id: "a", quantity: 2 },
      { id: "c", quantity: 2 },
      { id: "d", quantity: 1 },
    ])
  })

  it("entiende cantidades como número, texto u objeto {value}", () => {
    expect(aNumero(2)).toBe(2)
    expect(aNumero("3")).toBe(3)
    expect(aNumero({ value: "1" })).toBe(1)
    expect(aNumero({ numeric_: 4 })).toBe(4)
    expect(aNumero(undefined)).toBe(0)
    expect(aNumero({})).toBe(0)
    expect(renglonesSinCumplir([{ id: "a", quantity: { value: "1" }, detail: { fulfilled_quantity: { value: "0" } } }])).toEqual([{ id: "a", quantity: 1 }])
  })
})
