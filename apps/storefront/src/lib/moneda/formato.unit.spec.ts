import { describe, expect, it } from "bun:test"
import { aUsd, formatear, soloUsd } from "./formato"

const tc = { mxnPorUsd: 20, fecha: "2026-12-07", fuente: "test" }

describe("formatear", () => {
  it("en /us muestra USD con MXN de referencia y TC", () => {
    expect(formatear(1000, "us", tc)).toBe("US$50.00 (≈ $1,000 MXN, TC del día 20.00)")
    expect(formatear(4000, "us", tc)).toBe("US$200 (≈ $4,000 MXN, TC del día 20.00)")
  })
  it("corto omite el TC", () => {
    expect(formatear(4000, "us", tc, { corto: true })).toBe("US$200 (≈ $4,000 MXN)")
  })
  it("fuera de /us o sin TC queda en MXN", () => {
    expect(formatear(1000, "mx", tc)).toBe("$1,000 MXN")
    expect(formatear(1000, "us", null)).toBe("$1,000 MXN")
    expect(formatear(1000, "us", { ...tc, mxnPorUsd: 0 })).toBe("$1,000 MXN")
  })
  it("aUsd y soloUsd", () => {
    expect(aUsd(500, tc)).toBe(25)
    expect(soloUsd(500, "us", tc)).toBe("US$25.00")
    expect(soloUsd(500, "mx", tc)).toBeNull()
  })
})
