// GET /api/auth/social -> { redes: [...] }: las redes con llaves en el servidor (para mostrar sus botones)
import { NextResponse } from "next/server"

const BACKEND = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"
const LLAVE = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string

export async function GET() {
  try {
    const r = await fetch(`${BACKEND}/store/hetna-social`, { headers: { "x-publishable-api-key": LLAVE }, next: { revalidate: 300 } })
    const d = r.ok ? ((await r.json()) as { redes?: string[] }) : { redes: [] }
    // Facebook no aprobó todavía los permisos de la app «HETNA CNC Login» (dic 2026):
    // a los clientes les sale error. El botón se esconde hasta poner
    // FACEBOOK_LOGIN_VISIBLE=si en el .env de la tienda (y reiniciar con --update-env).
    // Google va primero: crea la cuenta con un toque.
    const orden = ["google", "facebook", "linkedin"]
    const redes = (d.redes || [])
      .filter((red) => red !== "facebook" || process.env.FACEBOOK_LOGIN_VISIBLE === "si")
      .sort((x, y) => (orden.indexOf(x) + 1 || 99) - (orden.indexOf(y) + 1 || 99))
    return NextResponse.json({ redes }, { headers: { "Cache-Control": "public, max-age=300" } })
  } catch {
    return NextResponse.json({ redes: [] })
  }
}
