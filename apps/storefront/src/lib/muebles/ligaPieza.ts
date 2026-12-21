// Hoja de taller en el celular: la liga que va en el QR de cada etiqueta. Al escanearla se abre
// esa pieza (medida, canto, operaciones y su plano) sin cuenta ni servidor: el diseño viaja en
// la propia liga, resumido a lo que difiere de su plantilla, y el mueble se vuelve a armar allá.

import { type ReglasTaller, reglasDeInicio, reglasValidas } from "@/lib/generador/reglasTaller"

import { type EstadoMueble, estadoDe, estadoValido } from "./estudio"

export const RUTA_PIEZA = "embed/pieza"
export const NOMBRE_MAX = 24
/** lado del QR en la etiqueta (mm) cuando lleva la liga: más grande que el de puro texto, para que el celular lo lea */
export const QR_ETIQUETA_MM = 30

const aTexto64 = (bytes: Uint8Array) => {
  let s = ""
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}
const deTexto64 = (t: string) => Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0))

/** El diseño en corto: su plantilla, lo que cambia respecto a ella y las reglas del taller si no son las de fábrica. */
export function codigoDiseno(e: EstadoMueble): string {
  const base = estadoDe(e.plantilla) as Record<string, unknown>
  const limpio = (estadoValido(e) || estadoDe(e.plantilla)) as Record<string, unknown>
  const c: Record<string, unknown> = {}
  for (const k of new Set([...Object.keys(base), ...Object.keys(limpio)])) {
    if (["plantilla", "reglas", "recorteFrente", "recorteAtras"].includes(k)) continue
    if (JSON.stringify(limpio[k]) !== JSON.stringify(base[k])) c[k] = limpio[k] ?? null
  }
  // el nombre del mueble sólo es el título de la pantalla: se recorta para que el QR no se haga fino
  if (typeof c.nombre === "string") c.nombre = c.nombre.slice(0, NOMBRE_MAX)
  const d: { p: string; z?: number; c?: Record<string, unknown>; r?: ReglasTaller } = { p: e.plantilla }
  // z = recorte de los costados en el zoclo (1 adelante, 2 atrás). Siempre se escribe si lo hay: una
  // etiqueta impresa antes de que existiera no lo trae, y así se sabe que esa pieza se cortó recta
  const z = (limpio.recorteFrente ? 1 : 0) + (limpio.recorteAtras ? 2 : 0)
  if (z) d.z = z
  if (Object.keys(c).length) d.c = c
  if (!reglasDeInicio(e.reglas)) d.r = reglasValidas(e.reglas)
  return aTexto64(new TextEncoder().encode(JSON.stringify(d)))
}

/** El diseño que trae un código (o null si el código no sirve). Todo pasa por los mismos límites que un diseño guardado. */
export function disenoDeCodigo(codigo: string): EstadoMueble | null {
  try {
    const d = JSON.parse(new TextDecoder().decode(deTexto64(codigo))) as { p?: unknown; z?: unknown; c?: Record<string, unknown>; r?: unknown }
    if (typeof d.p !== "string") return null
    const cambios = Object.fromEntries(Object.entries(d.c && typeof d.c === "object" ? d.c : {}).map(([k, v]) => [k, v === null ? undefined : v]))
    const z = typeof d.z === "number" ? d.z : 0
    const e = estadoValido({ ...cambios, plantilla: d.p, recorteFrente: (z & 1) > 0, recorteAtras: (z & 2) > 0 })
    if (!e) return null
    return d.r && typeof d.r === "object" && !reglasDeInicio(d.r as Partial<ReglasTaller>) ? { ...e, reglas: reglasValidas(d.r as Partial<ReglasTaller>) } : e
  } catch {
    return null
  }
}

/** La liga de una pieza: `origen` = "https://hetnacnc.com", `indice` = lugar en mueble.piezas, `numero` = el grabado en la hoja. */
export function ligaPieza(origen: string, locale: string, e: EstadoMueble, indice: number, numero: number): string {
  return `${origen}/${locale}/${RUTA_PIEZA}?d=${codigoDiseno(e)}&i=${indice}&n=${numero}`
}
