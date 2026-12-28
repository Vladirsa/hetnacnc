// Ajustes de precio del dueño (Panel de HETNA > Precios de la calculadora), para
// las páginas de planos. Sólo servidor.
import type { ConfigPrecios } from "@/lib/cotizador/estimador"

export async function configPrecios(): Promise<ConfigPrecios | null> {
  try {
    const r = await fetch(`${process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"}/store/hetna-precios`, {
      headers: { "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY || "" },
      next: { revalidate: 300 },
    })
    return r.ok ? ((await r.json()).cfg as ConfigPrecios) || null : null
  } catch {
    return null
  }
}
