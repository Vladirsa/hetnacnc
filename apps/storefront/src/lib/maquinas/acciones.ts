"use server"

// "Cotizar con este vendedor" (POST /store/maquinas/cotizar).
const BACKEND = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"

export async function cotizarMaquina(d: { offer_id: string; nombre: string; email: string; telefono?: string; ciudad?: string; mensaje?: string }) {
  try {
    const r = await fetch(`${BACKEND}/store/maquinas/cotizar`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string },
      body: JSON.stringify(d),
      cache: "no-store",
    })
    const j = await r.json().catch(() => ({}))
    if (!r.ok) return { ok: false as const, error: String(j?.message || "No se pudo mandar. Intenta de nuevo.") }
    return { ok: true as const, vendedor: String(j?.vendedor || "") }
  } catch {
    return { ok: false as const, error: "No se pudo mandar. Revisa tu conexión." }
  }
}

export async function preguntarMaquina(d: { product_id: string; nombre: string; email: string; pregunta: string }) {
  try {
    const r = await fetch(`${BACKEND}/store/maquinas/preguntar`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string },
      body: JSON.stringify(d),
      cache: "no-store",
    })
    const j = await r.json().catch(() => ({}))
    if (!r.ok) return { ok: false as const, error: String(j?.message || "No se pudo mandar. Intenta de nuevo.") }
    return { ok: true as const }
  } catch {
    return { ok: false as const, error: "No se pudo mandar. Revisa tu conexión." }
  }
}
