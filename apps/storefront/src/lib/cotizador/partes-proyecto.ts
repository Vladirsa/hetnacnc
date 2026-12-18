// Estimado por partes de un proyecto de muebles: además del corte y el tablero, el
// cliente pide que el taller le cotice canto, herrajes, armado, instalación y flete.
// Lo que marque se agrega a la descripción de la solicitud, y el taller pone cada
// parte por separado en su propuesta.

/** Del diseño: metros de canto, cuántos muebles y si lleva herrajes. */
export type PartesProyecto = { cantoM?: number; muebles?: number; herrajes?: boolean }

export type ParteProyecto = "canto" | "herrajes" | "armado" | "instalacion" | "flete"
export const PARTES: { id: ParteProyecto; texto: (p: PartesProyecto) => string; nota: string }[] = [
  { id: "canto", texto: (p) => (p.cantoM ? `Canto de PVC (${p.cantoM} m)` : "Canto de PVC"), nota: "enchapar las orillas que dice la lista de corte" },
  { id: "herrajes", texto: () => "Herrajes", nota: "bisagras, correderas y uniones de la lista" },
  { id: "armado", texto: (p) => (p.muebles ? `Armado (${p.muebles} ${p.muebles === 1 ? "mueble" : "muebles"})` : "Armado"), nota: "en el taller" },
  { id: "instalacion", texto: () => "Instalación", nota: "en tu casa" },
  { id: "flete", texto: () => "Flete", nota: "a tu domicilio" },
]
/** Lo que se agrega a la descripción para el taller: "Cotízame también: canto de PVC (33.8 m), armado (6 muebles)." */
export function textoPartes(elegidas: ParteProyecto[], p: PartesProyecto) {
  const xs = PARTES.filter((x) => elegidas.includes(x.id)).map((x) => `${x.texto(p).replace(/^./, (c) => c.toLowerCase())}: ${x.nota}`)
  return xs.length ? `Cotízame también: ${xs.join("; ")}. Pon cada parte por separado en tu propuesta.` : ""
}
