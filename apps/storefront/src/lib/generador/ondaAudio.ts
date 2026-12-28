// La onda de un audio para grabarla o calarla (disenos2d › onda-voz). El navegador decodifica el
// archivo y aquí se mide: el audio no sale del equipo de la persona. Pura (sin DOM).

/** Cuántos picos se guardan de cada audio. */
export const PICOS_ONDA = 160
/** Lo más que se lee de un audio, en segundos. */
export const SEGUNDOS_ONDA = 90

/** El volumen de un audio en `n` tramos iguales, de 0 a 1, sin el silencio del principio ni el del final. */
export function picosDeAudio(canales: Float32Array[], n = PICOS_ONDA): number[] {
  const largo = Math.min(...canales.map((c) => c.length))
  if (!canales.length || !(largo > 0)) return []
  const fino = Math.min(largo, n * 40), paso = largo / fino, vol = new Float64Array(fino)
  for (let i = 0; i < fino; i++) {
    const a = Math.floor(i * paso), b = Math.max(a + 1, Math.floor((i + 1) * paso))
    let s = 0
    for (const c of canales) for (let k = a; k < b; k++) s += c[k] * c[k]
    vol[i] = Math.sqrt(s / ((b - a) * canales.length))
  }
  const tope = vol.reduce((m, x) => Math.max(m, x), 0)
  if (!(tope > 1e-5)) return []
  let i0 = 0, i1 = fino - 1
  while (i0 < i1 && vol[i0] < tope * 0.03) i0++
  while (i1 > i0 && vol[i1] < tope * 0.03) i1--
  const util = i1 - i0 + 1, picos = Array.from({ length: n }, (_, i) => {
    const a = i0 + Math.floor((i * util) / n), b = Math.max(a + 1, i0 + Math.floor(((i + 1) * util) / n))
    let m = 0
    for (let k = a; k < b && k <= i1; k++) m = Math.max(m, vol[k])
    return m
  })
  const mayor = Math.max(...picos)
  // la raíz levanta lo que se dijo bajito, para que también se vea
  return picos.map((x) => Math.sqrt(x / mayor))
}

/** Los picos como texto de dos cifras por pico, para guardarlos entre los valores de la ficha. */
export const codificarPicos = (p: number[]): string => p.map((x) => String(Math.round(Math.max(0, Math.min(1, x || 0)) * 99)).padStart(2, "0")).join("")
export const leerPicos = (s: string): number[] => (s.match(/\d\d/g) || []).slice(0, PICOS_ONDA).map((x) => Number(x) / 99)

/** Una onda de muestra, con forma de frase de tres palabras, para ver el diseño antes de subir el audio. */
export function ondaDeMuestra(n = PICOS_ONDA): number[] {
  const silabas: [number, number, number][] = [[0.1, 0.07, 0.75], [0.24, 0.06, 0.55], [0.44, 0.08, 1], [0.6, 0.05, 0.6], [0.78, 0.07, 0.85], [0.91, 0.04, 0.45]]
  return Array.from({ length: n }, (_, i) => {
    const t = (i + 0.5) / n, base = silabas.reduce((m, [c, w, a]) => Math.max(m, a * Math.exp(-(((t - c) / w) ** 2))), 0)
    // un temblor fijo (sin azar), para que no se vea como campanas lisas
    return Math.max(0.04, Math.min(1, base * (0.72 + 0.28 * Math.abs(Math.sin(i * 12.9898) * Math.cos(i * 4.1414)))))
  })
}

/** Lleva los picos a `n` barras: cada barra toma lo más alto de su tramo. */
export function aBarras(picos: number[], n: number): number[] {
  if (!picos.length) return []
  return Array.from({ length: n }, (_, i) => {
    const a = Math.floor((i * picos.length) / n), b = Math.max(a + 1, Math.floor(((i + 1) * picos.length) / n))
    return Math.max(...picos.slice(a, b))
  })
}
