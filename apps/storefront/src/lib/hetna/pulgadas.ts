// Medidas en pulgadas → mm (ronda 5: Lupita escribió 1/4" en el diámetro de
// la fresa y la calculadora decía "Falta"). Acepta 1/4", 1/4 in, 0.25in,
// 1-1/2", 1 1/2 pulg. Devuelve null si el texto no es una medida en pulgadas.
const MM_POR_PULGADA = 25.4

export function pulgadasAMm(texto: unknown): number | null {
  const s = String(texto ?? "").trim().toLowerCase().replace(",", ".").replace(/[”″]/g, '"')
  const m = s.match(/^(?:(\d+)[\s-]+)?(\d+(?:\.\d+)?)(?:\s*\/\s*(\d+))?\s*(?:"|in|inch|pulg(?:adas?)?|plg)?$/)
  if (!m) return null
  const marcado = /("|in|inch|pulg|plg)$/.test(s)
  const fraccion = m[3] !== undefined
  if (!marcado && !fraccion) return null // un número solo se queda en mm
  const entero = m[1] ? Number(m[1]) : 0
  const valor = fraccion ? Number(m[2]) / Number(m[3]) : Number(m[2])
  if (!Number.isFinite(valor) || (fraccion && Number(m[3]) === 0)) return null
  return Math.round((entero + valor) * MM_POR_PULGADA * 100) / 100
}

/** Para un campo en mm: número tal cual, pulgadas convertidas, o null si no se entiende. */
export function medidaMm(texto: unknown): number | null {
  const s = String(texto ?? "").trim().replace(",", ".")
  if (s === "") return null
  if (/^\d+(\.\d+)?$/.test(s)) return Number(s)
  return pulgadasAMm(s)
}
