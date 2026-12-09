// Una sola regla para mostrar precios en /cotizar, /cotizar/router-cnc y las
// demás calculadoras (ronda 10, dic 2026: cada pantalla calculaba el "c/u" a su
// manera y el cliente veía números distintos para la misma pieza).
//
//   • El número principal es el punto medio del rango (el "recomendado").
//   • Siempre con IVA, y junto al total va el precio por pieza con IVA.
//   • El rango (lo que puede variar según el taller) va como dato secundario.
export const IVA = 0.16

const r2 = (n: number) => Math.round(n * 100) / 100

export const conIva = (sinIva: number) => r2(sinIva * (1 + IVA))

/** Punto medio de un rango (sin IVA). Si sólo hay un número, ése. */
export const puntoMedio = (min: number, max?: number) => (max == null || !(max > 0) ? min : (min + max) / 2)

/** Precio por pieza con IVA a partir del total sin IVA del pedido. */
export const cuConIva = (totalSinIva: number, cantidad: number) => r2(conIva(totalSinIva) / Math.max(1, Math.round(cantidad || 1)))

/** Lo que se muestra: total con IVA, c/u con IVA y el rango con IVA. */
export function precioParaMostrar(r: { min: number; max: number; total?: number }, cantidad: number) {
  const centro = r.total != null && r.total > 0 ? r.total : puntoMedio(r.min, r.max)
  return {
    totalConIva: conIva(centro),
    cuConIva: cuConIva(centro, cantidad),
    minConIva: conIva(Math.min(r.min, centro)),
    maxConIva: conIva(Math.max(r.max, centro)),
  }
}

/**
 * Ronda 11 (Luis, Diego): con LED el número grande seguía siendo sólo el corte.
 * Suma un extra (LED u otro rango de referencia, sin IVA) al estimado y da lo
 * mismo que precioParaMostrar: total, c/u y rango, todo con IVA.
 */
export function precioConExtra(
  est: { min: number; max: number; total?: number },
  extra: { min: number; max: number } | null | undefined,
  cantidad: number
) {
  const centro = est.total != null && est.total > 0 ? est.total : puntoMedio(est.min, est.max)
  if (!extra) return precioParaMostrar({ min: est.min, max: est.max, total: centro }, cantidad)
  return precioParaMostrar({ min: est.min + extra.min, max: est.max + extra.max, total: centro + puntoMedio(extra.min, extra.max) }, cantidad)
}

/**
 * Ronda 11 (Raúl): un solo "≈ $199 c/u" para un rango de $114–$283 parecía
 * precio firme. Si el rango es ancho (el máximo pasa de 1.5× el mínimo) se
 * muestra el c/u como rango; si no, el punto medio.
 */
export function cuRangoConIva(minSinIva: number, maxSinIva: number, cantidad: number) {
  const q = Math.max(1, Math.round(cantidad || 1))
  const min = cuConIva(minSinIva, q)
  const max = cuConIva(maxSinIva, q)
  return { min, max, centro: cuConIva(puntoMedio(minSinIva, maxSinIva), q), ancho: minSinIva > 0 && maxSinIva / minSinIva > 1.5 }
}

/** Peso legible: "850 g" o "14.13 kg" (ronda 13, Beto: el total no decía si era total). */
export function textoPeso(gramos: number): string {
  if (!Number.isFinite(gramos) || gramos <= 0) return "0 g"
  return gramos >= 1000 ? `${(gramos / 1000).toFixed(2)} kg` : `${Math.round(gramos)} g`
}
