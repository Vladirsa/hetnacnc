// Varias piezas al carrito, una tras otra (el servidor revisa cada una): la ficha con "Varios
// nombres" y los talleres de Impresión 3D. Una que falla no detiene a las demás; al final se dice
// cuáles entraron y cuáles no, para que ninguna se pierda sin aviso.

export type ResultadoSerie<T, R> = { bien: T[]; fallaron: T[]; error: string; ultimo: R | null }

export async function agregarEnSerie<T, R>(piezas: T[], agregarUna: (p: T) => Promise<R>): Promise<ResultadoSerie<T, R>> {
  const r: ResultadoSerie<T, R> = { bien: [], fallaron: [], error: "", ultimo: null }
  for (const p of piezas) {
    try {
      r.ultimo = await agregarUna(p)
      r.bien.push(p)
    } catch (e) {
      r.fallaron.push(p)
      r.error = e instanceof Error ? e.message : ""
    }
  }
  return r
}

/** El aviso al terminar (frases completas, para traducirlas con las reglas del diccionario). */
export function avisoDeSerie(nombres: string[], fallaron: string[], error = ""): { ok: boolean; titulo: string; detalle: string } {
  if (!fallaron.length) return { ok: true, titulo: `${nombres.length} piezas agregadas`, detalle: nombres.join(", ") }
  return {
    ok: false,
    titulo: `${nombres.length - fallaron.length} de ${nombres.length} agregados`,
    detalle: `No entraron: ${fallaron.join(", ")}.${error ? ` ${error}` : ""}`,
  }
}

/** Aviso de que no hay tantas piezas como nombres. */
export const avisoInventario = (quedan: number, pedidas: number) => `Quedan ${quedan}; pediste ${pedidas}.`
