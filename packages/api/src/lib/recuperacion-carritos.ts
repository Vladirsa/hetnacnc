// ¿Cuántos carritos abandonados se recuperan con los recordatorios?
//
// Un carrito cuenta como "recordado" si recibió el primer correo
// (metadata.abandoned_email_sent_at) dentro del periodo, y como "recuperado"
// si después de ese correo se completó la compra. Así se sabe si los
// recordatorios venden o sólo mandan correos.
export type CarritoMedido = {
  total?: number | null
  completed_at?: string | Date | null
  metadata?: Record<string, unknown> | null
}

export type Recuperacion = {
  recordados: number
  segundos: number
  recuperados: number
  recuperados_tras_segundo: number
  monto: number
  tasa: number // 0 a 100, sin decimales
}

const fecha = (v: unknown) => {
  const t = v ? new Date(String(v)).getTime() : NaN
  return Number.isFinite(t) ? t : null
}

export function resumirRecuperacion(carritos: CarritoMedido[], desde: number, hasta: number): Recuperacion {
  const r: Recuperacion = { recordados: 0, segundos: 0, recuperados: 0, recuperados_tras_segundo: 0, monto: 0, tasa: 0 }
  for (const c of carritos) {
    const primero = fecha(c.metadata?.abandoned_email_sent_at)
    if (primero === null || primero < desde || primero >= hasta) continue
    r.recordados++
    const segundo = fecha(c.metadata?.abandoned_second_sent_at)
    if (segundo !== null) r.segundos++
    const completo = fecha(c.completed_at)
    if (completo !== null && completo >= primero) {
      r.recuperados++
      r.monto += Number(c.total || 0)
      if (segundo !== null && completo >= segundo) r.recuperados_tras_segundo++
    }
  }
  r.tasa = r.recordados ? Math.round((r.recuperados / r.recordados) * 100) : 0
  return r
}

const pesos = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 })

export function textoRecuperacion(r: Recuperacion, previa?: Recuperacion): string {
  if (!r.recordados) return "🛒 Carritos recuperados (últimos 7 días)\nNo se mandaron recordatorios de carrito esta semana."
  const comparacion = previa && previa.recordados ? `\nSemana anterior: ${previa.recuperados} de ${previa.recordados} (${previa.tasa}%), ${pesos(previa.monto)}` : ""
  return (
    "🛒 Carritos recuperados (últimos 7 días)\n" +
    `Recordados por correo: ${r.recordados} (segundo aviso: ${r.segundos})\n` +
    `Terminaron su compra: ${r.recuperados} (${r.tasa}%)` +
    (r.recuperados_tras_segundo ? `, ${r.recuperados_tras_segundo} después del segundo aviso` : "") +
    `\nVentas recuperadas: ${pesos(r.monto)}` +
    comparacion
  )
}
