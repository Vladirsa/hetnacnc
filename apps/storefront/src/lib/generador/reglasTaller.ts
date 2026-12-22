// Reglas del taller: las pocas medidas de fabricación que cada taller ajusta a su manera de
// trabajar y a sus herrajes. El motor las lee de aquí en vez de traerlas escritas.
//
// Se usan sólo mientras se arma un mueble: `conReglas(reglas, () => …)` las pone, arma y las
// regresa a como estaban (el armado es de corrido, no espera nada). Fuera de eso valen las de inicio.

export type ReglasTaller = {
  /** luz entre un frente (puerta o cajón) y la orilla del mueble; entre dos frentes va 1 mm más */
  holguraFrentes: number
  /** espacio por lado entre la caja del cajón y el costado, para la corredera */
  holguraCorredera: number
  /** del centro de la cazoleta de la bisagra a la orilla de la puerta */
  orillaCazoleta: number
  /** juego por lado de una repisa movible (sobre pines) */
  holguraRepisa: number
}

export const REGLAS_TALLER_INICIO: ReglasTaller = { holguraFrentes: 2, holguraCorredera: 12.7, orillaCazoleta: 21.5, holguraRepisa: 1 }

/** Entre qué valores se puede mover cada regla (mm) y de cuánto en cuánto: fuera de aquí el mueble deja de armar bien. */
export const LIMITES_REGLAS: Record<keyof ReglasTaller, { min: number; max: number; paso: number }> = {
  holguraFrentes: { min: 1, max: 4, paso: 0.5 },
  holguraCorredera: { min: 12, max: 13.5, paso: 0.1 },
  orillaCazoleta: { min: 20.5, max: 23.5, paso: 0.5 },
  holguraRepisa: { min: 0.5, max: 3, paso: 0.5 },
}

/** Las reglas completas y dentro de sus límites (lo que falte o venga mal toma el valor de inicio). */
export function reglasValidas(r?: Partial<ReglasTaller> | null): ReglasTaller {
  const out = { ...REGLAS_TALLER_INICIO }
  for (const k of Object.keys(LIMITES_REGLAS) as (keyof ReglasTaller)[]) {
    const v = Number(r?.[k])
    if (!Number.isFinite(v)) continue
    const l = LIMITES_REGLAS[k]
    out[k] = Math.round(Math.max(l.min, Math.min(l.max, v)) * 100) / 100
  }
  return out
}

/** ¿son las de inicio? (así un diseño sin cambios no carga reglas de más) */
export const reglasDeInicio = (r?: Partial<ReglasTaller> | null) => (Object.keys(LIMITES_REGLAS) as (keyof ReglasTaller)[]).every((k) => reglasValidas(r)[k] === REGLAS_TALLER_INICIO[k])

let actuales: ReglasTaller = REGLAS_TALLER_INICIO

/** Las reglas con las que se está armando ahora. */
export const reglasTaller = (): ReglasTaller => actuales

/** Arma con estas reglas y deja todo como estaba. */
export function conReglas<T>(r: Partial<ReglasTaller> | null | undefined, armar: () => T): T {
  const antes = actuales
  actuales = reglasValidas(r)
  try {
    return armar()
  } finally {
    actuales = antes
  }
}
