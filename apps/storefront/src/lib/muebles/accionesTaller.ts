"use server"

// Reglas del taller, retazos, precios del material y tableros propios guardados en la cuenta del cliente.
// Ver packages/api/src/api/store/muebles/taller/route.ts.
import { getAuthHeaders } from "@/lib/data/cookies"

import type { CambiosTaller, RespuestaTaller } from "./tallerCuenta"

const MEDUSA_BACKEND_URL = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"

async function pedir(cambios?: CambiosTaller): Promise<RespuestaTaller> {
  const auth = (await getAuthHeaders()) as { authorization?: string }
  if (!auth.authorization) return { ok: false, sinCuenta: true }
  try {
    const res = await fetch(`${MEDUSA_BACKEND_URL}/store/muebles/taller`, {
      method: cambios ? "POST" : "GET",
      headers: { "Content-Type": "application/json", "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string, ...(auth as Record<string, string>) },
      ...(cambios ? { body: JSON.stringify(cambios) } : {}),
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    })
    if (res.status === 401) return { ok: false, sinCuenta: true }
    const d = (await res.json().catch(() => null)) as { ok?: boolean; cuenta?: string; reglas?: Record<string, number> | null; retazos?: unknown[]; precios?: unknown; materiales?: unknown } | null
    if (!res.ok || !d?.ok || typeof d.cuenta !== "string") return { ok: false }
    return { ok: true, cuenta: d.cuenta, reglas: d.reglas ?? null, retazos: Array.isArray(d.retazos) ? d.retazos : [], ...(d.precios && typeof d.precios === "object" ? { precios: d.precios } : {}), ...(d.materiales && typeof d.materiales === "object" ? { materiales: d.materiales } : {}) }
  } catch {
    return { ok: false }
  }
}

export async function leerTallerDeCuenta() {
  return pedir()
}
export async function guardarTallerEnCuenta(cambios: CambiosTaller) {
  return pedir(cambios)
}
