// Páginas que Google puede indexar también en inglés (/us), además de /mx.
//
// Hasta el 27 dic 2026 todo /us decía «mi página principal es la de /mx»
// (lib/helpers/hreflang.ts): Google casi nunca enseñaba la versión en inglés,
// aunque ya llegaban búsquedas como «christmas tree star stl» o «cookie cutter
// generator stl». Las herramientas de diseño ya están traducidas, así que ahora
// cada página que SÍ tiene título y descripción en inglés se declara con su par:
//   /mx/…  canónica de sí misma, hreflang es
//   /us/…  canónica de sí misma, hreflang en (y x-default: quien no habla
//          español ni inglés entiende mejor la de inglés)
// La que no está traducida se queda como antes (canónica /mx): nunca se le
// enseña a Google una página «en inglés» con el texto en español.
//
// Sólo servidor (carga el diccionario completo): no importar desde componentes de cliente.
import { EN, REGLAS } from "@/i18n/diccionario-servidor"
import { crearT } from "@/i18n/traducir"
import type { Modelo3D } from "@/lib/generador/modelos3d"
import type { MetaDiseno } from "@/lib/generador/disenos2d/catalogo"
import type { HerramientaDiseno } from "@/lib/hetna/disenar"

const SITIO = "https://hetnacnc.com"

export const aIngles = crearT(EN, REGLAS)

const PALABRAS_ES = /\b(para|con|del|los|las|una|tus?|que|por|el|la|en|de|y|gratis)\b/gi
const PALABRAS_EN = /\b(the|and|for|with|your|to|of|in|or|you|from|it|is|by|that|this|are|on|at|can|free)\b/gi
const cuenta = (t: string, r: RegExp) => t.match(r)?.length ?? 0

/** El texto ya traducido se lee en inglés (no se quedó a medias en español). */
export const pareceIngles = (texto: string) => {
  const es = cuenta(texto, PALABRAS_ES)
  return es === 0 || cuenta(texto, PALABRAS_EN) > es
}

/** Cada texto tiene traducción y la traducción está en inglés. */
export const traducido = (...textos: (string | undefined | null)[]) =>
  textos.every((x) => {
    if (!x) return false
    const e = aIngles(x)
    return e !== x && pareceIngles(e)
  })

/**
 * ¿La página se puede indexar en inglés? Título y descripción traducidos.
 * `largo`: el texto completo del que sale la descripción cuando ésta va
 * recortada (el recorte no está en el diccionario; el texto completo sí).
 */
export const enIngles = (titulo?: string | null, descripcion?: string | null, largo?: string | null) =>
  traducido(titulo) && (traducido(descripcion) || traducido(largo))

/** canonical y hreflang de una página; `ruta` es lo que va después del país («/disenar/letreros»). */
export function alternativas(ruta: string, locale: string, bilingue: boolean) {
  const mx = `${SITIO}/mx${ruta}`
  if (!bilingue) return { canonical: mx, languages: { "es-MX": mx } as Record<string, string> }
  const us = `${SITIO}/us${ruta}`
  return { canonical: locale.toLowerCase() === "us" ? us : mx, languages: { es: mx, en: us, "x-default": us } as Record<string, string> }
}

/** Para el mapa del sitio: los pares de una página bilingüe. */
export const paresDe = (ruta: string) => alternativas(ruta, "mx", true).languages

// ── Qué páginas ────────────────────────────────────────────────────────────
// Los mismos textos que arma cada página (para que la página y el mapa del
// sitio decidan igual).

/** Lo que va al mapa del sitio: la página de /mx y, si está en inglés, también la de
 *  /us (un punto menos de prioridad), cada una con sus pares de idioma. */
export const entradasConIngles = (ruta: string, bilingue: boolean, priority: number): { url: string; priority: number; alternates?: Record<string, string> }[] => {
  const mx = { url: `${SITIO}/mx${ruta}`, priority }
  if (!bilingue) return [mx]
  const alternates = paresDe(ruta)
  return [{ ...mx, alternates }, { url: `${SITIO}/us${ruta}`, priority: Math.round((priority - 0.1) * 10) / 10, alternates }]
}

// El índice /disenar (su título y descripción viven aquí para que la página y el mapa decidan igual)
export const META_DISENAR = {
  // Título ≤ 60 y descripción ≤ 155 caracteres: lo que Google muestra sin cortar
  title: "Diseño 2D y 3D gratis para CNC y láser",
  description: "Foto a modelo 3D con IA, letras 3D, litofanías, cajas para láser, letreros y vectores DXF. Gratis, en el navegador y listo para fabricar.",
}
export const disenarEnIngles = () => enIngles(META_DISENAR.title, META_DISENAR.description)

export const herramientaEnIngles = (h: HerramientaDiseno) => enIngles(h.titulo, h.meta, h.descripcion)

export const metaModelo3d = (m: Modelo3D) => ({
  title: `${m.nombre}: STL gratis a tu medida para imprimir en 3D`,
  description: `${m.texto} Ajusta ${m.params.slice(0, 3).map((p) => p.nombre.toLowerCase()).join(", ")} y descarga el STL gratis, listo para imprimir. O pide que un taller te lo imprima.`.slice(0, 300),
})
// En inglés no hace falta una traducción de cada título y descripción completos: se
// arman con el nombre, el texto y las medidas, que ya están en el diccionario. Si
// alguien tradujo la frase completa, ésa manda.
const minuscula = (s: string) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s)
/** Recorta en la última palabra completa. */
const recorta = (s: string, max: number) => (s.length <= max ? s : `${s.slice(0, max - 1).replace(/[\s,.;:]+\S*$/, "")}…`)
/** El final más completo que quepa en los ~60 caracteres que Google enseña. */
const tituloCorto = (nombre: string) => {
  const opciones = [": Free Custom-Size STL for 3D Printing", ": Free STL for 3D Printing", ": Free Custom STL"].map((f) => nombre + f)
  return opciones.find((x) => x.length <= 60) ?? opciones[opciones.length - 1]
}
export const metaModelo3dEn = (m: Modelo3D) => {
  const es = metaModelo3d(m)
  const medidas = m.params.slice(0, 3).map((p) => minuscula(aIngles(p.nombre)))
  return {
    title: traducido(es.title) ? aIngles(es.title) : tituloCorto(aIngles(m.nombre)),
    description: recorta(
      traducido(es.description)
        ? aIngles(es.description)
        : `${aIngles(m.texto)} Adjust ${medidas.join(", ")} and download the free STL, ready to print. Or have a shop print it for you.`,
      300
    ),
  }
}
// el nombre y el texto del modelo son lo que se ve en la página
export const modeloEnIngles = (m: Modelo3D) => traducido(m.nombre, m.texto)

export const metaDiseno2d = (d: MetaDiseno) => ({
  title: `${d.nombre}: DXF y SVG gratis a tu medida`,
  description: `${d.texto} Ponle tu texto y tus medidas y descarga gratis el DXF, SVG o PDF para cortar.`,
})
export const disenoEnIngles = (d: MetaDiseno) => {
  const { title, description } = metaDiseno2d(d)
  return enIngles(title, description) && traducido(d.nombre, d.texto)
}

// ── Datos estructurados ────────────────────────────────────────────────────

/**
 * Los datos estructurados de la versión en inglés: textos traducidos, ligas a
 * /us e idioma «en». En cualquier otro caso devuelve los mismos datos.
 */
export function datosEnIdioma<D>(datos: D, locale: string, bilingue: boolean): D {
  if (!bilingue || locale.toLowerCase() !== "us") return datos
  const va = (v: unknown, llave?: string): unknown => {
    if (typeof v === "string") {
      if (llave === "inLanguage") return "en"
      if (v.startsWith(`${SITIO}/mx`)) return `${SITIO}/us${v.slice(`${SITIO}/mx`.length)}`
      if (/^(https?:|\/)/.test(v) || (llave && /^@|^(url|image|encodingFormat|priceCurrency|price)$/.test(llave))) return v
      return aIngles(v)
    }
    if (Array.isArray(v)) return v.map((x) => va(x, llave))
    // las palabras clave son sólo en español: en inglés no van
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).filter(([k, x]) => k !== "keywords" || (typeof x === "string" && traducido(x))).map(([k, x]) => [k, va(x, k)]))
    return v
  }
  return va(datos) as D
}
