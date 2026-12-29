// @ts-nocheck
// Cortos verticales de un video para niños ya terminado. Se dibujan otra vez en
// vertical (recortar el horizontal dejaría fuera al personaje o a los objetos) y el
// sonido sale del video ya hecho: la voz no se vuelve a pagar. Cada corto termina en
// una pregunta y manda al video completo. No entran al Social Hub: van al canal para niños.
import fs from "fs"
import os from "os"
import path from "path"

import { MARCA, colorAss } from "./marca-video"
import { ajustarMomentos, iniciosHistoria, pedirMomentos } from "./historia-cortos"
import { conSonido, limpio, tAss } from "./historia"
import { FPS_TUKI, PAUSA, RETO_SEG, bocaDe, decodificar, pintarTodo, prepararEscenas, seOye } from "./tuki"
import { correr } from "./video"

export const CORTOS_POR_VIDEO = 3
export const FINAL_CORTO = "La respuesta está en el video completo"

const SISTEMA =
  "Eliges los momentos de un video educativo animado para niños de 8 a 12 años que funcionan solos como cortos verticales, para que quieran ver el video completo. " +
  "Entregas 3 momentos de partes distintas. Cada uno son escenas seguidas, dura de 25 a 50 segundos, se entiende sin haber visto lo anterior (no empieza con «pero», «entonces» o «por eso»), arranca con algo sorprendente y termina en una pregunta sin contestar. Si hay una escena de reto, uno de los momentos termina justo en ella. " +
  "No repitas escenas entre momentos ni uses la última parte, que trae la respuesta. " +
  "Los títulos, ganchos y descripciones salen sólo de lo que dice el guion, con palabras de niño: nada de exageraciones, miedo ni engaños. No pidas likes, comentarios ni suscripciones. No menciones marcas."

/** Un momento por parte por si la IA falla o entrega menos de tres: empieza en la parte y llega hasta donde quepa. Pura. */
export function momentosDeRelleno(g: any, inicios: number[]) {
  const out: any[] = []
  g.escenas.forEach((e: any, i: number) => {
    if (e.cierre || e.capitulo === g.escenas[i - 1]?.capitulo) return
    let b = i
    while (g.escenas[b + 1] && !g.escenas[b + 1].cierre && g.escenas[b + 1].capitulo === e.capitulo && inicios[b + 2] - inicios[i] <= 50) b++
    out.push({ desde: i + 1, hasta: b + 1, titulo: e.capitulo, gancho: e.capitulo, descripcion: "" })
  })
  return out
}

/** Escenas de un corto con los mismos tiempos que en el video largo. Pura. */
export function escenasCorto(g: any, inicios: number[], m: any) {
  const todas = prepararEscenas(g)
  let cuadro = 0
  return Array.from({ length: m.hasta - m.desde + 1 }, (_, k) => {
    const i = m.desde + k
    const e = todas[i]
    // Por diferencia de cuadros absolutos: el redondeo no se va acumulando
    const fin = Math.round((inicios[i + 1] - inicios[m.desde]) * FPS_TUKI)
    const cuadros = fin - cuadro
    const ini = cuadro / FPS_TUKI
    cuadro = fin
    const dur = cuadros / FPS_TUKI
    const ultima = i === m.hasta
    return {
      ini, cuadros, narracion: e.narracion,
      e: {
        vertical: true, titular: m.gancho || m.titulo, ...(ultima ? { remate: FINAL_CORTO } : {}), personaje: g.personaje,
        dur, voz: Math.max(0.2, dur - PAUSA - (e.reto ? RETO_SEG : 0)), reloj: inicios[i], lugar: e.lugar, accion: e.accion, objetos: e.objetos,
        letrero: e.reto ? undefined : e.letrero, voltea: false, reto: e.reto,
      },
    }
  })
}

/** Subtítulos y cuenta regresiva del corto. Pura. */
export function assCorto(narracion: string, e: any) {
  const { bloquesSub } = require("./estudio")
  const c = MARCA.colores
  const l: string[] = []
  const di = (a: number, b: number, est: string, t: string) => l.push(`Dialogue: 0,${tAss(a)},${tAss(b)},${est},,0,0,0,,${t}`)
  for (const b of bloquesSub(limpio(narracion), 0, e.voz, 4)) di(b.inicio, b.fin, "Sub", `{\\pos(540,1520)}${limpio(b.texto)}`)
  if (e.reto) for (let s = Math.min(5, Math.floor(e.dur - e.voz)); s > 0; s--) di(e.dur - s, e.dur - s + 1, "Sub", `{\\pos(540,580)}¡Piensa!\\N{\\fs190\\c${colorAss(c.acento)}}${s}`)
  const estilo = `Style: Sub,${MARCA.fuentes.titular},78,${colorAss(c.blanco)},&H00FFFFFF,&H00000000,${colorAss(c.fondo)},-1,0,0,0,100,100,0,0,1,6,2,5,60,60,0,1`
  return [
    "[Script Info]", "ScriptType: v4.00+", "PlayResX: 1080", "PlayResY: 1920", "WrapStyle: 0", "ScaledBorderAndShadow: yes", "",
    "[V4+ Styles]", "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    estilo, "", "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text", ...l,
  ].join("\n") + "\n"
}

/** Un corto en MP4 vertical. No usa IA ni gasta. */
export async function producirCortoNinos(g: any, inicios: number[], m: any, origen: string, dir: string, k = 0) {
  const escenas = escenasCorto(g, inicios, m)
  const total = escenas.reduce((a, x) => a + x.cuadros, 0) / FPS_TUKI
  const audio = path.join(dir, `c${k}.wav`)
  await correr(["-ss", inicios[m.desde].toFixed(3), "-i", origen, "-t", total.toFixed(3), "-map", "0:a:0", "-af", `afade=t=out:st=${(total - 0.4).toFixed(2)}:d=0.4`, "-ac", "1", "-ar", "48000", audio])
  const pcm = await decodificar(audio)
  if (!seOye(pcm)) throw new Error("El tramo del video quedó sin sonido.")
  const videos = escenas.map((_, i) => path.join(dir, `c${k}-e${i}.mp4`))
  await pintarTodo(escenas.map((x, i) => {
    const ass = path.join(dir, `c${k}-s${i}.ass`)
    fs.writeFileSync(ass, assCorto(x.narracion, x.e))
    const a = Math.round(x.ini * 48000)
    // Sólo mientras habla: en la pausa suena la música y la boca no debe seguirla
    return { i, cuadros: x.cuadros, ass, e: { ...x.e, boca: bocaDe(pcm.subarray(a, a + Math.round(x.e.voz * 48000)), x.cuadros) } }
  }), videos)
  const lista = path.join(dir, `c${k}.txt`)
  fs.writeFileSync(lista, videos.map((v) => `file '${v}'\n`).join(""))
  const archivo = path.join(dir, `corto${k}.mp4`)
  await correr(["-f", "concat", "-safe", "0", "-i", lista, "-i", audio, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-ac", "2", "-t", total.toFixed(3), "-movflags", "+faststart", archivo])
  if (!(await conSonido(archivo))) throw new Error("El corto quedó sin sonido.")
  return { archivo, segundos: +total.toFixed(1) }
}

/** Saca los cortos del video `id` (origen: el MP4 en disco) y los guarda en su ficha. */
export async function cortosNinos(scope: any, knex: any, id: string, g: any, origen: string, logger?: any) {
  const inicios = iniciosHistoria(g, origen)
  const ia = await pedirMomentos(SISTEMA, g, inicios).catch((e: Error) => { logger?.warn?.(`[cortos-ninos] IA: ${e.message}`); return [] })
  const momentos = ajustarMomentos([...ia, ...momentosDeRelleno(g, inicios)], g, inicios, CORTOS_POR_VIDEO)
  if (!momentos.length) throw new Error("No encontré momentos que sirvan como corto en este video.")
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hetna-cortos-ninos-"))
  const cortos: any[] = []
  try {
    for (const [k, m] of momentos.entries()) {
      try {
        const r = await producirCortoNinos(g, inicios, m, origen, dir, k)
        const url = await require("./index").subir(scope, `estudio-ninos-${id}-corto${k + 1}.mp4`, "video/mp4", fs.readFileSync(r.archivo))
        cortos.push({ titulo: m.titulo, descripcion: m.descripcion || `${g.titulo_seo}\n${FINAL_CORTO}.`, url, segundos: r.segundos })
      } catch (e) { logger?.warn?.(`[cortos-ninos] ${k + 1}: ${(e as Error).message}`) }
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
  if (!cortos.length) throw new Error("No se pudo hacer ningún corto de este video. Inténtalo otra vez.")
  // Sólo esta clave: mientras tanto pudieron elegir otro título
  await knex("hetna_estudio").where({ id }).update({ guion: knex.raw("coalesce(guion, '{}'::jsonb) || ?::jsonb", [JSON.stringify({ cortos })]), updated_at: new Date() })
  return cortos
}

/** Botón «Hacer 3 cortos» de un video para niños que ya estaba hecho. Avisa por Telegram. */
export async function pedirCortosNinos(scope: any, knex: any, id: string, logger?: any) {
  const { VUELTA } = require("./estudio")
  const h = await knex("hetna_estudio").where({ id }).first()
  if (!h?.guion?.ninos || h.estado !== "listo" || !h.video_url) throw new Error("Ese video para niños no está terminado.")
  const origen = require("./cortos-video").rutaLocal(h.video_url)
  if (!origen) throw new Error("Ese video ya no está en el servidor: no se pueden sacar sus cortos.")
  if (VUELTA.activa) throw new Error("Ya se está haciendo un video. Espera a que termine.")
  VUELTA.activa = true
  const { mandarPrivado } = require("../social-telegram")
  return {
    fin: (async () => {
      try {
        const c = await cortosNinos(scope, knex, id, h.guion, origen, logger)
        await mandarPrivado(knex, { texto: `🧒 ${c.length} ${c.length === 1 ? "corto listo" : "cortos listos"} de «${h.guion.titulo_seo}».\n\nDescárgalos en Marketing → Fábrica.` }).catch(() => null)
      } catch (e) {
        logger?.warn?.(`[cortos-ninos] ${(e as Error).message}`)
        await mandarPrivado(knex, { texto: `⚠️ Los cortos para niños fallaron: ${(e as Error).message.slice(0, 300)}` }).catch(() => null)
      } finally { VUELTA.activa = false }
    })(),
  }
}
