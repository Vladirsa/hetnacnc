// «Base gravable» de la liga pública de una cotización (hetnacnc.com/c/…): lo que pagó IVA.
//
// Sale de los importes de la cotización (subtotal − descuento y, si el IVA lo incluyó, el envío), con
// los mismos redondeos que el Cotizador: así los renglones que ve el cliente suman. Antes se dividía el
// IVA entre su tasa y, como el IVA ya viene redondeado, salía hasta 3 centavos distinta del subtotal.
// Esa división sólo queda para saber si el envío pagó IVA y de respaldo cuando la suma no da el IVA
// guardado (una cotización con partidas que no lo llevan).

type Importes = { subtotal: number; descuento_pct: number; descuento_fijo: number; iva_pct: number; iva: number; envio: number }

const r2 = (n: number) => Math.round(n * 100) / 100

export function baseGravable(c: Importes, moneda = "MXN"): { base: number; ivaConEnvio: boolean } {
  const neto = r2(c.subtotal - r2((c.subtotal * (c.descuento_pct || 0)) / 100 + (c.descuento_fijo || 0)))
  const conEnvio = r2(neto + (c.envio || 0))
  const tasa = (c.iva_pct || 0) / 100
  const segunIva = c.iva && tasa ? r2(c.iva / tasa) : 0
  const ivaConEnvio = !c.iva || !c.envio || Math.abs(segunIva - conEnvio) < Math.abs(segunIva - neto)
  const base = ivaConEnvio ? conEnvio : neto
  // pesos colombianos y chilenos van sin centavos; se perdona una unidad, por los redondeos de las cotizaciones viejas
  const unidad = moneda === "COP" || moneda === "CLP" ? 1 : 0.01
  return { base: segunIva && Math.abs(base * tasa - c.iva) < 1.5 * unidad ? base : segunIva, ivaConEnvio }
}
