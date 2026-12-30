// @ts-nocheck
// Historias largas para YouTube (horizontal, 8 a 10 minutos): un misterio al
// inicio, una pregunta abierta al final de cada parte y la respuesta al final.
// Imágenes ilustradas a pantalla completa con movimiento, voz, subtítulos y música.
//
//   guion (IA) → revisión de datos (IA) → imágenes → voz → FFmpeg → BORRADOR
//
// Sólo se hace con el botón del Estudio (cuesta dinero) y nunca se publica sola.
// En hetna_estudio usa el tipo «explicativo_largo» con guion.historia = true: así
// hereda capítulos, borrador horizontal y las listas que ya excluyen a los largos.
import Anthropic from "@anthropic-ai/sdk"
import { spawn } from "child_process"
import fs from "fs"
import os from "os"
import path from "path"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { nuevoId } from "../licitacion"
import { modeloIA } from "../ia-modelo"
import { CIERRES, FRASE_FINAL_LARGO, borradorExplicativo, capitulosYoutube, duracion, explicativoListo } from "./explicativo"
import { colorAss, MARCA } from "./marca-video"
import { carpetaFuentes } from "./render"
import { correr, ffmpegBin } from "./video"

export const FPS_H = 24
// YouTube deja poner anuncios a la mitad desde los 8 minutos: se busca un poco más
export const META_SEG = 490
export const MINIMO_SEG = 480
export const MIN_PALABRAS = 1250
const PAUSA = 0.45
const MAX_ESCENAS = 75
const MODELO_IMAGEN = () => process.env.HISTORIA_MODELO_IMAGEN || "fal-ai/z-image/turbo"
const USD_MP = 0.005 // tarifa de fal para z-image turbo (dic 2026), por megapixel
const IMG = { width: 1536, height: 864 }
const NOTA_IA = "Imágenes ilustrativas creadas con inteligencia artificial."

// ---------------------------------------------------------------------
// 1. Guion
// ---------------------------------------------------------------------

export const S = (description: string) => ({ type: "string", description })
export const obj = (properties: any) => ({ type: "object", additionalProperties: false, required: Object.keys(properties), properties })

const ESQUEMA = obj({
  tema: S("tema en 5 a 10 palabras"),
  titulo_seo: S("título para YouTube en forma de pregunta o misterio, máximo 70 caracteres, que el video sí responde"),
  miniatura: S("texto de la miniatura: 2 a 4 palabras, distinto del título"),
  descripcion: S("2 a 4 líneas que cuentan el misterio sin dar la respuesta; termina con {{liga}}"),
  hashtags: { type: "array", items: S("sin #") },
  cierre: { type: "integer", description: "oferta que mejor conecta: 0 publicar una pieza y recibir cotizaciones; 1 registro de talleres; 2 Cotizador para talleres; 3 calculadora CNC; 4 diseñar en 3D; 5 diseñar un mueble; 6 dibujo a relieve 3D" },
  partes: {
    type: "array",
    description: "de 6 a 8 partes",
    items: obj({
      nombre: S("nombre corto de la parte que da curiosidad, máximo 40 caracteres"),
      escenas: {
        type: "array",
        description: "de 7 a 10 escenas",
        items: obj({
          narracion: S("lo que dice la voz: 1 a 3 frases, de 18 a 30 palabras en total"),
          imagen: S("EN INGLÉS: lo que se ve mientras se dice esa frase (sujeto, acción, lugar, encuadre). Concreta y distinta de las demás. Sin letras ni personas reales reconocibles"),
        }),
      },
    }),
  },
})

export const SISTEMA_HISTORIA =
  "Eres guionista de documentales cortos de curiosidades para YouTube, para público general: adultos y familias, no un canal infantil. Escribes en español de México, hablado, claro y con frases cortas. Sin saludos, sin «en este video», sin pedir likes.\n" +
  "TEMAS: por qué las máquinas, las fábricas, las herramientas, los inventos y los objetos de todos los días son como son.\n" +
  "ESTRUCTURA para que la gente se quede hasta el final:\n" +
  "- Las primeras 2 escenas plantean UN misterio concreto con algo que la persona ya ha visto o tocado, y dicen por qué la respuesta sorprende.\n" +
  "- Cada parte aclara una pieza y abre otra: su última escena termina con una pregunta que se contesta más adelante. Toda pregunta abierta debe quedar contestada.\n" +
  "- La respuesta completa al misterio del inicio llega en la última parte. Antes puedes dar pistas, pero no adelantarla ni prometerla en falso.\n" +
  "- Cierra regresando a la imagen del inicio, ahora entendida. No menciones HETNA ni vendas nada: el cierre lo pone el sistema.\n" +
  "LONGITUD: entre 1,350 y 1,550 palabras sumando todas las narraciones (da de 8 a 10 minutos). Cuenta las palabras antes de terminar. Sin relleno ni ideas repetidas.\n" +
  "VERDAD: sólo hechos ampliamente aceptados. No inventes fechas, cifras, nombres, casos, citas ni anécdotas; si no estás seguro de un dato, no lo pongas. Si algo es leyenda o los historiadores no se ponen de acuerdo, dilo así. Si pones un ejemplo imaginario, preséntalo como «imagina».\n" +
  "NÚMEROS y siglas: escríbelos como se dicen en voz alta."

const REVISOR =
  "Revisas los datos de un guion documental antes de grabarlo. Señala sólo las escenas que afirman algo falso, inventado, exagerado, sin sustento claro o dicho como seguro cuando se discute. " +
  "En cada una escribe la narración corregida completa, con un largo parecido, el mismo tono y conservando la pregunta final si la tenía. Si todo está bien, regresa la lista vacía. " +
  "En «dudas» pon, en frases cortas en español, los datos que una persona debería comprobar antes de publicar."

const ESQUEMA_REVISION = obj({
  correcciones: { type: "array", items: obj({ escena: { type: "integer", description: "número de la escena" }, motivo: S("qué estaba mal"), narracion: S("narración corregida completa") }) },
  dudas: { type: "array", items: S("dato por comprobar") },
})

export const limpio = (s: any) => String(s ?? "").replace(/[*{}\\]/g, "").replace(/\s+/g, " ").trim()
const corta = (s: any, n: number) => { const t = limpio(s); return t.length <= n ? t : t.slice(0, n).replace(/\s+\S*$/, "").trim() }
const palabras = (s: string) => limpio(s).split(" ").filter(Boolean).length

/** Limpia el guion de la IA, lo pasa a escenas en fila y agrega el cierre. Pura. */
export function validarHistoria(g: any, extra: (e: any) => any = () => null) {
  const escenas: any[] = []
  for (const p of Array.isArray(g?.partes) ? g.partes : []) {
    const capitulo = corta(p?.nombre, 40)
    if (!capitulo) continue
    for (const e of Array.isArray(p?.escenas) ? p.escenas : []) {
      const narracion = corta(e?.narracion, 420)
      if (palabras(narracion) >= 3) escenas.push({ capitulo, narracion, imagen: corta(e?.imagen, 500), ...(e?.reto === true ? { reto: true } : {}), ...extra(e) })
    }
  }
  const total = escenas.reduce((n, e) => n + palabras(e.narracion), 0)
  const cierre = Number.isInteger(g?.cierre) && CIERRES[g.cierre] ? g.cierre : 0
  const c = CIERRES[cierre]
  const usadas = escenas.slice(0, MAX_ESCENAS)
  return {
    historia: true,
    formato: "largo",
    tema: corta(g?.tema, 90) || "Historia",
    titulo_seo: corta(g?.titulo_seo, 90) || corta(g?.tema, 90),
    miniatura_texto: corta(g?.miniatura, 34),
    descripcion: `${String(g?.descripcion || "").trim().slice(0, 600)}\n\n${NOTA_IA}`,
    hashtags: (Array.isArray(g?.hashtags) ? g.hashtags : []).map((h: any) => String(h).replace(/[#\s]/g, "")).filter(Boolean).slice(0, 8),
    cierre,
    partes: new Set(usadas.map((e) => e.capitulo)).size,
    // Si se pasó del máximo se perdería el final (la respuesta): se avisa para reintentar
    recortada: escenas.length > MAX_ESCENAS,
    palabras: total,
    escenas: [...usadas, { capitulo: "Cierre", cierre: true, narracion: `${c.voz} ${limpio(FRASE_FINAL_LARGO)}`, imagen: "", titulo: c.titulo, sub: c.sub }],
  }
}

/** ¿Sirve para grabarla? Regresa qué le falta, o null. Pura. */
export function faltaHistoria(g: any): string | null {
  if (g.recortada) return `trae demasiadas escenas (máximo ${MAX_ESCENAS})`
  if (g.palabras < MIN_PALABRAS) return `quedó corto: ${g.palabras} palabras`
  if (g.partes < 4) return `sólo trae ${g.partes} partes`
  return null
}

/** Pone las narraciones corregidas por el revisor (nunca toca el cierre). Pura. */
export function aplicarRevision(g: any, r: any) {
  let corregidas = 0
  for (const c of Array.isArray(r?.correcciones) ? r.correcciones : []) {
    const e = g.escenas[Number(c?.escena) - 1]
    const t = corta(c?.narracion, 420)
    if (!e || e.cierre || palabras(t) < 3 || t === e.narracion) continue
    e.narracion = t
    corregidas++
  }
  g.palabras = g.escenas.filter((e: any) => !e.cierre).reduce((n: number, e: any) => n + palabras(e.narracion), 0)
  g.corregidas = corregidas
  g.dudas = (Array.isArray(r?.dudas) ? r.dudas : []).map((d: any) => corta(d, 200)).filter(Boolean).slice(0, 6)
  return g
}

let ia: Anthropic | null = null
export async function pedir(system: string, schema: any, usuario: string, max_tokens = 24000) {
  ia ??= new Anthropic()
  const r: any = await ia.beta.messages.stream({
    ...modeloIA(process.env.IA_MODELO_ESTUDIO || undefined),
    max_tokens,
    output_config: { effort: "medium", format: { type: "json_schema", schema } },
    system,
    messages: [{ role: "user", content: usuario }],
  } as any).finalMessage()
  if (r.stop_reason === "refusal") throw new Error("La IA no quiso escribir esta historia.")
  try { return JSON.parse(r.content.filter((b: any) => b.type === "text").map((b: any) => b.text).join("")) } catch { return null }
}

/** Lo que cambia entre la historia normal y la de niños (historia-ninos.ts). */
function modo(ninos?: any) {
  if (!ninos) return {
    sistema: SISTEMA_HISTORIA, esquema: ESQUEMA, revisor: REVISOR, validar: validarHistoria, falta: faltaHistoria,
    ejemplo: "Elige un misterio cotidiano con una respuesta real, sorprendente y bien documentada (por ejemplo, por qué los tornillos aprietan hacia la derecha).",
    repetir: "Entrega de 6 a 8 partes y entre 1,350 y 1,550 palabras.",
  }
  const N = require("./historia-ninos")
  return {
    sistema: N.sistemaNinos(ninos), esquema: N.ESQUEMA_NINOS, revisor: N.REVISOR_NINOS, validar: (x: any) => N.validarNinos(x, ninos), falta: N.faltaNinos,
    ejemplo: "Elige un misterio cotidiano que le dé curiosidad a un niño y tenga una respuesta real y bien documentada (por ejemplo, por qué flota un barco de acero).",
    repetir: "Entrega de 4 a 5 partes, entre 680 y 820 palabras y un reto a la mitad.",
  }
}

export async function guionHistoria(knex: any, tema?: string, ninos?: any) {
  let M = modo(ninos)
  const filas = await knex("hetna_estudio").where({ tipo: "explicativo_largo" }).whereRaw("guion->>'historia' = 'true'").orderBy("created_at", "desc").limit(30).select("guion").catch(() => [])
  const temas = filas.map((f: any) => f.guion?.tema).filter(Boolean)
  // Los ganchos de los videos para niños se turnan
  if (ninos) M = modo({ ...ninos, gancho: require("./ninos-ganchos").ganchoQueToca(filas.map((f: any) => f.guion?.gancho?.tipo).find(Boolean)) })
  const base = [
    tema ? `Tema pedido: ${tema}` : M.ejemplo,
    temas.length ? `No repitas estos temas: ${temas.join("; ")}` : "",
    "Escribe el guion completo.",
  ].filter(Boolean).join("\n")
  let falta = ""
  for (let i = 0; i < 2; i++) {
    const crudo = await pedir(M.sistema, M.esquema, falta ? `${base}\n\nEl intento anterior ${falta}. ${M.repetir}` : base)
    const g = crudo ? M.validar(crudo) : null
    falta = g ? M.falta(g) || "" : "llegó incompleto"
    if (!g || falta) continue
    const texto = g.escenas.filter((e: any) => !e.cierre).map((e: any, k: number) => `${k + 1}. ${e.narracion}`).join("\n")
    const rev = await pedir(M.revisor, ESQUEMA_REVISION, `Título: ${g.titulo_seo}\n\n${texto}`, 16000)
    // Sin revisión de datos no se graba: es lo que evita publicar algo inventado
    if (!rev) throw new Error("No se pudo revisar los datos del guion. Inténtalo otra vez.")
    return aplicarRevision(g, rev)
  }
  throw new Error(`La IA no entregó una historia completa (${falta}). No se gastó en voz ni imágenes.`)
}

// ---------------------------------------------------------------------
// 2. Imágenes y voz
// ---------------------------------------------------------------------

/** De 4 en 4, sin parar todo porque una falle. */
export async function enTandas(n: number, f: (i: number) => Promise<void>) {
  for (let a = 0; a < n; a += 4) await Promise.all(Array.from({ length: Math.min(4, n - a) }, (_, k) => f(a + k)))
}

/** A la escena sin imagen le toca la más cercana (primero la anterior). Pura. */
export function rellenar(imgs: (string | null)[]): string[] {
  return imgs.map((x, i) => {
    for (let d = 0; !x && d < imgs.length; d++) x = imgs[i - d] || imgs[i + d] || null
    return x as string
  })
}

const ESTILO = "Cinematic detailed digital illustration, documentary mood, dramatic warm light, rich depth. No text, no letters, no logos, no watermarks."

/** Una ilustración con el estilo de las historias; null si no salió. `cobrada` se llama cuando fal la entrega. */
export async function ilustrar(que: string, image_size: { width: number; height: number }, cobrada: () => void): Promise<Buffer | null> {
  const r = await require("./fal").fal(MODELO_IMAGEN(), {
    prompt: `${que}. ${ESTILO}`,
    image_size, num_images: 1, output_format: "jpeg",
  }, 5)
  cobrada()
  const url = r?.images?.[0]?.url
  if (!url || r?.has_nsfw_concepts?.[0]) return null
  const b = await fetch(url, { signal: AbortSignal.timeout(60_000) })
  return b.ok ? Buffer.from(await b.arrayBuffer()) : null
}

async function imagenes(g: any, dir: string, logger?: any) {
  const sharp = require("sharp")
  const con = g.escenas.filter((e: any) => !e.cierre)
  const out: (string | null)[] = con.map(() => null)
  let costo = 0
  await enTandas(con.length, async (i) => {
    try {
      const que = `${con[i].imagen || con[i].narracion}. Wide shot composition`
      const b = await ilustrar(que, IMG, () => { costo += (IMG.width * IMG.height / 1e6) * USD_MP })
      if (!b) return
      const f = path.join(dir, `i${i}.jpg`)
      // Más grande que el video para que el movimiento de cámara sea suave
      await sharp(b).resize({ width: 2880, height: 1620, fit: "cover" }).jpeg({ quality: 88 }).toFile(f)
      out[i] = f
    } catch (e) {
      logger?.warn?.(`[historia] imagen ${i}: ${(e as Error).message}`)
    }
  })
  const malas = out.filter((x) => !x).length
  return { imgs: out, costo, malas }
}

export async function voz(g: any, dir: string, proveedor: any, logger?: any, ajustes?: any) {
  const { vozEscena } = require("./estudio")
  const { paraVoz } = require("./hyperframes")
  const { vozFrase } = require("./voz-eleven")
  const { VOZ_EXPLICATIVO } = require("./explicativo")
  const velocidad = Number(process.env.EXPLICATIVO_VELOCIDAD || 1)
  const voces: string[] = []
  let costo = 0
  let eleven = 0
  await enTandas(g.escenas.length, async (i) => {
    const texto = paraVoz(g.escenas[i].narracion)
    const f = path.join(dir, `v${i}.mp3`)
    const r = await vozFrase(texto, f, {
      proveedor, velocidad, logger,
      minimax: async () => {
        const v = await vozEscena(texto, ajustes?.voice_id || VOZ_EXPLICATIVO(), velocidad, ajustes || {})
        const b = await fetch(v.url, { signal: AbortSignal.timeout(120_000) })
        if (!b.ok) throw new Error(`No se pudo bajar la voz (${b.status})`)
        fs.writeFileSync(f, Buffer.from(await b.arrayBuffer()))
        return { costo: v.costo }
      },
    })
    if (r.proveedor === "elevenlabs") eleven++
    costo += r.costo
    voces[i] = f
  })
  return { voces, costo, proveedor: eleven === voces.length ? "elevenlabs" : eleven ? "mixta" : "minimax" }
}

// ---------------------------------------------------------------------
// 3. Video
// ---------------------------------------------------------------------

/**
 * Cuadros de cada escena: la voz más una pausa. Si el total no llega a la meta se
 * alargan un poco las pausas (hasta 1 s por escena), nunca más: sería relleno. Pura.
 */
export function cuadrosHistoria(dvoz: number[], meta = META_SEG): number[] {
  const base = dvoz.map((d) => d + PAUSA)
  const total = base.reduce((a, b) => a + b, 0)
  const extra = total < meta && base.length ? Math.min(1, (meta - total) / base.length) : 0
  return base.map((d) => Math.ceil((d + extra) * FPS_H))
}

const MOVIMIENTOS = [
  (n: number) => `z='1+0.12*on/${n}':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2'`,
  (n: number) => `z='1.12':x='(iw-iw/zoom)*on/${n}':y='ih/2-ih/zoom/2'`,
  (n: number) => `z='1.12-0.12*on/${n}':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2'`,
  (n: number) => `z='1.12':x='(iw-iw/zoom)*(1-on/${n})':y='ih/2-ih/zoom/2'`,
]

export const movimiento = (i: number, n: number) => MOVIMIENTOS[i % 4](n)

export const tAss = (s: number) => { const c = Math.max(0, Math.round(s * 100)); return `${Math.floor(c / 360000)}:${String(Math.floor((c % 360000) / 6000)).padStart(2, "0")}:${String(Math.floor((c % 6000) / 100)).padStart(2, "0")}.${String(c % 100).padStart(2, "0")}` }

/** Subtítulos de una escena; en la primera de cada parte, su nombre arriba. Pura. */
export function assHistoria(e: any, o: { voz: number; dur: number; parte?: { n: number; nombre: string } | null; sinMarca?: boolean }) {
  const { bloquesSub } = require("./estudio")
  const c = MARCA.colores
  const estilo = (n: string, f: string, tam: number, color: string, resto: string) => `Style: ${n},${f},${tam},${colorAss(color)},&H00FFFFFF,&H00000000,${colorAss(c.fondo)},-1,0,0,0,100,100,0,0,${resto},1`
  const l: string[] = []
  const di = (capa: number, a: number, b: number, est: string, t: string) => l.push(`Dialogue: ${capa},${tAss(a)},${tAss(b)},${est},,0,0,0,,${t}`)
  const y = o.sinMarca ? 160 : 430 // en el modo niños Tuki está al centro: el texto va arriba
  if (e.cierre) {
    di(1, 0, o.dur, "Final", `{\\fad(300,0)\\pos(960,${y})}${limpio(e.titulo)}`)
    di(1, 0, o.dur, "FinalSub", `{\\fad(300,0)${o.sinMarca ? `\\fn${MARCA.fuentes.titular}` : ""}\\pos(960,${y + 110})}${limpio(e.sub)}`)
    if (!o.sinMarca) di(1, 0, o.dur, "FinalWeb", `{\\fad(300,0)\\pos(960,660)}hetnacnc.com`)
  } else {
    if (!o.sinMarca) di(0, 0, o.dur, "Marca", "hetnacnc.com")
    // Reto (modo niños): cuenta regresiva en la pausa que queda después de la voz
    if (e.reto) for (let s = Math.min(5, Math.floor(o.dur - o.voz)); s > 0; s--) di(1, o.dur - s, o.dur - s + 1, "Final", `{\\pos(960,190)\\fs64}¡Piensa tu respuesta!\\N{\\fs190\\c${colorAss(c.acento)}}${s}`)
    if (o.parte) di(1, 0, Math.min(3.6, o.dur), "Parte", `{\\fad(250,250)\\fs34\\c${colorAss(c.acento)}}PARTE ${o.parte.n}{\\r}\\N${limpio(o.parte.nombre)}`)
  }
  for (const b of bloquesSub(limpio(e.narracion), 0, o.voz, 7)) di(0, b.inicio, b.fin, "Sub", limpio(b.texto))
  return [
    "[Script Info]", "ScriptType: v4.00+", "PlayResX: 1920", "PlayResY: 1080", "WrapStyle: 0", "ScaledBorderAndShadow: yes", "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    estilo("Sub", MARCA.fuentes.titular, o.sinMarca ? 72 : 58, c.blanco, "1,5,2,2,160,160,70"),
    estilo("Parte", MARCA.fuentes.titular, 72, c.blanco, "1,5,3,7,90,90,80"),
    estilo("Marca", MARCA.fuentes.texto, 28, c.blanco, "1,2,0,9,50,50,40"),
    estilo("Final", MARCA.fuentes.fuerte, 100, c.blanco, "1,4,2,5,60,60,0"),
    estilo("FinalSub", MARCA.fuentes.texto, 52, c.blanco, "1,3,1,5,60,60,0"),
    estilo("FinalWeb", MARCA.fuentes.fuerte, 76, c.acento, "1,4,2,5,60,60,0"),
    "", "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    ...l,
  ].join("\n") + "\n"
}

export const escF = (x: string) => x.replace(/\\/g, "/").replace(/:/g, "\\:").replace(/'/g, "\\'")

/** Del guion con imágenes y voces al MP4. No usa IA ni gasta: se puede probar con archivos propios. */
export async function producirHistoria(g: any, imgs: string[], voces: string[], dir: string, musica?: string | null) {
  const dvoz = voces.map(duracion)
  if (dvoz.some((d) => !d)) throw new Error("Una de las voces llegó vacía.")
  const cuadros = cuadrosHistoria(dvoz)
  const fuentes = escF(carpetaFuentes())
  const videos: string[] = []
  const audios: string[] = []
  const caps: { nombre: string; inicio: number }[] = []
  let t = 0
  let n = 0
  for (const [i, e] of g.escenas.entries()) {
    const nueva = e.capitulo !== g.escenas[i - 1]?.capitulo
    if (nueva) n++
    caps.push({ nombre: e.capitulo, inicio: t })
    const N = cuadros[i]
    const dur = N / FPS_H
    const ass = path.join(dir, `s${i}.ass`)
    // La parte 1 no lleva letrero: taparía el misterio del inicio
    fs.writeFileSync(ass, assHistoria(e, { voz: dvoz[i], dur, parte: nueva && n > 1 && !e.cierre ? { n, nombre: e.capitulo } : null }))
    const v = path.join(dir, `e${i}.mp4`)
    // Un solo cuadro de entrada: zoompan lo repite N veces. El tope de bitrate evita
    // archivos enormes (10 min ≈ 150 MB como máximo), que el servidor sube desde memoria
    await correr(["-i", imgs[i] || imgs[imgs.length - 1], "-filter_complex",
      `[0:v]${e.cierre ? "gblur=sigma=30,eq=brightness=-0.25," : ""}zoompan=${movimiento(i, N)}:d=${N}:s=1920x1080:fps=${FPS_H},${nueva && i ? "fade=t=in:d=0.4," : ""}ass='${escF(ass)}':fontsdir='${fuentes}',format=yuv420p[v]`,
      "-map", "[v]", "-frames:v", String(N), "-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-maxrate", "2000k", "-bufsize", "4000k", "-r", String(FPS_H), v])
    const a = path.join(dir, `a${i}.wav`)
    await correr(["-i", voces[i], "-af", `aresample=48000,apad=whole_dur=${dur},atrim=duration=${dur}`, "-ac", "1", a])
    videos.push(v)
    audios.push(a)
    t += dur
  }
  return { archivo: await unirHistoria(dir, videos, audios, t, musica), segundos: +t.toFixed(1), capitulos: capitulosYoutube(caps, t), inicios: caps.map((c) => +c.inicio.toFixed(3)) }
}

/** Une las escenas ya hechas y les pone la música, que baja cuando hay voz. */
export async function unirHistoria(dir: string, videos: string[], audios: string[], t: number, musica?: string | null) {
  const lista = (nombre: string, fs_: string[]) => { const f = path.join(dir, nombre); fs.writeFileSync(f, fs_.map((x) => `file '${x}'\n`).join("")); return f }
  const final = path.join(dir, "final.mp4")
  const args = ["-f", "concat", "-safe", "0", "-i", lista("v.txt", videos), "-f", "concat", "-safe", "0", "-i", lista("a.txt", audios)]
  const fin = `afade=t=out:st=${(t - 0.6).toFixed(2)}:d=0.6,loudnorm=I=-15:TP=-1.5[a]`
  if (musica) args.push("-stream_loop", "-1", "-i", musica)
  args.push("-filter_complex", musica
    ? `[1:a]asplit=2[vz][vz1];[2:a]aresample=48000,volume=0.16,atrim=duration=${t.toFixed(2)}[mus];[mus][vz1]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=500[musb];[vz][musb]amix=inputs=2:duration=first:normalize=0,${fin}`
    : `[1:a]${fin}`)
  await correr([...args, "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-ac", "2", "-t", t.toFixed(3), "-movflags", "+faststart", final], 20 * 60_000)
  return final
}

/** ¿El archivo final se oye? Pico de volumen mayor a -40 dB. */
export async function conSonido(archivo: string): Promise<boolean> {
  return new Promise((ok) => {
    const p = spawn(ffmpegBin(), ["-hide_banner", "-nostats", "-i", archivo, "-map", "0:a:0", "-af", "volumedetect", "-f", "null", "-"], { stdio: ["ignore", "ignore", "pipe"] })
    const t = setTimeout(() => p.kill("SIGKILL"), 180_000)
    let s = ""
    p.stderr!.on("data", (d) => (s = (s + d).slice(-4000)))
    p.on("error", () => { clearTimeout(t); ok(false) })
    p.on("close", () => { clearTimeout(t); ok(Number(/max_volume:\s*(-?[\d.]+) dB/.exec(s)?.[1] ?? -99) > -40) })
  })
}

/** Miniatura de 1280×720: la imagen con 2 a 4 palabras grandes a la izquierda, sobre una sombra para que se lean. */
export async function miniaturaHistoria(texto: string, img: string, dir: string, nombre = "miniatura") {
  const c = MARCA.colores
  const sharp = require("sharp")
  const base = path.join(dir, `${nombre}-base.jpg`)
  const sombra = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720"><defs><linearGradient id="g"><stop offset="0" stop-color="#000" stop-opacity=".78"/><stop offset=".65" stop-color="#000" stop-opacity="0"/></linearGradient></defs><rect width="1280" height="720" fill="url(#g)"/></svg>`
  await sharp(img).resize({ width: 1280, height: 720, fit: "cover" }).composite([{ input: Buffer.from(sombra) }]).jpeg({ quality: 92 }).toFile(base)
  // La palabra más larga cabe en 720 px; YouTube tapa la esquina inferior derecha con la duración
  const t = limpio(texto).toUpperCase()
  const larga = Math.max(...t.split(" ").map((w) => w.length), 1)
  const tam = Math.max(48, Math.min(165, Math.floor(720 / (larga * 0.53))))
  const ass = path.join(dir, `${nombre}.ass`)
  fs.writeFileSync(ass, [
    "[Script Info]", "ScriptType: v4.00+", "PlayResX: 1280", "PlayResY: 720", "WrapStyle: 0", "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    `Style: M,${MARCA.fuentes.fuerte},${tam},${colorAss(c.acento)},&H00FFFFFF,&H00000000,&H00000000,-1,0,0,0,100,100,0,0,1,9,4,4,50,500,0,1`,
    "", "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    `Dialogue: 0,0:00:00.00,0:00:05.00,M,,0,0,0,,${t}`,
  ].join("\n") + "\n")
  const jpg = path.join(dir, `${nombre}.jpg`)
  await correr(["-i", base, "-vf", `ass='${escF(ass)}':fontsdir='${escF(carpetaFuentes())}'`, "-frames:v", "1", "-q:v", "3", jpg])
  return jpg
}

// ---------------------------------------------------------------------
// 4. La cadena completa (sólo por el botón)
// ---------------------------------------------------------------------

export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`

/** Lo que la persona debe revisar antes de aprobar. Pura. */
export function avisosHistoria(g: any): string {
  return [
    g.ninos && g.segundos < require("./historia-ninos").MINIMO_SEG_NINOS ? `⚠️ Quedó corto: ${mmss(g.segundos)} (se buscan de 4 a 6 minutos).` : "",
    !g.ninos && g.segundos < MINIMO_SEG ? `⚠️ Quedó de ${mmss(g.segundos)}: no llega a los 8 minutos que YouTube pide para poner anuncios a la mitad.` : "",
    g.imagenes_malas ? `⚠️ ${g.imagenes_malas} escenas repiten la imagen de otra porque la suya falló.` : "",
    g.dudas?.length ? `🔎 Comprueba estos datos antes de publicar:\n${g.dudas.map((d: string) => `• ${d}`).join("\n")}` : "",
  ].filter(Boolean).join("\n\n")
}

export async function hacerHistoria(scope: any, logger?: any, o: { tema?: string; ninos?: boolean } = {}) {
  const knex = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  const est = require("./estudio")
  await est.asegurarEstudio(knex)
  if (!explicativoListo()) return { hecho: false, motivo: "Falta FAL_KEY, la IA, FFmpeg o Chrome en el servidor" }
  if (est.VUELTA.activa) return { hecho: false, motivo: "Ya se está haciendo un video" }
  est.VUELTA.activa = true
  const { mandarPrivado } = require("../social-telegram")
  const id = nuevoId("estudio")
  let dir = ""
  let costo = 0
  const guardar = (x: any) => knex("hetna_estudio").where({ id }).update({ ...x, costo_usd: costo, updated_at: new Date() })
  try {
    await knex("hetna_estudio").insert({ id, dia: est.diaMx(), tipo: "explicativo_largo", estado: "haciendo", guion: JSON.stringify({ historia: true, ...(o.ninos ? { ninos: true, pedido: o.tema || null } : {}), tema: o.tema || null }) })
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "hetna-historia-"))
    const cfg = await est.leerEstudioCfg(knex)
    const N = require("./ninos-config")
    const ninos = o.ninos ? N.cfgNinos(cfg.ninos) : undefined
    const g: any = await guionHistoria(knex, o.tema, ninos)
    if (g.ninos) g.pedido = o.tema || null // para no repetir un tema de la lista
    await guardar({ guion: JSON.stringify(g) })
    logger?.info?.(`[historia] guion: ${g.tema} (${g.palabras} palabras, ${g.escenas.length} escenas, ${g.corregidas} corregidas)`)
    let imgs: string[] = []
    // El de niños no lleva imágenes: lo anima tuki.ts. Se prueba el dibujo antes de pagar la voz
    if (g.ninos) await require("./tuki").cuadroTuki({ ...g.escenas[0], personaje: g.personaje })
    else {
      const im = await imagenes(g, dir, logger)
      costo += im.costo
      await guardar({})
      // Con muchas imágenes repetidas no vale la pena pagar la voz
      if (im.malas > im.imgs.length / 4) throw new Error(`Fallaron ${im.malas} de ${im.imgs.length} imágenes. No se gastó en voz.`)
      g.imagenes_malas = im.malas
      imgs = rellenar(im.imgs)
    }
    const { proveedorVozVideo } = require("./voz-eleven")
    const ajustes = ninos ? N.vozNinos(ninos.voz) : null
    // Las voces de niños son de MiniMax; con «estudio» se usa la misma de los demás videos
    const v = await voz(g, dir, ajustes ? "minimax" : proveedorVozVideo(cfg.voz), logger, ajustes)
    costo += v.costo
    g.voz = v.proveedor
    await guardar({})
    const I = require("./index")
    let musica: string | null = null
    try {
      const url = await I.musicaAlAzar(knex)
      if (url) {
        const b = await fetch(url, { signal: AbortSignal.timeout(120_000) })
        if (b.ok) fs.writeFileSync((musica = path.join(dir, "musica")), Buffer.from(await b.arrayBuffer()))
      }
    } catch { musica = null }
    const r = g.ninos ? await require("./tuki").producirTuki(g, v.voces, dir, musica) : await producirHistoria(g, imgs, v.voces, dir, musica)
    if (!(await conSonido(r.archivo))) throw new Error("El video quedó sin sonido, así que no se guardó. Haz otro intento; si se repite, avisa.")
    g.segundos = r.segundos
    g.capitulos = r.capitulos
    g.inicios = r.inicios // con esto se sacan los cortos sin volver a pagar la voz
    const url = await I.subir(scope, `estudio-${id}.mp4`, "video/mp4", fs.readFileSync(r.archivo))
    // Tres títulos con su miniatura; queda puesta la primera y el dueño elige. Si fallan, una sencilla con la imagen del inicio
    try {
      const op = await require("./historia-opciones").opcionesHistoria(g, (n: string, b: Buffer) => I.subir(scope, n, "image/jpeg", b), id, logger)
      costo += op.costo
      if (op.opciones.length) Object.assign(g, { opciones: op.opciones, opcion: 0, titulo_seo: op.opciones[0].titulo, miniatura: op.opciones[0].miniatura })
    } catch (e) { logger?.warn?.(`[historia] opciones: ${(e as Error).message}`) }
    if (!g.miniatura && imgs.length) try { g.miniatura = await I.subir(scope, `estudio-${id}-miniatura.jpg`, "image/jpeg", fs.readFileSync(await miniaturaHistoria(g.miniatura_texto, imgs[0], dir))) } catch {}
    // Se guarda antes del borrador: si algo falla después, el video no se pierde
    await guardar({ guion: JSON.stringify(g), video_url: url })
    const avisos = [avisosHistoria(g)]
    if (g.ninos) {
      // Va a otro canal y lleva otra marca de público: no entra al Social Hub
      await guardar({ estado: "listo", error: null })
      // El largo ya está guardado: si los cortos fallan, no se pierde
      let cortos = ""
      try { const c = await require("./ninos-cortos").cortosNinos(scope, knex, id, g, r.archivo, logger); cortos = ` y ${c.length} ${c.length === 1 ? "corto" : "cortos"}` }
      catch (e) { logger?.warn?.(`[cortos-ninos] ${(e as Error).message}`); avisos.push("⚠️ Los cortos no salieron. Vuelve a pedirlos con «Hacer 3 cortos» en la lista.") }
      const nota = avisos.filter(Boolean).join("\n\n")
      await mandarPrivado(knex, { texto: `🧒 Video para niños listo (${mmss(r.segundos)} min)${cortos}\n«${g.titulo_seo}»\n\nVelo y descárgalo en Marketing → Fábrica. Súbelo a mano a tu canal para niños y marca «Sí, está hecho para niños».${nota ? `\n\n${nota}` : ""}` }).catch(() => null)
      logger?.info?.(`[historia] niños listo: ${g.tema} · ${r.segundos} s · ${costo.toFixed(2)} USD`)
      return { hecho: true, id, segundos: r.segundos, costo_usd: +costo.toFixed(2) }
    }
    const { post } = await borradorExplicativo(knex, { id, guion: g, video_url: url, miniatura: g.miniatura }, logger)
    if (avisos[0]) await mandarPrivado(knex, { texto: `📖 «${g.titulo_seo}»\n\n${avisos[0]}` }).catch(() => null)
    logger?.info?.(`[historia] listo: ${g.tema} · ${r.segundos} s · ${costo.toFixed(2)} USD`)
    return { hecho: true, id, segundos: r.segundos, costo_usd: +costo.toFixed(2), post }
  } catch (e) {
    const m = (e as Error).message
    await guardar({ estado: "error", error: m.slice(0, 500) }).catch(() => null)
    await mandarPrivado(knex, { texto: `⚠️ ${o.ninos ? "El video para niños" : "La historia larga"} falló: ${m.slice(0, 300)}` }).catch(() => null)
    logger?.warn?.(`[historia] ${m}`)
    return { hecho: false, motivo: m }
  } finally {
    est.VUELTA.activa = false
    if (dir) fs.rmSync(dir, { recursive: true, force: true })
  }
}
