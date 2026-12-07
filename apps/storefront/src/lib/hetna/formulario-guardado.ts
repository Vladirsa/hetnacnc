// Lo que el cliente escribe en un formulario se guarda en sessionStorage para
// que no se pierda al ir a otra página y volver con «Atrás» (ronda 3 con 20
// celulares, dic 2026: se borraba la solicitud de /cotizar, la calculadora del
// router y el registro de taller). Nunca se guardan archivos, contraseñas ni
// datos de pago, y lo guardado caduca a las 2 horas.

export type Guardado = Record<string, string | boolean | string[]>

const PREFIJO = "hetna_form:"
const CADUCA_MS = 2 * 60 * 60 * 1000

// Nombres de campo que jamás se guardan
const SENSIBLE = /pass|contrase|tarjeta|card|cvv|cvc|clabe|banc|token|secret|nip|pin$|sitio_web/i

export const campoSeguro = (nombre: string) => Boolean(nombre) && !SENSIBLE.test(nombre)

/** Se queda sólo con texto, booleanos y listas de texto de campos no sensibles. */
export function filtrarSeguro(datos: Record<string, unknown>): Guardado {
  const fuera: Guardado = {}
  for (const [k, v] of Object.entries(datos || {})) {
    if (!campoSeguro(k)) continue
    if (typeof v === "string") fuera[k] = v.slice(0, 5000)
    else if (typeof v === "boolean") fuera[k] = v
    else if (typeof v === "number" && Number.isFinite(v)) fuera[k] = String(v)
    else if (Array.isArray(v) && v.every((x) => typeof x === "string")) fuera[k] = (v as string[]).slice(0, 50)
  }
  return fuera
}

const almacen = (): Storage | null => {
  try {
    return typeof window !== "undefined" ? window.sessionStorage : null
  } catch {
    return null
  }
}

export function leerGuardado(clave: string, ahora = Date.now()): Guardado | null {
  const s = almacen()
  if (!s) return null
  try {
    const crudo = s.getItem(PREFIJO + clave)
    if (!crudo) return null
    const { t, d } = JSON.parse(crudo) as { t: number; d: Record<string, unknown> }
    if (!(typeof t === "number" && ahora - t < CADUCA_MS)) {
      s.removeItem(PREFIJO + clave)
      return null
    }
    return filtrarSeguro(d)
  } catch {
    return null
  }
}

export function guardar(clave: string, datos: Record<string, unknown>, ahora = Date.now()) {
  const s = almacen()
  if (!s) return
  try {
    const d = filtrarSeguro(datos)
    // Un formulario vacío no se guarda (y borra lo anterior)
    const conAlgo = Object.values(d).some((v) => (Array.isArray(v) ? v.length > 0 : v !== "" && v !== false))
    if (!conAlgo) s.removeItem(PREFIJO + clave)
    else s.setItem(PREFIJO + clave, JSON.stringify({ t: ahora, d }))
  } catch {
    // Sin espacio o en modo privado: no pasa nada, sólo no se guarda
  }
}

export function borrarGuardado(clave: string) {
  try {
    almacen()?.removeItem(PREFIJO + clave)
  } catch {
    // nada
  }
}

/** Una clave corta y estable a partir de varios textos (p. ej. lo que trae la URL). */
export function claveDe(...partes: (string | number | undefined | null)[]) {
  const texto = partes.map((p) => String(p ?? "")).join("|")
  let h = 0
  for (let i = 0; i < texto.length; i++) h = (Math.imul(31, h) + texto.charCodeAt(i)) | 0
  return (h >>> 0).toString(36)
}

type Campo = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement

const guardable = (el: Element, excluir: string[]): el is Campo => {
  if (!(el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement)) return false
  const nombre = el.name
  if (!campoSeguro(nombre) || excluir.includes(nombre) || nombre.startsWith("_")) return false
  if (el instanceof HTMLInputElement && ["file", "password", "hidden", "submit", "button", "image", "reset"].includes(el.type)) return false
  return !el.disabled
}

/** Lo escrito en un formulario sin control de React (inputs con defaultValue). */
export function leerFormulario(form: HTMLFormElement, excluir: string[] = []): Guardado {
  const d: Guardado = {}
  const listas: Record<string, string[]> = {}
  for (const el of Array.from(form.elements)) {
    if (!guardable(el, excluir)) continue
    if (el instanceof HTMLInputElement && el.type === "checkbox") {
      // Varias casillas con el mismo nombre (p. ej. acabados) forman una lista
      const mismas = form.querySelectorAll(`input[type="checkbox"][name="${CSS.escape(el.name)}"]`)
      if (mismas.length > 1) {
        listas[el.name] = listas[el.name] || []
        if (el.checked) listas[el.name].push(el.value)
      } else d[el.name] = el.checked
    } else if (el instanceof HTMLInputElement && el.type === "radio") {
      if (el.checked) d[el.name] = el.value
    } else d[el.name] = el.value
  }
  return { ...d, ...listas }
}

/** Vuelve a poner lo guardado; avisa con eventos para quien escucha "input". */
export function ponerFormulario(form: HTMLFormElement, datos: Guardado, excluir: string[] = []) {
  for (const el of Array.from(form.elements)) {
    if (!guardable(el, excluir) || !(el.name in datos)) continue
    const v = datos[el.name]
    if (el instanceof HTMLInputElement && el.type === "checkbox") {
      el.checked = Array.isArray(v) ? v.includes(el.value) : v === true
    } else if (el instanceof HTMLInputElement && el.type === "radio") {
      el.checked = el.value === v
    } else if (typeof v === "string") {
      // En un select sólo si la opción existe
      if (el instanceof HTMLSelectElement && !Array.from(el.options).some((o) => o.value === v)) continue
      el.value = v
    }
  }
}

// El estado viaja como JSON en una sola llave de texto. Antes se guardaba campo
// por campo con filtrarSeguro, que convierte números a texto y tira objetos: al
// restaurar, el chequeo de tipo descartaba materialIdx, cantidad y las medidas
// (ronda 5 con 20 celulares: al volver sólo quedaban "Sencillo" y la ciudad).
const LLAVE_JSON = "__estado"

export function empacarEstado(estado: Record<string, unknown>, y?: number): Record<string, unknown> {
  const limpio: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(estado)) if (campoSeguro(k)) limpio[k] = v
  return { [LLAVE_JSON]: JSON.stringify({ e: limpio, y: y ?? null }) }
}

/** Mezcla lo guardado sobre el estado actual: sólo llaves conocidas y del mismo tipo. */
export function desempacarEstado<T extends Record<string, unknown>>(g: Guardado | null, estado: T): { estado: T | null; y: number | null } {
  const crudo = g?.[LLAVE_JSON]
  if (typeof crudo !== "string") return { estado: null, y: null }
  try {
    const { e, y } = JSON.parse(crudo) as { e: Record<string, unknown>; y: number | null }
    const nuevo = { ...estado }
    let cambia = false
    for (const k of Object.keys(estado)) {
      const v = e?.[k]
      const actual = estado[k]
      if (v === undefined || v === null) continue
      if (typeof v !== typeof actual) continue
      if (Array.isArray(actual) !== Array.isArray(v)) continue
      if (typeof v === "number" && !Number.isFinite(v)) continue
      ;(nuevo as Record<string, unknown>)[k] = v
      cambia = true
    }
    return { estado: cambia ? nuevo : null, y: typeof y === "number" ? y : null }
  } catch {
    return { estado: null, y: null }
  }
}

