// Envío estándar de la tienda HETNA (21 dic 2026, decidido por Vlado):
//
//   «El envío se calcula con tu código postal: pagas lo que cotiza la paquetería.»
//
// - Se cotiza en vivo con la tarifa más barata (modules/skydropx), con el peso y
//   las medidas del paquete. Antes era $199 fijo hasta 10 kg y gratis desde
//   $3,000: las dos reglas se quitaron.
// - Se cobra por paquete. Cada taller manda un paquete con TODOS sus productos
//   del carrito (armarPaquete los junta en una sola caja); los de talleres
//   distintos salen de ciudades distintas y no se pueden juntar.
// - Respaldo: si la paquetería no responde (falla o tarda de más) y el paquete
//   es de hasta 10 kg facturables, se cobran $199 para no perder la venta. Los
//   de más de 10 kg no tienen respaldo: sin cotización no se pueden pagar.
// - El envío gratis que ofrece el taller se respeta (modules/skydropx).
// - El express se cotiza en vivo con el servicio más rápido, sin respaldo.
// - Los archivos digitales no llevan envío (perfil «Entrega digital»).
//
// La página /servicios/envios-hetna y lib/hetna/empresa.ts del sitio dicen lo
// mismo: si cambia aquí, cambiarlo allá.
export const ENVIO_RESPALDO = 199
export const PESO_MAX_RESPALDO = 10 // kg facturables
// Cuánto se espera a la paquetería antes de usar el respaldo
export const ESPERA_COTIZACION_MS = 12_000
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
 * Lo que se cobra de envío estándar cuando la paquetería no pudo cotizar, o null
 * si el paquete pasa de 10 kg facturables (ése no se puede pagar sin cotización).
 */
export function respaldoEstandar(paquete: Paquete): number | null {
  return pesoFacturable(paquete) > PESO_MAX_RESPALDO ? null : ENVIO_RESPALDO
}
