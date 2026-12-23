// @ts-nocheck
// Modelo de video de las escenas del Estudio (Social Hub). Se elige en la
// tarjeta del Estudio (campo «video»):
//   - "seedance" (por omisión, y lo viejo sin campo): como antes, Seedance en
//     Higgsfield si ESTUDIO_MOTOR=higgsfield; si no, el modelo de fal de siempre.
//   - "wan": Wan 2.2 imagen→video en fal.ai.
//   - "auto": Wan si FAL_KEY está puesta; si no, Seedance.
// Si Wan falla en una escena (error, tiempo agotado, sin llave), esa escena se
// hace con Seedance y queda en el log: ningún video se queda sin clip.
// Costo: según tarifa de fal.
import { fal, falListo } from "./fal"

export const MODELOS_VIDEO = ["auto", "wan", "seedance"] as const
export type ModeloVideo = (typeof MODELOS_VIDEO)[number]

// Endpoint de Wan 2.2 imagen→video en fal (verificado en el catálogo de fal el
// 23 dic 2026). fal lo retira el 4 ene 2027 y nombra como reemplazo a H3 Max, que
// acepta la misma entrada mínima (prompt + image_url): desde ese día se usa el
// reemplazo. Se cambia cuando se quiera con FAL_WAN_MODELO.
export const FAL_WAN_POR_OMISION = "fal-ai/wan/v2.2-a14b/image-to-video"
export const FAL_WAN_REEMPLAZO = "minimax/h3-max/image-to-video"
export const FAL_WAN_RETIRO = "2027-01-04"
export const modeloWan = (hoy = new Date()) =>
  (process.env.FAL_WAN_MODELO || "").trim() || (hoy.toISOString().slice(0, 10) >= FAL_WAN_RETIRO ? FAL_WAN_REEMPLAZO : FAL_WAN_POR_OMISION)

// Resoluciones que acepta cada endpoint (campo «resolution», del catálogo de fal).
// De un endpoint que no está aquí no se sabe: no se manda y usa la suya.
const RESOLUCIONES: [RegExp, string[]][] = [
  [/^fal-ai\/wan\/v2\.2-a14b\//, ["480p", "580p", "720p"]],
  [/^minimax\/h3-max\//, ["480P", "768P", "1080P"]],
]
/** Resolución a pedir (ESTUDIO_RESOLUCION_VIDEO, por omisión 480p: la más barata); null = no mandarla. */
export function resolucionPara(modelo: string, pedida = (process.env.ESTUDIO_RESOLUCION_VIDEO || "").trim() || "480p"): string | null {
  const lista = RESOLUCIONES.find(([re]) => re.test(modelo))?.[1]
  return lista?.find((r) => r.toLowerCase() === pedida.toLowerCase()) || null
}

/** Lo que cobra fal por un clip de la ruta «wan» (5 s por clip; USD por segundo con FAL_WAN_USD_SEG). */
export function usdClipWan(modelo = modeloWan()) {
  const n = Number(process.env.FAL_WAN_USD_SEG)
  const seg = Number.isFinite(n) && n > 0 ? n : modelo === FAL_WAN_REEMPLAZO ? 0.05 : 0.08
  return +(5 * seg).toFixed(3)
}

/** Lo guardado en la config del Estudio, normalizado (lo viejo sin campo = "seedance"). */
export const normalizarVideo = (v: unknown): ModeloVideo => (MODELOS_VIDEO.includes(v as ModeloVideo) ? (v as ModeloVideo) : "seedance")

/** Qué modelo intentar primero para este video. */
export function proveedorVideo(cfgVideo: unknown): "wan" | "seedance" {
  const v = normalizarVideo(cfgVideo)
  if (v === "seedance") return "seedance"
  return falListo() ? "wan" : "seedance"
}

/** Una escena con Wan 2.2 en fal. Regresa la url del clip o lanza error. */
export async function escenaWan(prompt: string, imagenUrl: string, topeMin = 12): Promise<string> {
  if (!falListo()) throw new Error("Falta FAL_KEY")
  const modelo = modeloWan()
  const res = resolucionPara(modelo)
  const r = await fal(modelo, { prompt, image_url: imagenUrl, ...(res ? { resolution: res } : {}) }, topeMin)
  const url = r?.video?.url
  if (!url) throw new Error("Wan no regresó video")
  return url
}

/**
 * Hace el clip de una escena con el modelo elegido y Seedance de respaldo.
 * `seedance` es el camino de siempre (Higgsfield o fal) y regresa la url.
 */
export async function clipEscena(
  cfgVideo: unknown,
  p: { prompt: string; imagen: string },
  seedance: () => Promise<string | null>,
  logger?: { warn: (m: string) => void },
  wan: (prompt: string, imagen: string) => Promise<string> = escenaWan
): Promise<{ url: string | null; modelo: "wan" | "seedance" }> {
  if (proveedorVideo(cfgVideo) === "wan") {
    try {
      return { url: await wan(p.prompt, p.imagen), modelo: "wan" }
    } catch (e) {
      logger?.warn(`[estudio] Wan falló (${(e as Error).message}); esta escena va con Seedance`)
    }
  }
  return { url: await seedance(), modelo: "seedance" }
}
