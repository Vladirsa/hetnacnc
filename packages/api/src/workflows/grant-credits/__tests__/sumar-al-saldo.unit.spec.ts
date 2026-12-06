import { sumarAlSaldo } from "../steps/grant-credits"

describe("sumarAlSaldo", () => {
  it("suma en un solo INSERT ... ON CONFLICT, sin leer antes el saldo", async () => {
    const raw = jest.fn().mockResolvedValue({ rows: [{ balance: 25 }] })
    const saldo = await sumarAlSaldo({ raw }, "cus_1", 10)

    expect(saldo).toBe(25)
    expect(raw).toHaveBeenCalledTimes(1)
    const [sql, params] = raw.mock.calls[0]
    expect(sql).toMatch(/ON CONFLICT \(customer_id\) WHERE deleted_at IS NULL/)
    expect(sql).toMatch(/balance = credit_balance\.balance \+ EXCLUDED\.balance/)
    expect(params[0]).toMatch(/^credbal_/)
    expect(params.slice(1)).toEqual(["cus_1", 10])
  })

  it("acepta montos negativos para revertir un abono", async () => {
    const raw = jest.fn().mockResolvedValue({ rows: [{ balance: 0 }] })
    await sumarAlSaldo({ raw }, "cus_1", -10)
    expect(raw.mock.calls[0][1].slice(1)).toEqual(["cus_1", -10])
  })
})
