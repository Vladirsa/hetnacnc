// @ts-nocheck
// Voz de los videos del Social Hub con ElevenLabs (la más natural) y MiniMax en
// fal.ai como respaldo. Se elige en la tarjeta del Estudio (campo «voz»):
//   - "auto" (por omisión): ElevenLabs si está configurado; si no, MiniMax.
//   - "elevenlabs": ElevenLabs (si falta la llave, MiniMax).
//   - "minimax": siempre MiniMax, como antes.
// Si ElevenLabs falla en una frase (cuota, llave inválida, red), esa frase se
// hace con MiniMax y queda en el log: el video nunca se queda sin voz.
//
// Variables (opcionales): ELEVENLABS_API_KEY (la misma del WhatsApp),
// ELEVENLABS_VOZ_VIDEO (id de la voz para videos; si no, ELEVENLABS_VOZ),
// ELEVENLABS_VOZ_VIDEO_EN (voz para videos en inglés), ELEVENLABS_MODELO
// (por omisión eleven_multilingual_v2). Costo: según tu plan de ElevenLabs.
import fs from "fs"

const XI = "https://api.elevenlabs.io/v1"
export const VOCES_VIDEO = ["auto", "elevenlabs", "minimax"] as const
export type VozVideo = (typeof VOCES_VIDEO)[number]

const llave = () => (process.env.ELEVENLABS_API_KEY || "").trim()
export const vozVideoId = (idioma: "es" | "en" = "es") =>
  ((idioma === "en" && process.env.ELEVENLABS_VOZ_VIDEO_EN) || process.env.ELEVENLABS_VOZ_VIDEO || process.env.ELEVENLABS_VOZ || "").trim()
export const elevenVideoListo = (idioma: "es" | "en" = "es") => !!llave() && !!vozVideoId(idioma)

/** Lo guardado en la config del Estudio, normalizado (lo viejo sin campo = "auto"). */
export const normalizarVoz = (v: unknown): VozVideo => (VOCES_VIDEO.includes(v as VozVideo) ? (v as VozVideo) : "auto")

/** Qué proveedor usar para este video. */
export function proveedorVozVideo(cfgVoz: unknown, idioma: "es" | "en" = "es"): "elevenlabs" | "minimax" {
  const v = normalizarVoz(cfgVoz)
  if (v === "minimax") return "minimax"
  return elevenVideoListo(idioma) ? "elevenlabs" : "minimax"
}

export type Palabra = { palabra: string; inicio: number; fin: number }

/** Pasa la alineación por letra de ElevenLabs a tiempos por palabra. */
export function palabrasDeAlineacion(al: any): Palabra[] {
  const ch: string[] = al?.characters || []
  const ini: number[] = al?.character_start_times_seconds || []
  const fin: number[] = al?.character_end_times_seconds || []
  const out: Palabra[] = []
  let cur: Palabra | null = null
  for (let i = 0; i < ch.length; i++) {
    if (/\s/.test(ch[i])) {
      if (cur) out.push(cur)
      cur = null
      continue
    }
    if (!cur) cur = { palabra: "", inicio: Number(ini[i]) || 0, fin: Number(fin[i]) || 0 }
    cur.palabra += ch[i]
    cur.fin = Number(fin[i]) || cur.fin
  }
  if (cur) out.push(cur)
  return out
}

/** ElevenLabs con tiempos por palabra. Devuelve el mp3 y su duración. */
export async function ttsEleven(texto: string, o: { idioma?: "es" | "en"; velocidad?: number } = {}) {
  const voz = vozVideoId(o.idioma || "es")
  if (!llave() || !voz) throw new Error("ElevenLabs no está configurado")
  const r = await fetch(`${XI}/text-to-speech/${encodeURIComponent(voz)}/with-timestamps?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": llave(), "Content-Type": "application/json" },
    body: JSON.stringify({
      text: texto,
      model_id: process.env.ELEVENLABS_MODELO || "eleven_multilingual_v2",
      voice_settings: { stability: 0.5, similarity_boost: 0.8, ...(o.velocidad && o.velocidad !== 1 ? { speed: o.velocidad } : {}) },
    }),
    signal: AbortSignal.timeout(90_000),
  })
  if (!r.ok) throw new Error(`ElevenLabs respondió ${r.status}`)
  const j: any = await r.json()
  if (!j?.audio_base64) throw new Error("ElevenLabs no regresó audio")
  const palabras = palabrasDeAlineacion(j.alignment || j.normalized_alignment)
  const segundos = palabras.length ? palabras[palabras.length - 1].fin : 0
  return { audio: Buffer.from(j.audio_base64, "base64"), segundos, palabras }
}

/**
 * Una frase hablada en `archivo` (mp3). Intenta ElevenLabs si toca; si falla,
 * usa `minimax` (la función que ya hacía la voz) y lo deja en el log.
 */
export async function vozFrase(
  texto: string,
  archivo: string,
  o: { proveedor: "elevenlabs" | "minimax"; minimax: () => Promise<{ costo: number }>; idioma?: "es" | "en"; velocidad?: number; logger?: any }
): Promise<{ costo: number; proveedor: "elevenlabs" | "minimax"; palabras?: Palabra[] }> {
  if (o.proveedor === "elevenlabs") {
    try {
      const v = await ttsEleven(texto, { idioma: o.idioma, velocidad: o.velocidad })
      fs.writeFileSync(archivo, v.audio)
      return { costo: 0, proveedor: "elevenlabs", palabras: v.palabras }
    } catch (e) {
      o.logger?.warn?.(`[voz-video] ElevenLabs falló (${(e as Error).message}); uso MiniMax en esta frase`)
    }
  }
  const m = await o.minimax()
  return { costo: m.costo, proveedor: "minimax" }
}
