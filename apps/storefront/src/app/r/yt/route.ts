// Puente para n8n (https://hetnacnc.com/r/yt): avisa cómo terminó la subida de un
// video completo a YouTube. Igual que /r/tg, el backend valida el token.
import { NextRequest, NextResponse } from "next/server"

import { anotarFallo, ipBloqueada } from "@/lib/seguridad/fallos-token"
import { ipDe } from "@/lib/seguridad/ip-cliente"

const MEDUSA_BACKEND_URL = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"

export async function POST(req: NextRequest) {
  const token = req.headers.get("x-hetna-token") || ""
  const ip = ipDe(req.headers)
  if (ipBloqueada(ip)) return NextResponse.json({ message: "Demasiados intentos." }, { status: 429 })
  if (!token) {
    anotarFallo(ip)
    return NextResponse.json({ message: "No autorizado." }, { status: 401 })
  }
  const cuerpo = await req.text()
  if (cuerpo.length > 10_000) return NextResponse.json({ message: "Demasiado largo." }, { status: 413 })
  try {
    const r = await fetch(`${MEDUSA_BACKEND_URL}/hooks/social-hub/youtube`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-hetna-token": token },
      body: cuerpo,
      signal: AbortSignal.timeout(50_000),
    })
    // El backend valida el token: un 401 cuenta como intento fallido de esta IP
    if (r.status === 401) anotarFallo(ip)
    return NextResponse.json(await r.json().catch(() => ({})), { status: r.status })
  } catch {
    return NextResponse.json({ ok: false, message: "El servidor de HETNA no respondió." }, { status: 502 })
  }
}
