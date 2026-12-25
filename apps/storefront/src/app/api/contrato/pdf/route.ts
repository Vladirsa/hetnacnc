// El contrato vigente en PDF (o el texto exacto de la huella) para leerlo antes de aceptarlo.
import { descargarContrato } from "@/lib/hetna/legal/aceptar"

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams
  const tipo = q.get("tipo")
  if (tipo !== "taller" && tipo !== "cliente") return new Response("No encontrado", { status: 404 })
  return descargarContrato(new URLSearchParams({ tipo, ...(q.get("formato") === "txt" ? { formato: "txt" } : {}) }), "public, max-age=600")
}
