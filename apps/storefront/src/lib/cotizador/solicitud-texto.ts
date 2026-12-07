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
export function textoFactura(rfc: string, razon: string): string {
  const r = rfc.trim().toUpperCase()
  const z = razon.trim()
  const datos = [r && `RFC ${r}`, z && `razón social ${z}`].filter(Boolean).join(", ")
  return `Necesito factura (CFDI)${datos ? `: ${datos}` : ""}. La factura la emite el taller que haga el trabajo.`
}
