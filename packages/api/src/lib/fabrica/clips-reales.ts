// @ts-nocheck
// Ruta casi gratis del Estudio diario: el video del día se arma con CLIPS REALES
// (grabados con el celular: máquinas cortando, piezas terminadas) que el dueño o
// los talleres suben al banco desde el Social Hub. El guion lo escribe la IA, la
// voz sale de ElevenLabs (o la voz de la Fábrica) y FFmpeg arma el corto con
// cortes rápidos, acercamientos, subtítulos grandes, música y CTA. No usa fal.
//
// La IA de video (fal) queda sólo para el «Especial con IA», con un tope de
// gasto al mes (ESTUDIO_TOPE_FAL_MES, por omisión 5 USD).
//
// Antes de dejar un video como listo se revisa: dura 15 s o más, tiene video de
// los clips, tiene voz que se oye y tiene subtítulos. Si no, queda en error con
// el motivo; nunca se cambia por el video de láminas.
import fs from "fs"
import os from "os"
import path from "path"
import { spawnSync } from "child_process"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { nuevoId } from "../licitacion"
import { T_CONFIG_S } from "../social-hub"
import { musicaAlAzar, subir } from "./index"
import { vozPara } from "./promociones"
import { correr, ffmpegBin } from "./video"
import { paraVoz } from "./hyperframes"

export const TEMAS_CLIP = ["falla", "principiante", "negocio", "consejo", "antes-despues", "taller"] as const
export type TemaClip = (typeof TEMAS_CLIP)[number]
export type Clip = { id: string; url: string; tema: TemaClip; nombre?: string; segundos: number; created_at?: string }

export const MIN_CLIPS = 3
export const MAX_SEG_CLIP = 60
export const MSG_SIN_CLIPS = "Sube al menos 3 clips reales para generar videos"

// ---------------------------------------------------------------------
// Reglas puras (con pruebas)
// ---------------------------------------------------------------------

/** Tema del banco que mejor le queda al guion (por palabras del tema/título). */
export function temaClipDe(texto: string): TemaClip {
  const t = String(texto || "").toLowerCase()
  if (/falla|error|no (hace|corta|prende|arranca)|problema|se traba|pierde pasos|rompe/.test(t)) return "falla"
  if (/antes y despu|despu[eé]s de|transform/.test(t)) return "antes-despues"
  if (/principiante|primera|empezar|empieza|comprar|nuevo|novato|aprende/.test(t)) return "principiante"
  if (/negocio|cobrar|precio|vender|ganar|cliente|cotiza/.test(t)) return "negocio"
  if (/taller|equipo|historia/.test(t)) return "taller"
  return "consejo"
}

/**
 * Elige n clips: primero los del tema (al azar), y si faltan, completa con
 * clips de otros temas. Nunca repite un clip.
 */
export function elegirClips(banco: Clip[], tema: string, n = 4, azar: () => number = Math.random): Clip[] {
  const revolver = (xs: Clip[]) => xs.map((c) => ({ c, k: azar() })).sort((a, b) => a.k - b.k).map((x) => x.c)
  const validos = (banco || []).filter((c) => c && c.url && Number(c.segundos) > 0)
  const delTema = revolver(validos.filter((c) => c.tema === tema))
  const otros = revolver(validos.filter((c) => c.tema !== tema))
  return [...delTema, ...otros].slice(0, Math.max(0, n))
}

/** Tramo a usar de un clip: hasta `quiero` segundos, empezando después del primer segundo si alcanza. */
export function tramoDe(segClip: number, quiero: number, azar: () => number = Math.random) {
  const d = Math.max(0.5, Math.min(quiero, segClip))
  const holgura = Math.max(0, segClip - d - 0.5)
  const desde = holgura > 0 ? Math.min(holgura, 0.5 + azar() * holgura) : 0
  return { desde: +desde.toFixed(2), dura: +d.toFixed(2) }
}

/** Tope de gasto en fal al mes (USD). */
export const TOPE_FAL_MES = () => {
  const n = Number(process.env.ESTUDIO_TOPE_FAL_MES)
  return Number.isFinite(n) && n >= 0 ? n : 5
}

/** Costo estimado de un especial con IA: imagen ~0.07 + clip ~0.05 USD por segundo (480p). */
export const USD_IMAGEN_ESPECIAL = 0.07
export const USD_SEG_ESPECIAL = 0.05
export function estimadoEspecial(escenas: number, segPorEscena = 5) {
  return +(escenas * (USD_IMAGEN_ESPECIAL + segPorEscena * USD_SEG_ESPECIAL)).toFixed(2)
}

/** ¿Se puede gastar en fal este mes? */
export function puedeGastarFal(gastoMes: number, estimado: number, tope = TOPE_FAL_MES()) {
  const g = Math.max(0, Number(gastoMes) || 0)
  const e = Math.max(0, Number(estimado) || 0)
  if (tope <= 0) return { ok: false, motivo: "El tope de gasto en IA de este mes es 0 USD." }
  if (g + e > tope) return { ok: false, motivo: `Se pasaría del tope de IA del mes (${tope} USD; van ${g.toFixed(2)} USD).` }
  return { ok: true, motivo: null }
}

export type InfoSalida = { duracion: number; video: boolean; audio: boolean; volumenMaxDb: number | null; subtitulos: number; clips: number }

/** Revisión final: qué le falta al video para poder publicarse (vacío = está bien). */
export function validarSalida(i: InfoSalida): string[] {
  const fallas: string[] = []
  if (!(i.duracion >= 15)) fallas.push(`dura ${Number(i.duracion || 0).toFixed(1)} s (mínimo 15 s)`)
  if (!i.video) fallas.push("no tiene video")
  if (!(i.clips >= MIN_CLIPS)) fallas.push(`usa ${i.clips} clips reales (mínimo ${MIN_CLIPS})`)
  if (!i.audio) fallas.push("no tiene audio")
  else if (i.volumenMaxDb == null || i.volumenMaxDb < -40) fallas.push("la voz no se oye (audio en silencio)")
  if (!(i.subtitulos > 0)) fallas.push("no tiene subtítulos")
  return fallas
}

// ---------------------------------------------------------------------
// Banco de clips (se guarda en la config del Social Hub)
// ---------------------------------------------------------------------

export async function leerBanco(knex: any): Promise<Clip[]> {
  const r = await knex(T_CONFIG_S).where({ clave: "estudio_clips" }).first().catch(() => null)
  return Array.isArray(r?.valor) ? r.valor : []
}
async function guardarBanco(knex: any, clips: Clip[]) {
  await knex.raw(`insert into ?? (clave, valor) values ('estudio_clips', ?::jsonb) on conflict (clave) do update set valor = excluded.valor`, [T_CONFIG_S, JSON.stringify(clips)])
}

/** Ruta local del archivo si está en el almacenamiento del servidor; si no, null. */
function rutaLocal(url: string) {
  const base = (process.env.FILE_BACKEND_URL || "http://localhost:9000/static").replace(/\/$/, "")
  if (!url.startsWith(base + "/")) return null
  const f = path.join(path.resolve(process.env.FILE_UPLOAD_DIR || "static"), decodeURIComponent(url.slice(base.length + 1)))
  return fs.existsSync(f) ? f : null
}
const probe = (args: string[]) => spawnSync(ffmpegBin().replace(/ffmpeg$/, "ffprobe"), ["-v", "error", ...args], { encoding: "utf8", timeout: 60_000 })
export function duracionDe(f: string) {
  return Number(probe(["-show_entries", "format=duration", "-of", "csv=p=0", f]).stdout?.trim()) || 0
}

export async function agregarClip(knex: any, c: { url: string; tema: string; nombre?: string }) {
  const url = String(c.url || "").trim()
  if (!/^https?:\/\//.test(url)) throw new Error("Falta la liga del clip.")
  if (!TEMAS_CLIP.includes(c.tema as TemaClip)) throw new Error("Tema no válido.")
  const seg = duracionDe(rutaLocal(url) || url)
  if (!seg) throw new Error("No pude leer el video: súbelo en MP4 o MOV.")
  if (seg > MAX_SEG_CLIP + 0.5) throw new Error(`El clip dura ${Math.round(seg)} s: el máximo es ${MAX_SEG_CLIP} s.`)
  const banco = await leerBanco(knex)
  const clip: Clip = { id: nuevoId("clip"), url, tema: c.tema as TemaClip, nombre: String(c.nombre || "").slice(0, 80), segundos: +seg.toFixed(2), created_at: new Date().toISOString() }
  await guardarBanco(knex, [clip, ...banco].slice(0, 300))
  return clip
}

export async function quitarClip(knex: any, id: string) {
  await guardarBanco(knex, (await leerBanco(knex)).filter((c) => c.id !== id))
}

export async function resumenBanco(knex: any) {
  const banco = await leerBanco(knex)
  const por_tema = Object.fromEntries(TEMAS_CLIP.map((t) => [t, banco.filter((c) => c.tema === t).length]))
  return { total: banco.length, minimo: MIN_CLIPS, listo: banco.length >= MIN_CLIPS, aviso: banco.length >= MIN_CLIPS ? null : MSG_SIN_CLIPS, por_tema, clips: banco.slice(0, 60) }
}

// ---------------------------------------------------------------------
// Revisión del archivo final
// ---------------------------------------------------------------------

export function infoArchivo(f: string, extra: { subtitulos: number; clips: number }): InfoSalida {
  const s = probe(["-show_entries", "stream=codec_type", "-of", "csv=p=0", f]).stdout || ""
  const audio = /audio/.test(s)
  let volumenMaxDb: number | null = null
  if (audio) {
    const v = spawnSync(ffmpegBin(), ["-hide_banner", "-i", f, "-af", "volumedetect", "-vn", "-f", "null", "-"], { encoding: "utf8", timeout: 120_000 })
    const m = String(v.stderr || "").match(/max_volume:\s*(-?[\d.]+|-inf) dB/)
    volumenMaxDb = m && m[1] !== "-inf" ? Number(m[1]) : null
  }
  return { duracion: duracionDe(f), video: /video/.test(s), audio, volumenMaxDb, ...extra }
}

// ---------------------------------------------------------------------
// El video del día con clips reales
// ---------------------------------------------------------------------

async function bajar(url: string, archivo: string) {
  const r = await fetch(url, { signal: AbortSignal.timeout(180_000) })
  if (!r.ok) throw new Error(`No se pudo bajar ${url.slice(0, 60)} (${r.status})`)
  fs.writeFileSync(archivo, Buffer.from(await r.arrayBuffer()))
}

// Subtítulo amarillo (#FFD21F, en ASS va como BGR) con contorno negro
const AMARILLO_ASS = "&H001FD2FF"

/**
 * Hace el video con clips reales y lo deja en el Social Hub (o en error con el
 * motivo). `especialFallido` = el especial con IA no se pudo y se hizo éste.
 */
export async function videoReal(scope: any, logger?: any, o: { tipo?: "educativo" | "novela"; nota?: string } = {}) {
  const knex = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  const E = require("./estudio")
  await E.asegurarEstudio(knex)
  const banco = await leerBanco(knex)
  if (banco.length < MIN_CLIPS) return { hecho: false, motivo: MSG_SIN_CLIPS }
  const tipo = o.tipo || (E.tocaNovela() ? "novela" : "educativo")
  const id = nuevoId("estudio")
  await knex(E.T_ESTUDIO).insert({ id, dia: E.diaMx(), tipo: "real", estado: "haciendo" })
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hetna-real-"))
  const I = require("./estudio-ideas")
  let idea: any = null
  try {
    // 1. Guion corto: gancho → 2-3 golpes → CTA. Con «tres ganchos» la misma llamada
    //    trae las aperturas alternativas de la escena 1 (una por red).
    const A = require("./estudio-aprendizaje")
    const cfg = await E.leerEstudioCfg(knex)
    const quiere = cfg.tres_ganchos !== false ? Math.min(A.MAX_VARIANTES, A.REDES_VIDEO.length) : 1
    // La idea que el dueño eligió en «Ideas de la semana» se usa una sola vez; si el video falla, regresa a la lista
    idea = await I.tomarIdea(knex, id).catch(() => null)
    const por_tema = Object.fromEntries(TEMAS_CLIP.map((t) => [t, banco.filter((c) => c.tema === t).length]))
    const g = await E.guionista(knex, "educativo", { real: true, variantes: quiere, curiosidad: cfg.modo_curiosidad !== false && o.tipo !== "novela", por_tema, idea })
    if (g.revision_gancho) logger?.warn?.(`[estudio-real] ${g.revision_gancho}`)
    g.formato = "real"
    if (o.nota) g.nota = o.nota
    const narr: string[] = g.escenas.map((e: any) => e.narracion).slice(0, 5)
    // Variantes: la «a» es el guion tal cual; las demás cambian sólo la apertura
    const aperturas: any[] = g.gancho_estilo ? g.aperturas || [] : []
    let variantes: any[] = aperturas.length ? A.asignarVariantes([g.gancho_estilo, ...aperturas.map((a) => a.estilo)], A.REDES_VIDEO, A.diaIndice(E.diaMx())) : []
    if (variantes.length < 2) variantes = [{ id: "a", estilo: g.gancho_estilo || null, redes: [...A.REDES_VIDEO] }]
    for (const [k, v] of variantes.entries()) Object.assign(v, k === 0 ? { linea: narr[0], pantalla: g.gancho_pantalla } : { linea: aperturas[k - 1].narracion, pantalla: aperturas[k - 1].pantalla })
    delete g.aperturas
    const fallas: Record<string, string> = {}
    // 2. Voz: ElevenLabs por frase (con tiempos); si no, la voz de la Fábrica (sin costo en fal)
    const V = require("./voz-eleven")
    let voces: string[] = []
    let durs: number[] = []
    // Voz y duración de la apertura de cada variante extra (lo único que se graba de más)
    const vozGancho: Record<string, { archivo: string; seg: number; palabras?: any[] }> = {}
    // Tiempo de cada palabra por escena (de ElevenLabs): el motor de diseño resalta la palabra que se dice
    let tiempos: (any[] | null)[] = []
    if (V.proveedorVozVideo(cfg.voz) === "elevenlabs") {
      try {
        for (const [i, n] of narr.entries()) {
          const v = await V.ttsEleven(paraVoz(n), { velocidad: 1.05 })
          const a = path.join(dir, `v${i}.mp3`)
          fs.writeFileSync(a, v.audio)
          voces.push(a)
          durs.push(v.segundos || n.split(/\s+/).length * 0.42)
          tiempos.push(v.palabras?.length ? v.palabras : null)
        }
      } catch (e) {
        logger?.warn?.(`[estudio-real] ElevenLabs: ${(e as Error).message}; uso la voz de la Fábrica`)
        voces = []
        durs = []
        tiempos = []
      }
      if (voces.length) {
        for (const va of variantes.slice(1)) {
          try {
            const v = await V.ttsEleven(paraVoz(va.linea), { velocidad: 1.05 })
            const a = path.join(dir, `h${va.id}.mp3`)
            fs.writeFileSync(a, v.audio)
            vozGancho[va.id] = { archivo: a, seg: v.segundos || va.linea.split(/\s+/).length * 0.42, palabras: v.palabras }
          } catch (e) {
            fallas[va.id] = `No se pudo grabar la voz de este gancho: ${(e as Error).message}`
          }
        }
      }
    }
    let vozUna: string | null = null
    if (!voces.length) {
      const v: any = await vozPara(`estudio-${id}`, narr.map((n) => paraVoz(n)), "mx", logger).catch(() => null)
      if (!v?.url) throw new Error("No se pudo hacer la voz (ElevenLabs ni la voz de la Fábrica).")
      vozUna = v.url
      durs = narr.map((n, i) => (v.duraciones?.[i] ? v.duraciones[i] + 0.1 : n.split(/\s+/).length * 0.42))
      // La voz de respaldo viene en una sola pista: no se puede cambiar sólo la primera frase
      for (const va of variantes.slice(1)) fallas[va.id] = "La voz de respaldo viene en una sola pista: este gancho necesita la voz de ElevenLabs."
    }
    const ajusta = (d: number) => Math.max(1.8, Math.min(7, d + 0.25))
    durs = durs.map(ajusta)
    // Duraciones de cada variante: cambia la escena 1; si queda corto, se estira la última (CTA) para llegar a 20 s
    const dursDe = (va: any) => {
      const ds = [...durs]
      if (vozGancho[va.id]) ds[0] = ajusta(vozGancho[va.id].seg)
      const suma = ds.reduce((a, b) => a + b, 0)
      if (suma < 20) ds[ds.length - 1] += 20 - suma
      return ds
    }
    const vivas = () => variantes.filter((va) => !fallas[va.id])
    const dursVar: Record<string, number[]> = Object.fromEntries(vivas().map((va) => [va.id, dursDe(va)]))
    // 3. Clips: uno por escena, del tema del guion (si faltan, de otros temas). Se cortan UNA vez,
    //    con el largo de la variante que más dura, y los comparten todas.
    const tema = g.tema_clip || temaClipDe(`${g.tema} ${g.titulo_seo}`)
    // Motor de diseño (plantilla con animaciones): prendido salvo que se apague en el panel
    const M = require("./motor-diseno")
    let motor = cfg.motor_diseno !== false
    const plantilla = M.plantillaPara(tema)
    let motivoDiseno: string | null = null
    const elegidos = elegirClips(banco, tema, narr.length)
    if (elegidos.length < MIN_CLIPS) throw new Error(MSG_SIN_CLIPS)
    const clips: string[] = []
    for (const i of durs.keys()) {
      const d = Math.max(...Object.values(dursVar).map((ds) => ds[i]))
      const c = elegidos[i % elegidos.length]
      const origen = rutaLocal(c.url) || path.join(dir, `o${i}.mp4`)
      if (!fs.existsSync(origen)) await bajar(c.url, origen)
      // Con el motor de diseño cada clip entra un momento antes (la transición)
      const tr = tramoDe(c.segundos, d + 0.3 + (motor ? 0.4 : 0))
      const corte = path.join(dir, `c${i}.mp4`)
      await correr(["-ss", String(tr.desde), "-i", origen, "-t", String(tr.dura), "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", corte], 5 * 60_000)
      clips.push(corte)
    }
    const musica = await musicaAlAzar(knex).catch(() => null)
    const nClips = new Set(elegidos.map((c) => c.id)).size
    // 4 y 5. Por variante: subtítulos grandes (bloques de 2-3 palabras), gancho arriba, CTA al
    //    final, armado y revisión. El armado quema subtítulos y baja la música bajo la voz en
    //    una sola pasada, así que cada variante se arma completa (los cortes ya están hechos).
    const archivos: Record<string, Buffer> = {}
    for (const va of vivas()) {
      try {
        const ds = dursVar[va.id]
        const frases = [va.linea, ...narr.slice(1)]
        let t = 0
        const subs = frases.map((n, i) => { const s = { texto: n, inicio: t + 0.1, fin: t + ds[i] }; t += ds[i]; return s })
        const ultimo = t - ds[ds.length - 1]
        const voz = voces.length ? (vozGancho[va.id] ? [vozGancho[va.id].archivo, ...voces.slice(1)] : voces) : vozUna
        const revisar = (mp4: Buffer, nSubs: number) => {
          const final = path.join(dir, `final-${va.id}.mp4`)
          fs.writeFileSync(final, mp4)
          const malas = validarSalida(infoArchivo(final, { subtitulos: nSubs, clips: nClips }))
          fs.rmSync(final, { force: true })
          return malas
        }
        // Primero con el motor de diseño; si falla o no pasa la revisión, con el armado de
        // antes (y queda anotado por qué): el video del día no se pierde por el diseño.
        let mp4: Buffer | null = null
        if (motor) {
          let error: string | null = null
          let malas: string[] = []
          let r: any = null
          try {
            let t0 = 0
            // Las escenas usadas pueden ser menos que las del guion: se revisa sobre las que salen
            const rotulos: string[] = M.limpiarRotulos(frases.map((_, k) => ({ rotulo: g.escenas[k]?.rotulo })))
            const escenas = frases.map((n, i) => { const e = { texto: n, inicio: t0, fin: t0 + ds[i], palabras: i === 0 && vozGancho[va.id] ? vozGancho[va.id].palabras : tiempos[i], rotulo: rotulos[i] }; t0 += ds[i]; return e })
            r = await M.renderDiseno({ clips, ds, textos: { gancho: va.pantalla, escenas, cta: g.cta, comoVoz: paraVoz }, dir, nombre: `diseno-${va.id}`, plantilla, audio: (idx: number) => E.audioArmado(voz, musica, ds, idx) })
            malas = revisar(r.mp4, r.subtitulos)
          } catch (e) {
            error = (e as Error).message
          }
          const dec = M.decidirArmado({ motor: true, error, fallas: malas })
          if (dec.usar === "diseno") { mp4 = r.mp4; va.plantilla = plantilla.id }
          else {
            motivoDiseno ||= dec.motivo
            logger?.warn?.(`[estudio-real] ${dec.motivo}`)
            // Si el motor tronó (no es cosa de este gancho), los demás ganchos ya no lo intentan
            if (error) motor = false
          }
        }
        if (!mp4) {
          const ass = E.assEstudio(subs.slice(0, -1).filter((s) => s.fin > s.inicio), va.pantalla, { texto: g.cta, inicio: ultimo, fin: t })
            .replace(/(Style: Sub,[^,]+,\d+,)&H[0-9A-F]{8}/, `$1${AMARILLO_ASS}`)
          const nSubs = (ass.match(/^Dialogue: 0,/gm) || []).length
          const viejo = await E.armar(clips, ds, voz, musica, ass, dir, { desde: ultimo, hasta: t })
          // Revisión antes de guardarlo como listo
          const malas = revisar(viejo, nSubs)
          if (malas.length) fallas[va.id] = `No pasó la revisión: ${malas.join("; ")}.`
          else mp4 = viejo
        }
        if (mp4) archivos[va.id] = mp4
      } catch (e) {
        fallas[va.id] = `No se pudo armar: ${(e as Error).message}`.slice(0, 300)
      }
    }
    await knex(E.T_ESTUDIO).where({ id }).update({ guion: JSON.stringify(g), escenas: JSON.stringify(elegidos.map((c) => ({ clip: c.id, tema: c.tema }))), updated_at: new Date() })
    // Las redes de una variante que falló salen con la primera válida; nunca se publica un video que no pasó
    const reparto = A.repartirFallidas(variantes, fallas)
    if (!reparto) {
      const m = String(fallas[variantes[0].id])
      throw new Error(m.startsWith("No pasó la revisión: ") ? `El video ${m.charAt(0).toLowerCase()}${m.slice(1)}` : m)
    }
    let videoUrl = ""
    for (const va of reparto.variantes) {
      if (!archivos[va.id]) continue
      va.video_url = await subir(scope, va.id === reparto.principal ? `estudio-${id}.mp4` : `estudio-${id}-${va.id}.mp4`, "video/mp4", archivos[va.id])
      if (va.id === reparto.principal) videoUrl = va.video_url
    }
    if (variantes.length > 1) g.variantes = reparto.variantes
    // Con qué plantilla salió el video principal (para aprender después cuál rinde) y, si el
    // diseño no se pudo, por qué
    const principal = reparto.variantes.find((v: any) => v.id === reparto.principal)
    if (principal?.plantilla) g.plantilla = principal.plantilla
    if (motivoDiseno) g.plantilla_motivo = motivoDiseno
    for (const va of reparto.variantes) if (va.motivo) logger?.warn?.(`[estudio-real] gancho ${va.id} (${va.estilo}): ${va.motivo}`)
    await knex(E.T_ESTUDIO).where({ id }).update({ guion: JSON.stringify(g), video_url: videoUrl, costo_usd: 0, updated_at: new Date() })
    const { post, hora } = await E.publicarVideoEstudio(knex, { id, tipo: "real", guion: g, video_url: videoUrl }, logger)
    if (idea) await I.cerrarIdea(knex, idea.id, true).catch(() => null)
    logger?.info?.(`[estudio-real] listo: ${g.tema} · clips ${elegidos.length} · ganchos ${reparto.variantes.filter((v: any) => v.video_url).length} · sale a las ${hora}:00`)
    return { hecho: true, id, tipo: "real", tema: g.tema, costo_usd: 0, post, hora }
  } catch (e) {
    await knex(E.T_ESTUDIO).where({ id }).update({ estado: "error", error: (e as Error).message.slice(0, 500), updated_at: new Date() })
    if (idea) await I.cerrarIdea(knex, idea.id, false).catch(() => null)
    logger?.warn?.(`[estudio-real] ${(e as Error).message}`)
    return { hecho: false, motivo: (e as Error).message }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}
