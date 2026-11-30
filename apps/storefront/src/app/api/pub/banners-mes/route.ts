// GET /api/pub/banners-mes -> { mes: "2026-12", banners: [BannerMes, BannerMes] }
// Los 2 banners del calendario del mes (lib/hetna/banners-mes.ts). Los usa el
// generador de diseños del backend (packages/api/src/lib/publicidad-banners.ts)
// para no tener el calendario en dos lugares.
import { NextResponse } from "next/server"

import { bannersDelMes } from "@/lib/hetna/banners-mes"

export const dynamic = "force-dynamic"

export async function GET() {
  const ahora = new Date(Date.now() - 6 * 3_600_000)
  const mes = `${ahora.getUTCFullYear()}-${String(ahora.getUTCMonth() + 1).padStart(2, "0")}`
  return NextResponse.json({ mes, banners: bannersDelMes() })
}
