// Cómo se juntan los precios del material de este navegador con los de la cuenta. Sin pantalla
// ni red (lo usa components/hetna/cam/muebles/usePreciosCuenta.ts).
//
// La nota guarda una copia de los precios como estaban en la cuenta la última vez. Lo que falta
// subir es la diferencia entre esa copia y lo que hay aquí: no importa qué pantalla lo cambió
// (Un mueble o el editor pieza por pieza, que guarda por su lado).

export type Precios = Record<string, string>
/** Sólo lo que cambió; null: se quitó. */
export type CambiosPrecios = Record<string, string | null>
export const LLAVE_NOTA_PRECIOS = "hetna_precios_cuenta_v1"
/** De qué cuenta son los precios de este navegador (null: de nadie todavía) y cómo estaban ahí. */
export type NotaPrecios = { cuenta: string | null; base: Precios }
/** Igual que MAX_PRECIOS en packages/api/src/lib/taller-muebles.ts. */
export const MAX_PRECIOS = 400

/** Lo que se puede guardar en la cuenta: texto corto por clave. Un número viejo se pasa a texto. */
export function preciosValidos(x: unknown): Precios {
  if (!x || typeof x !== "object" || Array.isArray(x)) return {}
  const ok = Object.entries(x)
    .map(([k, v]): [string, unknown] => [k, typeof v === "number" && Number.isFinite(v) ? String(v) : v])
    .filter((e): e is [string, string] => e[0].length > 0 && e[0].length <= 120 && e[0] !== "__proto__" && typeof e[1] === "string" && e[1].length <= 20)
  return Object.fromEntries(ok.slice(0, MAX_PRECIOS))
}

export function notaPreciosValida(x: unknown): NotaPrecios {
  const n = (x && typeof x === "object" ? x : {}) as Partial<NotaPrecios>
  return { cuenta: typeof n.cuenta === "string" && n.cuenta ? n.cuenta : null, base: preciosValidos(n.base) }
}

const tiene = (p: object, k: string) => Object.prototype.hasOwnProperty.call(p, k)

export function diferencia(antes: Precios, ahora: Precios): CambiosPrecios {
  const c: CambiosPrecios = {}
  for (const [k, v] of Object.entries(ahora)) if (!tiene(antes, k) || antes[k] !== v) c[k] = v
  for (const k of Object.keys(antes)) if (!tiene(ahora, k)) c[k] = null
  return c
}

export function aplicar(p: Precios, c: CambiosPrecios): Precios {
  const n = { ...p }
  for (const [k, v] of Object.entries(c)) {
    if (v === null) delete n[k]
    else n[k] = v
  }
  return n
}

/**
 * Los precios que valen al abrir con sesión:
 * - los de aquí son de esta cuenta: los de la cuenta, con lo que aquí quedó sin subir encima
 * - no son de nadie: los de la cuenta, más los que sólo estén aquí
 * - son de otra cuenta: sólo los de la cuenta, no se mezclan
 */
export function juntarPrecios(o: { nota: NotaPrecios; cuenta: string; aqui: Precios; alla: Precios }): Precios {
  if (o.nota.cuenta === o.cuenta) return aplicar(o.alla, diferencia(o.nota.base, o.aqui))
  if (o.nota.cuenta) return { ...o.alla }
  return { ...o.aqui, ...o.alla }
}
