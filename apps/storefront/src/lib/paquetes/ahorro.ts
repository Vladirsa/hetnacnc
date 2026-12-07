// Cuánto ahorra el cliente por «Arma tu paquete» (packages/api/src/lib/paquetes.ts).
// El servidor baja el precio de cada renglón y le deja la marca
// metadata.paquete = { pct, base }. El precio del renglón ya viene rebajado,
// así que el resumen no lo veía como descuento; aquí se calcula para mostrarlo
// como su propia línea («Descuento por paquete»). Pura, sin «use server».
type Renglon = { quantity?: number | null; subtotal?: number | null; unit_price?: number | null; metadata?: Record<string, unknown> | null }

export function ahorroPaquete(items: Renglon[]): { monto: number; pct: number; lista: number } {
  let monto = 0
  let lista = 0
  let pct = 0
  for (const it of items || []) {
    const m = it?.metadata?.paquete as { pct?: unknown; base?: unknown } | undefined
    const p = Number(m?.pct)
    const base = Number(m?.base)
    if (!m || !(p > 0) || !(base > 0)) continue
    const q = Number(it.quantity) || 0
    const cobrado = Number(it.subtotal ?? (Number(it.unit_price) || 0) * q) || 0
    const sin = base * q
    if (sin > cobrado) {
      monto += sin - cobrado
      lista += sin
      pct = Math.max(pct, p)
    }
  }
  return { monto: Math.round(monto * 100) / 100, pct, lista }
}
