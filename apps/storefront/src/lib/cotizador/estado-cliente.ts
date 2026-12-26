// Dónde está el cliente cuando cotiza desde /us (dic 2026). Escribe su estado
// («TX», «texas», «Jalisco») y al taller le llega sin dudas de qué país es.
import { ESTADOS } from "./asistente"

export const SUFIJO_EUA = ", EE. UU."

const EUA: Record<string, string> = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut",
  DE: "Delaware", DC: "Washington, D.C.", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois",
  IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland",
  MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana",
  NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York",
  NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania",
  PR: "Puerto Rico", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas",
  UT: "Utah", VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
}
export const ESTADOS_EUA = Object.values(EUA)

const llano = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[.,]/g, "").replace(/\s+/g, " ").trim().toLowerCase()

/** «tx» → «Texas, EE. UU.»; «nuevo leon» → «Nuevo León»; lo que no se reconoce va como lo escribió. */
export function estadoDesdeUs(escrito: string): string {
  const limpio = escrito.replace(/\s+/g, " ").trim()
  const x = llano(limpio)
  if (!x) return ""
  const mexico = ESTADOS.find((e) => llano(e) === x)
  if (mexico) return mexico
  const eua = EUA[x.toUpperCase()] || ESTADOS_EUA.find((e) => llano(e) === x)
  return eua ? `${eua}${SUFIJO_EUA}` : limpio.slice(0, 60)
}
