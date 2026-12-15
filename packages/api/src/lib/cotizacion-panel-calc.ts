// @ts-nocheck
// Funciones puras de "Cotización en 1 minuto" (lib/cotizacion-panel.ts):
// validación, totales con IVA opcional y anticipo, y el mensaje de WhatsApp.
// Sin dependencias, para probarlas sin levantar Medusa ni Supabase.

/** Error con el mensaje que ve el taller y el código HTTP. */
export class ErrorPanel extends Error {
  constructor(mensaje: string, public status = 400) {
    super(mensaje)
  }
}

const r2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100
const texto = (v: any, max: number) => String(v ?? "").trim().slice(0, max)

export type Partida = { concepto: string; cantidad: number; precio: number }
export type DatosCotizacion = {
  cliente: { nombre: string; whatsapp: string; correo: string | null }
  partidas: Partida[]
  iva: boolean
  iva_pct: number
  anticipo_pct: number
  vigencia_dias: number
  notas: string | null
}

/** Sólo dígitos; 10 dígitos de México se vuelven 52 + número (formato de wa.me). */
export function normalizarWhatsapp(v: any): string {
  let n = String(v ?? "").replace(/\D/g, "")
  if (n.length === 10) n = `52${n}`
  return n
}

/** Revisa y limpia lo que mandó el panel. Lanza ErrorPanel(400) con un mensaje para el taller. */
export function validarCotizacion(b: any): DatosCotizacion {
  const nombre = texto(b?.cliente?.nombre, 120)
  if (!nombre) throw new ErrorPanel("Escribe el nombre del cliente.")
  const whatsapp = normalizarWhatsapp(b?.cliente?.whatsapp)
  if (whatsapp && (whatsapp.length < 11 || whatsapp.length > 15)) throw new ErrorPanel("Revisa el WhatsApp del cliente: 10 dígitos o con lada del país.")
  const correo = texto(b?.cliente?.correo, 160).toLowerCase() || null
  if (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) throw new ErrorPanel("Revisa el correo del cliente.")

  const partidas: Partida[] = []
  for (const p of Array.isArray(b?.partidas) ? b.partidas.slice(0, 50) : []) {
    const concepto = texto(p?.concepto, 200)
    if (!concepto && !Number(p?.precio)) continue
    if (!concepto) throw new ErrorPanel("Cada partida necesita su concepto.")
    const cantidad = Number(p?.cantidad)
    // La columna cantidad de la app es entera
    if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 1_000_000) throw new ErrorPanel(`La cantidad de «${concepto}» debe ser un número entero mayor a 0.`)
    const precio = Number(p?.precio)
    if (!Number.isFinite(precio) || precio < 0 || precio > 100_000_000) throw new ErrorPanel(`Revisa el precio de «${concepto}».`)
    partidas.push({ concepto, cantidad, precio: r2(precio) })
  }
  if (!partidas.length) throw new ErrorPanel("Agrega al menos una partida.")

  const iva = Boolean(b?.iva)
  const iva_pct = iva ? Number(b?.iva_pct) : 0
  if (iva && (!Number.isFinite(iva_pct) || iva_pct <= 0 || iva_pct > 100)) throw new ErrorPanel("Revisa el porcentaje de IVA.")
  const anticipo_pct = Number(b?.anticipo_pct ?? 0)
  if (!Number.isFinite(anticipo_pct) || anticipo_pct < 0 || anticipo_pct > 100) throw new ErrorPanel("El anticipo va de 0 a 100 %.")
  const vigencia_dias = Number(b?.vigencia_dias ?? 7)
  if (!Number.isInteger(vigencia_dias) || vigencia_dias < 1 || vigencia_dias > 365) throw new ErrorPanel("La vigencia va de 1 a 365 días.")

  return { cliente: { nombre, whatsapp, correo }, partidas, iva, iva_pct: iva ? iva_pct : 0, anticipo_pct, vigencia_dias, notas: texto(b?.notas, 1000) || null }
}

/** Subtotal, IVA (sólo si el taller lo marcó), total y anticipo. */
export function totalesCotizacion(d: Pick<DatosCotizacion, "partidas" | "iva" | "iva_pct" | "anticipo_pct">) {
  const partidas = d.partidas.map((p) => ({ ...p, subtotal: r2(p.cantidad * p.precio) }))
  const subtotal = r2(partidas.reduce((s, p) => s + p.subtotal, 0))
  const iva_monto = d.iva ? r2((subtotal * d.iva_pct) / 100) : 0
  const total = r2(subtotal + iva_monto)
  const anticipo = r2((total * (d.anticipo_pct || 0)) / 100)
  return { partidas, subtotal, iva_monto, total, anticipo }
}

export const dinero = (n: number, moneda = "MXN") => `$${(Number(n) || 0).toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${moneda}`

/** Mensaje de WhatsApp que el taller manda desde su teléfono. */
export function textoWhatsapp(o: { cliente: string; taller: string; folio?: string | null; total: number; anticipo?: number; vigencia_dias?: number; liga: string; moneda?: string }) {
  const m = o.moneda || "MXN"
  return [
    `Hola ${o.cliente}, te comparto la cotización${o.folio ? ` ${o.folio}` : ""} de ${o.taller}.`,
    `Total: ${dinero(o.total, m)}`,
    o.anticipo && o.anticipo > 0 ? `Anticipo: ${dinero(o.anticipo, m)}` : null,
    o.vigencia_dias ? `Vigencia: ${o.vigencia_dias} días.` : null,
    "",
    `Aquí puedes verla, aceptarla y pagar: ${o.liga}`,
  ]
    .filter((l) => l !== null)
    .join("\n")
}

export const ligaWhatsapp = (numero: string, mensaje: string) => `https://wa.me/${normalizarWhatsapp(numero)}?text=${encodeURIComponent(mensaje)}`

/** Estado para la lista del panel: pagada > aceptada > abierta. */
export function estadoLista(c: any): "pagada" | "aceptada" | "abierta" {
  if (c?.anticipo_estado === "pagado" || Number(c?.anticipo_pagado) > 0) return "pagada"
  if (c?.aceptada_en) return "aceptada"
  return "abierta"
}

