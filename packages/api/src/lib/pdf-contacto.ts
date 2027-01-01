// Revisa si el PDF que sube un taller a su propuesta trae datos de contacto
// (teléfono, correo, WhatsApp, redes o su página). En lo que el taller escribe
// la plataforma ya los oculta (ocultarContacto); en los archivos no, y un PDF de
// cotización con el WhatsApp del taller hace que el cliente lo contacte por
// fuera y no pague dentro de HETNA.
//
// Por ahora sólo AVISA: el archivo se guarda y el cliente lo ve, pero al taller
// se le pide que los quite y en el panel de HETNA queda marcado para revisión.
// Un filtro que bloqueara podría frenar PDF buenos (números de folio, medidas).
//
// Lee el texto con unpdf (https://github.com/unjs/unpdf, MIT), que trae su
// propia versión de pdf.js de Mozilla y no depende de nada más. No lee texto
// dentro de imágenes (un PDF escaneado o una foto pasan sin revisión).

export type TipoContacto = "telefono" | "correo" | "whatsapp" | "redes" | "pagina"

const MAX_PAGINAS = 20
const MAX_MS = 8000

// Teléfono: 10 dígitos (o 12 con el 52 de México), con espacios, puntos,
// guiones o paréntesis entre grupos. No cuenta precios (llevan coma) ni medidas
// con "×" o "x" entre números.
const TELEFONO = /(?<![\d,.$])(?:\+?\s?52[\s.-]?)?(?:\(?\d{2,3}\)?[\s.-]?)\d{3,4}[\s.-]?\d{4}(?![\d,])/g
const CORREO = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i
const WHATSAPP = /\b(?:wa\.me|whats\s?app|watsap|wasap)\b/i
const REDES = /\b(?:facebook\.com|fb\.com|fb\.me|instagram\.com|instagram|tiktok\.com|t\.me|telegram)\b/i
const PAGINA = /\b(?:https?:\/\/|www\.)\S+/i

/** Qué datos de contacto trae un texto. Vacío si ninguno. */
export function detectarContacto(texto: string): TipoContacto[] {
  const t = String(texto || "")
  const tipos: TipoContacto[] = []
  const telefonos = (t.match(TELEFONO) || []).filter((m) => {
    const digitos = m.replace(/\D/g, "")
    return digitos.length === 10 || (digitos.length === 12 && digitos.startsWith("52"))
  })
  if (telefonos.length) tipos.push("telefono")
  if (CORREO.test(t)) tipos.push("correo")
  if (WHATSAPP.test(t)) tipos.push("whatsapp")
  if (REDES.test(t)) tipos.push("redes")
  if (PAGINA.test(t)) tipos.push("pagina")
  return tipos
}

const NOMBRES: Record<TipoContacto, string> = {
  telefono: "teléfono",
  correo: "correo",
  whatsapp: "WhatsApp",
  redes: "redes sociales",
  pagina: "página web",
}

/** "teléfono y correo" */
export const nombrarContacto = (tipos: TipoContacto[]) => {
  const n = tipos.map((t) => NOMBRES[t])
  return n.length <= 1 ? n.join("") : `${n.slice(0, -1).join(", ")} y ${n[n.length - 1]}`
}

// unpdf es un módulo ESM; el API se compila a CommonJS, donde import() se
// volvería require(). Igual que lib/conta/satws.ts.
const importar = new Function("m", "return import(m)") as (m: string) => Promise<any>

/**
 * Lee el texto del PDF y dice qué contacto trae. null si no se pudo leer
 * (PDF dañado, con contraseña, o tardó demasiado): en ese caso no se avisa.
 */
export async function contactoEnPdf(buffer: Buffer): Promise<TipoContacto[] | null> {
  let pdf: any = null
  const leer = (async () => {
    const { getDocumentProxy, extractText } = await importar("unpdf")
    pdf = await getDocumentProxy(new Uint8Array(buffer))
    if (pdf.numPages > MAX_PAGINAS) {
      // Sólo las primeras páginas: la cotización casi siempre va al principio
      let texto = ""
      for (let i = 1; i <= MAX_PAGINAS; i++) {
        const pagina = await pdf.getPage(i)
        const c = await pagina.getTextContent()
        texto += " " + c.items.map((x: any) => x.str || "").join(" ")
      }
      return texto
    }
    const { text } = await extractText(pdf, { mergePages: true })
    return String(text || "")
  })()
  const tope = new Promise<null>((r) => setTimeout(() => r(null), MAX_MS))
  try {
    const texto = await Promise.race([leer, tope])
    if (texto === null) return null
    return detectarContacto(texto)
  } catch {
    return null
  } finally {
    leer.catch(() => null)
    try {
      await pdf?.destroy?.()
    } catch {}
  }
}
