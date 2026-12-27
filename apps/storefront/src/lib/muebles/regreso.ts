// Que entrar a la cuenta o comprar créditos no saque a nadie de su diseño.
//
// Quien llega al PDF o a «Descargar archivos» sin sesión tiene que salir de la herramienta a entrar,
// y quien no trae créditos, a comprarlos. Son los dos pasos donde se cobra: si al terminar no queda
// de vuelta en su diseño, se pierde la venta. Aquí se arma la liga que regresa (la página de entrar
// ya entiende `?volver=`) y se recuerda en el navegador a dónde volver después de pagar.

import { destinoSeguro } from "@/lib/seguridad/destino-seguro"

const CLAVE = "hetna-regreso"
/** Pasado este tiempo ya no se ofrece volver: el carpintero andaba en otra cosa. */
export const VIGENCIA_REGRESO_MS = 3 * 60 * 60 * 1000

export type Regreso = { ruta: string; t: number }
type Lugar = { pathname: string; search: string }

/** En qué parte de Muebles se está: el modo y el paso no salen solos en la dirección de la página. */
export type LugarMuebles = { modo: string; pasos: Record<string, number> }
let enMuebles: LugarMuebles = { modo: "", pasos: {} }
export const marcarModo = (modo: string) => {
  enMuebles = { ...enMuebles, modo }
}
export const marcarPaso = (modo: string, paso: number) => {
  enMuebles = { ...enMuebles, pasos: { ...enMuebles.pasos, [modo]: paso } }
}

/** Con esto en la dirección, el editor recupera las piezas que se habían cambiado a mano. */
export const PARAM_REGRESO = "regreso"

/** La página en la que se está; en Muebles, con su modo y su paso para caer en la misma pantalla. */
export function rutaAqui(lugar?: Lugar, muebles: LugarMuebles = enMuebles): string {
  const l = lugar ?? (typeof window !== "undefined" ? window.location : null)
  if (!l) return ""
  const q = new URLSearchParams(l.search)
  if (muebles.modo && l.pathname.endsWith("/cam/muebles")) {
    // el mueble se recupera del guardado: la liga con la que se llegó volvería a abrir el de fábrica
    for (const k of ["mueble", "modelo", "paso"]) q.delete(k)
    q.set("modo", muebles.modo)
    const paso = muebles.pasos[muebles.modo] || 1
    if (paso > 1) q.set("paso", String(paso))
    q.set(PARAM_REGRESO, "1")
  }
  const s = q.toString()
  return l.pathname + (s ? `?${s}` : "")
}

/** La liga para entrar o crear la cuenta que regresa a `ruta`. Sin ruta, la de siempre. */
export function ligaCuenta(locale: string, tipo: "login" | "register", ruta?: string): string {
  const base = `/${locale}/${tipo}`
  const v = ruta ? destinoSeguro(ruta, "") : ""
  return v ? `${base}?volver=${encodeURIComponent(v)}` : base
}

/** El regreso guardado, si es una ruta del sitio y sigue vigente. */
export function regresoVigente(crudo: string | null, ahora: number): Regreso | null {
  if (!crudo) return null
  try {
    const r = JSON.parse(crudo) as Partial<Regreso>
    const ruta = destinoSeguro(typeof r.ruta === "string" ? r.ruta : "", "")
    const t = Number(r.t)
    if (!ruta || !Number.isFinite(t) || ahora - t > VIGENCIA_REGRESO_MS || ahora < t - 60_000) return null
    return { ruta, t }
  } catch {
    return null
  }
}

/** Antes de salir a comprar créditos: a dónde volver al terminar. */
export function recordarRegreso(ruta = rutaAqui()) {
  if (!ruta) return
  try {
    window.localStorage.setItem(CLAVE, JSON.stringify({ ruta, t: Date.now() } satisfies Regreso))
  } catch {
    // sin almacenamiento (modo privado): se pierde el atajo, no la compra
  }
}

/** El paso que pide la dirección para este modo (null si no pide ninguno). */
export function pasoPedido(modo: string, search = typeof window === "undefined" ? "" : window.location.search): number | null {
  const q = new URLSearchParams(search)
  const n = Number(q.get("paso"))
  return q.get(PARAM_REGRESO) && q.get("modo") === modo && Number.isInteger(n) && n >= 1 && n <= 4 ? n : null
}

/** ¿Se llegó aquí de vuelta de la cuenta o del pago? */
export const vieneDeRegreso = (search = typeof window === "undefined" ? "" : window.location.search) => new URLSearchParams(search).get(PARAM_REGRESO) === "1"

export function leerRegreso(): Regreso | null {
  try {
    return regresoVigente(window.localStorage.getItem(CLAVE), Date.now())
  } catch {
    return null
  }
}

export function olvidarRegreso() {
  try {
    window.localStorage.removeItem(CLAVE)
  } catch {
    // nada que olvidar
  }
}
