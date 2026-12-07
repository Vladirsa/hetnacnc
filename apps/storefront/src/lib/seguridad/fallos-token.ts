// Límite de intentos fallidos de token por IP, para las ligas que reciben
// webhooks con un token (/r/wa, /r/tg). Un token correcto nunca se bloquea por
// sí solo: sólo cuenta los fallos. Tras TOPE fallos en VENTANA, esa IP recibe
// 429 hasta que pase la ventana. Vive en memoria (un proceso de la tienda).
export const VENTANA_MS = 15 * 60_000
export const TOPE_FALLOS = 20
const MAX_IPS = 5_000

const fallos = new Map<string, { n: number; desde: number }>()

function vigente(ip: string, ahora: number) {
  const f = fallos.get(ip)
  if (!f) return null
  if (ahora - f.desde > VENTANA_MS) {
    fallos.delete(ip)
    return null
  }
  return f
}

/** ¿Esta IP ya agotó sus intentos? (sin IP no se bloquea) */
export function ipBloqueada(ip: string, ahora = Date.now()): boolean {
  if (!ip) return false
  return (vigente(ip, ahora)?.n ?? 0) >= TOPE_FALLOS
}

export function anotarFallo(ip: string, ahora = Date.now()): void {
  if (!ip) return
  const f = vigente(ip, ahora)
  if (f) {
    f.n++
    return
  }
  if (fallos.size >= MAX_IPS) {
    for (const [k, v] of fallos) if (ahora - v.desde > VENTANA_MS) fallos.delete(k)
    if (fallos.size >= MAX_IPS) fallos.delete(fallos.keys().next().value as string)
  }
  fallos.set(ip, { n: 1, desde: ahora })
}

export function reiniciarFallos() {
  fallos.clear()
}

// ── Token propio del webhook de WhatsApp ────────────────────────────────────
export const LARGO_MINIMO = 32
const limpio = (v: string | undefined) => String(v || "").trim().replace(/^["']|["']$/g, "")

/**
 * Token que debe venir en la liga /r/wa/<token>.
 * WA_WEBHOOK_TOKEN (de al menos 32 caracteres) manda; mientras no exista se
 * sigue aceptando N8N_REDES_TOKEN para no cortar el bot. Uno corto se ignora.
 */
export function tokenLigaWhatsapp(env: Record<string, string | undefined> = process.env): { token: string; propio: boolean } {
  const propio = limpio(env.WA_WEBHOOK_TOKEN)
  if (propio.length >= LARGO_MINIMO) return { token: propio, propio: true }
  return { token: limpio(env.N8N_REDES_TOKEN), propio: false }
}
