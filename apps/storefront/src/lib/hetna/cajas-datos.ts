// Lee el catálogo y los parámetros del servicio de cajas (infra/cajas).
// Sólo servidor: carga los textos de las 178 cajas (cajas-textos.ts).
import { CAJAS_URL, type EsquemaCajas, type GeneradorCajas, type GrupoCajas } from "./cajas"
import { CAJAS_EN, CAJAS_ES, ETIQUETAS_CAJA } from "./cajas-textos"

// Correcciones al español del servicio (cajas-textos.ts)
const conTexto = <G extends GeneradorCajas>(g: G): G => ({ ...g, ...CAJAS_ES[g.id] })

/**
 * El servicio traducía la ayuda vacía y devolvía la cabecera del archivo de
 * traducción («Project-Id-Version: boxes.py…», con el correo del traductor).
 */
const ayudaLimpia = (t: string) => (/^Project-Id-Version/.test(t || "") ? "" : t || "")

/** El grupo propio de la caja repite su nombre de origen («Ajustes de la hucha…», «Lamp Settings»): si aquí se llama distinto, dice «Medidas». */
export const tituloGrupo = (id: string, titulo: string) => {
  if (/Hole Plate Settings$/.test(titulo)) return "Rejilla"
  if (/^(options|\w+ Settings)$/.test(titulo)) return "Medidas"
  const original = titulo.replace(/^Ajustes (de la|de los|de las|del|de) /, "")
  return CAJAS_ES[id]?.nombre && original !== titulo && !AJUSTES_COMUNES.test(original) ? "Medidas" : titulo
}
// Grupos que comparten muchas cajas: ésos conservan su nombre
const AJUSTES_COMUNES = /^(unión|uniones|cantos?|flexión|tapas?|bisagras?|relleno|gancho$|separadores|ranuras|muescas)\b/

const cabeceras = { headers: { Accept: "application/json" }, next: { revalidate: 3600 } } as const

export async function listarCajas(): Promise<{ grupos: GrupoCajas[]; generadores: GeneradorCajas[] }> {
  if (!CAJAS_URL) return { grupos: [], generadores: [] }
  try {
    const r = await fetch(`${CAJAS_URL}/generadores`, cabeceras)
    if (!r.ok) return { grupos: [], generadores: [] }
    const d = (await r.json()) as { grupos: GrupoCajas[]; generadores: GeneradorCajas[] }
    return { ...d, generadores: d.generadores.map(conTexto) }
  } catch {
    return { grupos: [], generadores: [] }
  }
}

/**
 * ¿La caja existe aunque el servicio no conteste? Con el servicio caído la página
 * debe dar error pasajero (5xx), no «no existe» (404): con un 404 Google la borra.
 */
export const cajaConocida = (id: string) => !!CAJAS_URL && Object.hasOwn(CAJAS_EN, id)

export async function esquemaCaja(id: string): Promise<EsquemaCajas | null> {
  if (!CAJAS_URL || !/^[A-Za-z0-9]+$/.test(id)) return null
  try {
    const r = await fetch(`${CAJAS_URL}/generadores/${id}`, cabeceras)
    if (!r.ok) return null
    const e = conTexto((await r.json()) as EsquemaCajas)
    return { ...e, grupos: e.grupos.map((g) => ({ ...g, titulo: tituloGrupo(e.id, g.titulo), args: g.args.map((a) => ({ ...a, etiqueta: ETIQUETAS_CAJA[e.id]?.[a.nombre]?.[0] ?? a.etiqueta, ayuda: ayudaLimpia(a.ayuda) })) })) }
  } catch {
    return null
  }
}
