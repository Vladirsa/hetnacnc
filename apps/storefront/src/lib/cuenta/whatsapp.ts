"use server"
// Verificar el WhatsApp del cliente (packages/api/src/api/store/customers/me/whatsapp).
import { getAuthHeaders } from "@/lib/data/cookies"

const MEDUSA_BACKEND_URL = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"

async function pedir(cuerpo?: Record<string, string>) {
  const r = await fetch(`${MEDUSA_BACKEND_URL}/store/customers/me/whatsapp`, {
    method: cuerpo ? "POST" : "GET",
    headers: { "Content-Type": "application/json", "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string, ...(await getAuthHeaders()) },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) return { error: String(d?.message || `Error ${r.status}`) }
  return d
}

export async function estadoWhatsapp() {
  return pedir()
}
export async function iniciarWhatsapp(numero: string) {
  return pedir({ accion: "iniciar", numero })
}
export async function codigoWhatsapp(numero: string) {
  return pedir({ accion: "codigo", numero })
}
/** Pausar (false) o reactivar (true) los avisos por WhatsApp. */
export async function avisosWhatsapp(activo: boolean) {
  const r = await fetch(`${MEDUSA_BACKEND_URL}/store/customers/me/whatsapp`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string, ...(await getAuthHeaders()) },
    body: JSON.stringify({ accion: "avisos", activo }),
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  })
  const d = await r.json().catch(() => ({}))
  return r.ok ? d : { error: String(d?.message || `Error ${r.status}`) }
}
export async function confirmarWhatsapp(numero: string, codigo: string) {
  return pedir({ accion: "confirmar", numero, codigo })
}

/** La plática de WhatsApp con HETNA del número verificado de esta cuenta. */
export async function conversacionWhatsapp() {
  const r = await fetch(`${MEDUSA_BACKEND_URL}/store/customers/me/whatsapp/conversacion`, {
    headers: { "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string, ...(await getAuthHeaders()) },
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) return { error: String(d?.message || `Error ${r.status}`), verificado: false, mensajes: [] }
  return d as { verificado: boolean; numero?: string; mensajes: { de: "tu" | "hetna"; texto: string; fecha: string; audio: boolean; persona: boolean }[] }
}
