// @ts-nocheck
// Voz en el WhatsApp de HETNA (pedido de Vlado, 29 nov 2026: «que sea el mejor,
// el que se escuche más natural»).
//
// 1) Audios que llegan: se convierten a texto y siguen el mismo camino que un
//    mensaje escrito (Agente, solicitud, propuesta del taller…). En la plática
//    quedan con 🎤 al principio para que el Agente sepa que fue audio.
// 2) Notas de voz que salen: el Agente manda primero su texto (con las ligas) y
//    después la misma idea hablada, sin ligas ni folios. Sólo cuando conviene
//    (ver motivoVoz): si el cliente mandó audio o al primer contacto de un taller.
//
// Proveedores (se elige solo, el primero que esté configurado):
//   - ElevenLabs (el más natural; de pago): ELEVENLABS_API_KEY y ELEVENLABS_VOZ
//     (id de la voz, por ejemplo una voz mexicana de su biblioteca). Modelos:
//     ELEVENLABS_MODELO (por omisión eleven_multilingual_v2) y
//     ELEVENLABS_STT_MODELO (por omisión scribe_v2).
//   - RunPod de la Fábrica (Kokoro para hablar, Whisper para escuchar; centavos).
//     La primera vez del día tarda en arrancar (30 s a 1 min).
// WHATSAPP_VOZ=off apaga las notas de voz (los audios se siguen entendiendo).
import { getSignedDownloadUrl, uploadFile } from "./backblaze"

const XI = "https://api.elevenlabs.io/v1"
export const PREFIJO_AUDIO = "🎤 "
const MAX_HABLADO = 650 // ~40 segundos

const llaveXi = () => process.env.ELEVENLABS_API_KEY || ""
export const elevenListo = () => !!llaveXi()
export const vozActiva = () => (process.env.WHATSAPP_VOZ || "").toLowerCase() !== "off"
const runpod = () => {
  const { runpodListo } = require("./fabrica/runpod")
  return runpodListo()
}

/** Quién habla: "elevenlabs" | "kokoro" | null (sin voz configurada). */
export function proveedorVoz() {
  if (elevenListo() && process.env.ELEVENLABS_VOZ) return "elevenlabs"
  if (runpod()) return "kokoro"
  return null
}
/** Quién escucha: "elevenlabs" | "whisper" | null. */
export function proveedorOido() {
  if (elevenListo()) return "elevenlabs"
  if (runpod()) return "whisper"
  return null
}

export const esAudio = (texto?: string | null) => String(texto || "").startsWith(PREFIJO_AUDIO.trim())

/**
 * El texto que se dice en voz alta: sin ligas, sin formato de WhatsApp, sin
 * emojis y corto. "" si no queda nada que valga la pena decir.
 */
export function textoParaVoz(texto: string) {
  let t = String(texto || "")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/\b(?:aquí|aqui|en esta liga|en la liga|liga|enlace)\s*:\s*/gi, "")
    .replace(/[*_~`]/g, "")
    .replace(/\p{Extended_Pictographic}|️|‍/gu, "")
    .replace(/\s*\n+\s*/g, ". ")
    .replace(/\s*:\s*\./g, ".")
    .replace(/\s{2,}/g, " ")
    .replace(/(\.\s*){2,}/g, ". ")
    .replace(/\s+([.,;:])/g, "$1")
    .trim()
  if (t.length > MAX_HABLADO) {
    const corte = t.slice(0, MAX_HABLADO)
    const fin = Math.max(corte.lastIndexOf(". "), corte.lastIndexOf("? "), corte.lastIndexOf("! "))
    t = (fin > 200 ? corte.slice(0, fin + 1) : corte.replace(/\s+\S*$/, "") + ".").trim()
  }
  return t.replace(/^[.,;:\s]+/, "").length >= 25 ? t.replace(/^[.,;:\s]+/, "") : ""
}

/** ¿Va nota de voz después de este texto? Devuelve el motivo o null. */
export function motivoVoz(o: { ultimoCliente?: string | null; quien?: string | null; yaBienvenida?: boolean }) {
  if (esAudio(o.ultimoCliente)) return "contesta_audio"
  if (o.quien === "taller" && !o.yaBienvenida) return "bienvenida_taller"
  return null
}

// ---------------------------------------------------------------------
// Escuchar
// ---------------------------------------------------------------------

/** Audio (base64 de WhatsApp, normalmente ogg/opus) → texto. null si no se pudo. */
export async function transcribirAudio(base64: string, mimetype = "audio/ogg", logger?: any): Promise<string | null> {
  const datos = Buffer.from(String(base64 || "").replace(/^data:[^,]+,/, ""), "base64")
  if (!datos.length) return null
  if (elevenListo()) {
    try {
      const f = new FormData()
      f.append("model_id", process.env.ELEVENLABS_STT_MODELO || "scribe_v2")
      f.append("language_code", process.env.WHATSAPP_VOZ_IDIOMA || "es")
      f.append("tag_audio_events", "false")
      f.append("file", new Blob([datos], { type: mimetype.split(";")[0] || "audio/ogg" }), "audio.ogg")
      const r = await fetch(`${XI}/speech-to-text`, { method: "POST", headers: { "xi-api-key": llaveXi() }, body: f, signal: AbortSignal.timeout(90_000) })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(`ElevenLabs ${r.status}: ${JSON.stringify(d?.detail || d).slice(0, 300)}`)
      const t = String(d?.text || "").trim()
      if (t) return t
      logger?.warn?.("[whatsapp-voz] ElevenLabs no encontró palabras en el audio")
    } catch (e) {
      logger?.warn?.(`[whatsapp-voz] ElevenLabs no pudo transcribir: ${(e as Error).message}`)
    }
  }
  // Respaldo (o sin ElevenLabs): Whisper en RunPod
  try {
    if (runpod()) {
      const clave = `whatsapp/audios/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.ogg`
      const sub = await uploadFile(datos, clave, mimetype.split(";")[0] || "audio/ogg")
      if (!sub.ok) throw new Error(sub.reason)
      const liga = await getSignedDownloadUrl(clave, 3600)
      if (!liga.ok) throw new Error(liga.reason)
      const { correr } = require("./fabrica/runpod")
      const out = await correr({ tarea: "transcribir", media_url: liga.url, idioma: "es" }, { logger, topeMin: 12 })
      const t = (out?.segmentos || []).map((s: any) => s.texto).join(" ").replace(/\s+/g, " ").trim()
      if (!t) logger?.warn?.("[whatsapp-voz] Whisper no encontró palabras en el audio")
      return t || null
    }
  } catch (e) {
    logger?.warn?.(`[whatsapp-voz] RunPod no pudo transcribir: ${(e as Error).message}`)
  }
  return null
}

// ---------------------------------------------------------------------
// Hablar
// ---------------------------------------------------------------------

/** Texto → audio listo para Evolution: base64 (mp3) o una liga. null si no hay voz. */
export async function sintetizarVoz(texto: string, logger?: any): Promise<string | null> {
  const p = proveedorVoz()
  if (!p || !texto) return null
  try {
    if (p === "elevenlabs") {
      const r = await fetch(`${XI}/text-to-speech/${encodeURIComponent(process.env.ELEVENLABS_VOZ || "")}?output_format=mp3_44100_128`, {
        method: "POST",
        headers: { "xi-api-key": llaveXi(), "Content-Type": "application/json", Accept: "audio/mpeg" },
        body: JSON.stringify({
          text: texto,
          model_id: process.env.ELEVENLABS_MODELO || "eleven_multilingual_v2",
          voice_settings: { stability: 0.5, similarity_boost: 0.8, style: 0.15, use_speaker_boost: true },
        }),
        signal: AbortSignal.timeout(60_000),
      })
      if (!r.ok) throw new Error(`ElevenLabs ${r.status}: ${(await r.text()).slice(0, 200)}`)
      return Buffer.from(await r.arrayBuffer()).toString("base64")
    }
    const { correr, VOZ } = require("./fabrica/runpod")
    const clave = `whatsapp/voz/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.wav`
    const out = await correr({ tarea: "voz", voz: process.env.WHATSAPP_VOZ_KOKORO || VOZ("es", "hombre"), idioma: "es", lotes: [{ frases: [texto], clave }] }, { logger, topeMin: 12 })
    const k = out?.lotes?.[0]?.clave || clave
    const liga = await getSignedDownloadUrl(k, 3600)
    if (!liga.ok) throw new Error(liga.reason)
    return liga.url
  } catch (e) {
    logger?.warn?.(`[whatsapp-voz] no se pudo hacer la voz: ${(e as Error).message}`)
    return null
  }
}

/**
 * Manda la nota de voz de un texto que YA se mandó escrito. Nunca truena: si
 * no hay voz configurada o falla, el cliente ya tiene el texto.
 */
export async function mandarNotaVoz(knex: any, numero: string, textoEscrito: string, motivo: string, logger?: any) {
  if (!vozActiva()) return false
  const hablado = textoParaVoz(textoEscrito)
  if (!hablado) return false
  const audio = await sintetizarVoz(hablado, logger)
  if (!audio) return false
  try {
    const { enviarAudio } = require("./whatsapp")
    await enviarAudio(numero, audio)
    if (motivo === "bienvenida_taller") {
      const { T_CHAT } = require("./whatsapp-bot")
      await knex(T_CHAT).where({ numero }).update({ voz_bienvenida_en: new Date() }).catch(() => null)
    }
    logger?.info?.(`[whatsapp-voz] nota de voz a +${numero.slice(0, 4)}… (${motivo}, ${proveedorVoz()})`)
    return true
  } catch (e) {
    logger?.warn?.(`[whatsapp-voz] no se mandó la nota: ${(e as Error).message}`)
    return false
  }
}
