"use server"

// Dibujo a lápiz con IA para el grabado de fotos (API /store/grabado-ia, packages/api/src/lib/grabado-ia.ts).
// Gratis con tope de 3 al día por cuenta; la foto se manda a la IA y no se guarda.
import { getAuthHeaders } from "@/lib/data/cookies"

const API = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"
const cabeceras = async () => ({
  "Content-Type": "application/json",
  "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string,
  ...(await getAuthHeaders()),
})

export async function cupoDibujoIA(): Promise<{ quedan: number; limite: number; disponible: boolean } | null> {
  try {
    const r = await fetch(`${API}/store/grabado-ia`, { headers: await cabeceras(), cache: "no-store" })
    return r.ok ? await r.json() : null
  } catch {
    return null
  }
}

export async function pedirDibujoIA(imagen: string): Promise<{ ok: true; imagen: string; quedan: number } | { ok: false; mensaje: string }> {
  try {
    const r = await fetch(`${API}/store/grabado-ia`, { method: "POST", headers: await cabeceras(), body: JSON.stringify({ imagen }), cache: "no-store" })
    const d = await r.json().catch(() => ({}))
    if (r.status === 401) return { ok: false, mensaje: "Entra a tu cuenta para usar el dibujo con IA." }
    if (!r.ok || typeof d.imagen !== "string") return { ok: false, mensaje: d.message || "La IA no pudo dibujar tu foto. Prueba de nuevo." }
    return { ok: true, imagen: d.imagen, quedan: Number(d.quedan) || 0 }
  } catch {
    return { ok: false, mensaje: "La IA no pudo dibujar tu foto. Prueba de nuevo." }
  }
}
