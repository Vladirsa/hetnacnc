// Cómo se juntan las reglas del taller de este navegador con las de la cuenta. Sin pantalla ni
// red: decide qué vale y qué falta subir (lo usa components/hetna/cam/muebles/useTallerCuenta.ts).
//
// El navegador siempre guarda su copia (sirve sin internet y sin cuenta) y una nota de a qué
// cuenta pertenece y si quedó algo sin subir.

export type RetazoCuenta = { id: string; material: string; largo: number; ancho: number; origen: string; fecha: string; vetaLargo?: boolean }
export type CambiosTaller = { reglas?: Record<string, number>; agregar?: RetazoCuenta[]; quitar?: string[]; precios?: Record<string, string | null>; /** tableros propios («Mis materiales»): null quita */ materiales?: Record<string, unknown | null>; /** seña de la cuenta que se espera: si ya entró otra, no se guarda */ cuenta?: string }
export type RespuestaTaller = { ok: true; cuenta: string; reglas: Record<string, number> | null; retazos: unknown[]; /** falta si el servidor todavía es de una versión anterior */ precios?: unknown; /** lo mismo: los tableros propios */ materiales?: unknown } | { ok: false; sinCuenta?: boolean }

export const LLAVE_NOTA = "hetna_taller_cuenta_v1"
/** De quién es lo guardado en este navegador (null: de nadie todavía) y si las reglas cambiaron sin poder subirse. */
export type Nota = { cuenta: string | null; reglasSinSubir?: boolean }

export function notaValida(x: unknown): Nota {
  const n = (x && typeof x === "object" ? x : {}) as Partial<Nota>
  return { cuenta: typeof n.cuenta === "string" && n.cuenta ? n.cuenta : null, ...(n.reglasSinSubir === true ? { reglasSinSubir: true } : {}) }
}

/**
 * Qué reglas valen al abrir con sesión:
 * - "subir":   las de este navegador (la cuenta no tenía, o aquí se cambiaron y no alcanzaron a subir)
 * - "bajar":   las de la cuenta
 * - "fabrica": lo de aquí era de otra cuenta y ésta no tiene nada: no se le heredan
 * - "nada":    ni aquí ni allá se ha cambiado algo
 */
export function decidirReglas(o: { nota: Nota; cuenta: string; hayEnCuenta: boolean; cambiadasAqui: boolean }): "subir" | "bajar" | "fabrica" | "nada" {
  const mia = o.nota.cuenta === o.cuenta
  if (mia && o.nota.reglasSinSubir) return "subir"
  if (o.hayEnCuenta) return "bajar"
  if (!o.cambiadasAqui) return "nada"
  return o.nota.cuenta && !mia ? "fabrica" : "subir"
}
