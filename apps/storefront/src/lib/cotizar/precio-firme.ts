"use server"

// Precio firme HETNA del lado del cliente (backend: lib/precio-firme.ts).
//   preciosFirmes → POST /store/precio-firme         hasta 3 precios al instante
//   pedirPrecioFirme → POST /store/precio-firme/pedir crea el pedido con el precio firmado
// Después se usa elegirPropuesta (solicitud-taller.ts) para el cobro de siempre.

import { getAuthHeaders } from "@/lib/data/cookies"
import { cabeceraIpCliente } from "@/lib/seguridad/ip-firmada"

const MEDUSA_BACKEND_URL = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"

export type ServicioPF = "laser" | "router" | "plasma" | "impresion3d"
export type MedidasPF = {
  largo: number
  ancho: number
  alto?: number
  corte_mm?: number
  perforaciones?: number
  volumen_cm3?: number
  // Fase 21: impresión 3D con lo que elige el cliente
  material?: "pla" | "petg" | "abs" | "tpu"
  relleno_pct?: number
  color?: string
}
export type PrecioFirme = {
  oferta: string
  taller: { nombre: string; handle: string | null; estado_mx: string | null; logo: string | null }
  tipo: string
  subtotal: number
  iva: number
  total: number
  dias: number
  mismo_estado: boolean
}

const cabeceras = async () => ({
  "Content-Type": "application/json",
  "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string,
  ...(await getAuthHeaders()),
})

export async function preciosFirmes(datos: { servicio: ServicioPF; medidas: MedidasPF; cantidad: number; estado_mx?: string }): Promise<{ ofertas: PrecioFirme[]; horas: number }> {
  try {
    const r = await fetch(`${MEDUSA_BACKEND_URL}/store/precio-firme`, { method: "POST", headers: await cabeceras(), body: JSON.stringify(datos), cache: "no-store" })
    if (!r.ok) return { ofertas: [], horas: 12 }
    const j = await r.json()
    return { ofertas: j.ofertas || [], horas: j.horas_confirmar || 12 }
  } catch {
    return { ofertas: [], horas: 12 }
  }
}

export async function pedirPrecioFirme(datos: {
  oferta: string
  nombre: string
  email: string
  whatsapp: string
  descripcion?: string
  archivos?: { clave: string; nombre: string; tamano: number }[]
}): Promise<{ ok: true; token: string; propuesta_id: string; folio: string } | { ok: false; mensaje: string }> {
  try {
    const r = await fetch(`${MEDUSA_BACKEND_URL}/store/precio-firme/pedir`, {
      method: "POST",
      headers: { ...(await cabeceras()), ...(await cabeceraIpCliente()) },
      // PreciosFirmes.tsx muestra <AceptaTerminos /> junto al botón
      body: JSON.stringify({ ...datos, acepta_terminos: true }),
      cache: "no-store",
    })
    const j = await r.json().catch(() => ({}))
    if (!r.ok) return { ok: false, mensaje: j.message || "No se pudo registrar tu pedido." }
    return { ok: true, token: j.token, propuesta_id: j.propuesta_id, folio: j.folio }
  } catch {
    return { ok: false, mensaje: "No se pudo registrar tu pedido. Intenta de nuevo." }
  }
}
