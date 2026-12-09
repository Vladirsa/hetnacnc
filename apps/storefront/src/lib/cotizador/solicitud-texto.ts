// Textos que pasan del estimado (/cotizar) a la solicitud a talleres.
// Ronda 4 de pruebas (dic 2026): Raúl cambió el proceso a Maquinado y el
// comentario seguía diciendo "en Router CNC"; Raúl pidió 200 piezas y la
// tabla de volumen se quedaba en 100; "1 pzas".

/** Nombres de proceso que el estimado escribe en el comentario ("… en Router CNC"). */
const PROCESOS_ESTIMADO = [
  "Corte láser de metal (fibra)",
  "Corte láser",
  "Router CNC",
  "Corte plasma",
  "Relieve 3D",
  "Impresión 3D",
  "Maquinado CNC (fresado de metal)",
]

const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
const RE_PROCESO = new RegExp(` en (${PROCESOS_ESTIMADO.map(escapar).join("|")})(?=[,.])`)

/**
 * Cambia el proceso escrito por el estimado al que el cliente eligió en la
 * solicitud. Sin proceso ("No sé, que me recomienden") lo quita. Si el texto
 * no trae un proceso del estimado (lo escribió el cliente), no lo toca.
 */
export function descripcionConProceso(texto: string, proceso: string): string {
  if (!RE_PROCESO.test(texto)) return texto
  return texto.replace(RE_PROCESO, proceso ? ` en ${proceso}` : "")
}

/** "1 pza", "10 pzas" */
export const pzas = (n: number) => `${n} ${n === 1 ? "pza" : "pzas"}`

/**
 * Cantidades para "Por volumen": las de siempre más una arriba de lo pedido,
 * sin repetir la cantidad actual. Con 200 piezas sale 1, 10, 50, 100, 500.
 */
export function cantidadesVolumen(cantidad: number): number[] {
  const base = [1, 10, 50, 100, 250, 500, 1000]
  const tope = Math.max(100, cantidad * 2.5)
  return base.filter((n) => n !== cantidad && n <= tope)
}

/** Texto para quien pide factura sin sesión: va en el comentario de la solicitud. */
export function textoFactura(rfc: string, razon: string, extra: { regimen?: string; uso?: string; cp?: string } = {}): string {
  const r = rfc.trim().toUpperCase()
  const z = razon.trim()
  const datos = [
    r && `RFC ${r}`,
    z && `razón social ${z}`,
    extra.regimen?.trim() && `régimen fiscal ${extra.regimen.trim()}`,
    extra.uso?.trim() && `uso de CFDI ${extra.uso.trim()}`,
    extra.cp?.trim() && `CP fiscal ${extra.cp.trim()}`,
  ].filter(Boolean).join(", ")
  return `Necesito factura (CFDI)${datos ? `: ${datos}` : ""}. La factura la emite el taller que haga el trabajo.`
}

/** Catálogos SAT más comunes para la factura de quien pide sin sesión (CFDI 4.0). */
export const REGIMENES_FISCALES = [
  "601 General de Ley Personas Morales",
  "603 Personas Morales con Fines no Lucrativos",
  "605 Sueldos y Salarios",
  "606 Arrendamiento",
  "612 Personas Físicas con Actividades Empresariales y Profesionales",
  "616 Sin obligaciones fiscales",
  "621 Incorporación Fiscal",
  "626 Régimen Simplificado de Confianza",
]
export const USOS_CFDI = [
  "G01 Adquisición de mercancías",
  "G03 Gastos en general",
  "I08 Otra maquinaria y equipo",
  "S01 Sin efectos fiscales",
]

/**
 * Ronda 9 (dic 2026): en /us el comentario prellenado salía en español.
 * Traduce las frases fijas que arma el estimado; nombres de material y
 * proceso quedan como están (el taller los entiende igual).
 */
type Reemplazo = string | ((m: string, ...g: string[]) => string)
const FRASES_EN: [RegExp, Reemplazo][] = [
  [/(\d+) piezas? de maquinado CNC \(fresado de metal\)\./g, (_m: string, n: string) => `${n} ${n === "1" ? "part" : "parts"} of CNC machining (metal milling).`],
  [/\b(\d+) pieza de /g, "$1 part of "],
  [/\b(\d+) piezas de /g, "$1 parts of "],
  [/ en (Corte láser de metal \(fibra\)|Corte láser|Router CNC|Corte plasma|Relieve 3D|Impresión 3D)/g, " on $1"],
  [/, acabado: /g, ", finish: "],
  [/\bAcrílico\b/g, "Acrylic"],
  [/\bTriplay\b/g, "Plywood"],
  [/\bMelamina\b/g, "Melamine"],
  [/\bAcero\b/g, "Steel"],
  [/\bAluminio\b/g, "Aluminum"],
  [/ on Corte láser de metal \(fibra\)/g, " on fiber laser cutting (metal)"],
  [/ on Corte láser/g, " on laser cutting"],
  [/ on Corte plasma/g, " on plasma cutting"],
  [/ on Relieve 3D/g, " on 3D relief carving"],
  [/ on Impresión 3D/g, " on 3D printing"],
  [/ Letrero con iluminación LED \(tira por el contorno, fuente y armado\)\./g, " Illuminated LED sign (strip along the outline, power supply and assembly)."],
  [/Medidas: /g, "Dimensions: "],
  [/Estimado HETNA de referencia: /g, "HETNA reference estimate: "],
  [/Precio de referencia que vio el cliente en HETNA: /g, "Reference price the customer saw on HETNA: "],
  [/ \(no es tu cotización\)\./g, " (not your quote)."],
  [/ MXN en total, sin IVA \(/g, " MXN total, before VAT ("],
  [/ por pieza sin IVA\)/g, " per part before VAT)"],
  [/El archivo va adjunto\./g, "The file is attached."],
  // Ronda 11: el estimado llega con IVA, igual que lo vio el cliente
  [/Estimado HETNA de referencia \(con IVA\): ≈ /g, "HETNA reference estimate (with VAT): ≈ "],
  [/ MXN en total \(≈ /g, " MXN total (≈ "],
  [/ por pieza; puede variar entre /g, " per part; may range from "],
  [/ según el taller\)\./g, " depending on the shop)."],
  [/ Incluye LED: ≈ /g, " Includes LED: ≈ "],
  [/ MXN con IVA/g, " MXN with VAT"],
  [/ con IVA/g, " with VAT"],
  [/\by\b(?= \$)/g, "to"],
  [/Sin archivo por ahora; las medidas van arriba\./g, "No file yet; dimensions are above."],
  [/ LED de referencia: /g, " LED reference: "],
  // Ronda 10: el rango LED dice para cuántas piezas es
  [/ MXN sin IVA por la pieza\./g, " MXN before VAT for the part."],
  [/ MXN sin IVA por las (\d+) piezas\./g, " MXN before VAT for the $1 parts."],
  [/finish: lijado de bordes/g, "finish: edge sanding"],
  [/finish: sellador \/ barniz/g, "finish: sealer / varnish"],
  [/finish: pintura/g, "finish: paint"],
  [/finish: pulido \(acrílico \/ metal\)/g, "finish: polishing (acrylic / metal)"],
  [/Total aproximado corte \+ LED: /g, "Approximate total cutting + LED: "],
  [/ MXN sin IVA/g, " MXN before VAT"],
  [/ con IVA\)/g, " with VAT)"],
  [/Material: lo indico en el campo Material\./g, "Material: see the Material field."],
  [/Referencia HETNA: /g, "HETNA reference: "],
  [/; el taller da el precio final\./g, "; the shop gives the final price."],
]

export function comentarioEnIdioma(texto: string, ingles: boolean): string {
  if (!ingles || !texto) return texto
  let t = texto
  for (const [re, rep] of FRASES_EN) t = typeof rep === "string" ? t.replace(re, rep) : t.replace(re, rep as (m: string, ...g: string[]) => string)
  return t
}

/** Ronda 10: en /us los campos prellenados de la solicitud (pieza, cantidad, acabado) en inglés. */
const PIEZA_EN: Record<string, string> = { "Pieza a la medida": "Custom part", "Pieza maquinada": "Machined part" }
const ACABADO_EN: Record<string, string> = {
  "Sin acabado (tal como sale de la máquina)": "No finish (as it comes off the machine)",
  Lijado: "Sanding",
  Pulido: "Polishing",
  "Pintura o barniz": "Paint or varnish",
}
export function cantidadEnIdioma(n: number, ingles: boolean): string {
  return ingles ? `${n} ${n === 1 ? "part" : "parts"}` : `${n} ${n === 1 ? "pieza" : "piezas"}`
}
export function piezaEnIdioma(pieza: string, ingles: boolean): string {
  return ingles ? PIEZA_EN[pieza] || pieza : pieza
}
/** Sólo el texto que se ve: el valor del select de acabado sigue siendo el de la lista en español. */
export function acabadoEnIdioma(acabado: string, ingles: boolean): string {
  return ingles ? ACABADO_EN[acabado] || acabado : acabado
}

/**
 * Ronda 11 (Marisol, Raúl, Luis): el comentario llevaba el rango SIN IVA y otro
 * c/u que el que vio el cliente, y sin el LED. Ahora lleva exactamente lo que
 * se ve en el estimado: total y c/u con IVA (con LED si lo pidió) y el rango.
 * `fmt` formatea pesos (el mismo `pesos` del estimador).
 */
export function lineaEstimado(
  v: { totalConIva: number; cuConIva: number; minConIva: number; maxConIva: number },
  fmt: (n: number) => string,
  led?: { totalConIva: number } | null
): string {
  return `Estimado HETNA de referencia (con IVA): ≈ ${fmt(v.totalConIva)} MXN en total (≈ ${fmt(v.cuConIva)} por pieza; puede variar entre ${fmt(v.minConIva)} y ${fmt(v.maxConIva)} según el taller).${led ? ` Incluye LED: ≈ ${fmt(led.totalConIva)} con IVA.` : ""}`
}

/** Frase del archivo para el comentario: sólo dice "va adjunto" si de verdad hay archivo. */
export function fraseArchivo(hayArchivo: boolean): string {
  return hayArchivo ? "El archivo va adjunto." : "Sin archivo por ahora; las medidas van arriba."
}

/**
 * Ronda 11 (Fernando, Beto): un estimado sin archivo marcaba "Tengo archivo
 * profesional". Sólo con archivo real (subido o generado) se marca; con
 * medidas, "Sólo tengo medidas".
 */
export function opcionArchivoInicial(p?: { archivos?: unknown[]; archivo?: string; medidas?: string } | null): string {
  if (!p) return ""
  if ((p.archivos && p.archivos.length > 0) || p.archivo) return "Tengo archivo profesional"
  return p.medidas ? "Sólo tengo medidas" : ""
}
