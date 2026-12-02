// Publicación semanal de la app del Cotizador (plan de los primeros 100 talleres).
//
// Cada martes sale una publicación en la página de Facebook y el canal de
// Telegram de HETNA (por el Social Hub, con su liga medida). Cada semana cambia
// el ángulo (6 que se repiten). Los grupos de Facebook no se pueden publicar
// solos (Facebook no lo permite), así que al dueño le llega por Telegram el
// texto listo con su liga medida para pegarlo en sus grupos.
//
// No repite: una publicación por semana (origen_id "cotizador-semana-AAAA-Sxx").
// Se apaga con COTIZADOR_SEMANAL=off en el .env de packages/api.
import { STORE_URL } from "./licitacion"
import { PLANES_COTIZADOR } from "./cotizador-suscripciones"
import { LIMITE_GRATIS } from "./cotizador-plan"
import { T_POST, asegurarSocial, crearPublicacion, dentroDeHorario, leerConfig, ligaPara, urlCorta } from "./social-hub"

export const cotizadorSemanalApagado = () => (process.env.COTIZADOR_SEMANAL || "").toLowerCase() === "off"

const LIGA = "{{liga}}"

/** Semana ISO ("2026-S48") en hora del centro de México. */
export function semanaIso(d = new Date()): string {
  const local = new Date(d.toLocaleString("en-US", { timeZone: "America/Mexico_City" }))
  const t = new Date(Date.UTC(local.getFullYear(), local.getMonth(), local.getDate()))
  const dia = t.getUTCDay() || 7
  t.setUTCDate(t.getUTCDate() + 4 - dia)
  const inicio = new Date(Date.UTC(t.getUTCFullYear(), 0, 1))
  const n = Math.ceil(((t.getTime() - inicio.getTime()) / 86_400_000 + 1) / 7)
  return `${t.getUTCFullYear()}-S${String(n).padStart(2, "0")}`
}

export type Angulo = { clave: string; titulo: string; texto: string; ruta: string }

/** Los 6 ángulos. Sólo datos reales de la app y de los planes; sin cifras inventadas. */
export function angulos(): Angulo[] {
  const taller = PLANES_COTIZADOR.taller.precio
  return [
    {
      clave: "pdf",
      titulo: "Cotiza en 2 minutos desde el celular",
      texto: `¿Todavía cotizas a mano o en Excel? 📐\n\nCon el Cotizador HETNA subes tu DXF o STL, eliges material y máquina, y en 2 minutos mandas una cotización en PDF con tu logo por WhatsApp.\n\nPruébalo gratis 14 días: ${LIGA}`,
      ruta: "/mx/cotizador",
    },
    {
      clave: "clientes",
      titulo: "La app que te avisa de clientes en tu estado",
      texto: `🏭 ¿Tienes taller CNC?\n\nCuando un cliente de tu estado pide fabricar algo en HETNA, el Cotizador te avisa en el celular para que mandes tu precio. Cotizar es gratis.\n\nDescárgalo aquí: ${LIGA}`,
      ruta: "/mx/cotizador",
    },
    {
      clave: "costos",
      titulo: "¿Estás cobrando lo justo por tu trabajo CNC?",
      texto: `💸 Muchos talleres pierden dinero sin saberlo: no cuentan bien el material, el tiempo de máquina o el desperdicio.\n\nEl Cotizador HETNA calcula tu costo real con tu máquina y tu material, para que cada cotización deje utilidad.\n\nPruébalo gratis: ${LIGA}`,
      ruta: "/mx/cotizador",
    },
    {
      clave: "seguimiento",
      titulo: "No pierdas clientes por no dar seguimiento",
      texto: `📲 ¿Mandas cotizaciones y el cliente ya no contesta?\n\nEl Cotizador HETNA te recuerda dar seguimiento a los 3, 5 y 7 días con el mensaje de WhatsApp ya escrito, y te avisa cuando tu cliente abre o acepta la cotización.\n\nPruébalo gratis: ${LIGA}`,
      ruta: "/mx/cotizador",
    },
    {
      clave: "fundador",
      titulo: "Lugares de Taller Fundador",
      texto: `⭐ Los primeros talleres verificados de HETNA quedan como Taller Fundador: insignia para siempre, 3 meses del plan Pro gratis y después el plan Taller a $${taller} al mes congelado de por vida.\n\nVe si todavía hay lugar: ${LIGA}`,
      ruta: "/mx/talleres/fundadores",
    },
    {
      clave: "gratis",
      titulo: "Empieza gratis con el Cotizador HETNA",
      texto: `🛠️ Router, láser, plasma o impresión 3D: el Cotizador HETNA es para tu taller.\n\nEmpieza gratis con ${LIMITE_GRATIS} cotizaciones al mes en PDF, o prueba todo 14 días. Cuando crezcas, el plan Taller cuesta $${taller} al mes.\n\nDescárgalo aquí: ${LIGA}`,
      ruta: "/mx/cotizador",
    },
  ]
}

/** El ángulo que toca esta semana (rota según el número de semana). */
export function anguloDeLaSemana(semana: string): Angulo {
  const lista = angulos()
  const n = Number(semana.split("-S")[1] || 0)
  return lista[n % lista.length]
}

export const destinoDe = (a: Angulo) =>
  `${STORE_URL}${a.ruta}?utm_source=social&utm_medium=organico&utm_campaign=cotizador_semanal&utm_content=${a.clave}`

/** Crea la publicación de la semana (si no existe) y manda al dueño el texto para grupos. */
export async function publicarCotizadorSemanal(knex: any, logger?: any, ahora = new Date()) {
  if (cotizadorSemanalApagado()) return { creada: false, motivo: "apagado" }
  await asegurarSocial(knex)
  const semana = semanaIso(ahora)
  const origenId = `cotizador-semana-${semana}`
  if (await knex(T_POST).where({ origen: "manual", origen_id: origenId }).first("id")) return { creada: false, motivo: "ya existe" }
  const a = anguloDeLaSemana(semana)
  const destino = destinoDe(a)
  const cfg = await leerConfig(knex)
  const redes = (["facebook", "telegram"] as const).filter((r) => cfg.redes.includes(r))
  const id = await crearPublicacion(
    knex,
    {
      origen: "manual",
      origen_id: origenId,
      titulo: `Cotizador semanal: ${a.titulo}`,
      texto_base: a.texto,
      url: destino,
      redes: redes.length ? [...redes] : ["facebook", "telegram"],
      estado: "programada",
      programada_para: dentroDeHorario(new Date(ahora.getTime() + 10 * 60_000), cfg.horario),
    },
    logger
  )

  // Grupos de Facebook: a mano, con su propia liga medida
  try {
    const codigo = await ligaPara(knex, id, "grupos_facebook", destino)
    const texto = a.texto.replace(LIGA, urlCorta(codigo))
    const { mandarPrivado } = require("./social-telegram")
    await mandarPrivado(knex, {
      texto: `📣 Publicación de la semana del Cotizador (ya sale sola en la página de Facebook y en Telegram).\n\nPara tus grupos de Facebook, copia y pega esto:\n\n${texto}`,
    })
  } catch (e) {
    logger?.warn?.(`[cotizador-semanal] no se mandó el texto para grupos: ${(e as Error).message}`)
  }
  logger?.info?.(`[cotizador-semanal] ${semana}: "${a.clave}" programada`)
  return { creada: true, id, angulo: a.clave }
}

// ---------------------------------------------------------------------
// Video de la semana (1 dic 2026): reel animado con HyperFrames + GSAP del
// mismo ángulo, con la escena nueva "app" (el celular arma la cotización y la
// manda por WhatsApp). Guion escrito a mano por ángulo, sólo datos reales.
// Se arma de madrugada (job de las 3:13) y sale como publicación aparte en
// Instagram, Historias, Facebook, TikTok y YouTube Shorts.
// ---------------------------------------------------------------------

type BloqueV = { tipo: string; texto: string; narracion: string; acento?: string; icono?: string; cifra?: string; items?: string[]; mal?: string; bien?: string }

/** Guion del video por ángulo. La escena "app" va siempre en medio. */
export function guionVideo(a: Angulo): BloqueV[] {
  const taller = PLANES_COTIZADOR.taller.precio
  const app: BloqueV = { tipo: "app", texto: "PDF por WhatsApp", narracion: "Sale tu cotización en PDF con tu logo, directo al WhatsApp de tu cliente." }
  const cierre = (t: string): BloqueV => ({ tipo: "cierre", texto: t, narracion: `${t}. Búscalo en hetnacnc.com` })
  const g: Record<string, BloqueV[]> = {
    pdf: [
      { tipo: "pregunta", texto: "¿Cotizas en Excel?", acento: "Excel", narracion: "¿Todavía cotizas a mano o en Excel?", icono: "calculadora" },
      { tipo: "lista", texto: "Así de fácil", narracion: "Subes tu DXF, eliges material y máquina.", items: ["Sube tu DXF", "Elige material", "Elige máquina"] },
      app,
      cierre("Prueba gratis 14 días"),
    ],
    clientes: [
      { tipo: "gancho", texto: "¿Tienes taller CNC?", acento: "CNC", narracion: "¿Tienes un taller CNC?", icono: "taller" },
      { tipo: "accion", texto: "Clientes de tu estado", narracion: "Cuando un cliente de tu estado pide fabricar algo, la app te avisa en el celular.", icono: "pin" },
      app,
      cierre("Cotizar es gratis"),
    ],
    costos: [
      { tipo: "gancho", texto: "¿Cobras lo justo?", acento: "justo", narracion: "¿Estás cobrando lo justo por tu trabajo?", icono: "dinero" },
      { tipo: "comparar", texto: "Costo real", narracion: "Deja de adivinar: calcula material, tiempo de máquina y desperdicio.", mal: "Adivinar el precio", bien: "Tu costo real" },
      app,
      cierre("Pruébalo gratis"),
    ],
    seguimiento: [
      { tipo: "pregunta", texto: "¿Ya no contestó?", acento: "contestó", narracion: "¿Mandaste la cotización y el cliente ya no contestó?", icono: "reloj" },
      { tipo: "dato", texto: "Seguimiento automático", cifra: "3, 5 y 7", narracion: "La app te recuerda dar seguimiento a los 3, 5 y 7 días.", icono: "reloj" },
      app,
      cierre("Pruébalo gratis"),
    ],
    fundador: [
      { tipo: "gancho", texto: "Taller Fundador HETNA", acento: "Fundador", narracion: "Los primeros talleres verificados quedan como Taller Fundador.", icono: "escudo" },
      { tipo: "dato", texto: "Plan Taller congelado", cifra: `$${taller}`, narracion: `Tres meses de Pro gratis y después el plan Taller a $${taller} al mes, congelado.`, icono: "dinero" },
      app,
      cierre("Aparta tu lugar"),
    ],
    gratis: [
      { tipo: "gancho", texto: "Router, láser, plasma", acento: "plasma", narracion: "Router, láser, plasma o impresión 3D.", icono: "laser" },
      { tipo: "dato", texto: "Cotizaciones gratis al mes", cifra: String(LIMITE_GRATIS), narracion: `Empieza gratis con ${LIMITE_GRATIS} cotizaciones al mes.`, icono: "factura" },
      app,
      cierre("Descárgalo gratis"),
    ],
  }
  return g[a.clave] || g.pdf
}

/** Crea la publicación con el video de la semana (si toca y no existe). */
export async function videoCotizadorSemanal(scope: any, logger?: any, ahora = new Date()) {
  if (cotizadorSemanalApagado()) return { creada: false, motivo: "apagado" }
  const { ContainerRegistrationKeys } = require("@medusajs/framework/utils")
  const knex = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  await asegurarSocial(knex)
  const cfg: any = await leerConfig(knex)
  const hf = require("./fabrica/hyperframes")
  if (cfg.solo_imagenes || !cfg.video_animado) return { creada: false, motivo: "videos apagados (Sólo imágenes)" }
  if (!hf.hfDisponible() || !hf.horaTranquila(ahora)) return { creada: false, motivo: "sin HyperFrames o fuera de la madrugada" }
  const semana = semanaIso(ahora)
  const origenId = `cotizador-video-${semana}`
  if (await knex(T_POST).where({ origen: "manual", origen_id: origenId }).first("id")) return { creada: false, motivo: "ya existe" }
  const a = anguloDeLaSemana(semana)
  const destino = destinoDe(a).replace("utm_medium=organico", "utm_medium=video")
  const id = await crearPublicacion(
    knex,
    {
      origen: "manual",
      origen_id: origenId,
      titulo: `Cotizador semanal (video): ${a.titulo}`,
      texto_base: a.texto,
      url: destino,
      redes: ["instagram", "instagram_historia", "facebook", "tiktok", "youtube"],
      estado: "borrador",
      programada_para: null,
    },
    logger
  )
  try {
    const liga = urlCorta(await ligaPara(knex, id, "instagram", destino))
    const bloques = guionVideo(a)
    const { vozPara } = require("./fabrica/promociones")
    const { segundosPara } = require("./fabrica/video")
    const { musicaAlAzar, subir } = require("./fabrica/index")
    const voz: any = await vozPara(`cotizador-${semana}`, bloques.map((b) => hf.paraVoz(b.narracion, "es")), "mx", logger).catch(() => null)
    const v = await hf.videoHF(bloques, {
      duraciones: voz?.duraciones?.length === bloques.length ? voz.duraciones : bloques.map((b) => segundosPara(b.narracion, 1.8, 4.5)),
      voz: voz?.url || null, musica: await musicaAlAzar(knex), liga, tema: hf.temaPara(`cotizador-${semana}`), idioma: "es", logger,
    })
    if (!v) throw new Error("no salió el video")
    const url = await subir(scope, `cotizador-${semana}.mp4`, "video/mp4", v.buf)
    // Sale la tarde del mismo martes (la del texto sale a las 11)
    await knex(T_POST).where({ id }).update({
      medios: JSON.stringify([{ url, tipo: "video" }]),
      estado: "programada",
      programada_para: dentroDeHorario(new Date(ahora.getTime() + 14 * 3600_000), cfg.horario),
    })
    logger?.info?.(`[cotizador-semanal] video ${semana}: "${a.clave}" programado`)
    return { creada: true, id, angulo: a.clave }
  } catch (e) {
    // Queda en borrador para que el dueño lo vea; no sale sin video
    logger?.warn?.(`[cotizador-semanal] video ${semana}: ${(e as Error).message}`)
    return { creada: false, id, motivo: (e as Error).message }
  }
}
