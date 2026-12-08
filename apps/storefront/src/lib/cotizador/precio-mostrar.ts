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
