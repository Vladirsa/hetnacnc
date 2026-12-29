// @ts-nocheck
// Tres títulos con su miniatura para cada historia larga: cada opción toma un
// ángulo distinto y el dueño elige cuál usar. Al elegir, el título cambia en la
// publicación si todavía está en Pendientes o programada.
import fs from "fs"
import os from "os"
import path from "path"

import { S, enTandas, ilustrar, limpio, miniaturaHistoria, obj, pedir } from "./historia"

const IMG = { width: 1536, height: 864 }
const USD_IMAGEN = (IMG.width * IMG.height / 1e6) * 0.005
const ANGULOS = ["pregunta", "dato", "objeto"] as const

const ESQUEMA = obj({
  opciones: {
    type: "array", description: "exactamente 3, una por ángulo, la mejor primero",
    items: obj({
      angulo: { type: "string", enum: [...ANGULOS] },
      titulo: S("título para YouTube, máximo 70 caracteres"),
      texto: S("texto de la miniatura: 2 a 4 palabras cortas que NO repiten el título"),
      imagen: S("EN INGLÉS: la imagen de la miniatura. Un solo sujeto grande del lado derecho, con acción o contraste fuerte, y el lado izquierdo despejado. Sin letras ni personas reales reconocibles"),
    }),
  },
})
const SISTEMA =
  "Escribes títulos y miniaturas para documentales de curiosidades en YouTube, en español de México, para público general. " +
  "Entregas 3 opciones realmente distintas: «pregunta» plantea el misterio; «dato» adelanta lo más sorprendente sin dar la respuesta; «objeto» parte de algo que la persona tiene en su casa o en su trabajo. " +
  "Todo lo que prometes tiene que aparecer en el guion: no agregues cifras, casos ni exageraciones, y nada de «no vas a creer». No uses MAYÚSCULAS completas en el título ni menciones marcas."

/** Deja opciones usables: con título y texto, sin repetir. Pura. */
export function validarOpciones(r: any) {
  const vistos = new Set<string>()
  return (Array.isArray(r?.opciones) ? r.opciones : [])
    .map((o: any) => ({ angulo: ANGULOS.includes(o?.angulo) ? o.angulo : "pregunta", titulo: limpio(o?.titulo), texto: limpio(o?.texto), imagen: limpio(o?.imagen).slice(0, 500) }))
    // Un título o texto cortado a la mitad no sirve: se descarta la opción
    .filter((o: any) => {
      const k = o.titulo.toLowerCase()
      if (!o.titulo || o.titulo.length > 100 || !o.texto || o.texto.length > 34 || !o.imagen || vistos.has(k)) return false
      vistos.add(k)
      return true
    })
    .slice(0, 3)
}

/** Escribe las opciones, ilustra cada miniatura y las sube. */
export async function opcionesHistoria(g: any, subir: (nombre: string, b: Buffer) => Promise<string>, id: string, logger?: any) {
  const N = g.ninos ? require("./historia-ninos") : null
  const guion = g.escenas.filter((e: any) => !e.cierre).map((e: any) => e.narracion).join("\n")
  const lista = validarOpciones(await pedir(N ? N.sistemaOpcionesNinos(g) : SISTEMA, ESQUEMA, `Título actual: ${g.titulo_seo}\n\nGuion:\n${guion}`, 8000))
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hetna-miniaturas-"))
  const vuelta = Date.now().toString(36)
  let costo = 0
  try {
    await enTandas(lista.length, async (k) => {
      try {
        // La de niños sale del mismo dibujo animado del video: gratis y con el mismo personaje
        const que = `${lista[k].imagen}. YouTube thumbnail composition: one large subject on the right side, simple darker background on the left, strong contrast`
        const b = N ? await require("./tuki").cuadroTuki(N.escenaMiniatura(g, lista[k].imagen, k)) : await ilustrar(que, IMG, () => { costo += USD_IMAGEN })
        if (!b) return
        const img = path.join(dir, `f${k}.jpg`)
        fs.writeFileSync(img, b)
        const jpg = await miniaturaHistoria(lista[k].texto, img, dir, `m${k}`)
        lista[k].miniatura = await subir(`estudio-${id}-miniatura-${vuelta}-${k + 1}.jpg`, fs.readFileSync(jpg))
      } catch (e) {
        logger?.warn?.(`[historia] miniatura ${k + 1}: ${(e as Error).message}`)
      }
    })
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
  const opciones = lista.filter((o: any) => o.miniatura).map(({ angulo, titulo, texto, miniatura }: any) => ({ angulo, titulo, texto, miniatura }))
  return { opciones, costo }
}

/** Cambia el título al inicio de cada texto. Lo que el dueño ya reescribió no se toca. Pura. */
export function cambiarTitulo(textos: Record<string, string>, antes: string, nuevo: string) {
  const out: Record<string, string> = {}
  const intactos: string[] = []
  for (const [red, t] of Object.entries(textos || {})) {
    const [primera, ...resto] = String(t || "").split("\n")
    if (primera.trim() === antes.trim()) out[red] = [nuevo, ...resto].join("\n")
    else { out[red] = t; if (primera.trim() !== nuevo.trim()) intactos.push(red) }
  }
  return { textos: out, intactos }
}

const HACIENDO = new Set<string>()
const guardar = (knex: any, id: string, x: any, extra: any = {}) =>
  knex("hetna_estudio").where({ id }).update({ guion: knex.raw("coalesce(guion, '{}'::jsonb) || ?::jsonb", [JSON.stringify(x)]), updated_at: new Date(), ...extra })

async function leer(knex: any, id: string) {
  const h = await knex("hetna_estudio").where({ id }).first()
  if (!h?.guion?.historia || h.estado !== "listo" || !h.video_url) throw new Error("Esa historia no está terminada.")
  return h
}

/** Historias que todavía no tienen sus tres opciones: se hacen aparte (tarda cerca de un minuto). */
export async function hacerOpciones(scope: any, knex: any, id: string, logger?: any) {
  const { explicativoListo } = require("./explicativo")
  if (!explicativoListo()) throw new Error("Falta FAL_KEY, la IA, FFmpeg o Chrome en el servidor.")
  const h = await leer(knex, id)
  if (h.guion.opciones?.length) throw new Error("Esa historia ya tiene sus opciones.")
  if (HACIENDO.has(id)) throw new Error("Ya se están haciendo las opciones de esa historia.")
  HACIENDO.add(id)
  const trabajo = (async () => {
    try {
      await guardar(knex, id, { opciones_error: null })
      const r = await opcionesHistoria(h.guion, (n, b) => require("./index").subir(scope, n, "image/jpeg", b), id, logger)
      if (r.costo) await knex("hetna_estudio").where({ id }).increment("costo_usd", r.costo)
      if (!r.opciones.length) throw new Error("No salieron las miniaturas. Inténtalo otra vez.")
      await guardar(knex, id, { opciones: r.opciones })
    } catch (e) {
      logger?.warn?.(`[historia] opciones ${id}: ${(e as Error).message}`)
      await guardar(knex, id, { opciones_error: (e as Error).message.slice(0, 300) }).catch(() => null)
    } finally { HACIENDO.delete(id) }
  })()
  return { trabajo }
}
export const haciendoOpciones = (id: string) => HACIENDO.has(id)

/** El dueño elige una opción. Regresa qué pasó con la publicación, para decírselo tal cual. */
export async function elegirOpcion(knex: any, id: string, n: number) {
  const h = await leer(knex, id)
  const o = h.guion.opciones?.[n]
  if (!o) throw new Error("No encontré esa opción.")
  const { T_POST } = require("../social-hub")
  const p = h.post_id ? await knex(T_POST).where({ id: h.post_id }).first() : null
  let publicacion: "cambiada" | "a_mano" | "ya_salio" | "sin_publicacion" = "sin_publicacion"
  if (p && !["borrador", "programada"].includes(p.estado)) publicacion = p.estado === "descartada" ? "sin_publicacion" : "ya_salio"
  else if (p) {
    const c = cambiarTitulo(p.textos, h.guion.titulo_seo, o.titulo)
    const base = cambiarTitulo({ base: p.texto_base }, h.guion.titulo_seo, o.titulo).textos.base
    // Sólo si sigue sin salir: pudo empezar a publicarse mientras tanto
    const filas = await knex(T_POST).where({ id: p.id }).whereIn("estado", ["borrador", "programada"]).update({ textos: JSON.stringify(c.textos), texto_base: base, updated_at: new Date() })
    publicacion = !filas ? "ya_salio" : c.intactos.includes("youtube") ? "a_mano" : "cambiada"
  }
  // Si no se pudo cambiar la publicación, el título de antes sigue siendo el que lleva
  await guardar(knex, id, { opcion: n, miniatura: o.miniatura, ...(["cambiada", "sin_publicacion"].includes(publicacion) ? { titulo_seo: o.titulo } : {}) })
  return { publicacion, titulo: o.titulo }
}
