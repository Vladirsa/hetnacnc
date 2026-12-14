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

// «verificar id»: id del endpoint de Wan 2.2 imagen→video en fal; confírmalo en
// la página del modelo en fal.ai antes de usarlo. Se cambia con FAL_WAN_MODELO.
export const FAL_WAN_POR_OMISION = "fal-ai/wan/v2.2-a14b/image-to-video"
export const modeloWan = () => (process.env.FAL_WAN_MODELO || "").trim() || FAL_WAN_POR_OMISION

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
  // Parámetros mínimos (prompt + image_url); «verificar» los extra en la página del modelo.
  const r = await fal(modeloWan(), { prompt, image_url: imagenUrl }, topeMin)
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
