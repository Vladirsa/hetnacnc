// @ts-nocheck
// «Cortos desde un video» del Estudio: el dueño sube uno o varios videos largos
// suyos, que hacen cola y se arman de uno en uno; en cada uno puede sumar (si
// quiere, fotos) y de ahí salen varios cortos verticales para YouTube, armados
// con FFmpeg en el servidor (sin fal ni IA de imagen):
//   - encuadre vertical (si el video es horizontal, va sobre su propio fondo borroso)
//   - acercamientos en los cortes, cuadros del mismo video y las fotos del dueño
//     como tomas de apoyo con movimiento lento (entran con fundido o deslizándose)
//   - gancho en los primeros 2 s, barra de avance y tarjeta final con el logo
//   - subtítulos amarillos sólo si hay transcripción con tiempos; nunca se inventan
//
// Momentos: con transcripción (el Whisper de la Fábrica en RunPod, si está
// configurado y el dueño lo pide) los elige la IA en UNA llamada; sin ella se
// cortan por silencios y cambios de escena, y el título lo escribe el dueño.
//
// No se publica nada solo: cada corto queda «listo» en el panel y el dueño lo
// programa (1 a 3 por día). Todo se guarda en la config del Social Hub
// (clave estudio_cortos), sin tablas nuevas.
import fs from "fs"
import os from "os"
import path from "path"
import { spawn } from "child_process"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { nuevoId } from "../licitacion"
import { T_CONFIG_S } from "../social-hub"
import { carpetaFuentes } from "./render"
import { MARCA, colorAss } from "./marca-video"
import { ffmpegBin, ffmpegDisponible } from "./video"

// ---------------------------------------------------------------------
// Plantilla (colores, letra y tiempos). Para otra plantilla: otro objeto igual.
// ---------------------------------------------------------------------

export type Plantilla = {
  id: string
  fondo: string // tarjeta final
  acento: string // subtítulos y barra (amarillo de la marca)
  fuente: string
  gancho_seg: number
  cierre_seg: number
  fundido_cierre: number
  zoom_horizontal: number // cuánto se agranda un video horizontal sobre su fondo borroso
  punch: number[] // acercamientos que se alternan en los cortes
  tramo_seg: number // cada cuánto hay un corte con acercamiento
  apoyo: { dura: number; cada: number; desde: number; min: number; max: number; max_fraccion: number }
  barra_alto: number
}
export const PLANTILLA: Plantilla = {
  id: "hetna",
  // Colores, letra y cierre salen de la marca central (marca-video.ts)
  fondo: MARCA.colores.fondo,
  acento: MARCA.colores.acento,
  fuente: MARCA.fuentes.titular,
  gancho_seg: 2,
  cierre_seg: MARCA.tiempos.cierre,
  fundido_cierre: MARCA.tiempos.fundido_cierre,
  zoom_horizontal: 1.3,
  punch: [1, 1.1, 1.04, 1.12],
  tramo_seg: 4.5,
  apoyo: { dura: 2.2, cada: 8, desde: 4.5, min: 1.5, max: 3, max_fraccion: 0.35 },
  barra_alto: MARCA.barra_alto,
}
const FPS = MARCA.fps
export const CTA_CORTO = "Cotiza tu pieza gratis"

export const MIN_SEG = 20
export const MAX_SEG = 55
export const maxCortos = () => {
  const n = Number(process.env.ESTUDIO_CORTOS_N)
  return Number.isFinite(n) && n >= 1 ? Math.min(10, Math.round(n)) : 5
}
export const maxMinutos = () => {
  const n = Number(process.env.ESTUDIO_CORTOS_MAX_MIN)
  return Number.isFinite(n) && n > 0 ? n : 60
}
export const MSG_PERMISO = "Marca «Este video es mío o tengo permiso de usarlo» para procesarlo."
export const FALTA_TEXTO = "Falta el título"

// ---------------------------------------------------------------------
// Reglas puras (con pruebas)
// ---------------------------------------------------------------------

export type Tramo = { ini: number; fin: number }
const r2 = (n: number) => +Number(n).toFixed(2)

/** Silencios que reporta `silencedetect` en la salida de FFmpeg. */
export function leerSilencios(salida: string, duracion = 0): Tramo[] {
  const out: Tramo[] = []
  let ini: number | null = null
  for (const l of String(salida || "").split("\n")) {
    const a = l.match(/silence_start:\s*(-?[\d.]+)/)
    const b = l.match(/silence_end:\s*([\d.]+)/)
    if (a) ini = Math.max(0, Number(a[1]))
    else if (b && ini != null) { out.push({ ini, fin: Number(b[1]) }); ini = null }
  }
  if (ini != null && duracion > ini) out.push({ ini, fin: duracion })
  return out.filter((s) => s.fin > s.ini)
}

/** Cambios de escena (segundos) que deja `showinfo` tras `select=gt(scene,…)`. */
export function leerEscenas(salida: string): number[] {
  const ts = [...String(salida || "").matchAll(/pts_time:\s*([\d.]+)/g)].map((m) => Number(m[1])).filter((n) => Number.isFinite(n))
  return [...new Set(ts.map((t) => r2(t)))].sort((a, b) => a - b)
}

/** Lo que no es silencio. */
export function tramosDeHabla(silencios: Tramo[], duracion: number): Tramo[] {
  const s = [...(silencios || [])].sort((a, b) => a.ini - b.ini)
  const out: Tramo[] = []
  let t = 0
  for (const x of s) {
    if (x.ini > t + 0.05) out.push({ ini: t, fin: Math.min(x.ini, duracion) })
    t = Math.max(t, x.fin)
  }
  if (duracion > t + 0.05) out.push({ ini: t, fin: duracion })
  return out
}

const traslape = (a: Tramo, b: Tramo) => Math.max(0, Math.min(a.fin, b.fin) - Math.max(a.ini, b.ini))

/**
 * Momentos SIN transcripción: empiezan donde alguien retoma la palabra después
 * de una pausa y terminan en la pausa más larga que haya entre los 20 y los
 * 55 s (si no hay, en un cambio de escena, o a los 40 s). Se quedan los que más
 * habla tienen, sin encimarse, y se devuelven en orden.
 */
export function segmentosSinTexto(silencios: Tramo[], escenas: number[], duracion: number, o: { n?: number; min?: number; max?: number } = {}): (Tramo & { actividad: number })[] {
  const min = o.min ?? MIN_SEG, max = o.max ?? MAX_SEG, n = o.n ?? 5
  if (!(duracion >= min)) return []
  const habla = tramosDeHabla(silencios, duracion)
  if (!habla.length) return []
  const pausas = (silencios || []).filter((s) => s.fin - s.ini >= 0.4)
  // Arranques: inicio de cada tramo de habla; si casi no hay pausas, cada 30 s
  let arranques = habla.map((h) => h.ini)
  if (arranques.length < 3) for (let t = 0; t + min <= duracion; t += 30) arranques.push(t)
  arranques = [...new Set(arranques.map((t) => r2(t)))].sort((a, b) => a - b)
  const cands: (Tramo & { actividad: number })[] = []
  for (const ini of arranques) {
    if (ini + min > duracion + 0.01) continue
    const tope = Math.min(duracion, ini + max)
    const enRango = pausas.filter((p) => p.ini >= ini + min && p.ini <= tope)
    let fin: number
    if (enRango.length) fin = [...enRango].sort((a, b) => b.fin - b.ini - (a.fin - a.ini) || a.ini - b.ini)[0].ini + 0.25
    else {
      const ideal = Math.min(tope, ini + 40)
      const esc = (escenas || []).filter((e) => e >= ini + min && e <= tope).sort((a, b) => Math.abs(a - ideal) - Math.abs(b - ideal))[0]
      fin = esc != null && Math.abs(esc - ideal) <= 4 ? esc : ideal
    }
    fin = Math.min(tope, Math.max(ini + min, fin))
    const seg = { ini: r2(ini), fin: r2(fin) }
    const hablado = habla.reduce((s, h) => s + traslape(seg, h), 0)
    const actividad = +(hablado / (seg.fin - seg.ini)).toFixed(3)
    if (actividad >= 0.5) cands.push({ ...seg, actividad })
  }
  return sinEncimar(cands.sort((a, b) => b.actividad - a.actividad || a.ini - b.ini), n)
}

/** De una lista ya ordenada por preferencia, se queda con los primeros n que no se enciman. */
export function sinEncimar<T extends Tramo>(ordenados: T[], n: number): T[] {
  const ok: T[] = []
  for (const c of ordenados) {
    if (ok.length >= n) break
    if (ok.every((x) => traslape(x, c) <= 0)) ok.push(c)
  }
  return ok.sort((a, b) => a.ini - b.ini)
}

/**
 * Momentos que eligió la IA sobre la transcripción: se ajustan a 20–55 s (los
 * cortos se alargan hacia adelante y, si no cabe, hacia atrás), se descartan
 * los que no caben en el video y los que se enciman.
 */
export function normalizarCortes<T extends { inicio: number; fin: number }>(cortes: T[], duracion: number, o: { n?: number; min?: number; max?: number } = {}): (T & Tramo)[] {
  const min = o.min ?? MIN_SEG, max = o.max ?? MAX_SEG, n = o.n ?? 5
  const out: (T & Tramo)[] = []
  for (const c of cortes || []) {
    let ini = Math.max(0, Number(c?.inicio)), fin = Math.min(duracion, Number(c?.fin))
    if (!Number.isFinite(ini) || !Number.isFinite(fin) || fin <= ini) continue
    if (fin - ini > max) fin = ini + max
    if (fin - ini < min) {
      fin = Math.min(duracion, ini + min)
      if (fin - ini < min) ini = Math.max(0, fin - min)
    }
    if (fin - ini < min - 0.01) continue
    out.push({ ...c, ini: r2(ini), fin: r2(fin) })
  }
  return sinEncimar(out, n)
}

/** Subtítulos de un momento, con tiempos relativos a su inicio (sólo lo que dice la transcripción). */
export function subsDeSegmento(segs: { inicio: number; fin: number; texto: string }[], ini: number, fin: number) {
  return (segs || [])
    .filter((s) => s && String(s.texto || "").trim() && s.fin > ini + 0.05 && s.inicio < fin - 0.05)
    .map((s) => ({ texto: String(s.texto).trim(), inicio: r2(Math.max(0, s.inicio - ini)), fin: r2(Math.min(fin, s.fin) - ini) }))
    .filter((s) => s.fin - s.inicio >= 0.2)
}

/** "cubrir" (el video ya es vertical) o "fondo_borroso" (horizontal o cuadrado sobre su propio fondo). */
export function encuadre(ancho: number, alto: number): "cubrir" | "fondo_borroso" {
  if (!(ancho > 0) || !(alto > 0)) return "fondo_borroso"
  return ancho / alto <= 0.65 ? "cubrir" : "fondo_borroso"
}

/**
 * Dónde van las tomas de apoyo (cuadros y fotos): después del gancho, separadas,
 * nunca en los últimos 2 s y sin pasar de ~35 % del corto.
 */
export function colocarApoyos(dur: number, disponibles: number, p = PLANTILLA.apoyo) {
  const d = Math.max(p.min, Math.min(p.max, p.dura))
  const out: { desde: number; dura: number }[] = []
  let t = p.desde
  while (out.length < disponibles && t + d <= dur - 2 && (out.length + 1) * d <= dur * p.max_fraccion) {
    out.push({ desde: r2(t), dura: r2(d) })
    t += Math.max(p.cada, d + 1)
  }
  return out
}

/** Cortes con acercamiento: cada ~4.5 s, pegados a un cambio de escena si hay uno cerca. */
export function tramosPunch(dur: number, escenas: number[] = [], p: { tramo_seg: number; punch: number[] } = PLANTILLA) {
  const n = Math.max(1, Math.round(dur / p.tramo_seg))
  const cortes: number[] = []
  for (let k = 1; k < n; k++) {
    const ideal = (k * dur) / n
    const cerca = escenas.filter((e) => Math.abs(e - ideal) <= 1 && e > 1 && e < dur - 1).sort((a, b) => Math.abs(a - ideal) - Math.abs(b - ideal))[0]
    const t = r2(cerca ?? ideal)
    if (!cortes.length || t - cortes[cortes.length - 1] >= 1.5) cortes.push(t)
  }
  const bordes = [0, ...cortes, r2(dur)]
  return bordes.slice(0, -1).map((a, k) => ({ desde: a, hasta: bordes[k + 1], zoom: p.punch[k % p.punch.length] }))
}

/** Los mejores cuadros del video para apoyo: los más detallados, fuera del propio momento y separados entre sí. */
export function elegirCuadros(cands: { t: number; peso: number }[], seg: Tramo, n: number, usados: number[] = []) {
  const out: number[] = []
  for (const c of [...(cands || [])].sort((a, b) => b.peso - a.peso || a.t - b.t)) {
    if (out.length >= n) break
    if (c.t >= seg.ini - 1 && c.t <= seg.fin + 1) continue
    if ([...out, ...usados].some((u) => Math.abs(u - c.t) < 8)) continue
    out.push(c.t)
  }
  return out
}

const tAss = (s: number) => { const cs = Math.max(0, Math.round(s * 100)); return `0:${String(Math.floor(cs / 6000)).padStart(2, "0")}:${String(Math.floor((cs % 6000) / 100)).padStart(2, "0")}.${String(cs % 100).padStart(2, "0")}` }
const limpio = (x: string) => String(x || "").replace(/[{}\\\n]/g, " ").replace(/\s+/g, " ").trim()
export { colorAss }

/**
 * Textos quemados del corto: gancho arriba (primeros 2 s), subtítulos amarillos
 * por bloques si hay transcripción —si no, una cintilla con el título—, y la
 * llamada a la acción en la tarjeta final.
 */
export function assCorto(o: { subs?: { texto: string; inicio: number; fin: number }[]; gancho?: string; cintilla?: string; cta: string; dur: number; total: number; plantilla?: Plantilla }) {
  const p = o.plantilla || PLANTILLA
  const { bloquesSub } = require("./estudio")
  const cab = [
    "[Script Info]", "ScriptType: v4.00+", "PlayResX: 1080", "PlayResY: 1920", "WrapStyle: 0", "ScaledBorderAndShadow: yes", "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    `Style: Sub,${p.fuente},112,${colorAss(p.acento)},&H00FFFFFF,&H00000000,&H64000000,-1,0,0,0,100,100,0,0,1,9,4,2,60,60,420,1`,
    `Style: Gancho,${p.fuente},92,&H00141414,&H00141414,&H00FFFFFF,&H00FFFFFF,-1,0,0,0,100,100,0,0,3,26,0,8,70,70,230,1`,
    `Style: Cintilla,${p.fuente},58,&H00FFFFFF,&H00FFFFFF,${colorAss(p.fondo)},${colorAss(p.fondo)},-1,0,0,0,100,100,0,0,3,22,0,1,60,60,300,1`,
    `Style: Cta,${p.fuente},104,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,-1,0,0,0,100,100,0,0,1,0,0,5,80,80,0,1`,
    "", "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
  ]
  const lineas: string[] = []
  for (const sb of o.subs || []) {
    for (const b of bloquesSub(sb.texto, sb.inicio, Math.min(sb.fin, o.dur))) {
      // El gancho ocupa la parte de arriba; el subtítulo va abajo y no chocan
      lineas.push(`Dialogue: 0,${tAss(b.inicio)},${tAss(b.fin)},Sub,,0,0,0,,{\\fscx90\\fscy90\\t(0,90,\\fscx100\\fscy100)}${limpio(b.texto)}`)
    }
  }
  const g = limpio(o.gancho || "")
  if (g) lineas.push(`Dialogue: 1,${tAss(0)},${tAss(p.gancho_seg + 0.4)},Gancho,,0,0,0,,{\\fad(0,180)\\fscx85\\fscy85\\t(0,140,\\fscx100\\fscy100)}${g.toUpperCase()}`)
  const c = limpio(o.cintilla || "")
  if (c && !(o.subs || []).length) lineas.push(`Dialogue: 1,${tAss(p.gancho_seg + 0.4)},${tAss(Math.min(o.dur - 1, p.gancho_seg + 5.4))},Cintilla,,0,0,0,,{\\fad(200,200)}${c}`)
  lineas.push(`Dialogue: 2,${tAss(o.dur - 0.1)},${tAss(o.total)},Cta,,0,0,0,,{\\fad(250,0)\\pos(540,1080)}${limpio(o.cta)}\\N{\\fs76\\c${colorAss(p.acento)}}hetnacnc.com`)
  return { ass: [...cab, ...lineas].join("\n") + "\n", subtitulos: lineas.filter((l) => l.includes(",Sub,")).length }
}

const escF = (x: string) => x.replace(/\\/g, "/").replace(/:/g, "\\:").replace(/'/g, "\\'")

export type PlanCorto = {
  origen: string
  ini: number
  dur: number
  ancho: number
  alto: number
  apoyos: { archivo: string; desde: number; dura: number }[]
  tramos: { desde: number; hasta: number; zoom: number }[]
  ass: string // archivo .ass
  fuentes: string
  logo?: { archivo: string; ancho: number; alto: number } | null
  musica?: string | null
  salida: string
  plantilla?: Plantilla
}

/** Argumentos de FFmpeg para armar un corto en una sola pasada. */
export function argsCorto(o: PlanCorto) {
  const p = o.plantilla || PLANTILLA
  const T = r2(o.dur)
  const total = r2(T + p.cierre_seg - p.fundido_cierre)
  const entradas: string[] = ["-ss", o.ini.toFixed(2), "-t", T.toFixed(2), "-i", o.origen]
  const f: string[] = []
  // 1. Encuadre vertical
  if (encuadre(o.ancho, o.alto) === "cubrir") {
    f.push(`[0:v]fps=${FPS},scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1,format=yuv420p[b0]`)
  } else {
    const w = Math.round((1080 * p.zoom_horizontal) / 2) * 2
    f.push(
      `[0:v]fps=${FPS},split=2[o1][o2]`,
      // El fondo se desenfoca en chico (barato) y se agranda
      `[o1]scale=270:480:force_original_aspect_ratio=increase,crop=270:480,boxblur=6:2,scale=1080:1920,eq=brightness=-0.12[bg]`,
      `[o2]scale=${w}:-2,crop=1080:'min(ih,1920)'[fg]`,
      `[bg][fg]overlay=0:(H-h)/2,setsar=1,format=yuv420p[b0]`
    )
  }
  // 2. Acercamientos en los cortes
  let v = "b0"
  if (o.tramos.length > 1) {
    f.push(`[b0]split=${o.tramos.length}${o.tramos.map((_, k) => `[p${k}]`).join("")}`)
    o.tramos.forEach((tr, k) => {
      const w = Math.round((1080 * tr.zoom) / 2) * 2, h = Math.round((1920 * tr.zoom) / 2) * 2
      const x = Math.round((w - 1080) * (k % 2 ? 0.6 : 0.4)), y = Math.round((h - 1920) * 0.45)
      f.push(`[p${k}]trim=${tr.desde.toFixed(2)}:${tr.hasta.toFixed(2)},setpts=PTS-STARTPTS,scale=${w}:${h},crop=1080:1920:${x}:${y},setsar=1[q${k}]`)
    })
    f.push(`${o.tramos.map((_, k) => `[q${k}]`).join("")}concat=n=${o.tramos.length}:v=1:a=0[v1]`)
    v = "v1"
  }
  // 3. Tomas de apoyo: imagen fija con movimiento lento; entra con fundido o deslizándose
  let idx = 1
  o.apoyos.forEach((a, j) => {
    entradas.push("-i", a.archivo)
    const cuadros = Math.round(a.dura * FPS)
    const haciaDentro = j % 2 === 0
    const z = haciaDentro ? `1+0.12*on/${cuadros}` : `1.12-0.12*on/${cuadros}`
    const desliza = j % 2 === 1
    f.push(
      `[${idx}:v]scale=1620:2880,zoompan=z='${z}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${cuadros}:s=1080x1920:fps=${FPS},format=yuva420p,` +
        `${desliza ? "" : "fade=t=in:st=0:d=0.25:alpha=1,"}fade=t=out:st=${(a.dura - 0.25).toFixed(2)}:d=0.25:alpha=1,setpts=PTS-STARTPTS+${a.desde.toFixed(2)}/TB[k${j}]`,
      `[${v}][k${j}]overlay=x='${desliza ? `if(lt(t-${a.desde.toFixed(2)},0.3),W*(1-(t-${a.desde.toFixed(2)})/0.3),0)` : "0"}':y=0:enable='between(t,${a.desde.toFixed(2)},${(a.desde + a.dura).toFixed(2)})':eof_action=pass[a${j}]`
    )
    v = `a${j}`
    idx++
  })
  // 4. Tarjeta final (fundido cruzado) con el logo
  f.push(
    `color=c=0x${p.fondo}:s=1080x1920:r=${FPS}:d=${p.cierre_seg.toFixed(2)},format=yuv420p,settb=AVTB[fin]`,
    `[${v}]fps=${FPS},settb=AVTB[vm]`,
    `[vm][fin]xfade=transition=fade:duration=${p.fundido_cierre.toFixed(2)}:offset=${(T - p.fundido_cierre).toFixed(2)}[vc]`
  )
  v = "vc"
  if (o.logo) {
    entradas.push("-loop", "1", "-i", o.logo.archivo)
    const w = 620, h = Math.round((w * o.logo.alto) / o.logo.ancho / 2) * 2
    f.push(
      `color=c=white:s=${w + 80}x${h + 60}:r=${FPS}[lgf]`,
      `[${idx}:v]scale=${w}:${h},format=rgba[lgi]`,
      `[lgf][lgi]overlay=40:30:shortest=1[lg]`,
      `[${v}][lg]overlay=(W-w)/2:560:enable='gte(t,${(T - 0.1).toFixed(2)})':shortest=1[vl]`
    )
    v = "vl"
    idx++
  }
  // 5. Barra de avance y textos
  f.push(
    `color=c=0x${p.acento}:s=1080x${p.barra_alto}:r=${FPS}[bar]`,
    `[${v}][bar]overlay=x='-W+W*t/${total.toFixed(2)}':y=H-${p.barra_alto}:shortest=1[vb]`,
    `[vb]ass='${escF(o.ass)}':fontsdir='${escF(o.fuentes)}'[vout]`
  )
  // 6. Audio original; la música (si hay) baja cuando alguien habla
  f.push(`[0:a]aresample=48000,aformat=channel_layouts=stereo,afade=t=in:d=0.15,afade=t=out:st=${Math.max(0, T - 0.4).toFixed(2)}:d=0.4,apad=whole_dur=${total.toFixed(2)}[voz]`)
  let mapaAudio = "[voz]"
  if (o.musica) {
    entradas.push("-stream_loop", "-1", "-i", o.musica)
    f.push(
      `[voz]asplit=2[vz1][vz2]`,
      `[${idx}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:${total.toFixed(2)},asetpts=PTS-STARTPTS,volume=0.14,afade=t=out:st=${Math.max(0, total - 1.2).toFixed(2)}:d=1.2[mus]`,
      `[mus][vz1]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=400[musb]`,
      `[vz2][musb]amix=inputs=2:duration=first:dropout_transition=0:normalize=0[aout]`
    )
    mapaAudio = "[aout]"
    idx++
  }
  const args = [
    ...entradas, "-filter_complex", f.join(";"), "-map", "[vout]", "-map", mapaAudio,
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-r", String(FPS), "-maxrate", "10M", "-bufsize", "20M",
    "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-movflags", "+faststart", "-t", total.toFixed(2), o.salida,
  ]
  return { args, total, filtro: f.join(";") }
}

/** Revisión del corto antes de darlo por listo (vacío = está bien). */
export function validarCorto(i: { duracion: number; video: boolean; audio: boolean; volumenMaxDb: number | null; ancho: number; alto: number }): string[] {
  const fallas: string[] = []
  if (!(i.duracion >= 15)) fallas.push(`dura ${Number(i.duracion || 0).toFixed(1)} s (mínimo 15 s)`)
  if (!i.video) fallas.push("no tiene video")
  else if (i.ancho !== 1080 || i.alto !== 1920) fallas.push(`mide ${i.ancho}×${i.alto} (debe ser 1080×1920)`)
  if (!i.audio) fallas.push("no tiene audio")
  else if (i.volumenMaxDb == null || i.volumenMaxDb < -40) fallas.push("el audio no se oye (silencio)")
  return fallas
}

export const ESTADOS_CORTO = ["procesando", "listo", "error", "programado", "descartado"] as const
export type EstadoCorto = (typeof ESTADOS_CORTO)[number]
const PASOS: Record<string, Partial<Record<string, EstadoCorto>>> = {
  procesando: { hecho: "listo", fallo: "error" },
  listo: { programar: "programado", descartar: "descartado", rehacer: "procesando" },
  error: { rehacer: "procesando", descartar: "descartado" },
  programado: {},
  descartado: {},
}
/** Siguiente estado de un corto, o null si ese paso no se puede dar. */
export function siguienteEstado(estado: string, evento: "hecho" | "fallo" | "programar" | "descartar" | "rehacer"): EstadoCorto | null {
  return PASOS[estado]?.[evento] || null
}

/** Qué le falta a un corto para poder programarse (null = nada). */
export function faltaParaProgramar(c: { estado: string; titulo?: string; video_url?: string; falta_texto?: boolean }): string | null {
  if (c.estado !== "listo") return c.estado === "programado" ? "Ese corto ya está programado." : "Ese corto todavía no está listo."
  if (!c.video_url) return "Ese corto no tiene archivo."
  if (c.falta_texto || !String(c.titulo || "").trim()) return "Escribe el título del corto antes de programarlo."
  return null
}

const diaDe = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" }).format(d)
/** Uno por día: si el día de `desde` ya tiene un corto, se recorre al siguiente día libre. */
export function diaLibre(desde: Date, ocupados: (string | Date)[]) {
  const dias = new Set((ocupados || []).filter(Boolean).map((x) => diaDe(new Date(x))))
  let d = new Date(desde)
  for (let i = 0; i < 60 && dias.has(diaDe(d)); i++) d = new Date(d.getTime() + 86_400_000)
  return d
}

/** Horas del día en que salen los cortos: la mejor hora y, si son 2 o 3, las demás repartidas dentro del horario. */
export function horasCortos(mejor: number, horario: { desde: number; hasta: number }, porDia: number): number[] {
  const ancho = Math.max(1, horario.hasta - horario.desde)
  const base = Math.max(0, Math.min(ancho - 1, mejor - horario.desde))
  const paso = Math.max(1, Math.floor(ancho / porDia))
  return [...new Set(Array.from({ length: porDia }, (_, i) => horario.desde + ((base + i * paso) % ancho)))]
}
const horaMx = (d: Date) => Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Mexico_City", hour: "numeric", hourCycle: "h23" }).format(d))
/** El siguiente lugar libre: a una de esas horas, sin pasar de `porDia` cortos ese día ni repetir hora. */
export function huecoCorto(desde: Date, ocupados: (string | Date | null | undefined)[], horas: number[], porDia: number): Date {
  const dias = new Map<string, number[]>()
  for (const x of ocupados) if (x) { const d = new Date(x), k = diaDe(d); dias.set(k, [...(dias.get(k) || []), horaMx(d)]) }
  for (let i = 0; i < 24 * 400; i++) {
    const d = new Date(desde.getTime() + i * 3600_000), h = horaMx(d)
    if (!horas.includes(h)) continue
    const ya = dias.get(diaDe(d)) || []
    if (ya.length < porDia && !ya.includes(h)) return d
  }
  throw new Error("No encontré un día libre para ese corto.")
}

/** Título y descripción de YouTube a partir del texto que escribió la IA para esa red (1.ª línea = título). */
export function tituloYDescripcion(textoYoutube: string, gancho = "") {
  const lineas = String(textoYoutube || "").split("\n").map((l) => l.trim())
  const titulo = (lineas.find(Boolean) || gancho || "").replace(/\{\{liga\}\}/g, "").trim().slice(0, 100)
  const resto = lineas.slice(lineas.findIndex(Boolean) + 1).join("\n").trim()
  return { titulo, descripcion: resto.slice(0, 1500) }
}

// ---------------------------------------------------------------------
// FFmpeg con prioridad baja (el servidor también atiende la tienda)
// ---------------------------------------------------------------------

function ff(bin: string, args: string[], tope = 10 * 60_000): Promise<{ codigo: number; err: string; out: string }> {
  return new Promise((ok, mal) => {
    const p = spawn(bin, args)
    try { if (p.pid) os.setPriority(p.pid, 15) } catch {}
    let err = "", out = ""
    p.stderr.on("data", (d) => { err += d.toString(); if (err.length > 4_000_000) err = err.slice(-2_000_000) })
    p.stdout.on("data", (d) => { if (out.length < 1_000_000) out += d.toString() })
    const t = setTimeout(() => p.kill("SIGKILL"), tope)
    p.on("close", (c) => { clearTimeout(t); ok({ codigo: c ?? 1, err, out }) })
    p.on("error", (e) => { clearTimeout(t); mal(e) })
  })
}
const ffprobeBin = () => ffmpegBin().replace(/ffmpeg$/, "ffprobe")
async function correrFf(args: string[], tope?: number) {
  const r = await ff(ffmpegBin(), ["-hide_banner", "-loglevel", "error", "-y", ...args], tope)
  if (r.codigo !== 0) throw new Error(`ffmpeg: ${r.err.slice(-400) || r.codigo}`)
}

export async function datosVideo(f: string) {
  const r = await ff(ffprobeBin(), ["-v", "error", "-show_entries", "stream=codec_type,width,height:stream_side_data=rotation:stream_tags=rotate:format=duration", "-of", "json", f], 60_000)
  let j: any = {}
  try { j = JSON.parse(r.out) } catch {}
  const v = (j.streams || []).find((s: any) => s.codec_type === "video")
  const rot = Math.abs(Number(v?.side_data_list?.[0]?.rotation ?? v?.tags?.rotate ?? 0)) % 180 === 90
  return {
    duracion: Number(j.format?.duration) || 0,
    video: !!v,
    audio: (j.streams || []).some((s: any) => s.codec_type === "audio"),
    // FFmpeg gira solo los videos del celular: aquí va el tamaño ya girado
    ancho: Number(rot ? v?.height : v?.width) || 0,
    alto: Number(rot ? v?.width : v?.height) || 0,
  }
}

/** Una pasada por el video: silencios (audio) y cambios de escena (sólo cuadros clave, para que sea rápida). */
export async function analizar(f: string, conAudio: boolean) {
  const args = ["-hide_banner", "-nostats", "-skip_frame", "nokey", "-i", f, "-filter_complex",
    `[0:v]scale=320:-2,select='gt(scene,0.3)',showinfo[v]${conAudio ? ";[0:a]silencedetect=noise=-32dB:d=0.5[a]" : ""}`,
    "-map", "[v]", "-f", "null", "-", ...(conAudio ? ["-map", "[a]", "-f", "null", "-"] : [])]
  const r = await ff(ffmpegBin(), args, 40 * 60_000)
  if (r.codigo !== 0) throw new Error(`No pude analizar el video: ${r.err.slice(-300)}`)
  return r.err
}

/** Imagen (foto o cuadro) lista para la toma de apoyo: vertical, sobre su propio fondo borroso si no llena. */
export async function prepararImagen(origen: string, salida: string, enSegundo?: number) {
  await correrFf([
    ...(enSegundo != null ? ["-ss", enSegundo.toFixed(2)] : []), "-i", origen, "-filter_complex",
    "[0:v]split=2[a][b];[a]scale=405:720:force_original_aspect_ratio=increase,crop=405:720,boxblur=8:2,scale=1620:2880,eq=brightness=-0.1[bg];" +
      "[b]scale=1620:2880:force_original_aspect_ratio=decrease[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2",
    "-frames:v", "1", salida,
  ], 120_000)
}

/** Arma un corto y lo revisa. Devuelve el archivo y su información, o lanza con el motivo. */
export async function renderCorto(o: Omit<PlanCorto, "ass" | "fuentes" | "tramos"> & { textos: { subs?: any[]; gancho?: string; cintilla?: string; cta?: string }; escenas?: number[]; dir: string }) {
  const p = o.plantilla || PLANTILLA
  const total = r2(o.dur + p.cierre_seg - p.fundido_cierre)
  const { ass, subtitulos } = assCorto({ ...o.textos, cta: o.textos.cta || CTA_CORTO, dur: o.dur, total, plantilla: p })
  const archivoAss = path.join(o.dir, `${path.basename(o.salida, ".mp4")}.ass`)
  fs.writeFileSync(archivoAss, ass)
  const { args } = argsCorto({ ...o, ass: archivoAss, fuentes: carpetaFuentes(), tramos: tramosPunch(o.dur, o.escenas || [], p) })
  await correrFf(args, 20 * 60_000)
  const d = await datosVideo(o.salida)
  const { infoArchivo } = require("./clips-reales")
  const vol = infoArchivo(o.salida, { subtitulos, clips: 0 }).volumenMaxDb
  const info = { ...d, volumenMaxDb: vol, subtitulos }
  const malas = validarCorto(info)
  if (malas.length) throw new Error(`No pasó la revisión: ${malas.join("; ")}.`)
  return info
}

// ---------------------------------------------------------------------
// El video completo en YouTube («subes una vez»)
// ---------------------------------------------------------------------

export const VISIBILIDADES = ["unlisted", "public", "private"] as const
export type Visibilidad = (typeof VISIBILIDADES)[number]
export const NOMBRE_VISIBILIDAD: Record<Visibilidad, string> = { unlisted: "No listado", public: "Público", private: "Privado" }
export const ESTADOS_LARGO = ["pendiente", "subiendo", "publicado", "error"] as const
export type EstadoLargo = (typeof ESTADOS_LARGO)[number]
/** Datos del video completo para YouTube. `dudoso`: n8n no alcanzó a contestar y el video pudo haberse subido. */
export type Largo = { estado: EstadoLargo; titulo: string; descripcion: string; etiquetas: string; visibilidad: Visibilidad; id?: string | null; url?: string | null; error?: string | null; dudoso?: boolean; desde?: string | null; publicado_en?: string | null }

/** Minutos que se espera a que n8n termine de subir el video completo. */
export const topeLargoMin = () => {
  const n = Number(process.env.ESTUDIO_LARGO_TOPE_MIN)
  return Number.isFinite(n) && n > 0 ? Math.min(180, n) : 30
}

/** Valida lo que escribió el dueño. El título es obligatorio (YouTube: hasta 100 caracteres, sin < >). */
export function datosLargo(d: { titulo?: string; descripcion?: string; etiquetas?: string; visibilidad?: string }): Largo {
  const titulo = String(d?.titulo || "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim()
  if (!titulo) throw new Error("Escribe el título del video para YouTube.")
  if (titulo.length > 100) throw new Error("El título no puede pasar de 100 caracteres.")
  // Etiquetas: separadas por coma, sin repetir; YouTube acepta 500 caracteres en total
  const vistas = new Set<string>()
  const etiquetas: string[] = []
  for (const e of String(d?.etiquetas || "").split(/[,\n]/).map((x) => x.replace(/[<>#"]/g, "").replace(/\s+/g, " ").trim()).filter(Boolean)) {
    if (vistas.has(e.toLowerCase()) || [...etiquetas, e].join(",").length > 450) continue
    vistas.add(e.toLowerCase())
    etiquetas.push(e)
  }
  // Si no se dice, «no listado»: nada queda a la vista de todos por descuido
  const visibilidad = (VISIBILIDADES as readonly string[]).includes(String(d?.visibilidad)) ? (d.visibilidad as Visibilidad) : "unlisted"
  return { estado: "pendiente", titulo, descripcion: String(d?.descripcion || "").replace(/[<>]/g, "").trim().slice(0, 4800), etiquetas: etiquetas.join(","), visibilidad }
}

/** Lo que se manda a n8n para subir el video completo (video normal, no Short). */
export function cuerpoLargo(l: Pick<Largo, "titulo" | "descripcion" | "etiquetas" | "visibilidad">, video: string) {
  return { red: "youtube", video, titulo: l.titulo, texto: l.descripcion || l.titulo, largo: true, visibilidad: l.visibilidad, ...(l.etiquetas ? { etiquetas: l.etiquetas } : {}) }
}

/**
 * pendiente → subiendo → publicado | error; de error se puede reintentar.
 * Un video «subiendo» o «publicado» nunca se vuelve a mandar. «liga»: el dueño
 * pega la liga de YouTube a mano (p. ej. si lo subió por su cuenta).
 */
export function siguienteLargo(estado: string, evento: "publicar" | "hecho" | "fallo" | "liga"): EstadoLargo | null {
  if (evento === "publicar") return estado === "pendiente" || estado === "error" ? "subiendo" : null
  if (evento === "hecho" || evento === "fallo") return estado === "subiendo" ? (evento === "hecho" ? "publicado" : "error") : null
  if (evento === "liga") return estado === "pendiente" || estado === "error" ? "publicado" : null
  return null
}

/** Id de un video de YouTube a partir de su id o de cualquiera de sus ligas; null si no lo es. */
export function idYoutube(x: string): string | null {
  const t = String(x || "").trim()
  if (/^[A-Za-z0-9_-]{11}$/.test(t)) return t
  const m = t.match(/^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?:[?&#/]|$)/)
  return m ? m[1] : null
}
export const urlYoutube = (id: string) => `https://www.youtube.com/watch?v=${id}`

/** Cómo queda el video completo según lo que contestó n8n. */
export function resultadoLargo(r: { ok?: boolean; id?: string | null; url?: string | null; error?: string | null; sin_respuesta?: boolean }): Partial<Largo> {
  const id = idYoutube(String(r?.id || "")) || idYoutube(String(r?.url || ""))
  if (r?.ok && id) return { estado: "publicado", id, url: urlYoutube(id), error: null, dudoso: false, publicado_en: new Date().toISOString() }
  if (r?.ok) return { estado: "error", dudoso: true, error: "n8n dijo que se subió pero no devolvió el id del video. Búscalo en YouTube Studio y pega aquí su liga; no lo reintentes sin revisar." }
  if (r?.sin_respuesta) return { estado: "error", dudoso: true, error: `No llegó respuesta de la subida (${String(r.error || "sin detalle").slice(0, 120)}). El video pudo haberse subido: revisa YouTube Studio antes de reintentar; si ya está, pega aquí su liga.` }
  return { estado: "error", dudoso: false, error: String(r?.error || "YouTube rechazó el video.").slice(0, 300) }
}

const SOLO_HASHTAGS = /^\s*#[^\s#]+(\s+#[^\s#]+)*\s*$/
const SOLO_LIGA = /^\s*(\{\{liga\}\}|https?:\/\/\S+)\s*$/
export const LINEA_LARGO = "Video completo:"
/**
 * Agrega «Video completo: <liga>» a la descripción de un corto: después del
 * texto del dueño y antes de los hashtags del final. La liga medida no se toca.
 * Si ya trae la línea (o no hay liga), regresa el texto igual.
 */
export function conVideoCompleto(texto: string, url?: string | null) {
  const t = String(texto || "")
  if (!url || t.includes(LINEA_LARGO)) return t
  const lineas = t.replace(/\s+$/, "").split("\n")
  // Desde el final: se brincan renglones vacíos y la liga suelta; se busca el bloque de hashtags
  let corte = lineas.length
  for (let i = lineas.length - 1; i >= 0; i--) {
    if (SOLO_HASHTAGS.test(lineas[i])) corte = i
    else if (lineas[i].trim() && !SOLO_LIGA.test(lineas[i])) break
  }
  const linea = `${LINEA_LARGO} ${url}`
  if (corte === lineas.length) return `${lineas.join("\n")}${lineas.join("").trim() ? "\n\n" : ""}${linea}`
  const antes = lineas.slice(0, corte).join("\n").replace(/\s+$/, "")
  return `${antes}${antes ? "\n\n" : ""}${linea}\n\n${lineas.slice(corte).join("\n")}`
}

// ---------------------------------------------------------------------
// Estado (config del Social Hub, sin tablas nuevas)
// ---------------------------------------------------------------------

export type Corto = { id: string; ini: number; fin: number; estado: EstadoCorto; titulo: string; descripcion: string; gancho: string; falta_texto: boolean; subs?: any[]; video_url?: string; segundos?: number; error?: string | null; post_id?: string | null; programada_para?: string | null; apoyos?: number; tiktok_video?: string | null; tiktok_de?: string | null; tiktok_id?: string | null; rehacer?: string | null; desde?: number; hasta?: number; cortes?: number[]; imagenes?: (string | null)[] }
export type Fuente = { id: string; url: string; nombre?: string; fotos: string[]; transcribir: boolean; estado: "en_cola" | "procesando" | "listo" | "error"; avance: number; paso?: string; error?: string | null; nota?: string | null; duracion?: number; escenas?: number[]; cuadros?: { t: number; peso: number }[]; cortos: Corto[]; created_at: string; updated_at: string; largo?: Largo | null; sin_cortos?: boolean; reintentos?: number; medidas?: Medidas; redes_posts?: string[]; redes_fecha?: string | null; historia?: string | null }

const CLAVE = "estudio_cortos"
const MAX_FUENTES = 20
/** Videos esperando turno, como máximo. */
export const MAX_COLA = 10
/** Sin avances en este tiempo, un armado se da por interrumpido. */
const COLGADO_MS = 15 * 60_000
export async function leerFuentes(knex: any): Promise<Fuente[]> {
  const r = await knex(T_CONFIG_S).where({ clave: CLAVE }).first().catch(() => null)
  return Array.isArray(r?.valor) ? r.valor : []
}
async function guardarFuentes(knex: any, fs_: Fuente[]) {
  await knex.raw(`insert into ?? (clave, valor) values (?, ?::jsonb) on conflict (clave) do update set valor = excluded.valor`, [T_CONFIG_S, CLAVE, JSON.stringify(fs_.slice(0, MAX_FUENTES))])
}
/** Las escrituras van en fila: el armado de cortos y la subida a YouTube corren a la vez y guardan la misma lista. */
let FILA: Promise<any> = Promise.resolve()
function enFila<T>(fn: () => Promise<T>): Promise<T> {
  const r = FILA.then(fn, fn)
  FILA = r.catch(() => {})
  return r
}
/** Lee, cambia una fuente y guarda. `fn` puede lanzar: entonces no se guarda nada. */
async function cambiar(knex: any, id: string, fn: (f: Fuente) => void, o: { tocar?: boolean } = {}) {
  return enFila(async () => {
    const todas = await leerFuentes(knex)
    const f = todas.find((x) => x.id === id)
    if (!f) return null
    fn(f)
    // `tocar: false`: cambios del video completo, que no deben hacer ver «vivo» un armado de cortos colgado
    if (o.tocar !== false) f.updated_at = new Date().toISOString()
    await guardarFuentes(knex, todas)
    return f
  })
}

/** Un solo video largo a la vez en este proceso. */
export const TRABAJO = { fuente: null as string | null }

/** Lo que sigue: primero los cortos por rehacer (tardan poco) y luego los videos, por orden de llegada. */
export function siguienteEnCola(fuentes: Fuente[], ahora = Date.now()): { id: string; solo?: string } | null {
  if (fuentes.some((f) => f.estado === "procesando" && ahora - Date.parse(f.updated_at) < COLGADO_MS)) return null
  const rehacer = fuentes.flatMap((f) => f.cortos.filter((c) => c.rehacer).map((c) => ({ id: f.id, solo: c.id, en: String(c.rehacer) }))).sort((a, b) => a.en.localeCompare(b.en))[0]
  if (rehacer) return { id: rehacer.id, solo: rehacer.solo }
  const f = enEspera(fuentes)[0]
  return f ? { id: f.id } : null
}
/** Videos en cola, el que lleva más tiempo primero (la lista guarda el más nuevo arriba). */
const enEspera = (fuentes: Fuente[]) => fuentes.filter((f) => f.estado === "en_cola").reverse()

/**
 * Al agregar un video con la lista llena sale el más viejo ya terminado. Nunca sale
 * uno en cola, en proceso, subiéndose a YouTube o con cortos listos sin programar.
 */
export function hacerLugar(todas: Fuente[], max = MAX_FUENTES): Fuente[] {
  if (todas.length < max) return todas
  const libre = [...todas].reverse().find((f) => ["listo", "error"].includes(f.estado) && f.largo?.estado !== "subiendo" && !f.cortos.some((c) => c.estado === "listo" || c.rehacer))
  if (!libre) throw new Error("La lista está llena: programa o descarta los cortos listos, o quita un video que ya no uses.")
  return todas.filter((f) => f !== libre)
}

/**
 * Armados que se quedaron a medias (reinicio del servidor): vuelven a la cola una
 * vez y siguen con lo que faltaba. Si hubiera que transcribir otra vez (tiene
 * costo) no se repite solo: queda con error y el dueño decide.
 */
export async function recuperarColgadas(knex: any) {
  const colgada = (f: Fuente) => f.estado === "procesando" && TRABAJO.fuente !== f.id && Date.now() - Date.parse(f.updated_at) > COLGADO_MS
  const lista = (await leerFuentes(knex)).filter(colgada)
  for (const f of lista) await cambiar(knex, f.id, (x) => {
    if (!colgada(x)) return
    const faltan = x.cortos.some((c) => c.estado === "procesando")
    if (!x.reintentos && (faltan || (!x.cortos.length && !x.transcribir))) return void Object.assign(x, { estado: "en_cola", paso: "En cola", reintentos: 1 })
    x.estado = x.cortos.some((c) => c.estado === "listo") ? "listo" : "error"
    x.error = "Se interrumpió (se reinició el servidor). Vuelve a subirlo o rehaz los cortos con error."
    x.paso = "Interrumpido"
    for (const c of x.cortos) if (c.estado === "procesando") Object.assign(c, { estado: "error", error: "Se interrumpió." })
  })
  return lista.length
}

export const COLA = { activa: false, otra: false }
/** Arma lo que haya en la cola, de uno en uno, hasta vaciarla. Si ya hay alguien atendiéndola, sólo le avisa. */
export async function atenderCola(scope: any, logger?: any, procesar: (scope: any, id: string, logger?: any, o?: { solo?: string }) => Promise<any> = procesarFuente) {
  if (COLA.activa) { COLA.otra = true; return }
  COLA.activa = true
  try {
    const knex = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
    let previo = ""
    for (;;) {
      COLA.otra = false
      await recuperarColgadas(knex)
      const s = siguienteEnCola(await leerFuentes(knex))
      if (!s) {
        if (COLA.otra) continue
        return
      }
      // Si lo mismo sigue pendiente después de atenderlo, no se queda dando vueltas
      const clave = `${s.id}|${s.solo || ""}`
      if (clave === previo) return void logger?.warn?.(`[cortos] la cola no avanza con ${clave}`)
      previo = clave
      await procesar(scope, s.id, logger, { solo: s.solo })
    }
  } finally {
    COLA.activa = false
  }
}

/** Ruta local del archivo si está en el almacenamiento del servidor; si no, null. */
export function rutaLocal(url: string) {
  const base = (process.env.FILE_BACKEND_URL || "http://localhost:9000/static").replace(/\/$/, "")
  if (!String(url || "").startsWith(base + "/")) return null
  const dir = path.resolve(process.env.FILE_UPLOAD_DIR || "static")
  const f = path.resolve(dir, decodeURIComponent(url.slice(base.length + 1)))
  return f.startsWith(dir + path.sep) && fs.existsSync(f) ? f : null
}

async function bajarADisco(url: string, archivo: string, topeMb = 2048) {
  const r = await fetch(url, { signal: AbortSignal.timeout(15 * 60_000) })
  if (!r.ok || !r.body) throw new Error(`No se pudo bajar ${url.slice(0, 60)} (${r.status})`)
  const w = fs.createWriteStream(archivo)
  let n = 0
  for await (const trozo of r.body as any) {
    n += trozo.length
    if (n > topeMb * 1024 * 1024) { w.destroy(); throw new Error(`El archivo pesa más de ${topeMb} MB.`) }
    if (!w.write(trozo)) await new Promise((ok) => w.once("drain", ok))
  }
  await new Promise((ok) => w.end(ok))
}

/** Registra el video y lo forma en la cola; el trabajo corre en segundo plano. */
export async function nuevaFuente(scope: any, d: { url: string; nombre?: string; fotos?: string[]; permiso?: boolean; transcribir?: boolean; cortos?: boolean; largo?: { titulo?: string; descripcion?: string; etiquetas?: string; visibilidad?: string } | null; historia?: string }, logger?: any) {
  const knex = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  if (d.permiso !== true) throw new Error(MSG_PERMISO)
  // Dos cosas independientes: sacar cortos (por omisión, sí) y publicar el video completo en YouTube
  const sacar = d.cortos !== false
  const largo = d.largo ? datosLargo(d.largo) : null
  if (!sacar && !largo) throw new Error("Marca al menos una: publicar el video completo o sacar cortos.")
  if (sacar && !ffmpegDisponible()) throw new Error("Falta FFmpeg en el servidor: sin él no se pueden armar los cortos.")
  const url = String(d.url || "").trim()
  if (!/^https:\/\//.test(url) && !rutaLocal(url)) throw new Error("Falta el video: súbelo o pega la liga de un archivo que ya esté en el almacenamiento del sitio.")
  // Sólo archivos del propio sitio (o de su almacenamiento): no se bajan videos de otras páginas
  const base = (process.env.FILE_BACKEND_URL || "http://localhost:9000/static").replace(/\/$/, "")
  if (!url.startsWith(base + "/")) throw new Error("Ese video no está en el almacenamiento del sitio. Súbelo desde aquí.")
  if (largo && !rutaLocal(url)) throw new Error("No encontré ese video en el almacenamiento del sitio. Súbelo desde aquí.")
  const fotos = (Array.isArray(d.fotos) ? d.fotos : []).map((x) => String(x || "").trim()).filter((x) => x.startsWith(base + "/")).slice(0, 12)
  const ahora = new Date().toISOString()
  const f: Fuente = { id: nuevoId("fuente"), url, nombre: String(d.nombre || "").slice(0, 120), fotos, transcribir: d.transcribir === true, estado: sacar ? "en_cola" : "listo", avance: sacar ? 0 : 1, paso: sacar ? "En cola" : "Sin cortos", cortos: [], created_at: ahora, updated_at: ahora, largo, sin_cortos: !sacar, ...(d.historia ? { historia: d.historia } : {}) }
  await enFila(async () => {
    const todas = await leerFuentes(knex)
    // El mismo archivo no se registra dos veces si ya tiene (o va a tener) su video en YouTube: sería subirlo doble
    if (largo && todas.some((x) => x.url === url && x.largo && x.largo.estado !== "error")) throw new Error("Ese video ya está en la lista con su publicación en YouTube.")
    if (sacar && todas.some((x) => x.url === url && ["en_cola", "procesando"].includes(x.estado))) throw new Error("Ese video ya está en la cola.")
    if (sacar && enEspera(todas).length >= MAX_COLA) throw new Error(`Ya hay ${MAX_COLA} videos en cola: espera a que avance.`)
    await guardarFuentes(knex, [f, ...hacerLugar(todas)])
  })
  // Las dos cosas corren aparte: si una falla, la otra sigue
  if (sacar) atenderCola(scope, logger).catch((e) => logger?.warn?.(`[cortos] ${(e as Error).message}`))
  // El dueño ya confirmó título y visibilidad en el panel al apretar el botón
  if (largo) await publicarLargo(scope, f.id, logger).catch((e) => cambiar(knex, f.id, (x) => { if (x.largo) x.largo.error = (e as Error).message.slice(0, 300) }, { tocar: false }))
  return f
}

/** Subidas a YouTube en curso en este proceso. */
export const LARGOS = new Set<string>()

/**
 * Manda el video completo a YouTube por n8n. Regresa en cuanto queda «subiendo»;
 * la subida sigue en segundo plano (`fin` termina con ella). Nunca manda dos
 * veces el mismo video: sólo sale de «pendiente» o de «error», y si el error fue
 * por falta de respuesta (pudo haberse subido) pide `confirmado`.
 * Cloudflare corta la espera a n8n cerca de los 100 s, así que un corte no cuenta
 * como fallo: se queda «subiendo» hasta que n8n avise (avisoLargo) o venza el tope.
 */
export async function publicarLargo(scope: any, id: string, logger?: any, o: { confirmado?: boolean; enviar?: (cuerpo: any, o: { topeMs: number }) => Promise<any> } = {}) {
  const knex = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  if (LARGOS.has(id)) throw new Error("Ese video ya se está subiendo a YouTube.")
  LARGOS.add(id)
  let cuerpo: any = null
  try {
    const f = await cambiar(knex, id, (x) => {
      if (!x.largo) throw new Error("Ese video no tiene datos para YouTube.")
      const s = siguienteLargo(x.largo.estado, "publicar")
      if (!s) throw new Error(x.largo.estado === "publicado" ? "Ese video ya está en YouTube." : "Ese video ya se está subiendo a YouTube.")
      if (x.largo.dudoso && o.confirmado !== true) throw new Error("La subida anterior pudo haber llegado a YouTube. Revisa YouTube Studio: si ya está, pega su liga; si no, confirma el reintento.")
      if (!/^https:\/\//.test(x.url)) throw new Error("n8n sólo puede bajar el video por https (revisa FILE_BACKEND_URL en el servidor).")
      Object.assign(x.largo, { estado: s, error: null, dudoso: false, desde: new Date().toISOString() })
      cuerpo = { ...cuerpoLargo(x.largo, x.url), aviso: claveAviso(x.id, x.largo.desde) }
    }, { tocar: false })
    if (!f) throw new Error("No encontré ese video.")
  } catch (e) {
    LARGOS.delete(id)
    throw e
  }
  const enviar = o.enviar || require("../social-hub").enviarAN8n
  const fin = (async () => {
    let r: any
    try { r = await enviar(cuerpo, { topeMs: topeLargoMin() * 60_000 }) } catch (e) { r = { ok: false, sin_respuesta: true, error: (e as Error).message } }
    if (r?.sin_respuesta) return { estado: "subiendo" as EstadoLargo }
    const nuevo = resultadoLargo(r)
    await cambiar(knex, id, (x) => { if (x.largo?.estado === "subiendo") Object.assign(x.largo, nuevo) }, { tocar: false }).catch((e) => logger?.warn?.(`[cortos] no pude guardar el resultado del video largo: ${(e as Error).message}`))
    if (nuevo.estado !== "publicado") logger?.warn?.(`[cortos] video largo ${id}: ${nuevo.error}`)
    return nuevo
  })().finally(() => LARGOS.delete(id))
  fin.catch(() => {})
  return { estado: "subiendo" as EstadoLargo, fin }
}

/** Identifica un intento de subida: el video y la hora en que empezó. */
export const claveAviso = (id: string, desde?: string | null) => `${id}.${Date.parse(String(desde || "")) || 0}`

/**
 * n8n avisa cómo terminó la subida (llega aunque se haya cortado la espera). Si
 * se subió, cuenta siempre; un fallo sólo cuenta si es del intento en curso.
 */
export async function avisoLargo(knex: any, clave: string, r: { ok?: boolean; id?: string | null; url?: string | null; error?: string | null }) {
  const id = String(clave || "").split(".")[0]
  let aplicado = false
  const f = await cambiar(knex, id, (x) => {
    if (!x.largo || x.largo.estado === "publicado") return
    const nuevo = resultadoLargo(r)
    if (nuevo.estado !== "publicado" && (claveAviso(x.id, x.largo.desde) !== clave || (x.largo.estado !== "subiendo" && !x.largo.dudoso))) return
    Object.assign(x.largo, nuevo)
    aplicado = true
  }, { tocar: false })
  return !!f && aplicado
}

/** El dueño pega la liga de YouTube a mano (lo subió por su cuenta, o la subida se quedó sin respuesta). */
export async function ligaLargo(knex: any, fuente: string, liga: string) {
  const id = idYoutube(liga)
  if (!id) throw new Error("Esa no parece una liga de un video de YouTube.")
  const f = await cambiar(knex, fuente, (x) => {
    if (!x.largo) x.largo = { estado: "pendiente", titulo: x.nombre || "Video", descripcion: "", etiquetas: "", visibilidad: "unlisted" }
    const s = siguienteLargo(x.largo.estado, "liga")
    if (!s) throw new Error(x.largo.estado === "publicado" ? "Ese video ya tiene su liga de YouTube." : "Ese video se está subiendo: espera a que termine.")
    Object.assign(x.largo, { estado: s, id, url: urlYoutube(id), error: null, dudoso: false, publicado_en: new Date().toISOString() })
  }, { tocar: false })
  if (!f) throw new Error("No encontré ese video.")
}

/** Al publicar un corto: si salió de un video largo que ya está en YouTube, su descripción lo enlaza. */
export async function textoConLargo(knex: any, postId: string, texto: string) {
  const f = (await leerFuentes(knex)).find((x) => x.cortos.some((c) => c.post_id === postId))
  if (f?.largo?.estado === "publicado") return conVideoCompleto(texto, f.largo.url)
  // Las historias se publican como una publicación normal del Social Hub: su liga está ahí
  return f?.historia ? conVideoCompleto(texto, await require("./historia-cortos").ligaHistoria(knex, f.historia)) : texto
}

/** Transcripción con lo que ya existe (el Whisper de la Fábrica en RunPod). Null si no hay o falla; nunca se inventa. */
async function transcribir(url: string, logger?: any): Promise<{ segmentos: any[] | null; nota: string | null }> {
  const R = require("./runpod")
  if (!R.runpodListo()) return { segmentos: null, nota: "Sin transcripción: falta configurar RunPod (RUNPOD_FABRICA_ENDPOINT_ID)." }
  try {
    const tx = await R.correr({ tarea: "transcribir", media_url: url, idioma: "es" }, { logger, topeMin: 30 })
    const segs = (tx.segmentos || []).filter((s: any) => s && Number.isFinite(Number(s.inicio)) && Number.isFinite(Number(s.fin)) && String(s.texto || "").trim())
    return segs.length ? { segmentos: segs, nota: null } : { segmentos: null, nota: "La transcripción no encontró voz en el video." }
  } catch (e) {
    return { segmentos: null, nota: `Sin transcripción: ${(e as Error).message}`.slice(0, 200) }
  }
}

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * El trabajo completo de un video largo. `solo` = rehacer un corto (con el
 * título que escribió el dueño) sin volver a analizar. Si el video ya tiene
 * cortos por armar (se interrumpió), sigue con ésos. Lo llama atenderCola.
 */
export async function procesarFuente(scope: any, id: string, logger?: any, o: { solo?: string } = {}) {
  const knex = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  if (TRABAJO.fuente) throw new Error("Ya se está procesando un video. Espera a que termine.")
  TRABAJO.fuente = id
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hetna-cortos-"))
  const paso = (t: string, avance?: number) => cambiar(knex, id, (f) => { f.paso = t; if (avance != null) f.avance = avance })
  try {
    let fuente = (await leerFuentes(knex)).find((f) => f.id === id)
    if (!fuente) throw new Error("No encontré ese video.")
    if (!ffmpegDisponible()) throw new Error("Falta FFmpeg en el servidor: sin él no se pueden armar los cortos.")
    await cambiar(knex, id, (f) => { f.estado = "procesando"; f.error = null; f.paso = "Leyendo el video"; f.avance = 0.02 })
    let origen = rutaLocal(fuente.url)
    if (!origen) { origen = path.join(dir, "origen.mp4"); await bajarADisco(fuente.url, origen) }
    const dv = await datosVideo(origen)
    if (!dv.video || !dv.duracion) throw new Error("No pude leer el video: súbelo en MP4 o MOV.")
    if (!dv.audio) throw new Error("El video no tiene audio: los cortos se arman con el audio original.")
    if (dv.duracion > maxMinutos() * 60) throw new Error(`El video dura ${Math.round(dv.duracion / 60)} min: el máximo es ${maxMinutos()} min.`)
    if (dv.duracion < MIN_SEG) throw new Error(`El video dura ${Math.round(dv.duracion)} s: necesita al menos ${MIN_SEG} s.`)

    // Cortos de una historia larga: momentos, imágenes y subtítulos salen de su guion
    const H = fuente.historia ? require("./historia-cortos") : null
    const guion = H ? (await knex("hetna_estudio").where({ id: fuente.historia }).first("guion"))?.guion : null
    if (H && !guion?.escenas) throw new Error("No encontré el guion de esa historia.")
    const seguir = !o.solo && fuente.cortos.some((c) => c.estado === "procesando")
    if (H && !o.solo && !seguir) {
      await paso("Eligiendo los mejores momentos", 0.1)
      const cortos: Corto[] = (await H.momentosHistoria(guion, origen, maxCortos())).map((m: any) => ({ ...m, id: nuevoId("corto"), estado: "procesando", falta_texto: false }))
      const nota = "Publica primero la historia en YouTube: así la descripción de cada corto en YouTube lleva su liga."
      fuente = (await cambiar(knex, id, (f) => { f.duracion = r2(dv.duracion); f.cortos = cortos; f.nota = nota; f.avance = 0.35 }))!
    } else if (!o.solo && !seguir) {
      // 1. Análisis: silencios y cambios de escena
      await paso("Buscando pausas y cambios de escena", 0.08)
      const salida = await analizar(origen, true)
      const silencios = leerSilencios(salida, dv.duracion)
      const escenas = leerEscenas(salida)
      // 2. Transcripción (sólo si el dueño la pidió) y elección de momentos
      let segs: any[] | null = null
      let nota: string | null = null
      if (fuente.transcribir) {
        await paso("Transcribiendo", 0.15)
        const t = await transcribir(fuente.url, logger)
        segs = t.segmentos
        nota = t.nota
      }
      let cortos: Corto[] = []
      const nuevo = (ini: number, fin: number, x: Partial<Corto> = {}): Corto => ({ id: nuevoId("corto"), ini, fin, estado: "procesando", titulo: "", descripcion: "", gancho: "", falta_texto: true, subs: segs ? subsDeSegmento(segs, ini, fin) : [], ...x })
      if (segs && require("../social-hub").iaSocial()) {
        await paso("Eligiendo los mejores momentos", 0.25)
        try {
          // Una sola llamada: momentos, gancho y textos salen de la transcripción
          const plan = await require("./index").elegirCortes(segs, { mercado: "mx", publico: "talleres y clientes" })
          cortos = normalizarCortes(plan.cortes || [], dv.duracion, { n: maxCortos() }).map((c: any) => {
            const td = tituloYDescripcion(c.textos?.youtube, c.gancho)
            return nuevo(c.ini, c.fin, { gancho: String(c.gancho || "").slice(0, 60), titulo: td.titulo, descripcion: td.descripcion, falta_texto: !td.titulo })
          })
        } catch (e) {
          nota = `La IA no pudo elegir los momentos (${(e as Error).message.slice(0, 120)}); se cortó por pausas.`
        }
      }
      if (!cortos.length) cortos = segmentosSinTexto(silencios, escenas, dv.duracion, { n: maxCortos() }).map((s) => nuevo(s.ini, s.fin))
      if (!cortos.length) throw new Error("No encontré momentos de 20 a 55 s con voz en el video.")
      // 3. Candidatos a cuadro de apoyo: después de cada cambio de escena y repartidos en el video
      await paso("Eligiendo cuadros del video", 0.3)
      const tiempos = [...escenas.map((e) => e + 0.6), ...Array.from({ length: 12 }, (_, k) => ((k + 0.5) * dv.duracion) / 12)].filter((t) => t > 0.5 && t < dv.duracion - 0.5).sort((a, b) => a - b)
      const paso_ = Math.max(1, Math.ceil(tiempos.length / 24))
      const cuadros: { t: number; peso: number }[] = []
      for (const t of tiempos.filter((_, k) => k % paso_ === 0).slice(0, 24)) {
        const a = path.join(dir, "cand.jpg")
        try {
          // El peso del JPG a calidad fija sirve de medida de detalle y nitidez
          await correrFf(["-ss", t.toFixed(2), "-i", origen, "-frames:v", "1", "-vf", "scale=640:-2", "-q:v", "4", a], 60_000)
          cuadros.push({ t: r2(t), peso: fs.statSync(a).size })
        } catch {}
      }
      fuente = (await cambiar(knex, id, (f) => { f.duracion = r2(dv.duracion); f.escenas = escenas.slice(0, 400); f.cuadros = cuadros; f.cortos = cortos; f.nota = nota; f.avance = 0.35 }))!
    } else if (o.solo) {
      // Mientras esperaba pudo programarse o descartarse: entonces ya no se toca
      await cambiar(knex, id, (f) => { const c = f.cortos.find((x) => x.id === o.solo); if (c) { c.rehacer = null; if (siguienteEstado(c.estado, "rehacer")) { c.estado = "procesando"; c.error = null } } })
      fuente = (await leerFuentes(knex)).find((f) => f.id === id)!
    }

    // 4. Fotos del dueño, listas para apoyo
    const fotos: string[] = []
    for (const [k, u] of (fuente.fotos || []).entries()) {
      try {
        let a = rutaLocal(u)
        if (!a) { a = path.join(dir, `foto-o${k}`); await bajarADisco(u, a, 40) }
        const lista = path.join(dir, `foto${k}.png`)
        await prepararImagen(a, lista)
        fotos.push(lista)
      } catch (e) {
        logger?.warn?.(`[cortos] foto ${k + 1}: ${(e as Error).message}`)
      }
    }
    const E = require("./estudio")
    const musica = await require("./index").musicaAlAzar(knex).catch(() => null)
    const logo = E.logoMarca()
    // 5. Un corto a la vez
    const pendientes = fuente.cortos.filter((c) => c.estado === "procesando" && (!o.solo || c.id === o.solo))
    const usados: number[] = []
    let kFoto = 0
    for (const [k, c] of pendientes.entries()) {
      // Si el video del día se está armando, se le deja el procesador
      for (let i = 0; i < 120 && E.VUELTA.activa; i++) await esperar(10_000)
      await paso(`Armando el corto ${k + 1} de ${pendientes.length}`, 0.35 + (0.65 * k) / pendientes.length)
      const dur = r2(c.fin - c.ini)
      const salida = path.join(dir, `${c.id}.mp4`)
      try {
        if (H) {
          const { subir } = require("./index")
          const im = await H.imagenesVerticales(guion, c, dir, { rutaLocal, logger, subir: (n: string, b: Buffer) => subir(scope, n, "image/jpeg", b) })
          if (im.costo) await knex("hetna_estudio").where({ id: fuente.historia }).increment("costo_usd", im.costo).catch(() => null)
          await cambiar(knex, id, (f) => { const x = f.cortos.find((y) => y.id === c.id); if (x) x.imagenes = im.urls })
          const base = await H.baseVertical(c, im.imgs, origen, dir)
          // La música ya viene en el audio de la historia
          const info = await renderCorto({ origen: base, ini: 0, dur, ancho: 1080, alto: 1920, apoyos: [], logo, musica: null, salida, dir, escenas: (c.cortes || []).slice(1, -1), textos: { subs: c.subs || [], gancho: c.gancho || c.titulo, cta: H.CTA_HISTORIA } })
          const url = await subir(scope, `corto-${c.id}.mp4`, "video/mp4", fs.readFileSync(salida))
          await cambiar(knex, id, (f) => { const x = f.cortos.find((y) => y.id === c.id); if (x) Object.assign(x, { estado: siguienteEstado("procesando", "hecho"), video_url: url, segundos: r2(info.duracion), error: null, apoyos: 0 }) })
          continue
        }
        const huecos = colocarApoyos(dur, 6)
        const tiemposCuadro = elegirCuadros(fuente.cuadros || [], c, huecos.length, usados)
        usados.push(...tiemposCuadro)
        // Se alternan: foto del dueño, cuadro del video, foto…
        const apoyos: { archivo: string; desde: number; dura: number }[] = []
        let kc = 0
        for (const [j, h] of huecos.entries()) {
          let archivo: string | null = null
          if (fotos.length && (j % 2 === 0 || kc >= tiemposCuadro.length)) archivo = fotos[kFoto++ % fotos.length]
          else if (kc < tiemposCuadro.length) {
            archivo = path.join(dir, `${c.id}-q${kc}.png`)
            await prepararImagen(origen, archivo, tiemposCuadro[kc++])
          }
          if (archivo) apoyos.push({ archivo, ...h })
        }
        const escenasRel = (fuente.escenas || []).filter((e) => e > c.ini && e < c.fin).map((e) => r2(e - c.ini))
        const titulo = c.falta_texto ? "" : c.titulo
        const info = await renderCorto({ origen, ini: c.ini, dur, ancho: dv.ancho, alto: dv.alto, apoyos, logo, musica, salida, dir, escenas: escenasRel, textos: { subs: c.subs || [], gancho: c.gancho || titulo, cintilla: titulo } })
        const url = await require("./index").subir(scope, `corto-${c.id}.mp4`, "video/mp4", fs.readFileSync(salida))
        await cambiar(knex, id, (f) => { const x = f.cortos.find((y) => y.id === c.id); if (x) Object.assign(x, { estado: siguienteEstado("procesando", "hecho"), video_url: url, segundos: r2(info.duracion), error: null, apoyos: apoyos.length }) })
      } catch (e) {
        logger?.warn?.(`[cortos] ${c.id}: ${(e as Error).message}`)
        await cambiar(knex, id, (f) => { const x = f.cortos.find((y) => y.id === c.id); if (x) Object.assign(x, { estado: siguienteEstado("procesando", "fallo"), error: (e as Error).message.slice(0, 400) }) })
      } finally {
        // Los intermedios se borran al terminar cada corto
        for (const a of fs.readdirSync(dir)) if (a.startsWith(c.id)) fs.rmSync(path.join(dir, a), { force: true })
      }
    }
    const fin = await cambiar(knex, id, (f) => {
      const buenos = f.cortos.filter((c) => ["listo", "programado"].includes(c.estado)).length
      f.estado = buenos ? "listo" : "error"
      f.error = buenos ? null : "Ningún corto pasó la revisión. Revisa el motivo de cada uno."
      f.avance = 1
      f.reintentos = 0
      f.paso = buenos ? "Listo" : "Con error"
    })
    logger?.info?.(`[cortos] ${id}: ${fin?.cortos.filter((c) => c.estado === "listo").length || 0} cortos listos`)
    return fin
  } catch (e) {
    await cambiar(knex, id, (f) => { f.estado = "error"; f.error = (e as Error).message.slice(0, 400); f.paso = "Con error"; for (const c of f.cortos) if (c.id === o.solo) c.rehacer = null; for (const c of f.cortos) if (c.estado === "procesando") Object.assign(c, { estado: "error", error: "No se llegó a armar." }) })
    logger?.warn?.(`[cortos] ${id}: ${(e as Error).message}`)
    return null
  } finally {
    TRABAJO.fuente = null
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

// ---------------------------------------------------------------------
// Acciones del panel
// ---------------------------------------------------------------------

export async function guardarTextoCorto(knex: any, fuente: string, corto: string, d: { titulo?: string; descripcion?: string }) {
  const f = await cambiar(knex, fuente, (x) => {
    const c = x.cortos.find((y) => y.id === corto)
    if (!c) throw new Error("No encontré ese corto.")
    if (c.estado === "programado") throw new Error("Ese corto ya está programado: edítalo en Pendientes.")
    if (typeof d.titulo === "string") c.titulo = d.titulo.replace(/[<>]/g, "").trim().slice(0, 100)
    if (typeof d.descripcion === "string") c.descripcion = d.descripcion.trim().slice(0, 1500)
    c.falta_texto = !c.titulo
  })
  if (!f) throw new Error("No encontré ese video.")
}

export async function descartarCorto(knex: any, fuente: string, corto: string) {
  const f = await cambiar(knex, fuente, (x) => {
    const c = x.cortos.find((y) => y.id === corto)
    if (!c) throw new Error("No encontré ese corto.")
    const s = siguienteEstado(c.estado, "descartar")
    if (!s) throw new Error("Ese corto ya no se puede descartar desde aquí.")
    c.estado = s
  })
  if (!f) throw new Error("No encontré ese video.")
}

/**
 * Redes donde «Programar» deja un corto. En TikTok llega como borrador a la bandeja del
 * dueño (versión sin tarjeta final) y sólo si él marca esa casilla: nunca por omisión.
 */
export const REDES_CORTO = ["youtube", "instagram", "facebook", "threads", "telegram", "tiktok"] as const
const REDES_BASE = ["youtube", "instagram", "facebook"] as const
export type RedCorto = (typeof REDES_CORTO)[number]
/** Las redes que marcó el dueño (sin decir nada: YouTube, Instagram y Facebook). */
export function redesCorto(x: unknown): RedCorto[] {
  if (x == null) return [...REDES_BASE]
  const r = REDES_CORTO.filter((k) => Array.isArray(x) && x.includes(k))
  if (!r.length) throw new Error("Marca al menos una red.")
  return r
}

const recorta = (t: string, max: number) => (t.length <= max ? t : `${t.slice(0, Math.max(0, max - 1)).replace(/\s+\S*$/, "")}…`)

/** El texto del corto para cada red: el mismo título y descripción, con lo propio de cada una. */
export function textosCorto(c: { titulo: string; descripcion?: string }, largo?: string | null): Record<RedCorto, string> {
  const titulo = String(c.titulo || "").trim()
  const desc = String(c.descripcion || "").trim()
  const conLiga = (t: string) => (t.includes("{{liga}}") ? t : `${t}${t ? "\n\n" : ""}{{liga}}`)
  // #shorts es de YouTube: en las otras redes sobra
  const sinShorts = desc.replace(/#shorts?(?![\p{L}\p{N}_])/giu, "").replace(/[ \t]{2,}/g, " ").replace(/[ \t]+$/gm, "").trim()
  return {
    // YouTube: la primera línea es el título del video
    youtube: `${titulo}\n${conLiga(conVideoCompleto(desc, largo))}`,
    facebook: `${titulo}\n\n${conLiga(sinShorts)}`,
    // Instagram: las ligas no se pueden tocar en el texto
    instagram: `${titulo}\n\n${conLiga(sinShorts).replace(/\{\{liga\}\}/g, "🔗 Liga en el perfil")}`,
    // Threads (500) y Telegram (pie de video, 1000) cortan lo que sobra: se recorta la descripción, no la liga
    threads: `${titulo}\n\n${conLiga(recorta(sinShorts, 420 - titulo.length))}`,
    telegram: `${titulo}\n\n${conLiga(recorta(sinShorts, 900 - titulo.length))}`,
    tiktok: `${titulo}\n\n${sinShorts.replace(/\{\{liga\}\}/g, "").trim()}`.trim(),
  }
}

/** Deja el corto en el Social Hub para las redes elegidas (borrador o programado, según la configuración), en el siguiente lugar libre. */
export async function programarCorto(knex: any, fuente: string, corto: string, logger?: any, o: { redes?: unknown; cuando?: any } = {}) {
  const redes = redesCorto(o.redes)
  const todas = await leerFuentes(knex)
  const c = todas.find((f) => f.id === fuente)?.cortos.find((x) => x.id === corto)
  if (!c) throw new Error("No encontré ese corto.")
  const falta = faltaParaProgramar(c)
  if (falta) throw new Error(falta)
  const A = require("./estudio-aprendizaje")
  const cuando = o.cuando || (await require("./estudio").cuandoPublicar(knex))
  const ocupados = todas.flatMap((f) => f.cortos).filter((x) => x.estado === "programado").map((x) => x.programada_para)
  const porDia = cuando.cortos_dia || 1
  const fecha = huecoCorto(new Date(Date.now() + 3600_000), ocupados, horasCortos(cuando.hora, cuando.horario || { desde: 9, hasta: 20 }, porDia), porDia)
  // Si el video completo ya está en YouTube, la descripción lo enlaza (si todavía no, se agrega al publicar)
  const largo = todas.find((f) => f.id === fuente)?.largo
  const textos = textosCorto(c, largo?.estado === "publicado" ? largo.url : null)
  const post = await require("../social-hub").crearPublicacion(knex, {
    origen: "manual", fuente: "estudio", titulo: `✂️ Corto · ${c.titulo}`, texto_base: textos.youtube, textos: Object.fromEntries(redes.map((r) => [r, textos[r]])),
    // Liga medida: utm_campaign=estudio y utm_content=<id del corto>
    url: A.ligaVideo(c.id), redes, medios: [{ url: c.video_url, tipo: "video" }],
    estado: cuando.estado, programada_para: fecha, mercado: "mx",
  } as any, logger)
  await cambiar(knex, fuente, (x) => { const y = x.cortos.find((z) => z.id === corto); if (y) Object.assign(y, { estado: siguienteEstado("listo", "programar"), post_id: post, programada_para: fecha.toISOString() }) })
  return { post, fecha: fecha.toISOString(), estado: cuando.estado }
}

const TODOS = { activo: false }
/** Los cortos listos y con título, intercalando los videos para que no salgan seguidos los del mismo. */
export function ordenCortos(fuentes: Fuente[]): { fuente: string; corto: string }[] {
  const filas = [...fuentes].reverse().map((f) => f.cortos.filter((c) => !c.rehacer && !faltaParaProgramar(c)).map((c) => ({ fuente: f.id, corto: c.id })))
  const orden: { fuente: string; corto: string }[] = []
  for (let i = 0; filas.some((l) => i < l.length); i++) for (const l of filas) if (l[i]) orden.push(l[i])
  return orden
}
/** «Programar todos»: deja en el Social Hub cada corto listo que ya tiene título. */
export async function programarTodos(knex: any, logger?: any, o: { redes?: unknown } = {}) {
  const redes = redesCorto(o.redes)
  if (TODOS.activo) throw new Error("Ya se están programando los cortos: espera un momento.")
  TODOS.activo = true
  try {
    const fuentes = await leerFuentes(knex)
    const sin_titulo = fuentes.flatMap((f) => f.cortos).filter((c) => c.estado === "listo" && (c.falta_texto || !String(c.titulo || "").trim())).length
    const lista = ordenCortos(fuentes)
    if (!lista.length) throw new Error(sin_titulo ? "A los cortos listos les falta el título: escríbelo primero." : "No hay cortos listos para programar.")
    const cuando = await require("./estudio").cuandoPublicar(knex)
    const fechas: string[] = []
    const errores: string[] = []
    for (const x of lista) {
      try { fechas.push((await programarCorto(knex, x.fuente, x.corto, logger, { redes, cuando })).fecha) } catch (e) { errores.push((e as Error).message) }
    }
    if (!fechas.length) throw new Error(errores[0])
    fechas.sort()
    return { programados: fechas.length, sin_titulo, errores: errores.length, primera: fechas[0], ultima: fechas[fechas.length - 1], estado: cuando.estado }
  } finally { TODOS.activo = false }
}

/** Suma redes a un corto que ya estaba programado y todavía no sale (sin decir cuáles: Instagram y Facebook). */
export async function sumarRedesCorto(knex: any, fuente: string, corto: string, redes?: unknown) {
  const { T_POST } = require("../social-hub")
  const f = (await leerFuentes(knex)).find((x) => x.id === fuente)
  const c = f?.cortos.find((x) => x.id === corto)
  if (!c?.post_id) throw new Error("No encontré ese corto en Pendientes.")
  const p = await knex(T_POST).where({ id: c.post_id }).first()
  if (!p || !["borrador", "programada"].includes(p.estado)) throw new Error("Ese corto ya salió o se quitó de Pendientes: ya no se le pueden sumar redes.")
  const faltan = redesCorto(redes).filter((r) => !(p.redes || []).includes(r))
  if (!faltan.length) return
  const textos = textosCorto(c)
  // Lo que el dueño ya editó en Pendientes no se toca; sólo se agregan las redes que faltan
  const n = await knex(T_POST).where({ id: p.id }).whereIn("estado", ["borrador", "programada"]).update({
    redes: JSON.stringify([...(p.redes || []), ...faltan]),
    textos: JSON.stringify({ ...Object.fromEntries(faltan.map((r) => [r, textos[r]])), ...(p.textos || {}) }),
    updated_at: new Date(),
  })
  if (!n) throw new Error("Ese corto se está publicando en este momento.")
}

// --- TikTok: la misma toma, sin la tarjeta final ---
// TikTok no deja que las apps agreguen logotipos, ligas ni publicidad al video.
// En un corto todo eso vive en la tarjeta final, así que su versión para TikTok
// es el corto cortado justo donde empieza el fundido hacia la tarjeta.

/** Segundo en que se corta el corto para quitarle la tarjeta final. */
export const corteTikTok = (total: number, p: Plantilla = PLANTILLA) => r2(total - p.cierre_seg - 0.05)

export async function versionTikTok(origen: string, salida: string) {
  const antes = await datosVideo(origen)
  const T = corteTikTok(antes.duracion)
  if (!(T >= 3)) throw new Error("Ese corto es demasiado breve para quitarle la tarjeta final.")
  await correrFf([
    "-i", origen, "-t", T.toFixed(2), "-map", "0:v:0", "-map", "0:a:0", "-af", `afade=t=out:st=${(T - 0.3).toFixed(2)}:d=0.3`,
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-maxrate", "10M", "-bufsize", "20M",
    "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-movflags", "+faststart", salida,
  ])
  const d = await datosVideo(salida)
  if (!d.video || !d.audio || Math.abs(d.duracion - T) > 0.5) throw new Error("La versión para TikTok no quedó bien. Inténtalo otra vez.")
  return d
}

/** Por qué no se puede mandar a TikTok un corto (null = se puede). `previo`: estado de su último envío. */
export function faltaParaTikTok(c: { estado: string; video_url?: string }, previo?: string | null, repetir = false): string | null {
  if (!["listo", "programado"].includes(c.estado) || !c.video_url) return "Ese corto todavía no está listo."
  if (previo === "enviando" || previo === "procesando") return "Ese corto ya se está enviando a TikTok."
  if (["bandeja", "publicada", "dudoso"].includes(String(previo)) && !repetir) return "Ese corto ya se mandó a TikTok. Confirma si quieres mandarlo otra vez."
  return null
}

const A_TIKTOK = new Set<string>()
/** Manda un corto a la bandeja de TikTok de HETNA, como borrador. Lo piden el botón del panel o la casilla de TikTok al programar; publicarlo siempre lo hace el dueño en la app. */
export async function tiktokCorto(scope: any, fuente: string, corto: string, o: { confirmado?: boolean; repetir?: boolean; esperar?: boolean } = {}) {
  const knex = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  if (o.confirmado !== true) throw new Error("Confirma el envío a TikTok.")
  // Doble clic: el segundo no prepara ni manda otra copia
  if (A_TIKTOK.has(corto)) throw new Error("Ese corto ya se está enviando a TikTok.")
  A_TIKTOK.add(corto)
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "corto-tiktok-"))
  try {
    const D = require("../tiktok-directo")
    const { estadoTikTok, HETNA } = require("../tiktok")
    const c = (await leerFuentes(knex)).find((f) => f.id === fuente)?.cortos.find((x) => x.id === corto)
    if (!c) throw new Error("No encontré ese corto.")
    const previo = c.tiktok_id ? (await D.estadosDe(knex, HETNA, [c.tiktok_id]))[0]?.estado : null
    const falta = faltaParaTikTok(c, previo, o.repetir === true)
    if (falta) throw new Error(falta)
    if (!(await estadoTikTok(knex, HETNA)).conectado) throw new Error("Falta conectar TikTok: Marketing → Configuración → TikTok.")
    // La versión sin tarjeta se arma una vez; si el corto se rehízo, se arma de nuevo
    let url = c.tiktok_de === c.video_url && c.tiktok_video && rutaLocal(c.tiktok_video) ? c.tiktok_video : null
    if (!url) {
      const origen = rutaLocal(c.video_url!)
      if (!origen) throw new Error("No encontré el archivo de ese corto en el servidor. Rehazlo e inténtalo otra vez.")
      const salida = path.join(dir, "tiktok.mp4")
      await versionTikTok(origen, salida)
      url = (await require("./index").subir(scope, `corto-tiktok-${c.id}.mp4`, "video/mp4", fs.readFileSync(salida))) as string
      const viejo = c.tiktok_video && rutaLocal(c.tiktok_video)
      if (viejo) fs.rmSync(viejo, { force: true })
    }
    const p = await D.prepararDelHub(knex, url, c.titulo || c.gancho || "Corto", HETNA)
    // Se guarda antes de enviar: si algo se corta a la mitad, el panel sabe a qué envío preguntar
    await cambiar(knex, fuente, (f) => { const x = f.cortos.find((y) => y.id === corto); if (x) Object.assign(x, { tiktok_video: url, tiktok_de: c.video_url, tiktok_id: p.id }) }, { tocar: false })
    let tarea: Promise<void> | undefined
    await D.mandarBorrador(knex, HETNA, p.id, (t: Promise<void>) => { tarea = t })
    // Desde el programador se espera a saber si TikTok lo aceptó
    if (o.esperar) {
      await tarea
      const fin = (await D.publicaciones(knex, HETNA)).find((x: any) => x.id === p.id)
      if (["error", "dudoso"].includes(fin?.estado)) throw new Error(fin.motivo?.es || "TikTok no aceptó el borrador.")
    }
    return p.id as string
  } finally {
    A_TIKTOK.delete(corto)
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

/** Vuelve a armar un corto (p. ej. ya con el título que escribió el dueño). Pasa antes que los videos en cola. */
export async function rehacerCorto(scope: any, fuente: string, corto: string, logger?: any) {
  const knex = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  const f = await cambiar(knex, fuente, (x) => {
    const c = x.cortos.find((y) => y.id === corto)
    if (!c) throw new Error("No encontré ese corto.")
    if (!siguienteEstado(c.estado, "rehacer")) throw new Error("Ese corto ya no se puede rehacer.")
    c.rehacer ||= new Date().toISOString()
  }, { tocar: false })
  if (!f) throw new Error("No encontré ese corto.")
  atenderCola(scope, logger).catch((e) => logger?.warn?.(`[cortos] ${(e as Error).message}`))
}

export async function quitarFuente(knex: any, id: string) {
  if (TRABAJO.fuente === id) throw new Error("Ese video se está procesando: espera a que termine.")
  const suya = (await leerFuentes(knex)).find((x) => x.id === id)
  if (suya?.redes_posts?.length) {
    const vivo = await knex(require("../social-hub").T_POST).whereIn("id", suya.redes_posts).whereIn("estado", ["borrador", "programada", "publicando", "parcial"]).first("id")
    if (vivo) throw new Error("El video completo está programado en tus otras redes y todavía necesita su archivo: espera a que salga o descártalo en Pendientes.")
  }
  const quitada = await enFila(async () => {
    const todas = await leerFuentes(knex)
    const f = todas.find((x) => x.id === id)
    if (f?.largo?.estado === "subiendo" && LARGOS.has(id)) throw new Error("Ese video se está subiendo a YouTube: espera a que termine.")
    await guardarFuentes(knex, todas.filter((x) => x.id !== id))
    return f
  })
  // El archivo grande que se subió por partes se borra del disco (los cortos tienen su propio archivo)
  const archivo = quitada ? rutaLocal(quitada.url) : null
  if (archivo && require("./subida-grande").esSubidaGrande(archivo)) fs.rmSync(archivo, { force: true })
}

/** El corto programado con TikTok marcado: llega como borrador a la bandeja cuando le toca salir. */
export async function tiktokProgramado(knex: any, postId: string) {
  const f = (await leerFuentes(knex)).find((x) => x.cortos.some((c) => c.post_id === postId))
  const c = f?.cortos.find((x) => x.post_id === postId)
  if (!f || !c) return { ok: false, error: "El video de este corto ya no está en la lista del Estudio: súbelo a TikTok a mano." }
  try {
    const scope = require("@medusajs/framework").container
    const envio = await tiktokCorto(scope, f.id, c.id, { confirmado: true, esperar: true })
    return { ok: true, borrador: true, envio, entrega: "procesando" }
  } catch (e) {
    const error = (e as Error).message
    // Ya lo había mandado con el botón: no se manda otra copia
    return /ya se (mandó|está enviando)/.test(error) ? { ok: true, aviso: "Ya se había mandado a TikTok." } : { ok: false, error }
  }
}

// ---------------------------------------------------------------------
// El video completo en las otras redes
// ---------------------------------------------------------------------

/** Peso del archivo si está en el servidor; 0 si no se sabe. */
export const pesoLocal = (url: string) => { const f = rutaLocal(url); return f ? fs.statSync(f).size : 0 }

export const REDES_LARGO = ["facebook", "instagram", "threads", "telegram", "linkedin", "tiktok"] as const
export type RedLargo = (typeof REDES_LARGO)[number]
export type Medidas = { seg: number; bytes: number; ancho: number }
const MB = 1024 * 1024
/**
 * Cómo cabe el video completo en cada red: el archivo, sólo la liga de YouTube, o nada.
 * Límites de cada API (dic 2026): Instagram 15 min, 300 MB y 1920 px de ancho; Threads
 * 5 min, 1 GB y 1920 px; TikTok 10 min; Telegram 20 MB por liga. LinkedIn sale con la liga.
 */
export function modoLargo(red: RedLargo, m: Medidas | null | undefined, youtube: boolean): { modo: "video" | "liga" | null; motivo?: string } {
  const liga = youtube ? { modo: "liga" as const } : { modo: null, motivo: "sale con la liga de YouTube: primero sube ahí el video (que no sea privado)" }
  if (red === "linkedin") return liga
  if (!m?.seg || !m.bytes) return ["threads", "telegram"].includes(red) ? liga : { modo: null, motivo: "no encontré el archivo del video en el servidor" }
  if (red === "threads") return m.seg <= 300 && m.bytes <= 1024 * MB && m.ancho <= 1920 ? { modo: "video" } : liga
  if (red === "telegram") return m.bytes <= 20 * MB ? { modo: "video" } : liga
  if (red === "instagram") return m.seg > 900 ? { modo: null, motivo: "Instagram acepta hasta 15 minutos" } : m.bytes > 300 * MB ? { modo: null, motivo: "Instagram acepta hasta 300 MB" } : m.ancho > 1920 ? { modo: null, motivo: "Instagram acepta hasta 1920 px de ancho" } : { modo: "video" }
  if (red === "tiktok") return m.seg > 600 ? { modo: null, motivo: "TikTok acepta hasta 10 minutos" } : m.bytes > 300 * MB ? { modo: null, motivo: "pesa más de 300 MB: súbelo desde la app" } : { modo: "video" }
  return { modo: "video" }
}
const ligaYoutube = (f: Fuente) => (f.largo?.estado === "publicado" && f.largo.visibilidad !== "private" && f.largo.url) || null

/** Mide el video una sola vez y lo guarda. */
async function medir(knex: any, f: Fuente): Promise<Medidas | null> {
  const archivo = rutaLocal(f.url)
  if (!archivo) return null
  if (f.medidas) return f.medidas
  const d = await datosVideo(archivo).catch(() => null)
  if (!d?.duracion) return null
  const medidas = { seg: d.duracion, bytes: fs.statSync(archivo).size, ancho: d.ancho }
  await cambiar(knex, f.id, (x) => { x.medidas = medidas }, { tocar: false })
  return medidas
}

const A_REDES = new Set<string>()
/** Programa el video completo en las redes elegidas: una publicación con el archivo y, donde no cabe, otra con la liga de YouTube. */
export async function programarLargoRedes(knex: any, id: string, d: { redes?: unknown; titulo?: string; descripcion?: string }, logger?: any) {
  if (A_REDES.has(id)) throw new Error("Ese video ya se está programando.")
  A_REDES.add(id)
  try {
    const { T_POST, crearPublicacion, PREFIJO_LARGO } = require("../social-hub")
    const todas = await leerFuentes(knex)
    const f = todas.find((x) => x.id === id)
    if (!f) throw new Error("No encontré ese video.")
    const redes = REDES_LARGO.filter((r) => Array.isArray(d.redes) && d.redes.includes(r))
    if (!redes.length) throw new Error("Marca al menos una red.")
    const titulo = String(d.titulo || "").replace(/\s+/g, " ").trim().slice(0, 100)
    if (!titulo) throw new Error("Escribe el título del video.")
    const previos = f.redes_posts?.length ? await knex(T_POST).whereIn("id", f.redes_posts).select("id", "estado", "redes") : []
    const usadas = previos.filter((p: any) => p.estado !== "descartada").flatMap((p: any) => p.redes || [])
    const repetida = redes.find((r) => usadas.includes(r))
    if (repetida) throw new Error(`Ese video ya está programado o publicado en ${repetida}.`)
    const m = await medir(knex, f)
    const yt = ligaYoutube(f)
    const modos = redes.map((r) => ({ r, ...modoLargo(r, m, !!yt) }))
    const mal = modos.find((x) => !x.modo)
    if (mal) throw new Error(`No puede salir en ${mal.r}: ${mal.motivo}.`)
    const cuando = await require("./estudio").cuandoPublicar(knex)
    // Un video completo por día
    const fecha = diaLibre(new Date(cuando.fecha), todas.filter((x) => x.id !== id).map((x) => x.redes_fecha).filter(Boolean) as string[])
    const base = textosCorto({ titulo, descripcion: String(d.descripcion || "").trim().slice(0, 1500) })
    const posts: string[] = []
    for (const modo of ["video", "liga"] as const) {
      const suyas = modos.filter((x) => x.modo === modo).map((x) => x.r)
      if (!suyas.length) continue
      const textos = Object.fromEntries(suyas.map((r) => {
        const t = base[r === "linkedin" ? "facebook" : r]
        return [r, modo === "liga" ? t.replace("{{liga}}", "▶️ Míralo completo: {{liga}}") : t]
      }))
      const post = await crearPublicacion(knex, {
        origen: "manual", fuente: "estudio", titulo: `${PREFIJO_LARGO} · ${titulo}`, texto_base: base.facebook, textos,
        url: modo === "liga" ? yt : require("./estudio-aprendizaje").ligaVideo(f.id), redes: suyas,
        medios: modo === "video" ? [{ url: f.url, tipo: "video" }] : [], estado: cuando.estado, programada_para: fecha, mercado: "mx",
      } as any, logger)
      posts.push(post)
      // Se anota enseguida: si la segunda falla, la primera no se vuelve a crear
      await cambiar(knex, id, (x) => { x.redes_posts = [...(x.redes_posts || []), post]; x.redes_fecha = fecha.toISOString() }, { tocar: false })
    }
    return { posts, fecha: fecha.toISOString(), estado: cuando.estado }
  } finally { A_REDES.delete(id) }
}

/** Lo que ve el panel. Lo que se quedó a medias vuelve a la cola o se marca con error. */
export async function resumenCortos(knex: any) {
  await recuperarColgadas(knex)
  let fuentes = await leerFuentes(knex)
  // Una subida a YouTube de la que n8n nunca avisó: no se sabe si llegó
  const sueltas = fuentes.filter((f) => f.largo?.estado === "subiendo" && !LARGOS.has(f.id) && Date.now() - Date.parse(f.largo.desde || f.created_at) > topeLargoMin() * 60_000)
  if (sueltas.length) {
    for (const f of sueltas) await cambiar(knex, f.id, (x) => { if (x.largo?.estado === "subiendo" && !LARGOS.has(x.id)) Object.assign(x.largo, resultadoLargo({ ok: false, sin_respuesta: true, error: `n8n no avisó en ${topeLargoMin()} minutos` })) }, { tocar: false })
    fuentes = await leerFuentes(knex)
  }
  const espera = enEspera(fuentes)
  // Lo que ha traído cada corto ya programado (misma medición que los videos del Estudio)
  const A = require("./estudio-aprendizaje")
  const programados = fuentes.flatMap((f) => f.cortos).filter((c) => c.post_id).map((c) => ({ id: c.id, post_id: c.post_id }))
  const medidos = programados.length ? await A.medicionSueltos(knex, programados).catch(() => []) : []
  // Dónde sale cada corto programado y si todavía se le pueden sumar redes
  const posts: any[] = programados.length ? await knex(require("../social-hub").T_POST).whereIn("id", programados.map((x) => x.post_id)).select("id", "estado", "redes").catch(() => []) : []
  const salida = (id?: string | null) => {
    const p = id ? posts.find((x) => x.id === id) : null
    return p ? { estado: p.estado, redes: p.redes || [], puede_sumar: ["borrador", "programada"].includes(p.estado) } : null
  }
  // En qué va cada corto en TikTok (se le pregunta a TikTok sólo por los que siguen abiertos)
  const { HETNA } = require("../tiktok")
  const D = require("../tiktok-directo")
  const envios = fuentes.flatMap((f) => f.cortos).map((c) => c.tiktok_id).filter(Boolean) as string[]
  const enTikTok: any[] = envios.length ? await D.publicaciones(knex, HETNA).then(() => D.estadosDe(knex, HETNA, envios)).catch(() => []) : []
  const SH = require("../social-hub")
  const cfg = await SH.leerConfig(knex).catch(() => null)
  const conectadas = { threads: require("../threads").threadsListo(), tiktok: await require("../tiktok").tiktokConectado(knex).catch(() => false) }
  // El video completo en las otras redes: qué cabe en cada una y qué ya se programó
  const idsLargos = fuentes.flatMap((f) => f.redes_posts || [])
  const postsLargos: any[] = idsLargos.length ? await knex(SH.T_POST).whereIn("id", idsLargos).select("id", "estado", "redes", "resultado", "programada_para").catch(() => []) : []
  const otras = new Map<string, any>()
  for (const f of fuentes) {
    const m = await medir(knex, f).catch(() => null)
    const suyos = postsLargos.filter((p) => (f.redes_posts || []).includes(p.id) && p.estado !== "descartada")
    otras.set(f.id, {
      titulo: f.largo?.titulo || "", descripcion: f.largo?.descripcion || "",
      opciones: REDES_LARGO.map((r) => {
        const p = suyos.find((x) => (x.redes || []).includes(r))
        if (p) return { red: r, estado: p.estado, fecha: p.programada_para, url: p.resultado?.[r]?.url || null, error: p.resultado?.[r]?.error || null }
        if (r in conectadas && !(conectadas as any)[r]) return { red: r, modo: null, motivo: "falta conectarla" }
        return { red: r, ...modoLargo(r, m, !!ligaYoutube(f)) }
      }),
    })
  }
  return {
    cortos_dia: cfg?.cortos_dia || 1,
    conectadas,
    listo: ffmpegDisponible(),
    tiktok_en_curso: enTikTok.some((p) => ["enviando", "procesando"].includes(p.estado)),
    transcripcion: require("./runpod").runpodListo(),
    max_cortos: maxCortos(),
    max_minutos: maxMinutos(),
    subida_max_bytes: require("./subida-grande").maxBytes(),
    ocupado: !!TRABAJO.fuente || fuentes.some((f) => ["en_cola", "procesando"].includes(f.estado) || f.cortos.some((c) => c.rehacer)),
    cola_libre: Math.max(0, MAX_COLA - espera.length),
    subiendo_largo: fuentes.some((f) => f.largo?.estado === "subiendo"),
    youtube: !!(process.env.N8N_SOCIAL_URL || process.env.N8N_REDES_URL),
    fuentes: fuentes.map((f) => ({
      id: f.id, nombre: f.nombre || "video", url: f.url, estado: f.estado, avance: f.avance, paso: f.paso || null, error: f.error || null, nota: f.nota || null, duracion: f.duracion || null, fotos: (f.fotos || []).length, created_at: f.created_at, sin_cortos: !!f.sin_cortos,
      otras: otras.get(f.id),
      turno: f.estado === "en_cola" ? espera.indexOf(f) + 1 : null,
      largo: f.largo ? { estado: f.largo.estado, titulo: f.largo.titulo, visibilidad: f.largo.visibilidad, url: f.largo.url || null, error: f.largo.error || null, dudoso: !!f.largo.dudoso } : null,
      cortos: f.cortos.filter((c) => c.estado !== "descartado").map((c) => ({
        id: c.id, estado: c.estado, desde: c.ini, hasta: c.fin, segundos: c.segundos || null, titulo: c.titulo, descripcion: c.descripcion, gancho: c.gancho, falta_texto: !!c.falta_texto, subtitulos: (c.subs || []).length > 0, apoyos: c.apoyos ?? null,
        video: c.video_url || null, error: c.error || null, post: c.post_id || null, programada_para: c.programada_para || null,
        liga: c.video_url ? A.ligaVideo(c.id, "youtube") : null,
        medicion: medidos.find((m: any) => m.id === c.id) || null,
        salida: salida(c.post_id),
        por_rehacer: !!c.rehacer,
        tiktok: enTikTok.find((p) => p.id === c.tiktok_id) || null,
      })),
    })),
  }
}
