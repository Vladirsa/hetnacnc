// Copia en memoria del servidor con vigencia, para datos caros que cambian
// poco (inicio, 1 dic 2026). La caché de fetch de Next no guarda respuestas de
// más de 2 MB, y el inicio pide 200 productos con sus categorías, todas las
// ofertas y las calificaciones: sin esta copia se pedían en cada visita.
//
// - Más nueva que `fresco`: se usa tal cual.
// - Entre `fresco` y `maximo`: se usa y se renueva por detrás (el visitante no espera).
// - Más vieja que `maximo`, o sin copia: se espera la consulta.
// - Con `respaldo`: si la copia pasó de `maximo` pero no de `respaldo`, se espera la
//   consulta a lo más PACIENCIA_MS; si no llega, falla o viene vacía, se usa la copia
//   (el API atorado no deja al visitante sin página, 28 dic 2026).
// - Con `disco` (memo-disco.ts): recién arrancada, la tienda empieza con la última
//   copia guardada en vez de hacer esperar a la primera visita.
// Si la consulta falla o no pasa `guardarSi`, se queda la copia anterior.
// Una sola consulta en curso por llave, aunque lleguen muchas visitas a la vez.
import type { Disco } from "./memo-disco"

const PACIENCIA_MS = 1_500
type Entrada<T> = { valor?: T; at: number; enCurso?: Promise<T> }

export function memoConVigencia<T>(
  fn: (llave: string) => Promise<T>,
  {
    fresco = 60_000,
    maximo = 10 * 60_000,
    respaldo = 0,
    guardarSi = () => true,
    disco,
  }: { fresco?: number; maximo?: number; respaldo?: number; guardarSi?: (v: T) => boolean; disco?: Disco<T> } = {},
  ahora: () => number = Date.now
) {
  const tabla = new Map<string, Entrada<T>>()
  // Una sola lectura del disco por llave, la primera vez que se pide
  const delDisco = new Map<string, Promise<void>>()
  const cargar = (d: Disco<T>, llave: string) => {
    let p = delDisco.get(llave)
    if (!p) {
      p = d.leer(llave).then((c) => {
        if (c && tabla.get(llave)?.valor === undefined && c.at <= ahora() && guardarSi(c.valor)) tabla.set(llave, { ...tabla.get(llave), ...c })
      })
      delDisco.set(llave, p)
    }
    return p
  }

  const consultar = (llave: string): Promise<T> => {
    const e = tabla.get(llave) || { at: 0 }
    if (e.enCurso) return e.enCurso
    const p = fn(llave)
      .then((v) => {
        if (guardarSi(v)) {
          const c = { valor: v, at: ahora() }
          tabla.set(llave, c)
          void disco?.guardar(llave, c)
        }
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
    if (disco) await cargar(disco, llave)
    const e = tabla.get(llave)
    if (e?.valor !== undefined) {
      const edad = ahora() - e.at
      if (edad < fresco) return e.valor
      if (edad < maximo) {
        consultar(llave).catch(() => {})
        return e.valor
      }
      if (edad < respaldo) {
        const copia = e.valor
        let t: ReturnType<typeof setTimeout> | undefined
        const espera = new Promise<T>((ok) => {
          t = setTimeout(() => ok(copia), PACIENCIA_MS)
        })
        const nueva = consultar(llave).then((v) => (guardarSi(v) ? v : copia), () => copia)
        return Promise.race([nueva, espera]).finally(() => clearTimeout(t))
      }
    }
    return consultar(llave)
  }
}
