// Los dos renglones del anticipo en la liga pública de una cotización (hetnacnc.com/c/…).
//
// Lo que el cliente ya pagó manda sobre lo pactado: si el taller cambia el total después, el saldo es
// lo que de verdad falta. Antes, con $580 pagados y el total subido de $1,160 a $2,320, la liga decía
// «Anticipo pagado ✓ $1,160» y «Resta por pagar $1,160»: $580 menos de lo que se debe.
// Es la misma cuenta del Cotizador y sus PDF (anticipoYResta en su lib/services/anticipo_pactado.dart);
// la tabla packages/api/src/lib/__tests__/casos-anticipo.json revisa que todos digan lo mismo.

type Anticipo = { monto: number; pagado: number; estado: string }

/** null = no hay renglones que enseñar: sin anticipo, contra entrega o pago total por adelantado. */
export function anticipoYSaldo(a: Anticipo, total: number, moneda = "MXN"): { renglon: string; anticipo: number; saldo: number } | null {
  const factor = moneda === "COP" || moneda === "CLP" ? 1 : 100 // pesos colombianos y chilenos, sin centavos
  const r = (n: number) => Math.round(n * factor) / factor
  const pagado = r(a.pagado || 0)
  if (pagado > 0)
    return { renglon: a.estado === "pendiente" ? "Anticipo (pago parcial)" : "Anticipo pagado ✓", anticipo: pagado, saldo: Math.max(0, r(total - pagado)) }
  const anticipo = r(a.monto || 0)
  if (a.estado === "sin_anticipo" || anticipo <= 0 || anticipo >= total) return null
  // Mientras no paga, el anticipo es lo que SE PIDE para iniciar (no algo ya recibido)
  return { renglon: a.estado === "pagado" ? "Anticipo pagado ✓" : "Anticipo para iniciar (pendiente de pago)", anticipo, saldo: r(total - anticipo) }
}
