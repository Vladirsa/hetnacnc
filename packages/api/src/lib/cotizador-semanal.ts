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
