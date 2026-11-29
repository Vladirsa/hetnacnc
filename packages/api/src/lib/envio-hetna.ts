// Envío estándar de la tienda HETNA (29 nov 2026, decidido por Vlado):
//
//   «Envío estándar a todo México: $199 MXN. Gratis en compras desde $3,000 MXN.»
//
// - Se cobra por paquete. Cada taller manda un paquete con TODOS sus productos
//   del carrito (armarPaquete los junta en una sola caja); los de talleres
//   distintos salen de ciudades distintas y no se pueden juntar. Así lo hacen
//   Mercado Libre y Amazon con los vendedores externos.
// - «Desde $3,000» es el total del carrito completo (igual que el «gratis desde»
//   de cada taller, que también mide el carrito completo: lib/envio-gratis.ts).
// - Paquetes de más de 10 kg (peso real o volumétrico, lo que cobre la
//   paquetería) se cotizan en vivo con la tarifa más barata: un mueble o una
//   hoja de MDF cuesta $500–$1,500 de guía y no cabe en la tarifa fija.
// - El envío gratis que ofrece el taller se respeta (modules/skydropx).
// - El express se sigue cotizando en vivo con el servicio más rápido.
// - Los archivos digitales no llevan envío (perfil «Entrega digital»).
//
// La página /servicios/envios-hetna y lib/hetna/empresa.ts del sitio dicen lo
// mismo: si cambia aquí, cambiarlo allá.
export const ENVIO_ESTANDAR = 199
export const ENVIO_GRATIS_DESDE = 3000
export const PESO_MAX_TARIFA_FIJA = 10 // kg facturables
// Divisor volumétrico de las paqueterías nacionales (cm³ / 5000 = kg)
const DIVISOR_VOLUMETRICO = 5000

export type Paquete = { largo: number; ancho: number; alto: number; peso: number }

/** Peso que cobra la paquetería: el real o el volumétrico, el mayor. */
export function pesoFacturable(p: Paquete): number {
  const volumetrico = (p.largo * p.ancho * p.alto) / DIVISOR_VOLUMETRICO
  return Math.max(p.peso, volumetrico)
}

/** Total de productos del carrito completo (todos los talleres), en pesos. */
export function totalDelCarrito(items: any[] | undefined): number {
  let total = 0
  for (const it of items || []) {
    const sub = Number(it?.subtotal ?? it?.item_subtotal)
    if (Number.isFinite(sub) && sub > 0) {
      total += sub
      continue
    }
    total += Number(it?.unit_price || 0) * Number(it?.quantity || 1)
  }
  return total
}

/**
 * Precio del envío estándar de un paquete, o null si va con cotización en vivo
 * (paquete de más de 10 kg facturables).
 */
export function precioEstandar(paquete: Paquete, totalCarrito: number): number | null {
  if (pesoFacturable(paquete) > PESO_MAX_TARIFA_FIJA) return null
  return totalCarrito >= ENVIO_GRATIS_DESDE ? 0 : ENVIO_ESTANDAR
}
