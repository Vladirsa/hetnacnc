import { NextResponse } from "next/server"
import { obtenerTipoCambio } from "@/lib/moneda/tipo-cambio"

export const revalidate = 43200

export async function GET() {
  const tc = await obtenerTipoCambio()
  if (!tc) return NextResponse.json({ error: "sin tipo de cambio" }, { status: 503 })
  return NextResponse.json(tc, { headers: { "Cache-Control": "public, s-maxage=43200, stale-while-revalidate=86400" } })
}
