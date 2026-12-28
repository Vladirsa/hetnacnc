// Lo que cobra el procesador de pago (Stripe o Mercado Pago) por cada venta.
// Corre por cuenta del taller, igual que en las licitaciones (Términos para
// vendedores, cláusula 4): si no, en una venta chica HETNA pone dinero, porque
// el cargo fijo ($3 o $4 + IVA) es mayor que su comisión.
//
// Tarifas de México (con IVA 16 %): Stripe 3.6 % + $3.00; Mercado Pago 3.49 % + $4.00.
// Se pueden ajustar sin tocar código (CARGO_STRIPE_PCT, CARGO_STRIPE_FIJO,
// CARGO_MERCADOPAGO_PCT, CARGO_MERCADOPAGO_FIJO, CARGO_IVA) y apagar con
// CARGO_PROCESADOR=off. PayPal no se descuenta hasta confirmar su tarifa
// (CARGO_PAYPAL_PCT / CARGO_PAYPAL_FIJO). Es una estimación con la tarifa
// publicada; el depósito real de Stripe puede variar unos centavos.
export type Procesador = "stripe" | "mercadopago" | "paypal"

const r2 = (n: number) => Math.round(n * 100) / 100
const env = (k: string, def: number) => {
  const v = process.env[k]
  const n = v === undefined || v === "" ? NaN : Number(v)
  return Number.isFinite(n) && n >= 0 ? n : def
}

const TARIFAS: Record<Procesador, () => { pct: number; fijo: number }> = {
  stripe: () => ({ pct: env("CARGO_STRIPE_PCT", 3.6), fijo: env("CARGO_STRIPE_FIJO", 3) }),
  mercadopago: () => ({ pct: env("CARGO_MERCADOPAGO_PCT", 3.49), fijo: env("CARGO_MERCADOPAGO_FIJO", 4) }),
  paypal: () => ({ pct: env("CARGO_PAYPAL_PCT", 0), fijo: env("CARGO_PAYPAL_FIJO", 0) }),
}

/** pp_tarjeta = Stripe Checkout; pp_mercadopago; pp_paypal. Otro proveedor: null. */
export function procesadorDe(providerId: string | null | undefined): Procesador | null {
  const p = String(providerId || "")
  if (p.startsWith("pp_tarjeta") || p.startsWith("pp_stripe")) return "stripe"
  if (p.startsWith("pp_mercadopago")) return "mercadopago"
  if (p.startsWith("pp_paypal")) return "paypal"
  return null
}

/** Cargo (con IVA) de cobrar `total` pesos con ese procesador. 0 si no aplica. */
export function cargoProcesador(proc: Procesador | null, total: number, moneda = "mxn"): number {
  if ((process.env.CARGO_PROCESADOR || "").toLowerCase() === "off") return 0
  if (!proc || !(total > 0) || String(moneda).toLowerCase() !== "mxn") return 0
  const { pct, fijo } = TARIFAS[proc]()
  if (!pct && !fijo) return 0
  return r2(((total * pct) / 100 + fijo) * (1 + env("CARGO_IVA", 16) / 100))
}
