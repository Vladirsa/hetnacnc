// Constancia (PDF) o texto exacto de un contrato que aceptó el cliente con sesión.
import { descargarContrato } from "@/lib/hetna/legal/aceptar"

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams
  const folio = q.get("folio") || ""
  if (!/^CC-\d{6,12}$/.test(folio)) return new Response("No encontrado", { status: 404 })
  return descargarContrato(new URLSearchParams({ folio, ...(q.get("formato") === "txt" ? { formato: "txt" } : {}) }), "private, no-store")
}
