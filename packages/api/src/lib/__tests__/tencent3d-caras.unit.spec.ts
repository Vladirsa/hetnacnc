import { CARAS_ESTANDAR, carasParaTencent } from "../tencent3d-caras"

// El detalle "normal" no manda cantidad de caras a Tencent (evita +10 créditos).
describe("carasParaTencent", () => {
  it("detalle normal no manda nada", () => {
    expect(carasParaTencent(CARAS_ESTANDAR)).toBeUndefined()
    expect(carasParaTencent(undefined)).toBeUndefined()
    expect(carasParaTencent(null, "")).toBeUndefined()
  })
  it("ligero y alto sí se mandan", () => {
    expect(carasParaTencent(150000)).toBe(150000)
    expect(carasParaTencent(1000000)).toBe(1000000)
  })
  it("la variable de entorno sólo aplica si no hay pedido y es distinta a la estándar", () => {
    expect(carasParaTencent(undefined, "300000")).toBe(300000)
    expect(carasParaTencent(undefined, "400000")).toBeUndefined()
  })
})
