import { NextRequest, NextResponse } from "next/server"

import { COOKIE_NO_CONTAR } from "@/lib/hetna/no-contar"
import { cabeceraIpCliente } from "@/lib/seguridad/ip-firmada"

// Puente del navegador al backend para el embudo del asistente de /cotizar
// (lib/cotizador/contar-paso.ts). Como /api/herramienta-uso: sin exponer la
// clave publicable y contestando 200 siempre.
const MEDUSA_BACKEND_URL = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"

export async function POST(req: NextRequest) {
  try {
    const b = await req.json().catch(() => null)
    const paso = b && typeof b.paso === "string" ? b.paso.slice(0, 20) : ""
    const origen = b && typeof b.origen === "string" ? b.origen.slice(0, 60) : ""
    if (paso && req.cookies.get(COOKIE_NO_CONTAR)?.value !== "1")
      await fetch(`${MEDUSA_BACKEND_URL}/store/asistente-paso`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string, ...(await cabeceraIpCliente()) },
        body: JSON.stringify({ paso, origen }),
        cache: "no-store",
      })
  } catch {
    // Se ignora a propósito.
  }
  return NextResponse.json({ ok: true })
}
