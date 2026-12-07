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
