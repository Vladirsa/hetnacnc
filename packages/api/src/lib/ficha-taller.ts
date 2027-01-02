// Fase 20: ficha del taller junto a cada propuesta que ve el cliente.

/** Las primeras 4 fotos de la galería pública del taller (sólo ligas http/https). Pura. */
export function galeriaTaller(galeria: unknown): string[] {
  if (!Array.isArray(galeria)) return []
  return galeria
    .map((u) => String(u || "").trim())
    .filter((u) => /^https?:\/\/[^\s"'<>]+$/.test(u))
    .slice(0, 4)
}
