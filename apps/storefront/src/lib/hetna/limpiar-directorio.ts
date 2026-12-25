// Limpieza de los textos del directorio de perfiles no reclamados (dic 2026).
//
// El buscador de prospectos guarda como «servicios» la descripción que Google
// muestra de la página. En perfiles de Instagram y Facebook eso trae el
// encabezado de la red social («1,123 Followers, 6,248 Following, 786 Posts -
// … on Instagram: "…"», «537 followers · 1 talking about this»), etiquetas HTML
// (<strong>) y, peor, el teléfono, el correo o la dirección que la empresa puso
// en su biografía. La regla del directorio es no mostrar nunca correo, teléfono
// ni dirección, así que aquí se quitan antes de que lleguen a la página o a los
// datos estructurados para Google.

const ENTIDADES: Record<string, string> = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " ", "#39": "'" }

export function decodificar(s: string): string {
  return s
    .replace(/&(#\d+|[a-z]+);/gi, (m, k: string) => {
      if (ENTIDADES[k.toLowerCase()]) return ENTIDADES[k.toLowerCase()]
      if (k.startsWith("#")) return String.fromCodePoint(Number(k.slice(1)))
      return m
    })
    .replace(/<[^>]*>/g, "")
    // Etiqueta cortada al final del texto («… CORTE y GRABADO <strong»)
    .replace(/<\/?[a-z]*$/i, "")
}

/** Encabezados de Instagram y Facebook: se deja sólo la biografía. */
const N = String.raw`[\d.,]+[KkMm]?\s+`
// «N Followers, N Following, N Posts - Nombre (@cuenta) on Instagram: "» (en inglés o
// español; a veces viene cortado al inicio y sólo queda «N following, N posts – …»)
const ENCABEZADO_IG = new RegExp(
  String.raw`(?:${N}(?:Followers|seguidores),?\s*)?(?:${N}(?:Following|seguidos|siguiendo),?\s*)?${N}(?:Posts|publicaciones)\s*[-–]\s*.*?\s(?:on|en)\s+Instagram:\s*"?`,
  "gis"
)
// «cuenta Verified Options Nombre N posts N followers N following bio»
const ENCABEZADO_IG2 = new RegExp(String.raw`^.*?${N}posts\s+${N}followers\s+${N}following\s+`, "is")
// Resto de un encabezado cortado al final («… 606 Followers, 138 Follow»): sólo
// DESPUÉS de texto (al inicio es el encabezado mismo, ver INICIO_IG). Instagram
// escribe «Followers» con mayúscula; el «537 followers» de Facebook no es cola.
const COLA_IG = new RegExp(String.raw`(?<=\S)"?\s*${N}(?:Followers|Following|seguidores|seguidos)\b.*$`, "s")
// Encabezado cortado antes de «on Instagram:»: se quitan sólo los contadores y
// queda «Nombre | descripción»
const INICIO_IG = new RegExp(
  String.raw`^(?:${N}(?:Followers|followers|seguidores),?\s*)?(?:${N}(?:Following|following|seguidos|siguiendo),?\s*)?${N}(?:Posts|posts|publicaciones)\s*[-–]\s*`
)

function sinEncabezadoRedSocial(s: string): string {
  return (
    s
      .replace(ENCABEZADO_IG, " ")
      .replace(ENCABEZADO_IG2, "")
      .replace(INICIO_IG, "")
      .replace(COLA_IG, "")
      // Facebook: fecha de la publicación al inicio («Oct 26, 2020 · »)
      .replace(/^[A-Z][a-z]{2}\s+\d{1,2},\s+\d{4}\s+·\s+/, "")
      // «Nombre, Ciudad. 537 followers · 1 talking about this · 3 were here.»
      .replace(/^[^.·]{0,80}\.\s+(?=[\d.,]+[KkMm]?\s+(?:followers|likes))/i, "")
      .replace(/[\d.,]+[KkMm]?\s+(?:followers|likes)(?:\s+·\s+[\d.,]+[KkMm]?\s+(?:talking about this|were here))*\.?/gi, "")
      .replace(/[\d.,]+[KkMm]?\s+(?:talking about this|(?:was|were) here)\.?/gi, "")
      // Página de Facebook guardada como texto: «# Nombre ## Posts ### Nombre · 2026-01-02T05:53:45+00:00 …»
      .replace(/^#\s[^#]*##\s*Posts\s*/i, "")
      .replace(/#{2,}\s[^#]{0,120}?·\s*(?:\d{4}-\d{2}-\d{2})?T\d{2}:\d{2}:\d{2}(?:[+-]\d{2}:\d{2}|Z)?/g, " ")
      // La búsqueda junta varias publicaciones (a veces de OTRA página): desde la
      // segunda fecha («… Jul 4, 2026 · RGG Maquila CNC») ya no es de esta empresa
      .replace(/\s[A-Z][a-z]{2}\s+\d{1,2},\s+\d{4}\s+·.*$/s, "")
      // «Page · Categoría Dirección Teléfono Horario…»: es la ficha de contacto; fuera hasta el final
      .replace(/(?:^|\s|·)\s*Page\s+·.*$/s, " ")
      // Comillas de la biografía de Instagram; las pulgadas (0.0005") se quedan
      .replace(/(?<!\d)"/g, " ")
  )
}

/** Quita teléfonos, correos, ligas y cuentas (@x) del texto. */
export function sinContacto(s: string): string {
  return (
    s
      // Correos, también cortados («info@», «ventas@gmail»)
      .replace(/[\w.+-]*@[\w.-]*/g, " ")
      .replace(/(?:^|\s)#[\p{L}\d_]+/gu, " ")
      .replace(/\bhttps?:\/\/\S+|\bwww\.\S+/gi, " ")
      // «Facebook: cuenta», «IG: cuenta» y el «Log into Facebook…» que deja la búsqueda
      .replace(/\b(?:facebook|instagram|tiktok|fb|ig)\s*:\s*\S+/gi, " ")
      .replace(/\bLog into Fac\w*.*$/s, " ")
      // Teléfonos: 8 o más dígitos con espacios, guiones, puntos o paréntesis, con o sin +52
      .replace(/\+?\(?\d[\d\s().-]{6,}\d/g, (m) => (m.replace(/\D/g, "").length >= 8 ? " " : m))
      // Lo que queda de «WhatsApp:», «Tel.», «Cotiza al», «📞» sin número
      .replace(/(?:\b(?:whats\s?app|whats|wa|tel(?:éfono|efono)?|cel(?:ular)?|llámanos|llamanos|contacto|correo|e-?mail)\b\.?\s*:?\s*|📞|📲|☎️?|📧)(?=\s|$|[.,;|·])/gi, " ")
      // Lo que queda de «Contáctanos al …», «Cotiza 📞 …», «DUDAS: …» sin el dato
      .replace(/(?:\b(?:cotiza(?:ción|cion)?|información|informacion|informes|contáctanos|contactanos|llámanos|llamanos|escríbenos|escribenos)(?:\s+y\s+cotizaci[oó]n)?(?:\s+(?:al|por))?)\s*[\p{Extended_Pictographic}\uFE0F\s]*(?=[.,;|·/]|$)/giu, " ")
      .replace(/(?:^|\s)[\p{Lu}]{3,}\s*:\s*(?=\/\/|[|·]|$)/gu, " ")
  )
}

/**
 * Texto de servicios listo para mostrarse: sin HTML, sin el encabezado de la red
 * social y sin datos de contacto. "NA" (celda vacía en la hoja) queda vacío.
 */
export function limpiarServicios(crudo?: string): string {
  let s = decodificar(String(crudo || "")).replace(/\s+/g, " ").trim()
  if (/^(n\/?a|na|none|null|-)$/i.test(s)) return ""
  // Letras «de adorno» de Instagram (𝐋𝐄𝐓𝐑𝐄𝐑𝐎𝐒): ni Google ni los lectores de pantalla las leen
  s = s.replace(/[\u{1D400}-\u{1D7FF}]+/gu, (x) => x.normalize("NFKC"))
  s = sinContacto(sinEncabezadoRedSocial(s))
  return s
    .replace(/\(\s*\)/g, " ")
    .replace(/\s*([.,;:])(?:\s*[.,;:])+/g, "$1")
    .replace(/\s+([.,;:])/g, "$1")
    .replace(/\s+/g, " ")
    .replace(/(?:\s*\/\/)+(?=\s*\/\/)/g, "")
    .replace(/^[\s.,;:·|/-]+|[\s,;:·|/-]+$/g, "")
    .trim()
}

/** Nombre de la hoja con entidades HTML decodificadas y sin errores de fórmula. */
export function limpiarNombre(crudo?: string): string {
  const s = decodificar(String(crudo || "")).replace(/[‎‏]/g, "").replace(/\s+/g, " ").trim()
  return /^#(ERROR|REF|N\/A|VALUE|NAME)/i.test(s) ? "" : s
}
