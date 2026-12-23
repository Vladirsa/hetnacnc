// Uso de las herramientas del Estudio para el tablero semanal (qué herramienta
// trae visitas, descargas, cotizaciones y fabricación). Las acciones avisan con
// un evento del navegador y ContarUsoHerramienta (en la página de la
// herramienta) lo cuenta; así ninguna herramienta tiene que saber del tablero.
// abrio: una persona la abrió (antes «vista», que contaba también a los robots);
// diseno: cambió algo del panel o subió un archivo; precio: vio el precio aproximado
export const EVENTOS_USO = ["abrio", "diseno", "precio", "descarga", "cotizar", "fabricar", "correo", "cam"] as const
export type EventoUso = (typeof EVENTOS_USO)[number]
export const EVENTO_USO = "hetna-uso-herramienta"

/** Avisa que pasó algo en la herramienta abierta (no hace nada fuera del navegador). */
export function avisarUso(evento: EventoUso) {
  if (typeof window === "undefined") return
  try {
    window.dispatchEvent(new CustomEvent(EVENTO_USO, { detail: evento }))
  } catch {
    // es una estadística: nunca rompe la herramienta
  }
}
