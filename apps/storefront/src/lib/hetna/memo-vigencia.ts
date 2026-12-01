// Copia en memoria del servidor con vigencia, para datos caros que cambian
// poco (inicio, 1 dic 2026). La caché de fetch de Next no guarda respuestas de
// más de 2 MB, y el inicio pide 200 productos con sus categorías, todas las
// ofertas y las calificaciones: sin esta copia se pedían en cada visita.
//
// - Más nueva que `fresco`: se usa tal cual.
// - Entre `fresco` y `maximo`: se usa y se renueva por detrás (el visitante no espera).
// - Más vieja que `maximo`, o sin copia: se espera la consulta.
// Si la consulta falla o no pasa `guardarSi`, se queda la copia anterior.
// Una sola consulta en curso por llave, aunque lleguen muchas visitas a la vez.
type Entrada<T> = { valor?: T; at: number; enCurso?: Promise<T> }

export function memoConVigencia<T>(
  fn: (llave: string) => Promise<T>,
  { fresco = 60_000, maximo = 10 * 60_000, guardarSi = () => true }: { fresco?: number; maximo?: number; guardarSi?: (v: T) => boolean } = {},
  ahora: () => number = Date.now
) {
  const tabla = new Map<string, Entrada<T>>()

  const consultar = (llave: string): Promise<T> => {
    const e = tabla.get(llave) || { at: 0 }
    if (e.enCurso) return e.enCurso
    const p = fn(llave)
      .then((v) => {
        if (guardarSi(v)) tabla.set(llave, { valor: v, at: ahora() })
        return v
      })
      .finally(() => {
        const x = tabla.get(llave)
        if (x?.enCurso === p) delete x.enCurso
      })
    e.enCurso = p
    tabla.set(llave, e)
    return p
  }

  return async (llave: string): Promise<T> => {
    const e = tabla.get(llave)
    if (e?.valor !== undefined) {
      const edad = ahora() - e.at
      if (edad < fresco) return e.valor
      if (edad < maximo) {
        consultar(llave).catch(() => {})
        return e.valor
      }
    }
    return consultar(llave)
  }
}
