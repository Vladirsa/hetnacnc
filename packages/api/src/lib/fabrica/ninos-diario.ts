// @ts-nocheck
// Video para niños de cada día: qué tema toca y cuánto se ha gastado en el mes.
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { cfgNinos } from "./ninos-config"

// La base sólo guarda lo que cobra fal (la voz). El guion, su revisión y los títulos los
// cobra la IA de texto aparte: aquí se suman con un aproximado para que el tope no se quede corto
export const USD_TEXTO = 0.25
export const USD_VIDEO_NINOS = 0.7

const NINOS = "guion->>'ninos' = 'true'"
/** Quita los videos para niños de una suma de gasto: llevan su propio tope y no deben frenar los de HETNA. */
export const sinNinos = (q: any) => q.whereRaw("coalesce(guion->>'ninos', '') <> 'true'")

const clave = (t: any) => String(t ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()

/** El primer tema de la lista que no se ha hecho; undefined = lo elige la IA. Pura. */
export function siguienteTema(temas: string[], hechos: string[]): string | undefined {
  const ya = new Set(hechos.map(clave))
  return temas.find((t) => !ya.has(clave(t)))
}

export function puedeNinos(gasto: number, tope: number) {
  return gasto + USD_VIDEO_NINOS <= tope
    ? { ok: true }
    : { ok: false, motivo: `Con otro video se pasaría tu tope del mes para niños: llevas cerca de ${gasto.toFixed(2)} de ${tope} USD. Súbelo en la Fábrica si quieres seguir.` }
}

/** Gasto aproximado del mes en videos para niños (los que fallaron también gastan). */
export async function gastoNinosMes(knex: any): Promise<number> {
  const r = await knex("hetna_estudio").whereRaw(NINOS).whereRaw("created_at >= date_trunc('month', now())")
    .select(knex.raw("coalesce(sum(costo_usd), 0) as voz"), knex.raw("count(*) as n")).first()
  return +(Number(r?.voz || 0) + Number(r?.n || 0) * USD_TEXTO).toFixed(2)
}

/** Temas pedidos que ya tienen video. */
export async function temasHechos(knex: any): Promise<string[]> {
  const f = await knex("hetna_estudio").whereRaw(NINOS).whereIn("estado", ["listo", "haciendo"]).select(knex.raw("guion->>'pedido' as pedido"))
  return f.map((x: any) => x.pedido).filter(Boolean)
}

export async function ninosDelDia(scope: any, logger?: any) {
  const knex = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  const est = require("./estudio")
  const cfg = cfgNinos((await est.leerEstudioCfg(knex)).ninos)
  if (!cfg.diario) return { hecho: false, motivo: "está apagado" }
  await est.asegurarEstudio(knex)
  // Uno al día, aunque haya fallado: repetirlo solo volvería a gastar
  if (await knex("hetna_estudio").whereRaw(NINOS).where({ dia: est.diaMx() }).first("id")) return { hecho: false, motivo: "ya se hizo o se intentó uno hoy" }
  const p = puedeNinos(await gastoNinosMes(knex), cfg.tope)
  if (!p.ok) {
    await require("../social-telegram").mandarPrivado(knex, { texto: `🧒 Hoy no se hizo el video para niños. ${p.motivo}` }).catch(() => null)
    return { hecho: false, motivo: p.motivo }
  }
  return require("./historia").hacerHistoria(scope, logger, { ninos: true, tema: siguienteTema(cfg.temas, await temasHechos(knex)) })
}
