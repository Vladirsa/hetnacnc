// Las llamadas de la tienda al Social Hub llevan el mismo token que usa con n8n.
import { timingSafeEqual } from "crypto"

export const LARGO_RECOMENDADO = 32
let avisado = false

export function tokenValido(req: any) {
  // Sin espacios ni comillas de sobra (en un .env es fácil que se cuelen)
  const limpio = (v: string) => String(v || "").trim().replace(/^["']|["']$/g, "")
  const esperado = limpio(process.env.N8N_REDES_TOKEN || "")
  if (esperado && esperado.length < LARGO_RECOMENDADO && !avisado) {
    avisado = true
    console.warn(`[token] N8N_REDES_TOKEN mide menos de ${LARGO_RECOMENDADO} caracteres: conviene cambiarlo por uno más largo (ver docs/manual-panel-administrador.md)`)
  }
  // Se comparan bytes, no caracteres: con acentos o emojis timingSafeEqual tronaba
  const dado = Buffer.from(limpio(String(req.headers?.["x-hetna-token"] || "")))
  const bueno = Buffer.from(esperado)
  if (!esperado || dado.length !== bueno.length) return false
  return timingSafeEqual(dado, bueno)
}
