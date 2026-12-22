// Las herramientas de Fiestas y Navidad nacieron para láser y MDF. Aquí va lo que cambia cuando
// se eligen otra máquina: qué detalles ya no salen y qué consejos de material aplican. Pura.
import type { P } from "./geo2d"
import { area, desplazarC, exteriores } from "./poligonos"
import { type ProcesoCorte, esMetal } from "./procesoCorte"

const r1 = (x: number) => Math.round(x * 10) / 10

/**
 * Lo que la máquina no puede cortar en estas piezas: huecos más angostos que `minimo` y trazos
 * de material más delgados que eso (se abre la figura: lo que se pierde es lo delgado).
 */
export function avisoMinimos(cortes: P[][][], minimo: number, proceso?: ProcesoCorte): string[] {
  // (en láser CO₂ los diseños ya nacen con sus mínimos y el corte es de 0.15 mm)
  if (proceso === "co2") return []
  let huecos = 0, delgadas = 0, partidas = 0
  for (const corte of cortes) {
    // (las rendijas de menos de 2 mm² entre letra y riel se cierran solas y no cambian el diseño)
    huecos += corte.filter((c) => area(c) < -2 && !desplazarC([[...c].reverse()], -minimo / 2 + 0.02).length).length
    if (exteriores(corte).length > 1) partidas++
    const total = (q: P[][]) => q.reduce((s, c) => s + area(c), 0)
    const abierta = desplazarC(desplazarC(corte, -minimo / 2 + 0.02), minimo / 2 - 0.02)
    // (las puntas de estrellas y letras siempre pierden un poco: no cuentan)
    if (total(abierta) < total(corte) * 0.94) delgadas++
  }
  const out: string[] = []
  if (partidas) out.push("Con este grueso una pieza queda en partes: agranda el diseño, usa lámina más delgada o cambia la letra.")
  if (huecos) out.push(`${huecos === 1 ? "Hay 1 hueco" : `Hay ${huecos} huecos`} de menos de ${r1(minimo)} mm, lo mínimo de tu máquina: se van a cerrar. Agranda la pieza o usa una letra más abierta.`)
  if (delgadas) out.push(`Hay partes de menos de ${r1(minimo)} mm de ancho, lo mínimo de tu máquina: pueden quemarse o romperse. Agranda la pieza o usa una letra más gruesa.`)
  return out
}

/** Las esferas con nombre crecen en proporción a su ancho: su pared más delgada es el 2.5 % de él. */
export function avisoEsfera(D: number, minimo: number): string[] {
  const necesita = Math.ceil(minimo / 0.025 / 10) * 10
  return D >= necesita || minimo <= 1.5 ? [] : [`Tu máquina corta detalles de ${r1(minimo)} mm o más: haz la esfera de ${necesita} mm de ancho o más para que salgan los calados.`]
}

/** Cambia los consejos de MDF por los del material de la máquina elegida. */
export function avisosDeMaterial(avisos: string[], proceso: ProcesoCorte): string[] {
  if (proceso === "co2" || proceso === "router") return avisos
  return avisos.flatMap((a) => {
    if (a.startsWith("Para pastel:"))
      return [esMetal(proceso) ? "Para pastel: usa acero inoxidable 304 y quita la rebaba. La lámina negra se oxida y no es apta para alimentos." : "Para pastel: la impresión guarda residuos entre capas; pon una base (oblea o papel) entre el palito y el pastel."]
    if (a.startsWith("Corta la silueta y graba el nombre.")) return ["Corta la silueta y marca el nombre. Quita la rebaba de la orilla para que no maltrate las hojas; el listón pasa por el barreno."]
    if (a.startsWith("En MDF de 3 mm, cartulina o vinil.")) return ["Pasa un cordón por los barrenos de arriba y cuelga varios en fila."]
    // (el trazo delgado sólo es frágil en MDF)
    if (a.startsWith("Con trazo de menos de 2.5 mm")) return []
    return [a]
  })
}

/** Kerf y holgura de partida de los encastres. En plasma y 3D se dibuja la ranura ya con su holgura. */
export const ENCASTRE_DE: Record<ProcesoCorte, { kerf: string; holgura: string; puente: string }> = {
  co2: { kerf: "0.15", holgura: "0.1", puente: "3" },
  fibra: { kerf: "0.1", holgura: "0.1", puente: "3" },
  router: { kerf: "0", holgura: "0.1", puente: "3" },
  plasma: { kerf: "0", holgura: "0.8", puente: "4" },
  "3d": { kerf: "0", holgura: "0.2", puente: "3" },
}
