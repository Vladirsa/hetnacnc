// A qué correo se le recuerda un carrito abandonado.
//
// El correo del carrito manda (es el que el cliente escribió al pagar). Si el
// carrito no lo tiene pero es de un cliente con cuenta, se usa el de la cuenta:
// así también se recupera a quien entró con su sesión y no llegó a escribirlo.
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export type CarritoConCorreo = {
  email?: string | null
  customer?: { email?: string | null } | null
}

export function correoDeCarrito(c: CarritoConCorreo): string | null {
  for (const v of [c.email, c.customer?.email]) {
    const s = String(v || "").trim()
    if (CORREO.test(s)) return s
  }
  return null
}

/** Ventana máxima de búsqueda: la del segundo recordatorio (7 días) más un día de margen. */
export const DIAS_BUSQUEDA = 8
