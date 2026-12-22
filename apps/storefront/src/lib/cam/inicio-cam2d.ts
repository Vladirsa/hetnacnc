// Valores con los que cada quien empieza en el corte 2D (router, láser y plasma): la máquina que usó la última
// vez y sus interruptores. Se guardan en este navegador. El material y el espesor ya los recuerda el proyecto.
export type InicioCam2D = { maquinaId: string; rampa: boolean; arcos: boolean; ordenOptimo: boolean }
export const LLAVE_INICIO_CAM2D = "hetna_cam2d_inicio_v1"
export const INICIO_DE_FABRICA: InicioCam2D = { maquinaId: "", rampa: true, arcos: false, ordenOptimo: true }

export function inicioValido(x: unknown): InicioCam2D {
  const f = INICIO_DE_FABRICA
  if (!x || typeof x !== "object") return { ...f }
  const o = x as Record<string, unknown>
  const si = (k: "rampa" | "arcos" | "ordenOptimo") => (typeof o[k] === "boolean" ? (o[k] as boolean) : f[k])
  return { maquinaId: typeof o.maquinaId === "string" && /^[\w:.-]{1,80}$/.test(o.maquinaId) ? o.maquinaId : "", rampa: si("rampa"), arcos: si("arcos"), ordenOptimo: si("ordenOptimo") }
}

export function leerInicio(almacen: Pick<Storage, "getItem"> | null | undefined): InicioCam2D | null {
  try {
    const crudo = almacen?.getItem(LLAVE_INICIO_CAM2D)
    return crudo ? inicioValido(JSON.parse(crudo)) : null
  } catch {
    return null
  }
}

export function guardarInicio(almacen: Pick<Storage, "setItem"> | null | undefined, v: InicioCam2D) {
  try {
    almacen?.setItem(LLAVE_INICIO_CAM2D, JSON.stringify(v))
  } catch {
    // sin espacio o en modo privado: sólo no se recuerda
  }
}

/** La máquina con la que se abre: la recordada si todavía existe; si no, la primera de la cuenta; si no, la de fábrica. */
export function maquinaDeInicio(recordada: string | undefined, propias: { id: string }[], deFabrica: { id: string }[]): string {
  const todas = [...propias, ...deFabrica]
  if (recordada && todas.some((m) => m.id === recordada)) return recordada
  return propias[0]?.id ?? deFabrica[0]?.id ?? ""
}
