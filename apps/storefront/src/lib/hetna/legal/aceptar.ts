import "server-only"

import { getAuthHeaders, getCartId } from "@/lib/data/cookies"
import { cabeceraIpCliente } from "@/lib/seguridad/ip-firmada"

const API = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"

export const llamarContrato = async (ruta: string, init: RequestInit = {}) =>
  fetch(`${API}/store/hetna-contrato${ruta}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string,
      ...(await getAuthHeaders()),
      ...(await cabeceraIpCliente()),
    },
    cache: "no-store",
  })

/** Guarda que la persona aceptó los Términos y condiciones vigentes. Nunca truena:
 *  sin evidencia, el registro o la compra siguen igual. */
export async function aceptarContratoCliente({ origen }: { origen: "registro" | "compra" }): Promise<boolean> {
  try {
    const carrito = origen === "compra" ? await getCartId() : undefined
    if (origen === "compra" && !carrito) return false
    const r = await llamarContrato("", { method: "POST", body: JSON.stringify({ origen, carrito }) })
    if (!r.ok) console.warn(`[contrato] ${origen}: HTTP ${r.status}`)
    return r.ok
  } catch (e) {
    console.warn(`[contrato] ${origen}: ${(e as Error).message}`)
    return false
  }
}

/** Pasa la descarga del API tal cual (PDF o texto). */
export async function descargarContrato(qs: URLSearchParams, cache: string): Promise<Response> {
  const r = await llamarContrato(`/documento?${qs}`).catch(() => null)
  if (!r || !r.ok) return new Response(r?.status === 401 ? "Inicia sesión." : "No encontramos ese contrato.", { status: r?.status === 401 ? 401 : 404 })
  return new Response(await r.arrayBuffer(), {
    headers: {
      "Content-Type": r.headers.get("content-type") || "application/pdf",
      "Content-Disposition": r.headers.get("content-disposition") || 'attachment; filename="contrato-hetna.pdf"',
      "Cache-Control": cache,
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex",
    },
  })
}
