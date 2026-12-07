// Detecta cuando la página abierta quedó con la versión anterior del sitio.
//
// Tras cada despliegue, una pestaña que ya estaba abierta sigue llamando a las
// acciones del servidor (Server Actions) con los identificadores de la versión
// vieja. El servidor ya no las conoce y responde 404 con
// "Server Action "…" was not found on the server". En la ronda 4 de pruebas
// eso le pasó a 9 de 20 personas: error técnico en inglés al agregar al
// carrito, "Cobrando…" para siempre, código postal que no llenaba la ciudad.
// La solución es recargar la página una vez: los formularios se restauran solos.

const PATRONES = [
  /server action .* was not found/i,
  /failed-to-find-server-action/i,
  /unrecognizedactionerror/i,
  /failed to find server action/i,
]

function textoDe(err: unknown): string {
  if (!err) return ""
  if (typeof err === "string") return err
  if (typeof err === "object") {
    const e = err as { name?: unknown; message?: unknown; digest?: unknown }
    return [e.name, e.message, e.digest].filter((x) => typeof x === "string").join(" ")
  }
  return String(err)
}

/** ¿El error viene de una página vieja tras un despliegue? */
export function esAccionVieja(err: unknown): boolean {
  const t = textoDe(err)
  return t !== "" && PATRONES.some((p) => p.test(t))
}

export const CLAVE_RECARGA = "hetna:recarga-version"
/** Ventana en la que no volvemos a recargar solos (evita bucles). */
export const VENTANA_RECARGA_MS = 60_000

/**
 * ¿Toca recargar? Sí, salvo que ya hayamos recargado por lo mismo hace menos
 * de un minuto (entonces el error es otro y recargar no lo arregla).
 */
export function debeRecargar(ultimaRecarga: number | null, ahora: number): boolean {
  if (ultimaRecarga === null || !Number.isFinite(ultimaRecarga)) return true
  return ahora - ultimaRecarga > VENTANA_RECARGA_MS
}

const INGLES = /\b(the|does|not|is|was|were|have|has|required|cannot|invalid|unable|missing|error|failed|found|undefined|null|fetch|status|code|server|request)\b/i
const INVENTARIO = /inventory|stock|insufficient|not enough/i

/** Mensaje en español para mostrar en lugar del texto técnico. */
export function mensajeAmable(err: unknown, porDefecto = "No se pudo completar. Inténtalo de nuevo."): string {
  if (esAccionVieja(err)) return "Actualizamos el sitio. Recargando…"
  const t =
    typeof err === "string"
      ? err
      : err && typeof err === "object" && typeof (err as { message?: unknown }).message === "string"
        ? (err as { message: string }).message
        : ""
  if (t && INVENTARIO.test(t)) return "Ya no hay piezas suficientes de esta oferta."
  // Nada en inglés ni técnico frente al cliente.
  if (!t || INGLES.test(t) || /https?:\/\//.test(t)) return porDefecto
  return t
}
