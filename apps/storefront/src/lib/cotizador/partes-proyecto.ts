// Estimado por partes de un proyecto de muebles: además del corte y el tablero, el
// cliente pide que el taller le cotice canto, herrajes, armado, instalación y flete.
// Lo que marque se agrega a la descripción de la solicitud y se le pide al taller
// el precio de cada parte por separado.

/** Del diseño: metros de canto, cuántos muebles y si lleva herrajes. */
export type PartesProyecto = { cantoM?: number; muebles?: number; herrajes?: boolean }

export type ParteProyecto = "canto" | "herrajes" | "armado" | "instalacion" | "flete"
type Parte = { id: ParteProyecto; nombre: string; dato: (p: PartesProyecto) => string; nota: (p: PartesProyecto) => string }
export const PARTES: Parte[] = [
  { id: "canto", nombre: "Canto de PVC", dato: (p) => (p.cantoM ? `${p.cantoM} m` : ""), nota: (p) => (p.cantoM ? "enchapar las orillas que dice la lista de corte" : "enchapar las orillas") },
  { id: "herrajes", nombre: "Herrajes", dato: () => "", nota: (p) => (p.herrajes ? "bisagras, correderas y uniones de la lista" : "bisagras, correderas y uniones") },
  { id: "armado", nombre: "Armado", dato: (p) => (p.muebles ? `${p.muebles} ${p.muebles === 1 ? "mueble" : "muebles"}` : ""), nota: () => "en el taller" },
  { id: "instalacion", nombre: "Instalación", dato: () => "", nota: () => "en tu casa" },
  { id: "flete", nombre: "Flete", dato: () => "", nota: () => "a tu domicilio" },
]
const IDS = new Set<string>(PARTES.map((x) => x.id))
export const esParte = (x: unknown): x is ParteProyecto => typeof x === "string" && IDS.has(x)

/** Lo que se agrega a la descripción para el taller: "Cotízame también: canto de PVC (33.8 m): …; armado (6 muebles): en el taller. …" */
export function textoPartes(elegidas: ParteProyecto[], p: PartesProyecto) {
  const xs = PARTES.filter((x) => elegidas.includes(x.id)).map((x) => {
    const d = x.dato(p)
    return `${x.nombre.replace(/^./, (c) => c.toLowerCase())}${d ? ` (${d})` : ""}: ${x.nota(p)}`
  })
  return xs.length ? `Cotízame también: ${xs.join("; ")}. Pon el precio de cada parte por separado en tu propuesta.` : ""
}

/** Las partes de un mueble del generador (canto de todas las copias; herrajes = cualquier compra que no sea canto). */
export function partesDeMueble(m: { cantoMetros: number; compras: { nombre: string }[] }, muebles: number, copias = 1): PartesProyecto {
  return { cantoM: m.cantoMetros * copias, muebles, herrajes: m.compras.some((c) => !/^Canto/.test(c.nombre)) }
}

export const MAX_DESCRIPCION = 3000
/** La descripción con sus añadidos (partes, factura) al final: se recorta lo que escribió el cliente, nunca los añadidos. */
export function descripcionCon(d: string, extras: string[]) {
  const extra = extras.filter(Boolean).join("\n\n")
  if (!extra) return d.slice(0, MAX_DESCRIPCION)
  const cabe = Math.max(0, MAX_DESCRIPCION - extra.length - 2)
  const base = d.slice(0, cabe).trimEnd()
  return (base ? `${base}\n\n${extra}` : extra).slice(0, MAX_DESCRIPCION)
}

// Fase B3: el taller desglosa su precio total en estas partes (packages/api
// lib/licitacion-propuesta.ts PARTES_DESGLOSE); el cliente compara parte por parte.
export const PARTES_DESGLOSE = [
  ["corte", "Corte y tablero"],
  ["canto", "Canto"],
  ["herrajes", "Herrajes"],
  ["armado", "Armado"],
  ["instalacion", "Instalación"],
  ["flete", "Flete"],
] as const
export type ParteDesglose = (typeof PARTES_DESGLOSE)[number][0]
export type Desglose = Partial<Record<ParteDesglose, number>>
/** Las partes que trae al menos una de las propuestas, en orden. */
export const partesConMonto = (ds: (Desglose | null | undefined)[]) => PARTES_DESGLOSE.filter(([k]) => ds.some((d) => (d?.[k] || 0) > 0))
