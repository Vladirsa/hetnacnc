/** Evento con que la lista de talleres avisa al formulario qué taller eligió el cliente (ronda 13). */
export const EVENTO_ELEGIR_TALLER = "hetna:elegir-taller"

export type DetalleElegirTaller = { handle: string; nombre: string; atendido?: boolean }

/** Avisa al formulario; devuelve true si había un formulario que lo atendió. */
export function avisarTallerElegido(handle: string, nombre: string): boolean {
  if (typeof window === "undefined") return false
  const detail: DetalleElegirTaller = { handle, nombre }
  window.dispatchEvent(new CustomEvent(EVENTO_ELEGIR_TALLER, { detail }))
  if (!detail.atendido) return false
  const u = new URL(window.location.href)
  u.searchParams.set("taller", handle)
  window.history.replaceState(window.history.state, "", u.toString())
  return true
}
