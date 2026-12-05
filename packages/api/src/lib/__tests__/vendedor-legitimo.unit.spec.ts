import { lineaDeVendedor } from "../vendedor-legitimo"
import { trabajosPagables } from "../../workflows/cam/steps/mark-cam-jobs-paid"

describe("vendedor legítimo de productos con derechos", () => {
  it("la línea cuenta sólo si su oferta es del taller dueño", () => {
    expect(lineaDeVendedor({ offer: { seller_id: "sel_hetna" } }, "sel_hetna")).toBe(true)
    expect(lineaDeVendedor({ offer: { seller_id: "sel_otro" } }, "sel_hetna")).toBe(false)
    expect(lineaDeVendedor({}, "sel_hetna")).toBe(false)
    expect(lineaDeVendedor({ offer: { seller_id: "sel_hetna" } }, null)).toBe(false)
  })

  const productos = [{ handle: "servicio-cam-5-ejes", variants: [{ id: "var_5_alta", options: [{ value: "Alta", option: { title: "Complejidad" } }] }] }]
  const job = { id: "camjob_1", status: "in_cart", service: "cam_5", tier: "Alta" }
  const linea = (seller: string) => ({ variant_id: "var_5_alta", metadata: { cam_job_id: "camjob_1" }, offer: { seller_id: seller } })

  it("CAM: una oferta de otro taller sobre el servicio no deja pagado el trabajo", () => {
    expect(trabajosPagables([job], [linea("sel_otro")], productos, "sel_hetna")).toHaveLength(0)
    expect(trabajosPagables([job], [linea("sel_hetna")], productos, "sel_hetna")).toHaveLength(1)
  })
  it("CAM: si no existe la tienda HETNA no se paga nada", () => {
    expect(trabajosPagables([job], [linea("sel_hetna")], productos, null)).toHaveLength(0)
  })
})
