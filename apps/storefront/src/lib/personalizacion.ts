// Productos personalizables: lo que pide la oferta del taller y lo que llena el
// cliente en la ventana "Personalizar" (components/hetna/personalizar).
// La regla de verdad y los topes están en el servidor
// (packages/api/src/lib/personalizacion.ts): aquí sólo se lee lo que ya guardó
// limpio y se avisa antes de mandarlo, para no hacer esperar al cliente.

export type TipoCampo = "texto" | "imagen" | "opcion"
export type CampoPersonalizacion = {
  id: string
  tipo: TipoCampo
  etiqueta: string
  ayuda?: string
  obligatorio: boolean
  max?: number
  /** "latinos": sólo letras, números y signos de un nombre (lo pone el adorno de corte láser) */
  caracteres?: "latinos"
  imagen?: string
  opciones?: { nombre: string; imagen?: string }[]
}
export type ConfigPersonalizacion = { campos: CampoPersonalizacion[]; dias?: number }
/** Lo que llenó el cliente: texto, nombre de la opción o { clave, nombre } de la imagen subida. */
export type Respuestas = Record<string, string | { clave: string; nombre: string } | undefined>

export const MAX_MB_IMAGEN = 10
/** Nombres que se pueden pedir de una vez (una pieza por nombre). */
export const MAX_NOMBRES = 20
/** Largo de un texto si la oferta no trae el suyo (el servidor usa el mismo). */
export const MAX_TEXTO_DEFECTO = 30
/** La misma regla que el servidor (packages/api/src/lib/personalizacion.ts). */
export const CARACTERES_LATINOS = /^[A-Za-z0-9 .,'&/!?¡¿:()\-\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u00FF\u2019]+$/

export function configDeOferta(oferta: unknown): ConfigPersonalizacion | null {
  const m = (oferta as { metadata?: Record<string, unknown> | null } | null | undefined)?.metadata
  const c = m?.personalizacion as ConfigPersonalizacion | undefined
  if (!c || !Array.isArray(c.campos)) return null
  const campos = c.campos.filter((x) => x && typeof x.id === "string" && typeof x.etiqueta === "string" && ["texto", "imagen", "opcion"].includes(x.tipo))
  return campos.length ? { campos, ...(Number(c.dias) > 0 ? { dias: Number(c.dias) } : {}) } : null
}

/** ¿Este producto se personaliza? (la marca del producto, para tarjetas y botones rápidos) */
export const productoPersonalizable = (metadata: unknown) => !!(metadata as Record<string, unknown> | null | undefined)?.con_personalizacion

/** El primer problema de lo que llenó el cliente, o "" si está completo. */
export function faltaEn(config: ConfigPersonalizacion, r: Respuestas): string {
  for (const c of config.campos) {
    const v = r[c.id]
    if (c.tipo === "imagen") {
      if (c.obligatorio && !(v && typeof v === "object" && v.clave)) return `Sube la imagen de "${c.etiqueta}".`
      continue
    }
    const t = typeof v === "string" ? v.trim() : ""
    if (!t) {
      if (c.obligatorio) return c.tipo === "opcion" ? `Elige "${c.etiqueta}".` : `Escribe "${c.etiqueta}".`
      continue
    }
    if (c.tipo === "texto" && t.length > (c.max || MAX_TEXTO_DEFECTO)) return `"${c.etiqueta}" puede tener hasta ${c.max || MAX_TEXTO_DEFECTO} caracteres.`
    // (lo mismo que revisa el servidor, para no fallar a media lista)
    if (c.tipo === "texto" && c.caracteres === "latinos") {
      if (!CARACTERES_LATINOS.test(t)) return `"${c.etiqueta}" sólo puede llevar letras, números y signos comunes (sin emojis ni símbolos especiales).`
      if (t.split("/").length > 2 || t.split("/").some((x) => !/[A-Za-z0-9\u00C0-\u00FF]/.test(x))) return `"${c.etiqueta}": escribe letras; para dos renglones, sepáralos con una sola /.`
    }
  }
  return ""
}

/**
 * Varios nombres de una vez (una pieza por nombre): sólo si la personalización pide un solo texto,
 * que es el que cambia de pieza a pieza; lo demás (letra, marco, logo) es igual para todas.
 */
export function campoDeLista(config: ConfigPersonalizacion): CampoPersonalizacion | null {
  const textos = config.campos.filter((c) => c.tipo === "texto")
  return textos.length === 1 ? textos[0] : null
}

/** La lista que escribió el cliente: un nombre por renglón, sin renglones vacíos (el tope de
 *  `MAX_NOMBRES` lo revisa `problemaEnLista`: aquí no se corta en silencio). */
export function nombresDeLista(texto: unknown): string[] {
  if (typeof texto !== "string") return []
  return texto.split(/\r?\n/).map((x) => x.trim()).filter(Boolean)
}

/** Las respuestas de cada pieza: las mismas, con un nombre distinto en el campo de la lista. */
export function respuestasDeLista(config: ConfigPersonalizacion, r: Respuestas): Respuestas[] {
  const campo = campoDeLista(config)
  if (!campo) return [r]
  return nombresDeLista(r[campo.id]).map((n) => ({ ...r, [campo.id]: n }))
}

/** El primer problema de la lista y el nombre que lo tiene (para traducir el mensaje aparte), o null. */
export function problemaEnLista(config: ConfigPersonalizacion, r: Respuestas): { nombre?: string; error: string } | null {
  const campo = campoDeLista(config)
  if (!campo) {
    const f = faltaEn(config, r)
    return f ? { error: f } : null
  }
  const piezas = respuestasDeLista(config, r)
  if (piezas.length > MAX_NOMBRES) return { error: `Puedes pedir hasta ${MAX_NOMBRES} nombres de una vez.` }
  if (!piezas.length) return { error: `Escribe "${campo.etiqueta}": un nombre por renglón.` }
  for (const p of piezas) {
    const f = faltaEn(config, p)
    if (f) return { nombre: String(p[campo.id] ?? ""), error: f }
  }
  return null
}

/** El primer problema de la lista (con el nombre que lo tiene), o "" si todas las piezas están completas. */
export function faltaEnLista(config: ConfigPersonalizacion, r: Respuestas): string {
  const p = problemaEnLista(config, r)
  return p ? (p.nombre ? `«${p.nombre}»: ${p.error}` : p.error) : ""
}

/** Para el carrito: { [id]: valor } sólo con lo que se llenó. */
export function paraCarrito(config: ConfigPersonalizacion, r: Respuestas): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const c of config.campos) {
    const v = r[c.id]
    if (c.tipo === "imagen") {
      if (v && typeof v === "object" && v.clave) out[c.id] = { clave: v.clave, nombre: v.nombre }
    } else if (typeof v === "string" && v.trim()) out[c.id] = v.trim()
  }
  return out
}

/** Resumen corto para mostrar debajo del botón: ["Superficie: «ANA»", "Tipo de fuente: Arial", "Logo: mi-logo.png"]. */
export function resumen(config: ConfigPersonalizacion, r: Respuestas): string[] {
  const out: string[] = []
  for (const c of config.campos) {
    const v = r[c.id]
    if (c.tipo === "imagen") {
      if (v && typeof v === "object" && v.clave) out.push(`${c.etiqueta}: ${v.nombre}`)
    } else if (typeof v === "string" && v.trim()) out.push(c.tipo === "texto" ? `${c.etiqueta}: «${v.trim()}»` : `${c.etiqueta}: ${v.trim()}`)
  }
  return out
}

/** Resumen de la ficha: con varios nombres, primero las piezas ("3 piezas: Ana, Luis, Leo") y luego lo que comparten. */
export function resumenDeLista(config: ConfigPersonalizacion, r: Respuestas, varios: boolean): string[] {
  const campo = varios ? campoDeLista(config) : null
  if (!campo) return resumen(config, r)
  const nombres = nombresDeLista(r[campo.id])
  return [`${nombres.length} ${nombres.length === 1 ? "pieza" : "piezas"}: ${nombres.join(", ")}`, ...resumen(config, { ...r, [campo.id]: "" })]
}

/** Lo guardado en un renglón del carrito o del pedido, para mostrarlo. */
export function filasDeRenglon(metadata: Record<string, unknown> | null | undefined): [string, string][] {
  const lista = metadata?.personalizacion
  if (!Array.isArray(lista)) return []
  const filas: [string, string][] = []
  for (const x of lista.slice(0, 8)) {
    if (!x || typeof x !== "object") continue
    const v = x as Record<string, unknown>
    const etiqueta = typeof v.etiqueta === "string" ? v.etiqueta.slice(0, 60) : ""
    const valor = typeof v.valor === "string" ? v.valor.slice(0, 200) : ""
    if (!etiqueta || !valor) continue
    if (v.tipo === "imagen") filas.push([etiqueta, `Imagen: ${typeof v.nombre === "string" ? v.nombre.slice(0, 80) : "subida"}`])
    else filas.push([etiqueta, v.tipo === "texto" ? `«${valor}»` : valor])
  }
  return filas
}
