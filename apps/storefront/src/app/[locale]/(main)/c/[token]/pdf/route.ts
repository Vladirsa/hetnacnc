// /<locale>/c/<token>/pdf -> abre el PDF de la cotización (15 dic 2026).
// El Cotizador pone esta liga en el mensaje de WhatsApp: por wa.me no se puede
// adjuntar un archivo, así que el cliente toca la liga y le baja el PDF. La liga
// firmada del PDF caduca, por eso se pide una nueva cada vez que se abre.
// Si la cotización aún no tiene PDF, manda a la página de la cotización.
import { NextResponse } from "next/server"

import { leerCotizacionPublica } from "@/lib/cotizador/liga"
import { baseSitio } from "@/lib/hetna/schema"

export const dynamic = "force-dynamic"

export async function GET(_req: Request, { params }: { params: Promise<{ locale: string; token: string }> }) {
  const { locale, token } = await params
  const limpio = /^[A-Za-z0-9_-]{8,64}$/.test(token) ? token : ""
  const c = limpio ? await leerCotizacionPublica(limpio).catch(() => null) : null
  const destino = c?.pdf && /^https:\/\//.test(c.pdf) ? c.pdf : new URL(`/${locale}/c/${limpio}`, baseSitio()).toString()
  return NextResponse.redirect(destino, { status: 303, headers: { "Cache-Control": "no-store" } })
}
