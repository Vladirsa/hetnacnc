// @ts-nocheck
// Motor de diseño del video del día (clips reales). Cada PLANTILLA es un objeto de
// datos (tiempos, tamaños, transiciones) más las funciones pequeñas de este archivo
// que la convierten en textos animados (ASS) y en el filtro de FFmpeg.
//
// Por qué sólo FFmpeg + libass y no HTML (hyperframes): el armado HTML necesita
// Chrome y el CLI de /opt/hyperframes en el servidor; si un día falla, se pierde el
// video diario. Con libass las animaciones de texto (entrar deslizando, crecer,
// resaltar la palabra) salen en la MISMA pasada de FFmpeg que ya se hacía, sin
// dependencias nuevas y sin generar imágenes cuadro por cuadro.
//
// Si el motor falla o su salida no pasa la revisión, clips-reales.ts arma el video
// como antes y deja anotado el motivo: el video del día nunca se pierde por el diseño.
import fs from "fs"
import os from "os"
import path from "path"
import { spawn } from "child_process"

import { MARCA, colorAss, fuentesMarca, logoMarca } from "./marca-video"
import { ffmpegBin } from "./video"

// ---------------------------------------------------------------------
// Plantillas
// ---------------------------------------------------------------------

export type PlantillaDiseno = {
  id: string
  nombre: string
  temas?: string[] // temas del banco para los que se prefiere; sin lista = cualquiera
  transicion: { dura: number; tipos: string[] } // se alternan entre clips (nombres de xfade)
  zoom: { continuo: number; enfasis: number; enfasis_en: number; min_seg: number }
  gancho: { seg: number; tam: number; y: number; max_letras: number }
  subs: { tam: number; max_palabras: number; max_letras: number; margen_v: number; cola: number }
  rotulo: { tam: number; y: number; seg: number; max_letras: number }
  marca_agua: { ancho: number; opacidad: number }
  cierre: { min_seg: number; oscurecer: number; logo_ancho: number; logo_y: number; cta_y: number; cta_tam: number }
  barra_alto: number
}

export const PLANTILLAS: Record<string, PlantillaDiseno> = {
  "taller-en-accion": {
    id: "taller-en-accion",
    nombre: "Taller en acción",
    transicion: { dura: MARCA.tiempos.transicion, tipos: ["fade", "slideleft", "fade", "slideup"] },
    zoom: { continuo: 0.07, enfasis: 1.12, enfasis_en: 0.55, min_seg: 2.6 },
    gancho: { seg: MARCA.tiempos.gancho, tam: 92, y: MARCA.seguro.arriba + 40, max_letras: 18 },
    // margen_v deja libre la zona de botones y título de Shorts/Reels
    subs: { tam: 112, max_palabras: 3, max_letras: 18, margen_v: MARCA.seguro.abajo + 110, cola: 0.25 },
    rotulo: { tam: 54, y: 1100, seg: 2.6, max_letras: 22 },
    marca_agua: { ancho: 230, opacidad: 0.7 },
    cierre: { min_seg: MARCA.tiempos.cierre, oscurecer: 0.8, logo_ancho: 620, logo_y: 520, cta_y: 1010, cta_tam: 96 },
    barra_alto: MARCA.barra_alto,
  },
}
export const PLANTILLA_BASE = "taller-en-accion"

/** Plantilla por id; si no existe (o no se pide), la que le toca al tema o la base. */
export function plantillaPara(tema?: string | null, id?: string | null): PlantillaDiseno {
  if (id && PLANTILLAS[id]) return PLANTILLAS[id]
  const delTema = tema ? Object.values(PLANTILLAS).find((p) => p.temas?.includes(tema)) : null
  return delTema || PLANTILLAS[PLANTILLA_BASE]
}
export const nombrePlantilla = (id?: string | null) => (id && PLANTILLAS[id]?.nombre) || null
export const listaPlantillas = () => Object.values(PLANTILLAS).map((p) => ({ id: p.id, nombre: p.nombre }))

// ---------------------------------------------------------------------
// Reglas puras (con pruebas)
// ---------------------------------------------------------------------

const r2 = (n: number) => Math.round(n * 100) / 100

/**
 * Transiciones entre clips. La escena i+1 queda completa justo cuando empieza su
 * voz: la transición ocurre al final de la escena i. Por eso el primer clip dura
 * lo de su escena y los demás, su escena más lo que dura la transición.
 */
export function transiciones(ds: number[], p: PlantillaDiseno["transicion"]) {
  // Una transición no puede comerse más de un tercio de las dos escenas que une
  let acum = 0
  const cortes = ds.slice(0, -1).map((d, i) => {
    acum += d
    const dura = r2(Math.max(0, Math.min(p.dura, d / 3, ds[i + 1] / 3)))
    return { tipo: p.tipos[i % p.tipos.length], dura, offset: r2(acum - dura) }
  })
  const largos = ds.map((d, i) => r2(i === 0 ? d : d + cortes[i - 1].dura))
  return { cortes, largos, total: r2(ds.reduce((a, b) => a + b, 0)) }
}

export type PalabraT = { texto: string; inicio: number; fin: number }

/**
 * Palabras de una escena con su tiempo. Si hay alineación de la voz (ElevenLabs) y
 * cuadra con el texto, se usan esos tiempos (`real: true`). La voz dice algunas
 * palabras deletreadas («CNC» = «ce ene ce»): `comoVoz` dice cómo queda cada palabra
 * para la voz y así se sabe cuántas palabras habladas le tocan. Si no cuadra o no
 * hay alineación, se reparte parejo (como se hacía antes); nunca se inventa un tiempo «real».
 */
export function palabrasEscena(texto: string, inicio: number, fin: number, alineacion?: { palabra: string; inicio: number; fin: number }[] | null, comoVoz: (x: string) => string = (x) => x): { palabras: PalabraT[]; real: boolean } {
  const w = String(texto || "").replace(/[{}\\\n]/g, " ").trim().split(/\s+/).filter(Boolean)
  if (!w.length || fin <= inicio) return { palabras: [], real: false }
  const al = (alineacion || []).filter((a) => a && Number.isFinite(a.inicio) && Number.isFinite(a.fin))
  if (al.length) {
    const cuantas = w.map((x) => Math.max(1, comoVoz(x).trim().split(/\s+/).filter(Boolean).length))
    if (cuantas.reduce((a, b) => a + b, 0) === al.length) {
      let k = 0
      const palabras = w.map((x, i) => {
        const ini = al[k].inicio, f = al[k + cuantas[i] - 1].fin
        k += cuantas[i]
        return { texto: x, inicio: r2(Math.min(fin, inicio + ini)), fin: r2(Math.min(fin, inicio + Math.max(f, ini + 0.05))) }
      })
      return { palabras: palabras.filter((p) => p.fin > p.inicio), real: true }
    }
  }
  // Sin tiempos: parejo por largo de palabra en lo que dura la escena
  const peso = w.map((x) => x.length + 2)
  const total = peso.reduce((a, b) => a + b, 0)
  let t = inicio + 0.1
  const dur = fin - inicio - 0.1
  return {
    real: false,
    palabras: w.map((x, i) => { const d = (dur * peso[i]) / total; const p = { texto: x, inicio: r2(t), fin: r2(t + d) }; t += d; return p }),
  }
}

/**
 * Bloques de subtítulo: 2 a 3 palabras, cortos, que cambian en las pausas y en la
 * puntuación. Cada bloque se queda en pantalla hasta que empieza el siguiente (o un
 * momento después de su última palabra).
 */
export function bloquesDePalabras(palabras: PalabraT[], p: PlantillaDiseno["subs"], hasta = Infinity) {
  const grupos: PalabraT[][] = []
  let g: PalabraT[] = []
  for (const w of palabras) {
    const letras = g.reduce((a, x) => a + x.texto.length + 1, 0)
    const pausa = g.length ? w.inicio - g[g.length - 1].fin > 0.45 : false
    if (g.length && (g.length >= p.max_palabras || letras + w.texto.length > p.max_letras || pausa || /[.?!…:;]$/.test(g[g.length - 1].texto))) { grupos.push(g); g = [] }
    g.push(w)
  }
  if (g.length) grupos.push(g)
  return grupos.map((x, i) => {
    const sig = grupos[i + 1]?.[0].inicio ?? Infinity
    return { palabras: x, inicio: x[0].inicio, fin: r2(Math.min(sig, x[x.length - 1].fin + p.cola, hasta)) }
  }).filter((b) => b.fin > b.inicio)
}

/** Parte un texto en renglones de hasta `max` letras (sin cortar palabras). */
export function renglones(texto: string, max: number) {
  const out: string[] = []
  for (const w of String(texto || "").split(/\s+/).filter(Boolean)) {
    if (out.length && out[out.length - 1].length + 1 + w.length <= max) out[out.length - 1] += " " + w
    else out.push(w)
  }
  return out
}

/** Rótulo de una escena («El problema», «Paso 1»): corto y sin cifras de precio ni promesas. */
export function rotuloLimpio(x: unknown, max = 22) {
  const t = String(x || "")
    .replace(/[{}\\\n«»"]/g, " ")
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, " ")
    .replace(/\s+/g, " ").trim()
    .replace(/[\s.,:;!?¡¿…\-–—]+$/, "")
  if (!t || t.length > max || t.split(" ").length > 3) return ""
  // Cifras: sólo el número de un paso («Paso 1» a «Paso 9»)
  if (/\d/.test(t) && !/^paso [1-9]$/i.test(t)) return ""
  if (/[$%]|gratis|garant|descuento|oferta/i.test(t)) return ""
  return t
}

/**
 * Rótulos de un guion ya revisados, uno por escena ("" = sin rótulo): nunca en la
 * primera (gancho) ni en la última (llamada a la acción), sin repetir el mismo
 * seguido y máximo `tope` por video (se quedan los primeros).
 */
export function limpiarRotulos(escenas: { rotulo?: unknown }[] | null | undefined, tope = 3): string[] {
  const es = Array.isArray(escenas) ? escenas : []
  let n = 0, previo = ""
  return es.map((e, i) => {
    if (i === 0 || i === es.length - 1 || n >= tope) return ""
    const r = rotuloLimpio(e?.rotulo)
    if (!r || r.toLowerCase() === previo) return ""
    previo = r.toLowerCase(); n++
    return r
  })
}

/** Momento del acercamiento de una escena (segundos desde su inicio); null = sin acercamiento. */
export function enfasisDe(dur: number, palabras: PalabraT[], inicioEscena: number, z: PlantillaDiseno["zoom"]) {
  if (dur < z.min_seg) return null
  const meta = dur * z.enfasis_en
  // Con tiempos de la voz: en el arranque de la palabra más cercana a ese punto
  const cand = palabras.map((p) => p.inicio - inicioEscena).filter((t) => t > 0.8 && t < dur - 0.8)
  if (!cand.length) return r2(meta)
  return r2(cand.reduce((a, b) => (Math.abs(b - meta) < Math.abs(a - meta) ? b : a)))
}

/** Desde cuándo va la tarjeta final: toda la última escena, y nunca menos de `min_seg`. */
export function inicioCierre(ds: number[], p: PlantillaDiseno["cierre"]) {
  const total = ds.reduce((a, b) => a + b, 0)
  return r2(Math.max(0, Math.min(total - ds[ds.length - 1], total - p.min_seg)))
}

const tAss = (s: number) => { const cs = Math.max(0, Math.round(s * 100)); return `0:${String(Math.floor(cs / 6000)).padStart(2, "0")}:${String(Math.floor((cs % 6000) / 100)).padStart(2, "0")}.${String(cs % 100).padStart(2, "0")}` }
const limpio = (x: string) => String(x || "").replace(/[{}\\\n]/g, " ").replace(/\s+/g, " ").trim()

export type TextosDiseno = {
  gancho: string
  escenas: { texto: string; inicio: number; fin: number; palabras?: { palabra: string; inicio: number; fin: number }[] | null; rotulo?: string }[]
  cta: string
  cierre: number // desde cuándo va la tarjeta final
  total: number
  comoVoz?: (x: string) => string
}

/**
 * Textos animados de la plantilla (ASS):
 *  - gancho: caja amarilla que baja desde arriba y crece;
 *  - subtítulos: bloques de 2-3 palabras; la que se está diciendo va en amarillo y «salta»;
 *  - rótulos de parte («El problema»): entran deslizando por la izquierda;
 *  - llamada a la acción sobre la tarjeta final.
 * La última escena (la llamada a la acción) no lleva subtítulos, igual que antes.
 */
export function assDiseno(t: TextosDiseno, p: PlantillaDiseno) {
  const c = MARCA.colores
  const ml = MARCA.seguro.izquierda, mr = MARCA.seguro.derecha
  const cab = [
    "[Script Info]", "ScriptType: v4.00+", `PlayResX: ${MARCA.ancho}`, `PlayResY: ${MARCA.alto}`, "WrapStyle: 0", "ScaledBorderAndShadow: yes", "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    // Subtítulo: blanco grueso con contorno y sombra; el margen derecho deja libres los botones
    `Style: Sub,${MARCA.fuentes.titular},${p.subs.tam},&H00FFFFFF,&H00FFFFFF,&H00000000,&H78000000,-1,0,0,0,100,100,0,0,1,9,5,2,${ml},${mr},${p.subs.margen_v},1`,
    // Gancho: tinta sobre caja amarilla
    `Style: Gancho,${MARCA.fuentes.fuerte},${p.gancho.tam},${colorAss(c.tinta)},${colorAss(c.tinta)},${colorAss(c.acento)},${colorAss(c.acento)},-1,0,0,0,100,100,0,0,3,26,0,8,${ml + 10},${ml + 10},${p.gancho.y},1`,
    // Rótulo: amarillo sobre caja azul noche
    `Style: Rotulo,${MARCA.fuentes.titular},${p.rotulo.tam},${colorAss(c.acento)},${colorAss(c.acento)},${colorAss(c.fondo)},${colorAss(c.fondo)},-1,0,0,0,100,100,2,0,3,20,0,1,${ml},${mr},0,1`,
    // Llamada a la acción: blanco limpio sobre la tarjeta
    `Style: Cta,${MARCA.fuentes.titular},${p.cierre.cta_tam},&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,-1,0,0,0,100,100,0,0,1,0,0,5,80,80,0,1`,
    "", "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
  ]
  const lineas: string[] = []
  let bloques = 0
  let reales = 0
  const amarillo = colorAss(c.acento).replace("&H00", "&H")
  for (const e of t.escenas.slice(0, -1)) {
    const fin = Math.min(e.fin, t.cierre)
    const { palabras, real } = palabrasEscena(e.texto, e.inicio, fin, e.palabras, t.comoVoz)
    if (real) reales++
    for (const b of bloquesDePalabras(palabras, p.subs, fin)) {
      bloques++
      b.palabras.forEach((w, k) => {
        const hasta = k < b.palabras.length - 1 ? b.palabras[k + 1].inicio : b.fin
        if (hasta <= w.inicio) return
        // La palabra que se dice: amarilla y con un salto; las demás, blancas
        const txt = b.palabras.map((x, j) => (j === k ? `{\\c${amarillo}&\\fscx114\\fscy114\\t(0,110,\\fscx100\\fscy100)}${limpio(x.texto)}{\\r}` : limpio(x.texto))).join(" ")
        lineas.push(`Dialogue: 0,${tAss(w.inicio)},${tAss(hasta)},Sub,,0,0,0,,${k === 0 ? "{\\fad(60,0)}" : ""}${txt}`)
      })
    }
    const rot = rotuloLimpio(e.rotulo, p.rotulo.max_letras)
    if (rot && e !== t.escenas[0]) {
      const ini = e.inicio + 0.15, f = Math.min(fin, ini + p.rotulo.seg)
      if (f - ini > 0.8) lineas.push(`Dialogue: 1,${tAss(ini)},${tAss(f)},Rotulo,,0,0,0,,{\\an1\\move(-420,${p.rotulo.y},${ml + 20},${p.rotulo.y},0,240)\\fad(0,200)}${rot.toUpperCase()}`)
    }
  }
  const g = limpio(t.gancho)
  if (g) {
    // Baja desde fuera de la pantalla, crece y se va con fundido. Los renglones van
    // fijos (\\q2): si libass los partiera, el texto brincaría mientras crece
    const y = p.gancho.y
    lineas.push(`Dialogue: 2,${tAss(0)},${tAss(Math.min(p.gancho.seg, t.cierre))},Gancho,,0,0,0,,{\\q2\\an8\\move(540,${y - 320},540,${y},0,260)\\fad(0,220)\\fscx78\\fscy78\\t(0,260,\\fscx104\\fscy104)\\t(260,380,\\fscx100\\fscy100)}${renglones(g.toUpperCase(), p.gancho.max_letras).join("\\N")}`)
  }
  lineas.push(`Dialogue: 3,${tAss(t.cierre + 0.35)},${tAss(t.total)},Cta,,0,0,0,,{\\an5\\pos(540,${p.cierre.cta_y})\\fad(250,0)\\fscx86\\fscy86\\t(0,260,\\fscx100\\fscy100)}${limpio(t.cta)}\\N{\\fs${Math.round(p.cierre.cta_tam * 0.82)}\\c${amarillo}&}hetnacnc.com`)
  return { ass: [...cab, ...lineas].join("\n") + "\n", subtitulos: bloques, escenas_con_tiempos: reales }
}

const escF = (x: string) => x.replace(/\\/g, "/").replace(/:/g, "\\:").replace(/'/g, "\\'")

export type PlanDiseno = {
  clips: string[]
  ds: number[]
  enfasis: (number | null)[] // por escena: segundo del acercamiento, o null
  cierre: number
  ass: string // archivo .ass
  fuentes: string
  logo?: { archivo: string; ancho: number; alto: number } | null
  audio?: { entradas: string[]; filtros: string[]; mapa: string[] } | null
  salida: string
  plantilla: PlantillaDiseno
}

/** Argumentos de FFmpeg para armar el video en una sola pasada. */
export function argsDiseno(o: PlanDiseno) {
  const p = o.plantilla
  const W = MARCA.ancho, H = MARCA.alto, FPS = MARCA.fps
  const tr = transiciones(o.ds, p.transicion)
  const total = tr.total
  const entradas: string[] = []
  const f: string[] = []
  // 1. Cada clip: vertical, con acercamiento lento continuo (alterna acercar/alejar)
  //    y, si toca, un acercamiento de golpe en el punto de énfasis.
  o.clips.forEach((clip, i) => {
    entradas.push("-i", clip)
    const L = tr.largos[i]
    const cont = i % 2 === 0 ? `(1+${p.zoom.continuo}*t/${L.toFixed(2)})` : `(${(1 + p.zoom.continuo).toFixed(3)}-${p.zoom.continuo}*t/${L.toFixed(2)})`
    // El énfasis se mide desde que empieza la voz de la escena; el clip arranca una transición antes
    const adel = i === 0 ? 0 : tr.cortes[i - 1].dura
    const z = o.enfasis[i] != null ? `${cont}*if(gte(t,${(o.enfasis[i]! + adel).toFixed(2)}),${p.zoom.enfasis},1)` : cont
    f.push(
      `[${i}:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},fps=${FPS},setsar=1,tpad=stop_mode=clone:stop_duration=8,trim=0:${L.toFixed(2)},setpts=PTS-STARTPTS,` +
        `scale=w='2*trunc(${W / 2}*${z})':h='2*trunc(${H / 2}*${z})':eval=frame,crop=${W}:${H},format=yuv420p,settb=AVTB[c${i}]`
    )
  })
  // 2. Transiciones cortas entre clips (se alternan)
  let v = "c0"
  tr.cortes.forEach((c, i) => {
    const sal = `x${i + 1}`
    if (c.dura >= 0.1) f.push(`[${v}][c${i + 1}]xfade=transition=${c.tipo}:duration=${c.dura.toFixed(2)}:offset=${c.offset.toFixed(2)}[${sal}]`)
    else f.push(`[${v}][c${i + 1}]concat=n=2:v=1:a=0[${sal}]`)
    v = sal
  })
  let idx = o.clips.length
  // 3. Tarjeta final: el clip se oscurece y el logo sube y aparece
  const C = o.cierre
  f.push(
    `color=c=0x${MARCA.colores.fondo}:s=${W}x${H}:r=${FPS}:d=${(total - C + 1).toFixed(2)},format=yuva420p,colorchannelmixer=aa=${p.cierre.oscurecer},fade=t=in:st=0:d=0.35:alpha=1,setpts=PTS+${C.toFixed(2)}/TB[osc]`,
    `[${v}][osc]overlay=0:0:enable='gte(t,${C.toFixed(2)})':eof_action=pass[vo]`
  )
  v = "vo"
  if (o.logo) {
    entradas.push("-loop", "1", "-t", (total + 1).toFixed(2), "-i", o.logo.archivo)
    const w = p.cierre.logo_ancho, h = Math.round((w * o.logo.alto) / o.logo.ancho / 2) * 2
    const wm = p.marca_agua.ancho, hm = Math.round((wm * o.logo.alto) / o.logo.ancho / 2) * 2
    const L0 = C + 0.15
    f.push(
      `[${idx}:v]fps=${FPS},format=rgba,split=2[lg1][lg2]`,
      // Marca de agua discreta arriba a la izquierda: después del gancho y hasta la tarjeta
      `[lg1]scale=${wm}:${hm},colorchannelmixer=aa=${p.marca_agua.opacidad}[ma]`,
      `[${v}][ma]overlay=${MARCA.seguro.izquierda}:${Math.round(MARCA.seguro.arriba * 0.45)}:enable='between(t,${Math.min(p.gancho.seg, C).toFixed(2)},${C.toFixed(2)})':eof_action=pass[vm]`,
      // Logo de la tarjeta: sobre placa blanca, sube 70 px mientras aparece
      `color=c=white:s=${w + 80}x${h + 60}:r=${FPS}:d=${(total - L0 + 1).toFixed(2)},format=rgba[lgf]`,
      `[lg2]scale=${w}:${h}[lgi]`,
      `[lgf][lgi]overlay=40:30:shortest=1,fade=t=in:st=0:d=0.35:alpha=1,setpts=PTS+${L0.toFixed(2)}/TB[lg]`,
      `[vm][lg]overlay=x=(W-w)/2:y='${p.cierre.logo_y}+70*pow(max(0,1-(t-${L0.toFixed(2)})/0.45),2)':enable='gte(t,${L0.toFixed(2)})':eof_action=pass[vl]`
    )
    v = "vl"
    idx++
  }
  // 4. Barra de avance y textos animados
  f.push(
    `color=c=0x${MARCA.colores.acento}:s=${W}x${p.barra_alto}:r=${FPS}:d=${(total + 1).toFixed(2)}[bar]`,
    `[${v}][bar]overlay=x='-W+W*t/${total.toFixed(2)}':y=H-${p.barra_alto}:eof_action=pass[vb]`,
    `[vb]ass='${escF(o.ass)}':fontsdir='${escF(o.fuentes)}'[vout]`
  )
  // 5. Audio: el mismo de siempre (voz por escena y música que baja con la voz)
  const a = o.audio || { entradas: [], filtros: [], mapa: [] }
  const args = [
    ...entradas, ...a.entradas, "-filter_complex", [...f, ...a.filtros].join(";"), "-map", "[vout]", ...a.mapa,
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-pix_fmt", "yuv420p", "-r", String(FPS), "-maxrate", "12M", "-bufsize", "24M",
    ...(a.mapa.length ? ["-c:a", "aac", "-b:a", "192k", "-ar", "48000"] : []),
    "-movflags", "+faststart", "-t", total.toFixed(2), o.salida,
  ]
  return { args, total, filtro: f.join(";"), entradasVideo: idx, transiciones: tr }
}

/** ¿Con qué se arma el video? El motor sólo si está prendido, no falló y pasó la revisión. */
export function decidirArmado(o: { motor: boolean; error?: string | null; fallas?: string[] }) {
  if (!o.motor) return { usar: "actual" as const, motivo: null }
  if (o.error) return { usar: "actual" as const, motivo: `El motor de diseño falló (${String(o.error).slice(0, 180)}); se armó con el formato de antes.` }
  if (o.fallas?.length) return { usar: "actual" as const, motivo: `El video con diseño no pasó la revisión (${o.fallas.join("; ")}); se armó con el formato de antes.` }
  return { usar: "diseno" as const, motivo: null }
}

// ---------------------------------------------------------------------
// Render (FFmpeg con prioridad baja: el servidor también atiende la tienda)
// ---------------------------------------------------------------------

function correrSuave(args: string[], tope = 15 * 60_000) {
  return new Promise<void>((ok, mal) => {
    const p = spawn(ffmpegBin(), ["-hide_banner", "-loglevel", "error", "-y", ...args])
    try { if (p.pid) os.setPriority(p.pid, 10) } catch {}
    let err = ""
    p.stderr.on("data", (d) => { err += d.toString(); if (err.length > 200_000) err = err.slice(-100_000) })
    const t = setTimeout(() => p.kill("SIGKILL"), tope)
    p.on("close", (c) => { clearTimeout(t); c === 0 ? ok() : mal(new Error(`ffmpeg: ${err.slice(-400) || c}`)) })
    p.on("error", (e) => { clearTimeout(t); mal(e) })
  })
}

/**
 * Arma el video con la plantilla. `clips` ya vienen cortados (uno por escena, sin
 * audio y con holgura); `audio` es lo que regresa `audioArmado` de estudio.ts con
 * `idx` = clips + 1 si hay logo. Regresa el MP4 y cuántos subtítulos lleva.
 */
export async function renderDiseno(o: {
  clips: string[]; ds: number[]; textos: Omit<TextosDiseno, "cierre" | "total">; dir: string; nombre?: string
  plantilla?: PlantillaDiseno; audio?: (idx: number) => { entradas: string[]; filtros: string[]; mapa: string[] } | null
  logo?: { archivo: string; ancho: number; alto: number } | null
}) {
  const p = o.plantilla || PLANTILLAS[PLANTILLA_BASE]
  if (o.clips.length !== o.ds.length || !o.clips.length) throw new Error("El motor de diseño necesita un clip por escena.")
  const total = o.ds.reduce((a, b) => a + b, 0)
  const cierre = inicioCierre(o.ds, p.cierre)
  const { ass, subtitulos, escenas_con_tiempos } = assDiseno({ ...o.textos, cierre, total }, p)
  const nombre = o.nombre || "diseno"
  const assArchivo = path.join(o.dir, `${nombre}.ass`)
  fs.writeFileSync(assArchivo, ass)
  const enfasis = o.textos.escenas.map((e, i) => (i === o.textos.escenas.length - 1 ? null : enfasisDe(o.ds[i], palabrasEscena(e.texto, e.inicio, e.fin, e.palabras, o.textos.comoVoz).palabras, e.inicio, p.zoom)))
  const logo = o.logo === undefined ? logoMarca() : o.logo
  const salida = path.join(o.dir, `${nombre}.mp4`)
  const plan = argsDiseno({ clips: o.clips, ds: o.ds, enfasis, cierre, ass: assArchivo, fuentes: fuentesMarca(), logo, audio: o.audio ? o.audio(o.clips.length + (logo ? 1 : 0)) : null, salida, plantilla: p })
  await correrSuave(plan.args)
  const mp4 = fs.readFileSync(salida)
  fs.rmSync(salida, { force: true })
  return { mp4, subtitulos, escenas_con_tiempos, total: plan.total, plantilla: p.id }
}

// ---------------------------------------------------------------------
// Vista previa de la plantilla (sin voz: no gasta en ElevenLabs ni en IA)
// ---------------------------------------------------------------------

export const TEXTOS_MUESTRA = {
  gancho: "Así se ve tu video",
  escenas: ["Así se ven tus videos", "con la plantilla nueva", "y cierran con tu marca"],
  rotulos: ["", "Ejemplo", ""],
  cta: "Texto de ejemplo",
}

/** Muestra de ~8 s con 3 clips del banco y textos de ejemplo. No se publica ni se guarda como video del día. */
export async function vistaPlantilla(scope: any, id?: string) {
  const { ContainerRegistrationKeys } = require("@medusajs/framework/utils")
  const knex = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  const R = require("./clips-reales")
  const banco = await R.leerBanco(knex)
  if (banco.length < R.MIN_CLIPS) throw new Error(R.MSG_SIN_CLIPS)
  const p = plantillaPara(null, id)
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hetna-vista-"))
  try {
    const ds = [2.6, 2.6, 2.8]
    const clips: string[] = []
    // Sólo clips guardados en el servidor (no se baja nada para una muestra)
    const locales = banco.filter((c: any) => R.rutaLocal(c.url) && fs.existsSync(R.rutaLocal(c.url)))
    if (locales.length < 3) throw new Error("La vista previa necesita 3 clips del banco guardados en el servidor.")
    for (const [i, c] of R.elegirClips(locales, null, 3).slice(0, 3).entries()) {
      const tr = R.tramoDe(c.segundos, ds[i] + 0.7)
      const corte = path.join(dir, `c${i}.mp4`)
      await correrSuave(["-ss", String(tr.desde), "-i", R.rutaLocal(c.url), "-t", String(tr.dura), "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", corte], 3 * 60_000)
      clips.push(corte)
    }
    if (clips.length < 3) throw new Error("La vista previa necesita 3 clips del banco.")
    let t = 0
    const escenas = TEXTOS_MUESTRA.escenas.map((texto, i) => { const e = { texto, inicio: t, fin: t + ds[i], rotulo: TEXTOS_MUESTRA.rotulos[i] }; t += ds[i]; return e })
    const r = await renderDiseno({ clips, ds, textos: { gancho: TEXTOS_MUESTRA.gancho, escenas, cta: TEXTOS_MUESTRA.cta }, dir, plantilla: p })
    const { subir } = require("./index")
    return { url: await subir(scope, `estudio-vista-${p.id}.mp4`, "video/mp4", r.mp4), plantilla: p.id, nombre: p.nombre, segundos: r.total }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}
