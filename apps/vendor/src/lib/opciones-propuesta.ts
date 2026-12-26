// Respuestas ya escritas para la propuesta (24 dic 2026): el taller las toca en vez
// de redactarlas; las puede cambiar después.
//
// Garantía: la ley no deja ofrecer menos de 90 días al consumidor (Ley Federal de
// Protección al Consumidor, art. 77), por eso no hay opción más corta.
export const GARANTIAS: [string, string][] = [
  ["90 días", "90 días contra defectos de fabricación: se repara o se repone sin costo"],
  ["6 meses", "6 meses contra defectos de fabricación: se repara o se repone sin costo"],
  ["1 año", "1 año contra defectos de fabricación: se repara o se repone sin costo"],
]

/** Sin Mercado Pago conectado sólo se puede cobrar así: es como paga el cliente en HETNA. */
export const PAGO_POR_HETNA = "Pago completo al elegir la propuesta; HETNA lo entrega al taller cuando se confirma la entrega"

// El porcentaje es el mismo de «Anticipo para empezar»: no pueden decir cosas distintas
const PAGOS_DIRECTOS: [string, string, number][] = [
  ["50% y 50%", "50% para empezar y 50% antes de entregar", 50],
  ["30% y 70%", "30% para empezar y 70% antes de entregar", 30],
  ["70% y 30%", "70% para empezar y 30% antes de entregar", 70],
  ["Pago completo", "Pago completo al elegir la propuesta", 100],
]

export const opcionesPago = (directo: boolean): [string, string, number][] =>
  directo ? PAGOS_DIRECTOS : [["Pago protegido por HETNA", PAGO_POR_HETNA, 100]]

/** Cuando HETNA cobra siempre: una opción que pedía anticipo ya no aplica; lo escrito a mano se respeta. */
export function condicionesSiCobraHetna(condiciones: string): string {
  return PAGOS_DIRECTOS.some(([, texto, pct]) => texto === condiciones && pct < 100) ? PAGO_POR_HETNA : condiciones
}

/** Al cambiar el anticipo: si las condiciones eran una de las opciones, se cambian con él; lo escrito a mano se respeta. */
export function condicionesConAnticipo(condiciones: string, anticipo: number): string {
  if (!PAGOS_DIRECTOS.some(([, texto]) => texto === condiciones)) return condiciones
  return PAGOS_DIRECTOS.find(([, , pct]) => pct === anticipo)?.[1] || condiciones
}
