// GET  /admin/hetna-fabrica/estudio -> estado, gasto, últimos videos
// POST /admin/hetna-fabrica/estudio { activo }               (prender o apagar el video diario)
//                                   | { accion: "google" | "tendencias" | "retencion" } | { accion: "referencia", url, nota? }
//                                   | { hacer: true, tipo?, especial? }  (hacer el de hoy ahora, en segundo plano; especial = con IA, con tope al mes)
//                                   | { accion: "clip_agregar", url, tema, nombre? } | { accion: "clip_quitar", id } (banco de clips reales)
//                                   | { accion: "corto_nuevo", url, nombre?, fotos?, permiso, transcribir? } | { accion: "corto_texto" | "corto_programar" | "corto_descartar" | "corto_rehacer", fuente, corto } | { accion: "corto_quitar", fuente } (cortos desde un video largo)
//                                   | corto_nuevo acepta además { cortos?: boolean, largo?: { titulo, descripcion?, etiquetas?, visibilidad? } } (publicar el video completo en YouTube) | { accion: "corto_largo_publicar", fuente, confirmado? } (reintento) | { accion: "corto_largo_liga", fuente, liga }
//                                   | { motor_diseno: boolean } (plantilla con animaciones en el video del día) | { accion: "vista_plantilla", plantilla? } (muestra de ~8 s, sin voz)
//                                   | { accion: "explicativo", tema? } (video explicativo ahora, en segundo plano)
//                                   | { explicativo: boolean }  (prender o apagar el explicativo diario)
//                                   | { accion: "explicativo_largo", tema? } | { largo: boolean } (video largo de YouTube, semanal)
//                                   | { accion: "historia_larga", tema? } (historia de 8 a 10 min; cuesta dinero, sólo por botón)
//                                   | { accion: "corto_historia", id } (3 a 5 cortos verticales de una historia larga; cuesta centavos en imágenes)
//                                   | { accion: "historia_opciones", id } (3 títulos y miniaturas de una historia ya hecha) | { accion: "historia_elegir", id, n: 0..2 }
//                                   | { ninos: { voz?, personaje?, color?, accesorio?, lugar?, temas?: string[] | null, diario?: boolean, tope?: number } } | { accion: "ninos_voz" } (probar la voz) | { accion: "ninos_cortos", id } (3 cortos verticales)
//                                   | { voz: "auto" | "elevenlabs" | "minimax" } (voz de los videos explicativos)
//                                   | { video: "auto" | "wan" | "seedance" } (modelo de video de las escenas)
//                                   | { modo_curiosidad: boolean } (los seis ganchos de curiosidad en el video del día)
//                                   | { accion: "ideas_generar" } (en segundo plano; máximo 2 por semana) | { accion: "idea_usar" | "idea_soltar" | "idea_grabada" | "idea_descartar", id }
// Estudio diario: guion → voz → escenas con IA de video → publicación (lib/fabrica/estudio).
import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { agregarReferencia, ligaConectarGoogle, resumenDatos, revisarRetencion, revisarTendencias } from "../../../../lib/fabrica/estudio-datos"
import { limpiarMedios } from "../../../../lib/limpieza-medios"
import { posterPro } from "../../../../lib/fabrica/poster-pro"
import { subir } from "../../../../lib/fabrica/index"
import { publicarVideoEstudio, recuperarVideos, T_ESTUDIO, VUELTA } from "../../../../lib/fabrica/estudio"
import { estudioListo, estudioRealListo, guardarEstudioCfg, leerEstudioCfg, resumenEstudio, videoDelDia } from "../../../../lib/fabrica/estudio"
import { agregarClip, leerBanco, MIN_CLIPS, MSG_SIN_CLIPS, quitarClip, resumenBanco } from "../../../../lib/fabrica/clips-reales"
import { descartarCorto, guardarTextoCorto, ligaLargo, nuevaFuente, publicarLargo, programarCorto, programarLargoRedes, programarTodos, quitarFuente, rehacerCorto, sumarRedesCorto, tiktokCorto, resumenCortos } from "../../../../lib/fabrica/cortos-video"
import { accionIdea, generarIdeas, resumenIdeas } from "../../../../lib/fabrica/estudio-ideas"
import { vistaPlantilla } from "../../../../lib/fabrica/motor-diseno"
import { motivoSinIa } from "../../../../lib/social-hub"
import { VOCES_VIDEO } from "../../../../lib/fabrica/voz-eleven"
import { MODELOS_VIDEO } from "../../../../lib/fabrica/video-wan"
import { borradorExplicativo, explicativoListo, hacerExplicativo } from "../../../../lib/fabrica/explicativo"
import { hacerHistoria } from "../../../../lib/fabrica/historia"
import { cambiarNinos, cfgNinos, panelNinos, probarVozNinos } from "../../../../lib/fabrica/ninos-config"
import { pedirCortosNinos } from "../../../../lib/fabrica/ninos-cortos"
import { gastoNinosMes, puedeNinos } from "../../../../lib/fabrica/ninos-diario"
import { cortosDeHistoria } from "../../../../lib/fabrica/historia-cortos"
import { elegirOpcion, hacerOpciones } from "../../../../lib/fabrica/historia-opciones"

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  // ?cortos=1: sólo los cortos (el panel lo pide seguido mientras se arman)
  if (req.query?.cortos) return res.json({ cortos: await resumenCortos(knex) })
  // ?ideas=1: sólo las ideas (el panel pregunta mientras se generan)
  if (req.query?.ideas) return res.json({ ideas: await resumenIdeas(knex) })
  res.json({ ...(await resumenEstudio(knex)), datos: await resumenDatos(knex).catch(() => null), cortos: await resumenCortos(knex).catch(() => null), ideas: await resumenIdeas(knex).catch(() => null) })
}

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  const logger = req.scope.resolve("logger")
  const b: any = req.body || {}
  try {
    if (b.accion === "imagen_prueba") {
      const r = await posterPro({ texto: String(b.texto || "Cotiza tu pieza CNC gratis en HETNA: talleres de tu zona te mandan propuesta y eliges. Pago protegido.").slice(0, 1500), formato: b.formato === "9:16" ? "9:16" : "4:5" }, logger)
      if (!r) return res.status(400).json({ message: "No se pudo hacer la imagen (revisa FAL_KEY y Chrome en el servidor, o el tope diario)." })
      return res.json({ url: await subir(req.scope, `estudio-prueba-${Date.now()}.png`, "image/png", r.png), idea: r.idea })
    }
    if (b.accion === "recuperar") return res.json(await recuperarVideos(knex))
    if (b.accion === "clip_agregar") {
      await agregarClip(knex, { url: String(b.url || ""), tema: String(b.tema || ""), nombre: String(b.nombre || "") })
      return res.json({ ok: true, banco: await resumenBanco(knex) })
    }
    if (b.accion === "clip_quitar") {
      await quitarClip(knex, String(b.id || ""))
      return res.json({ ok: true, banco: await resumenBanco(knex) })
    }
    if (b.accion === "ideas_generar") {
      const antes = await resumenIdeas(knex)
      if (!antes.lista_ia) return res.status(400).json({ message: motivoSinIa() })
      if (!antes.quedan) return res.status(400).json({ message: "Ya usaste las veces de esta semana. El lunes hay ideas nuevas." })
      // Tarda hasta un minuto: sigue en segundo plano y el panel va preguntando
      generarIdeas(knex, logger, { manual: true }).catch((e) => logger.warn(`[estudio-ideas] ${(e as Error).message}`))
      return res.json({ ok: true, ideas: { ...antes, generando: true, error: null } })
    }
    const deIdea = /^idea_(usar|soltar|grabada|descartar)$/.exec(String(b.accion || ""))
    if (deIdea) {
      await accionIdea(knex, String(b.id || ""), deIdea[1] as any)
      return res.json({ ok: true, ideas: await resumenIdeas(knex) })
    }
    if (typeof b.accion === "string" && b.accion.startsWith("corto_")) {
      const fuente = String(b.fuente || ""), corto = String(b.corto || "")
      let extra: any = {}
      // corto_nuevo y corto_rehacer tardan minutos: arrancan en segundo plano y el panel va preguntando
      if (b.accion === "corto_nuevo") await nuevaFuente(req.scope, { url: b.url, nombre: b.nombre, fotos: b.fotos, permiso: b.permiso === true, transcribir: b.transcribir === true, cortos: b.cortos !== false, largo: b.largo && typeof b.largo === "object" ? b.largo : null }, logger)
      // El video completo a YouTube: arranca y sigue en segundo plano (tarda minutos); el panel va preguntando
      else if (b.accion === "corto_historia") await cortosDeHistoria(req.scope, knex, String(b.id || ""), logger)
      else if (b.accion === "corto_largo_publicar") await publicarLargo(req.scope, fuente, logger, { confirmado: b.confirmado === true })
      else if (b.accion === "corto_largo_liga") await ligaLargo(knex, fuente, String(b.liga || ""))
      else if (b.accion === "corto_texto") await guardarTextoCorto(knex, fuente, corto, { titulo: b.titulo, descripcion: b.descripcion })
      else if (b.accion === "corto_programar") extra = await programarCorto(knex, fuente, corto, logger, { redes: b.redes })
      else if (b.accion === "corto_sumar_redes") await sumarRedesCorto(knex, fuente, corto, b.redes)
      else if (b.accion === "corto_programar_todos") extra = await programarTodos(knex, logger, { redes: b.redes })
      else if (b.accion === "corto_al_dia") await require("../../../../lib/social-hub").guardarConfig(knex, { cortos_dia: Number(b.n) })
      // El video completo en Facebook, Instagram, Threads, Telegram, LinkedIn y TikTok (YouTube va aparte)
      else if (b.accion === "corto_largo_redes") extra = await programarLargoRedes(knex, fuente, { redes: b.redes, titulo: b.titulo, descripcion: b.descripcion }, logger)
      // Borrador en la bandeja de TikTok; el dueño lo confirma en el panel y lo termina en la app
      else if (b.accion === "corto_tiktok") await tiktokCorto(req.scope, fuente, corto, { confirmado: b.confirmado === true, repetir: b.repetir === true })
      else if (b.accion === "corto_descartar") await descartarCorto(knex, fuente, corto)
      else if (b.accion === "corto_rehacer") await rehacerCorto(req.scope, fuente, corto, logger)
      else if (b.accion === "corto_quitar") await quitarFuente(knex, fuente)
      else return res.status(400).json({ message: "Acción no válida." })
      return res.json({ ok: true, ...extra, cortos: await resumenCortos(knex) })
    }
    if (b.accion === "publicar") {
      const f = await knex(T_ESTUDIO).where({ id: String(b.id || "") }).first()
      if (!f) return res.status(404).json({ message: "No encontré ese video." })
      if (f.post_id) return res.status(400).json({ message: "Ese video ya está en el Social Hub." })
      if (f.tipo === "explicativo" || f.tipo === "explicativo_largo") return res.json({ ...(await borradorExplicativo(knex, { id: f.id, guion: f.guion, video_url: f.video_url }, logger)), estado: "borrador" })
      return res.json(await publicarVideoEstudio(knex, { id: f.id, tipo: f.tipo, guion: f.guion, video_url: f.video_url }, logger))
    }
    if (b.accion === "limpiar") return res.json(await limpiarMedios(knex, logger, { simular: !!b.simular }))
    if (b.accion === "google") return res.json({ url: await ligaConectarGoogle(knex) })
    if (b.accion === "referencia") return res.json(await agregarReferencia(knex, String(b.url || ""), String(b.nota || "").slice(0, 200)))
    if (b.accion === "tendencias") return res.json(await revisarTendencias(knex, logger))
    if (b.accion === "retencion") return res.json(await revisarRetencion(knex, logger))
    if (b.accion === "historia_opciones") {
      await hacerOpciones(req.scope, knex, String(b.id || ""), logger)
      return res.json({ ok: true })
    }
    if (b.accion === "historia_elegir") return res.json({ ok: true, ...(await elegirOpcion(knex, String(b.id || ""), Number(b.n))) })
    if (b.accion === "historia_larga") {
      if (!explicativoListo()) return res.status(400).json({ message: "Falta FAL_KEY, la IA, FFmpeg o Chrome en el servidor." })
      if (VUELTA.activa) return res.status(400).json({ message: "Ya se está haciendo un video. Espera a que termine." })
      if (b.ninos === true) {
        const p = puedeNinos(await gastoNinosMes(knex), cfgNinos((await leerEstudioCfg(knex)).ninos).tope)
        if (!p.ok) return res.status(400).json({ message: p.motivo })
      }
      hacerHistoria(req.scope, logger, { tema: String(b.tema || "").slice(0, 200) || undefined, ninos: b.ninos === true }).catch((e) => logger.warn(`[historia] ${(e as Error).message}`))
      return res.json({ ok: true })
    }
    if (b.accion === "explicativo" || b.accion === "explicativo_largo") {
      if (!explicativoListo()) return res.status(400).json({ message: "Falta FAL_KEY, la IA, FFmpeg o Chrome en el servidor." })
      // Tarda de 3 a 8 minutos (el largo, de 30 a 60): se hace en segundo plano y llega a Pendientes y a Telegram
      const largo = b.accion === "explicativo_largo"
      hacerExplicativo(req.scope, logger, { forzar: true, largo, tema: String(b.tema || "").slice(0, 200) || undefined }).catch((e) => logger.warn(`[explicativo] ${(e as Error).message}`))
      return res.json({ ok: true })
    }
    if (b.ninos && typeof b.ninos === "object") {
      const ninos = cambiarNinos((await leerEstudioCfg(knex)).ninos, b.ninos)
      await guardarEstudioCfg(knex, { ninos })
      return res.json({ ok: true, ninos: panelNinos(ninos) })
    }
    if (b.accion === "ninos_cortos") {
      await pedirCortosNinos(req.scope, knex, String(b.id || ""), logger)
      return res.json({ ok: true })
    }
    if (b.accion === "ninos_voz") {
      if (!process.env.FAL_KEY) return res.status(400).json({ message: "Falta FAL_KEY en el servidor." })
      return res.json({ ok: true, ...(await probarVozNinos(cfgNinos((await leerEstudioCfg(knex)).ninos))) })
    }
    if (typeof b.video === "string") {
      if (!MODELOS_VIDEO.includes(b.video)) return res.status(400).json({ message: "Modelo de video no válido." })
      await guardarEstudioCfg(knex, { video: b.video })
      return res.json({ ok: true, ...(await resumenEstudio(knex)), datos: await resumenDatos(knex).catch(() => null) })
    }
    if (typeof b.voz === "string") {
      if (!VOCES_VIDEO.includes(b.voz)) return res.status(400).json({ message: "Voz no válida." })
      await guardarEstudioCfg(knex, { voz: b.voz })
      return res.json({ ok: true, ...(await resumenEstudio(knex)), datos: await resumenDatos(knex).catch(() => null) })
    }
    if (typeof b.largo === "boolean") {
      await guardarEstudioCfg(knex, { largo: b.largo })
      return res.json({ ok: true, ...(await resumenEstudio(knex)), datos: await resumenDatos(knex).catch(() => null) })
    }
    if (typeof b.tres_ganchos === "boolean") {
      await guardarEstudioCfg(knex, { tres_ganchos: b.tres_ganchos })
      return res.json({ ok: true, ...(await resumenEstudio(knex)), datos: await resumenDatos(knex).catch(() => null) })
    }
    if (typeof b.modo_curiosidad === "boolean") {
      await guardarEstudioCfg(knex, { modo_curiosidad: b.modo_curiosidad })
      return res.json({ ok: true, ...(await resumenEstudio(knex)), datos: await resumenDatos(knex).catch(() => null) })
    }
    if (typeof b.motor_diseno === "boolean") {
      await guardarEstudioCfg(knex, { motor_diseno: b.motor_diseno })
      return res.json({ ok: true, ...(await resumenEstudio(knex)), datos: await resumenDatos(knex).catch(() => null) })
    }
    if (b.accion === "vista_plantilla") {
      // Muestra corta con clips del banco y textos de ejemplo: sin voz ni IA, no cuesta
      return res.json({ ok: true, vista: await vistaPlantilla(req.scope, typeof b.plantilla === "string" ? b.plantilla : undefined) })
    }
    if (typeof b.explicativo === "boolean") {
      await guardarEstudioCfg(knex, { explicativo: b.explicativo })
      return res.json({ ok: true, ...(await resumenEstudio(knex)), datos: await resumenDatos(knex).catch(() => null) })
    }
    if (b.hacer) {
      const especial = b.especial === true
      if (!estudioRealListo()) return res.status(400).json({ message: "Falta configurar el Estudio (IA o FFmpeg). Revisa el estado en la tarjeta." })
      if (especial && !estudioListo()) return res.status(400).json({ message: "El especial con IA necesita FAL_KEY en el servidor." })
      // Sin clips en el banco no se hace nada (ni el video de láminas)
      if (!especial && (await leerBanco(knex)).length < MIN_CLIPS) return res.status(400).json({ message: MSG_SIN_CLIPS })
      const tipo = b.tipo === "novela" || b.tipo === "educativo" ? b.tipo : undefined
      // Tarda de 2 a 15 minutos: se hace en segundo plano y aparece en Pendientes
      videoDelDia(req.scope, logger, { forzar: true, tipo, especial }).catch((e) => logger.warn(`[estudio] ${(e as Error).message}`))
      return res.json({ ok: true })
    }
    await guardarEstudioCfg(knex, { activo: !!b.activo })
    res.json({ ok: true, ...(await resumenEstudio(knex)), datos: await resumenDatos(knex).catch(() => null) })
  } catch (e) {
    res.status(400).json({ message: (e as Error).message })
  }
}
