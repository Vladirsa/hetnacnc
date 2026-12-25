export type Rango = { minimo: number; recomendado: number; maximo: number }

/** Suma de los precios de cada parte; null si falta alguno (una cifra a medias engaña). */
export function sumarPrecios(partes: (Rango | null)[]): Rango | null {
  if (!partes.length || partes.some((p) => !p)) return null
  return (partes as Rango[]).reduce((s, p) => ({ minimo: s.minimo + p.minimo, recomendado: s.recomendado + p.recomendado, maximo: s.maximo + p.maximo }), { minimo: 0, recomendado: 0, maximo: 0 })
}
