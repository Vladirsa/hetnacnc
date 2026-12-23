// @ts-nocheck
// El trabajo que un taller venía a cotizar (?cotizar=<folio o id>) cuando
// todavía no puede: falta entrar, elegir su tienda, aceptar los términos o
// verificar su tarjeta. Mercur, después de entrar, siempre manda a "Pedidos":
// sin esto el taller recién registrado terminaba en una lista vacía.
// También guarda lo que ya escribió en su propuesta, para no perderlo.
const LLAVE = "hetna_trabajo_pendiente"
const LLAVE_VISTO = "hetna_trabajo_llevado"
const BORRADOR = "hetna_borrador_propuesta:"
const VIGENCIA_MS = 3 * 86_400_000

const valido = (v) => /^[A-Za-z0-9_-]{3,60}$/.test(String(v || ""))

export function guardarTrabajo(id: string) {
  if (!valido(id)) return
  try {
    localStorage.setItem(LLAVE, JSON.stringify({ id, en: Date.now() }))
  } catch {}
}

export function leerTrabajo(): string | null {
  try {
    const d = JSON.parse(localStorage.getItem(LLAVE) || "null")
    return d && valido(d.id) && Date.now() - Number(d.en) < VIGENCIA_MS ? d.id : null
  } catch {
    return null
  }
}

export function olvidarTrabajo() {
  try {
    localStorage.removeItem(LLAVE)
  } catch {}
}

/** Al cargar el panel: si la dirección trae ?cotizar=, se guarda antes de que la entrada la borre. */
export function capturarTrabajo(href = window.location.href) {
  try {
    const u = new URL(href)
    const id = u.searchParams.get("cotizar")
    if (!id || !/\/solicitudes\/?$/.test(u.pathname)) return
    guardarTrabajo(id)
    sessionStorage.removeItem(LLAVE_VISTO)
  } catch {}
}

/** El trabajo al que hay que llevar al taller al entrar; una sola vez por visita. */
export function trabajoPorAbrir(): string | null {
  try {
    if (sessionStorage.getItem(LLAVE_VISTO)) return null
    return leerTrabajo()
  } catch {
    return null
  }
}

/** Ya se le mostró en esta visita: "Pedidos" vuelve a ser "Pedidos". */
export function marcarLlevado() {
  try {
    sessionStorage.setItem(LLAVE_VISTO, "1")
  } catch {}
}

export function guardarBorrador(solicitud: string, datos: Record<string, unknown>) {
  try {
    localStorage.setItem(BORRADOR + solicitud, JSON.stringify({ datos, en: Date.now() }))
  } catch {}
}

export function leerBorrador(solicitud: string): Record<string, unknown> | null {
  try {
    const d = JSON.parse(localStorage.getItem(BORRADOR + solicitud) || "null")
    return d?.datos && typeof d.datos === "object" && Date.now() - Number(d.en) < VIGENCIA_MS ? d.datos : null
  } catch {
    return null
  }
}

export function borrarBorrador(solicitud: string) {
  try {
    localStorage.removeItem(BORRADOR + solicitud)
  } catch {}
}
