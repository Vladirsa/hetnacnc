// @ts-nocheck
// Cortos verticales a partir de una historia larga (historia.ts). La IA elige
// momentos que terminan en una pregunta abierta, cada escena se ilustra otra vez
// en vertical (recortar la imagen horizontal se vería borroso) y la voz sale del
// video ya hecho: no se vuelve a pagar. Lo demás (cola, subtítulos, tarjeta final,
// programar, TikTok, medición) es de cortos-video.ts, que llama a este archivo.
import fs from "fs"
import path from "path"
import { spawnSync } from "child_process"

import { MARCA } from "./marca-video"
import { S, enTandas, movimiento, obj, pedir, rellenar } from "./historia"
import { correr, ffmpegBin } from "./video"

export const CTA_HISTORIA = "Mira la historia completa en YouTube"
const MIN = 20
const MAX = 55
const IMG = { width: 864, height: 1536 }
const USD_IMAGEN = (IMG.width * IMG.height / 1e6) * 0.005
const FPS_LARGO = 24
const GOP = 250 // cuadros clave de libx264 (por omisión): uno cada 250 cuadros dentro de una escena

/**
 * Inicio de cada escena leyendo los cuadros clave: cada escena se unió como archivo
 * aparte y empieza con uno. Sirve para historias hechas antes de guardar los tiempos.
 * Pura; null si no cuadra con el número de escenas (mejor no cortar que cortar mal).
 */
export function iniciosDeClaves(claves: number[], escenas: number, fps = FPS_LARGO): number[] | null {
  const c = claves.map((t) => Math.round((t - (claves[0] || 0)) * fps)).sort((a, b) => a - b)
  const inicios = c.filter((x, i) => i === 0 || x - c[i - 1] !== GOP)
  return inicios.length === escenas ? inicios.map((x) => x / fps) : null
}

export function iniciosHistoria(g: any, archivo: string): number[] {
  if (Array.isArray(g.inicios) && g.inicios.length === g.escenas.length) return g.inicios
  const r = spawnSync(ffmpegBin().replace(/ffmpeg$/, "ffprobe"), ["-v", "error", "-select_streams", "v:0", "-show_entries", "packet=pts_time,flags", "-of", "csv=p=0", archivo], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })
  const claves = String(r.stdout || "").split("\n").filter((l) => /,K/.test(l)).map((l) => Number(l.split(",")[0])).filter(Number.isFinite)
  const i = iniciosDeClaves(claves, g.escenas.length)
  if (!i) throw new Error("No pude ubicar las escenas de esta historia. Las historias nuevas sí guardan sus tiempos.")
  return i
}

/** Deja cada momento entre 20 y 55 s, sin repetir escenas ni contar el final. Conserva siempre su última escena (la pregunta). Pura. */
export function ajustarMomentos(momentos: any[], g: any, inicios: number[], n = 5) {
  const ultima = [...g.escenas].reverse().find((e: any) => !e.cierre)?.capitulo
  // La última parte trae la respuesta: ahí no se corta
  const tope = g.escenas.findIndex((e: any) => e.cierre || e.capitulo === ultima)
  const usadas = new Set<number>()
  const out: any[] = []
  for (const m of Array.isArray(momentos) ? momentos : []) {
    if (out.length >= n) break
    const b = Math.round(Number(m?.hasta)) - 1
    let a = Math.round(Number(m?.desde)) - 1
    if (!(a >= 0 && b >= a && b < tope)) continue
    const dura = () => inicios[b + 1] - inicios[a]
    while (a < b && dura() > MAX) a++
    while (a > 0 && dura() < MIN && inicios[b + 1] - inicios[a - 1] <= MAX) a--
    if (dura() < MIN || dura() > MAX) continue
    const idx = Array.from({ length: b - a + 1 }, (_, k) => a + k)
    const titulo = String(m?.titulo || "").replace(/\s+/g, " ").trim().slice(0, 95)
    if (!titulo || idx.some((x) => usadas.has(x))) continue
    idx.forEach((x) => usadas.add(x))
    out.push({ desde: a, hasta: b, ini: +inicios[a].toFixed(3), fin: +inicios[b + 1].toFixed(3), titulo, gancho: String(m?.gancho || "").trim().slice(0, 60), descripcion: String(m?.descripcion || "").trim().slice(0, 700) })
  }
  return out
}

/** Subtítulos con tiempos del corto (la escena termina con una pausa corta). Pura. */
export const subsDeEscenas = (g: any, inicios: number[], desde: number, hasta: number) =>
  Array.from({ length: hasta - desde + 1 }, (_, k) => desde + k).map((i) => ({
    texto: g.escenas[i].narracion, inicio: +(inicios[i] - inicios[desde]).toFixed(2), fin: +(inicios[i + 1] - inicios[desde] - 0.5).toFixed(2),
  }))

const ESQUEMA = obj({
  momentos: {
    type: "array", description: "de 3 a 5 momentos, el mejor primero",
    items: obj({
      desde: { type: "integer", description: "número de la primera escena" },
      hasta: { type: "integer", description: "número de la última escena (la que deja la pregunta abierta)" },
      titulo: S("título del corto: pregunta o dato sorprendente, máximo 70 caracteres"),
      gancho: S("2 a 6 palabras que se leen en grande al empezar"),
      descripcion: S("1 a 2 líneas sin dar la respuesta y 3 hashtags al final"),
    }),
  },
})
const SISTEMA =
  "Eliges los momentos de un documental largo de YouTube que funcionan solos como cortos verticales, para que la gente quiera ver el video completo. " +
  "Cada momento son escenas seguidas, dura de 25 a 50 segundos, se entiende sin haber visto lo anterior (no empieza con «pero», «entonces» o «por eso»), arranca con algo que detiene el dedo y termina en una pregunta sin contestar. " +
  "No repitas escenas entre momentos ni uses la última parte, que trae la respuesta. " +
  "Los títulos, ganchos y descripciones salen sólo de lo que dice el guion: no agregues datos, cifras ni promesas que no estén ahí. No menciones marcas ni ofertas."

/** Momentos crudos que propone la IA; hay que pasarlos por ajustarMomentos. */
export async function pedirMomentos(sistema: string, g: any, inicios: number[]) {
  const guion = g.escenas.map((e: any, i: number) => (e.cierre ? "" : `${i + 1}. [${e.capitulo}] (${(inicios[i + 1] - inicios[i]).toFixed(0)} s)${e.reto ? " [RETO]" : ""} ${e.narracion}`)).filter(Boolean).join("\n")
  const r = await pedir(sistema, ESQUEMA, `Título del video: ${g.titulo_seo}\n\n${guion}`, 8000)
  return Array.isArray(r?.momentos) ? r.momentos : []
}

/** Elige los cortos de una historia y los deja como los espera cortos-video.ts. */
export async function momentosHistoria(g: any, archivo: string, n: number) {
  const inicios = iniciosHistoria(g, archivo)
  const lista = ajustarMomentos(await pedirMomentos(SISTEMA, g, inicios), g, inicios, n)
  if (!lista.length) throw new Error("La IA no encontró momentos que sirvan como corto. Inténtalo otra vez.")
  return lista.map((m) => ({ ...m, subs: subsDeEscenas(g, inicios, m.desde, m.hasta), cortes: inicios.slice(m.desde, m.hasta + 2).map((t) => +(t - inicios[m.desde]).toFixed(3)) }))
}

/** Ilustraciones verticales de las escenas de un corto. Las que ya se hicieron no se vuelven a pagar. */
export async function imagenesVerticales(g: any, c: any, dir: string, o: { rutaLocal: (u: string) => string | null; subir: (nombre: string, b: Buffer) => Promise<string>; logger?: any }) {
  const { ilustrar } = require("./historia")
  const sharp = require("sharp")
  const total = c.hasta - c.desde + 1
  const urls: (string | null)[] = Array.from({ length: total }, (_, k) => c.imagenes?.[k] || null)
  const locales: (string | null)[] = urls.map(() => null)
  let costo = 0
  await enTandas(total, async (k) => {
    try {
      const previa = urls[k] ? o.rutaLocal(urls[k]!) : null
      let b: Buffer | null = previa ? fs.readFileSync(previa) : null
      if (!b) {
        const e = g.escenas[c.desde + k]
        b = await ilustrar(`${e.imagen || e.narracion}. Vertical composition, main subject centered`, IMG, () => { costo += USD_IMAGEN })
        if (!b) return
        urls[k] = await o.subir(`estudio-historia-${c.id}-${k}.jpg`, b).catch(() => null)
      }
      const f = path.join(dir, `${c.id}-i${k}.jpg`)
      await sharp(b).resize({ width: 1620, height: 2880, fit: "cover" }).jpeg({ quality: 88 }).toFile(f)
      locales[k] = f
    } catch (e) {
      o.logger?.warn?.(`[historia-cortos] imagen ${k}: ${(e as Error).message}`)
    }
  })
  if (locales.filter(Boolean).length < Math.ceil(total / 2)) throw new Error("Fallaron demasiadas imágenes de este corto. Inténtalo otra vez.")
  return { imgs: rellenar(locales), urls, costo }
}

/** Video vertical sin textos: las ilustraciones con movimiento y el audio de ese tramo de la historia. */
export async function baseVertical(c: any, imgs: string[], origen: string, dir: string) {
  const fps = MARCA.fps
  const partes: string[] = []
  for (const [k, img] of imgs.entries()) {
    // Por diferencia de cuadros absolutos: el redondeo no se va acumulando
    const N = Math.round(c.cortes[k + 1] * fps) - Math.round(c.cortes[k] * fps)
    const f = path.join(dir, `${c.id}-b${k}.mp4`)
    await correr(["-i", img, "-filter_complex", `[0:v]zoompan=${movimiento(k, N)}:d=${N}:s=1080x1920:fps=${fps},setsar=1,format=yuv420p[v]`, "-map", "[v]", "-frames:v", String(N), "-c:v", "libx264", "-preset", "veryfast", "-crf", "17", "-r", String(fps), f])
    partes.push(f)
  }
  const lista = path.join(dir, `${c.id}-lista.txt`)
  fs.writeFileSync(lista, partes.map((p) => `file '${p}'\n`).join(""))
  const salida = path.join(dir, `${c.id}-base.mp4`)
  const dur = c.cortes[c.cortes.length - 1]
  await correr(["-f", "concat", "-safe", "0", "-i", lista, "-ss", c.ini.toFixed(3), "-t", dur.toFixed(3), "-i", origen, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", salida])
  return salida
}

/** Liga de YouTube de la historia si ya se publicó desde el Social Hub. */
export async function ligaHistoria(knex: any, id: string): Promise<string | null> {
  const h = await knex("hetna_estudio").where({ id }).first("post_id")
  const p = h?.post_id ? await knex(require("../social-hub").T_POST).where({ id: h.post_id }).first("resultado") : null
  const y = p?.resultado?.youtube
  return y?.ok && y.url ? y.url : null
}

/** Pone en la cola de «Cortos desde un video» los cortos de una historia ya terminada. */
export async function cortosDeHistoria(scope: any, knex: any, id: string, logger?: any) {
  const { explicativoListo } = require("./explicativo")
  const V = require("./cortos-video")
  if (!explicativoListo()) throw new Error("Falta FAL_KEY, la IA, FFmpeg o Chrome en el servidor.")
  const h = await knex("hetna_estudio").where({ id }).first()
  if (!h?.guion?.historia || h.estado !== "listo" || !h.video_url) throw new Error("Esa historia no está terminada.")
  if (h.guion.ninos) throw new Error("Los videos para niños no llevan cortos en las redes de HETNA.")
  if (!V.rutaLocal(h.video_url)) throw new Error("El video de esa historia ya no está en el servidor: no se pueden sacar sus cortos.")
  if ((await V.leerFuentes(knex)).some((f: any) => f.historia === id && f.estado !== "error")) throw new Error("Esa historia ya está en «Cortos desde un video». Quítala de ahí si quieres sacarlos otra vez.")
  await V.nuevaFuente(scope, { url: h.video_url, nombre: `Historia · ${h.guion.tema}`, permiso: true, historia: id }, logger)
}
