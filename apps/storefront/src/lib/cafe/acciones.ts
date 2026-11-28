"use server"

// "Invítanos un café": pide al API la liga de Mercado Pago para el donativo
// (packages/api/src/api/store/hetna-donativo). Va por el servidor de la tienda
// porque la dirección del API no se expone al navegador; la IP del visitante
// viaja firmada para que el límite por IP del API funcione.
import { cabeceraIpCliente } from "@/lib/seguridad/ip-firmada"

const BACKEND = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"

export type RespuestaCafe = { ok: true; url: string } | { ok: false; mensaje: string }

const MONTOS = [20, 50, 100, 200]

export async function pedirLigaCafe(monto: number): Promise<RespuestaCafe> {
  if (!MONTOS.includes(monto)) return { ok: false, mensaje: "Elige uno de los montos." }
  try {
    const r = await fetch(`${BACKEND}/store/hetna-donativo`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string,
        ...(await cabeceraIpCliente()),
      },
      body: JSON.stringify({ monto }),
      cache: "no-store",
    })
    const d = (await r.json().catch(() => null)) as { url?: string; message?: string } | null
    if (!r.ok || !d?.url) return { ok: false, mensaje: d?.message || "No pudimos abrir Mercado Pago. Intenta de nuevo." }
    // Sólo ligas de Mercado Pago
    if (!/^https:\/\/([a-z0-9-]+\.)*mercadopago\.com(\.mx)?\//i.test(d.url)) return { ok: false, mensaje: "No pudimos abrir Mercado Pago. Intenta de nuevo." }
    return { ok: true, url: d.url }
  } catch {
    return { ok: false, mensaje: "No pudimos abrir Mercado Pago. Intenta de nuevo." }
  }
}
