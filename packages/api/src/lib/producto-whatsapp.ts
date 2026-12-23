// @ts-nocheck
// Publicar un producto por WhatsApp (pedido de Vlado, 23 dic 2026): el taller
// manda las fotos, el chat le pregunta lo que falta (precio, piezas, paquete), la
// IA redacta título, descripción y categoría, y con su SÍ queda a la venta. Es lo
// mismo que la pantalla Publicar producto del panel (lib/publicar-rapido).
//
//   preguntar  mandó fotos sin decir para qué: ¿la quieres vender?
//   fotos      escribió VENDER; se juntan las fotos
//   datos      ya hay fotos; faltan datos
//   confirmar  tiene su resumen; SÍ publica, otra cosa corrige
//
// Sólo números de taller VERIFICADOS y talleres que pueden publicar (los mismos
// requisitos del panel). Los mensajes de un número se atienden uno por uno
// (enFila): un álbum llega como varias llamadas al mismo tiempo.
//
// Variables:
//   PRODUCTO_WHATSAPP=0         apaga la función
//   PRODUCTO_WHATSAPP_TOPE=10   productos al día por taller
//   PRODUCTO_WHATSAPP_IA=60     lecturas de IA al día por taller
import { Modules } from "@medusajs/framework/utils"

import { motivoParaNoPublicar, servicioTalleres } from "./alta-taller"
import { STORE_URL, VENDOR_URL } from "./licitacion"
import { PAQUETES, type Borrador, leerProducto } from "./producto-whatsapp-ia"
import { MIN_CONFIRMAR, T_WA_PROPUESTA, parsearCotizacion } from "./propuesta-whatsapp"
import { ErrorPublicar, categoriasParaPublicar, publicarRapido, validar } from "./publicar-rapido"
import { motivoRequisitos } from "./requisitos-vendedor"
import { solicitudAbierta } from "./solicitud-archivo-whatsapp"
import { TOPE_DIA, T_WA, bajarMediaWhatsapp, enviarTexto, enviosQueQuedanHoy, normalizarNumero } from "./whatsapp"
import { T_CHAT, asegurar as asegurarChat, botActivo, guardarMsg } from "./whatsapp-bot"
import { PREFIJO_AUDIO } from "./whatsapp-voz"

export const T_WA_PRODUCTO = "hetna_wa_producto"
export const T_WA_PRODUCTO_USO = "hetna_wa_producto_uso"
const MAX_FOTOS = 10
const MAX_MB = 20
const FOTOS_IA = 4
const VIGENCIA_MIN = 120
const VIGENCIA_SIN_FOTOS_MIN = 30
// Con menos envíos que éstos en el día no se empiezan productos: se guardan para pedidos y solicitudes
const RESERVA_ENVIOS = () => Math.min(80, Math.floor(TOPE_DIA() * 0.3)) // parte del tope: con un tope bajo, 80 fijos frenaban siempre
const ESPERA_FOTOS_MS = () => Number(process.env.PRODUCTO_WHATSAPP_ESPERA_MS || 6000)
const TOPE = () => Number(process.env.PRODUCTO_WHATSAPP_TOPE || 10)
const TOPE_IA = () => Number(process.env.PRODUCTO_WHATSAPP_IA || 60)
const PANEL = `${VENDOR_URL}/publicar`

type Mensaje = { numero: string; texto?: string; tipo?: string; mensaje_id?: string; base64?: string | null; mimetype?: string | null }
type Datos = {
  fotos: { url: string; id: string; blanco: boolean | null }[]
  textos: string[]
  visto?: string
  borrador?: Borrador | null
  ver_fotos?: boolean // hay fotos que la IA no ha visto
  pendientes?: Mensaje[] // preguntar: fotos sin guardar todavía
  intento?: boolean // ya se intentó publicar: sus fotos pueden estar en uso
}
type Sesion = { numero: string; seller_id: string; paso: "preguntar" | "fotos" | "datos" | "confirmar"; datos: Datos; updated_at: Date }

// ── Textos y reglas (puras) ──────────────────────────────────────────────────

const llano = (t: string) =>
  String(t || "").replace(PREFIJO_AUDIO, "").replace(PREFIJO_AUDIO.trim(), "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9ñ]+/g, " ").replace(/\s+/g, " ").trim()

const COSAS = "(( (un|otro|mi|mis|unos|nuevo|nuevos|mas))*( nuevos?)? (productos?|articulos?)( nuevos?)?| (algo|esto|uno|otro))"
const QUIERE_VENDER = new RegExp(
  "^((hola|buenas|buenos dias|buenas tardes|buenas noches) )?((quiero|quisiera|me gustaria|deseo|voy a|para|necesito) )?" +
    `((vender|vendo|venderlo|bender|vemder|vander)${COSAS}?|(publicar|subir|agregar)${COSAS})( (en hetna|en la tienda|por aqui|aqui|por whatsapp|por favor))*$`
)
/** "vender", "Vendo", "quiero publicar un producto", en mayúsculas o minúsculas. No "¿cuánto cobran por vender?". Pura. */
export const quiereVender = (t: string) => QUIERE_VENDER.test(llano(t))
export const diceSi = (t: string) => /^((si )?(si|sip|claro|claro que si|confirmo|ok|va|dale|publicalo|publicar|esta bien|asi esta bien|perfecto|correcto|de acuerdo)( (por favor|gracias))?)$/.test(llano(t))
export const diceNo = (t: string) => /^(no|todavia no|no gracias|espera)$/.test(llano(t))
export const cancela = (t: string) => /^(cancelar|cancela|cancelalo|salir|olvidalo|ya no quiero)$/.test(llano(t))
/** BAJA, ALTA y el código de verificación los atiende lib/whatsapp aunque haya un producto a medias. Pura. */
export const esDeCuenta = (t: string) => /^(baja|alta|stop|ya no)$/.test(llano(t)) || (/\b\d{6}\b/.test(t) && /verificaci/i.test(t))

const pesos = (n: number) => `$${Number(n).toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const cuantasFotos = (n: number) => (n === 1 ? "1 foto" : `${n} fotos`)

const PEDIR = {
  que_es: "🏷 Qué es, de qué material y cuánto mide",
  precio: "💲 Precio por pieza, en pesos y con IVA incluido",
  existencias: "📦 Cuántas piezas tienes",
  paquete:
    "🚚 Cómo va empacado (de ahí se calcula el envío). Escribe uno de éstos, o su peso y medidas:\n" +
    Object.values(PAQUETES).map((p) => `   • ${p.nombre}: ${p.largo_cm} × ${p.ancho_cm} × ${p.alto_cm} cm, ${p.peso_kg} kg`).join("\n"),
}

/** Qué le falta al borrador para poder publicarse. Pura. */
export function faltaEn(b: Borrador | null | undefined): (keyof typeof PEDIR)[] {
  if (!b) return ["que_es", "precio", "existencias", "paquete"]
  const f: (keyof typeof PEDIR)[] = []
  if (b.titulo.length < 8 || !b.categoria_id) f.push("que_es")
  if (!b.precio) f.push("precio")
  if (!b.existencias) f.push("existencias")
  if (!b.peso_kg || !b.largo_cm || !b.ancho_cm || !b.alto_cm) f.push("paquete")
  return f
}

/** Una sola pregunta con todo lo que falta (cada mensaje cuenta para el tope del día). Pura. */
export function textoPregunta(b: Borrador | null | undefined, fotos: number): string {
  const falta = faltaEn(b)
  return (
    `${b ? "Ya casi. Me falta:" : `📸 Recibí ${cuantasFotos(fotos)}. Dime en un mensaje, escrito o de voz:`}\n\n${falta.map((f) => PEDIR[f]).join("\n")}` +
    (b ? "" : "\n\nYo escribo el título y la descripción, y te los enseño antes de publicar.") +
    "\n\nPara dejarlo, escribe *cancelar*."
  )
}

/** Lo que va a quedar publicado, completo, para que el taller diga SÍ. Pura. */
export function textoResumen(b: Borrador, fotos: { blanco: boolean | null }[]): string {
  const sinBlanco = fotos.flatMap((f, i) => (f.blanco === false ? [i + 1] : []))
  const consejos = [
    b.sugerencia && `Para vender más, dime también: ${b.sugerencia}`,
    sinBlanco.length && `${sinBlanco.length === 1 ? `La foto ${sinBlanco[0]} no tiene` : `Las fotos ${sinBlanco.join(", ")} no tienen`} fondo blanco; con fondo blanco se ve mejor en la tienda`,
  ].filter(Boolean)
  return (
    `Así quedaría tu producto:\n\n*${b.titulo}*\n📁 ${b.categoria}\n💲 ${pesos(b.precio!)} por pieza, con IVA\n` +
    `📦 ${b.existencias} ${b.existencias === 1 ? "pieza" : "piezas"} · ${b.condicion[0].toUpperCase()}${b.condicion.slice(1)}\n` +
    `🚚 Paquete de ${b.largo_cm} × ${b.ancho_cm} × ${b.alto_cm} cm, ${b.peso_kg} kg\n📸 ${cuantasFotos(fotos.length)}\n\n${b.descripcion}` +
    (consejos.length ? `\n\n${consejos.map((c) => `💡 ${c}`).join("\n")}` : "") +
    "\n\nResponde *sí* para publicarlo, escribe qué cambio (por ejemplo: precio 450) o *cancelar*."
  )
}

// ── Guardado ─────────────────────────────────────────────────────────────────

let listo = false
async function asegurar(knex: any) {
  if (listo) return
  if (!(await knex.schema.hasTable(T_WA_PRODUCTO))) {
    await knex.schema.createTable(T_WA_PRODUCTO, (t: any) => {
      t.text("numero").primary()
      t.text("seller_id").notNullable()
      t.text("paso").notNullable()
      t.jsonb("datos").notNullable()
      t.timestamp("updated_at", { useTz: true }).notNullable().defaultTo(knex.fn.now())
    })
  }
  if (!(await knex.schema.hasTable(T_WA_PRODUCTO_USO))) {
    await knex.schema.createTable(T_WA_PRODUCTO_USO, (t: any) => {
      t.text("seller_id").notNullable()
      t.text("dia").notNullable()
      t.integer("ia").notNullable().defaultTo(0)
      t.integer("publicados").notNullable().defaultTo(0)
      t.primary(["seller_id", "dia"])
    })
  }
  listo = true
}

const vigente = (s: Sesion | undefined | null) => {
  if (!s) return false
  const min = s.datos.fotos.length ? VIGENCIA_MIN : VIGENCIA_SIN_FOTOS_MIN
  return Date.now() - new Date(s.updated_at).getTime() < min * 60_000
}
const leer = async (knex: any, numero: string): Promise<Sesion | null> => (await knex(T_WA_PRODUCTO).where({ numero }).first()) || null
const guardar = (knex: any, s: Sesion) =>
  knex(T_WA_PRODUCTO)
    .insert({ numero: s.numero, seller_id: s.seller_id, paso: s.paso, datos: JSON.stringify(s.datos), updated_at: new Date() })
    .onConflict("numero")
    .merge()

const dia = () => new Date().toISOString().slice(0, 10)
const usoDe = async (knex: any, seller_id: string) => (await knex(T_WA_PRODUCTO_USO).where({ seller_id, dia: dia() }).first()) || { ia: 0, publicados: 0 }
async function sumarUso(knex: any, seller_id: string, campo: "ia" | "publicados") {
  await knex(T_WA_PRODUCTO_USO).insert({ seller_id, dia: dia() }).onConflict(["seller_id", "dia"]).ignore()
  await knex(T_WA_PRODUCTO_USO).where({ seller_id, dia: dia() }).increment(campo, 1)
}

async function borrarFotos(scope: any, s: Sesion) {
  if (s.datos.intento) return // un producto puede estar usándolas
  const ids = s.datos.fotos.map((f) => f.id).filter(Boolean)
  if (ids.length) await scope.resolve(Modules.FILE).deleteFiles(ids).catch(() => null)
}

/** Productos a medias que se quedaron olvidados: fuera, con sus fotos. */
async function limpiarViejas(scope: any, knex: any) {
  const viejas = await knex(T_WA_PRODUCTO).where("updated_at", "<", new Date(Date.now() - 48 * 3_600_000)).limit(20).select("*")
  for (const s of viejas) if (await knex(T_WA_PRODUCTO).where({ numero: s.numero }).where("updated_at", "<", new Date(Date.now() - 48 * 3_600_000)).del()) await borrarFotos(scope, s)
}

// ── Un mensaje a la vez por número (el API corre en un solo proceso) ─────────

const filas = new Map<string, Promise<any>>()
function enFila(numero: string, fn: () => Promise<any>) {
  const p = (filas.get(numero) || Promise.resolve()).then(fn, fn)
  const fin = p.catch(() => null).finally(() => filas.get(numero) === fin && filas.delete(numero))
  filas.set(numero, fin)
  return fin
}
const esperas = new Map<string, any>()

// ── Entrada ──────────────────────────────────────────────────────────────────

/** ¿Hay un producto a medias en ese número? (para pasar a texto su audio) */
export async function haySesionProducto(knex: any, numeroCrudo: string): Promise<boolean> {
  const numero = normalizarNumero(numeroCrudo)
  if (!numero || process.env.PRODUCTO_WHATSAPP === "0") return false
  return asegurar(knex).then(() => leer(knex, numero)).then(vigente, () => false)
}

/**
 * Atiende el mensaje si es de un taller verificado que está publicando (o quiere
 * publicar) un producto. Devuelve true si se queda con él: el trabajo sigue en
 * segundo plano y, si al final no era para esto, se lo pasa a `resto` (el camino
 * normal de los mensajes).
 */
export async function atenderProductoWhatsapp(scope: any, knex: any, logger: any, m: Mensaje, resto: (m: Mensaje) => Promise<any>): Promise<boolean> {
  if (process.env.PRODUCTO_WHATSAPP === "0") return false
  const llego = Date.now()
  const numero = normalizarNumero(m.numero)
  const texto = String(m.texto || "").trim()
  if (!numero || esDeCuenta(texto)) return false
  const wa = await knex(T_WA).where({ numero }).first().catch(() => null)
  if (!wa?.seller_id || !wa.verificado_en) return false
  await asegurar(knex)
  const abierta = filas.has(numero) || vigente(await leer(knex, numero))
  const fotoSuelta = m.tipo === "imagen" && !texto && !wa.esperando_fotos
  if (!abierta && !quiereVender(texto) && !fotoSuelta) return false
  void enFila(numero, async () => {
    try {
      if (!(await paso(scope, knex, logger, { ...m, texto }, numero, wa, resto, llego))) await resto(m)
    } catch (e) {
      logger?.warn?.(`[producto-whatsapp] ${(e as Error).message}`)
      await decir(knex, numero, "Algo falló de nuestro lado. Mándame tu último mensaje otra vez, por favor.").catch(() => null)
    }
  })
  return true
}

async function decir(knex: any, numero: string, texto: string) {
  await enviarTexto(numero, texto)
  await asegurarChat(knex).then(() => guardarMsg(knex, numero, "agente", texto)).catch(() => null)
}
const anotarEntrada = (knex: any, numero: string, texto: string) => asegurarChat(knex).then(() => guardarMsg(knex, numero, "cliente", texto)).catch(() => null)

/** false si el Agente está apagado o una persona del equipo tomó el chat. */
async function agenteAtiende(knex: any, numero: string) {
  if (!(await botActivo(knex).catch(() => false))) return false
  const chat = await knex(T_CHAT).where({ numero }).first().catch(() => null)
  return !(chat?.pausa_hasta && new Date(chat.pausa_hasta).getTime() > Date.now())
}

/** Por qué este taller no puede publicar ahora, o null. Los mismos requisitos del panel. */
async function impedimento(scope: any, knex: any, sellerId: string): Promise<string | null> {
  const taller = await servicioTalleres(scope).retrieveSeller(sellerId).catch(() => null)
  if (!taller) return "No encontré tu tienda. Entra a tu panel y vuelve a verificar tu WhatsApp."
  const m = motivoParaNoPublicar(taller) || motivoRequisitos(taller, { tarjeta: false })
  if (m) return m
  if ((await usoDe(knex, sellerId)).publicados >= TOPE()) return `Hoy ya publicaste ${TOPE()} productos por WhatsApp. Sigue mañana, o ahora mismo en tu panel: ${PANEL}`
  return null
}

/** Atiende un mensaje dentro de la fila. false = no era para esto. */
async function paso(scope: any, knex: any, logger: any, m: Mensaje, numero: string, wa: any, resto: (m: Mensaje) => Promise<any>, llego = Date.now()): Promise<boolean> {
  const sellerId = String(wa.seller_id)
  const esFoto = m.tipo === "imagen" || (m.tipo === "documento" && /^image\/(jpe?g|png|webp|heic|heif)/i.test(String(m.mimetype || "")))
  const texto = String(m.texto || "").trim()
  const limpio = texto.replace(PREFIJO_AUDIO, "").trim()
  let s = await leer(knex, numero)
  if (s && (!vigente(s) || s.seller_id !== sellerId)) {
    if (await knex(T_WA_PRODUCTO).where({ numero }).del()) await borrarFotos(scope, s)
    s = null
  }

  // ── Empezar ──
  if (!s) {
    const pide = quiereVender(texto)
    // Segundo SÍ mientras se publicaba, o una foto que llegó tarde
    if (!pide && !(m.tipo === "imagen" && !texto)) return false
    const no = await impedimento(scope, knex, sellerId)
    // Mandó una foto sin decir para qué: sólo se pregunta si puede vender, no es para una
    // solicitud suya y nadie de HETNA está atendiendo ese chat
    if (!pide && (no || !(await agenteAtiende(knex, numero)) || (await solicitudAbierta(knex, numero).catch(() => null)))) return false
    if (pide && no) {
      await anotarEntrada(knex, numero, texto)
      await decir(knex, numero, no)
      return true
    }
    if (enviosQueQuedanHoy() < RESERVA_ENVIOS()) {
      logger?.warn?.(`[producto-whatsapp] frenado: quedan ${enviosQueQuedanHoy()} mensajes de ${TOPE_DIA()} hoy y se reservan ${RESERVA_ENVIOS()}`)
      if (!pide) return false
      await decir(knex, numero, `Hoy ya no puedo ayudarte a publicar por aquí. Hazlo en tu panel, o escríbeme *vender* mañana: ${PANEL}`)
      return true
    }
    await limpiarViejas(scope, knex).catch(() => null)
    s = { numero, seller_id: sellerId, paso: pide ? "fotos" : "preguntar", datos: { fotos: [], textos: [] }, updated_at: new Date() }
    if (!pide) {
      s.datos.pendientes = [foto(m)]
      await guardar(knex, s)
      cuandoTerminen(scope, knex, logger, numero)
      return true
    }
    await anotarEntrada(knex, numero, texto)
    await guardar(knex, s)
    if (esFoto) return agregarFoto(scope, knex, logger, s, m)
    await decir(knex, numero, `¡Vamos a publicar tu producto! 📸 Mándame sus fotos (de 1 a ${MAX_FOTOS}). La primera es la principal; se ven mejor con fondo blanco.\n\nPara dejarlo, escribe *cancelar*. Mayúsculas o minúsculas, da igual.`)
    return true
  }

  // ── Fotos ──
  if (s.paso === "preguntar" && esFoto) {
    if (texto && !quiereVender(texto)) return soltar(knex, s, m, resto)
    s.datos.pendientes = [...(s.datos.pendientes || []), foto(m)].slice(0, MAX_FOTOS)
    await guardar(knex, s)
    cuandoTerminen(scope, knex, logger, numero)
    return true
  }
  if (esFoto) {
    if (texto && !quiereVender(texto)) s.datos.textos.push(limpio.slice(0, 1000))
    return agregarFoto(scope, knex, logger, s, m)
  }
  if (m.tipo === "documento") {
    if (s.paso === "preguntar") return soltar(knex, s, m, resto)
    await decir(knex, numero, "Por aquí sólo recibo las fotos del producto (JPG o PNG). Para vender un archivo digital entra a tu panel.")
    return true
  }
  if (!texto) return true

  // ── Texto ──
  // Una propuesta de licitación pendiente y más nueva que este producto contesta primero
  if (parsearCotizacion(limpio)) return false
  const prop = await knex(T_WA_PROPUESTA).where({ numero }).first().catch(() => null)
  if (prop && Date.now() - new Date(prop.created_at).getTime() < MIN_CONFIRMAR * 60_000 && new Date(prop.created_at) > new Date(s.updated_at)) return false

  if (s.paso === "preguntar") {
    const datos = /\d/.test(limpio) && /(\$|peso|precio|pieza|vend)/i.test(limpio)
    if (!diceSi(texto) && !quiereVender(texto) && !datos) return soltar(knex, s, m, resto)
    clearTimeout(esperas.get(numero))
    const pendientes = s.datos.pendientes || []
    s.paso = "fotos"
    s.datos = { fotos: [], textos: datos ? [limpio.slice(0, 1000)] : [] }
    for (const p of pendientes) await subirFoto(scope, logger, s, p)
    await guardar(knex, s)
    return continuar(scope, knex, logger, s, m, resto)
  }
  if (cancela(texto)) {
    clearTimeout(esperas.get(numero))
    await anotarEntrada(knex, numero, texto)
    if (await knex(T_WA_PRODUCTO).where({ numero }).del()) await borrarFotos(scope, s)
    await decir(knex, numero, "Listo, no publiqué nada. Cuando quieras, escríbeme *vender*.")
    return true
  }
  if (quiereVender(texto)) {
    await anotarEntrada(knex, numero, texto)
    await decir(knex, numero, s.datos.fotos.length ? "Tienes un producto a medias. Dime qué falta o qué cambio, o escribe *cancelar* para empezar otro." : `Mándame las fotos del producto (de 1 a ${MAX_FOTOS}).`)
    return true
  }
  if (s.paso === "confirmar" && diceSi(texto)) {
    // Un SÍ escrito antes de ver el último resumen (o repetido mientras se publicaba) no cuenta
    if (llego <= new Date(s.updated_at).getTime()) return true
    await anotarEntrada(knex, numero, texto)
    return publicar(scope, knex, logger, s)
  }
  if (s.paso === "confirmar" && diceNo(texto)) {
    await anotarEntrada(knex, numero, texto)
    await guardar(knex, s)
    await decir(knex, numero, "Todavía no lo publico. Dime qué cambio (título, precio, descripción, fotos…) o escribe *cancelar*.")
    return true
  }
  s.datos.textos = [...s.datos.textos, limpio.slice(0, 1000)].slice(-30)
  await guardar(knex, s)
  if (!s.datos.fotos.length) {
    await anotarEntrada(knex, numero, texto)
    await decir(knex, numero, `Lo anoto. Ahora mándame las fotos del producto (de 1 a ${MAX_FOTOS}), o escribe *cancelar*.`)
    return true
  }
  clearTimeout(esperas.get(numero))
  return continuar(scope, knex, logger, s, m, resto)
}

/** No era para vender: las fotos y el mensaje siguen el camino normal. */
async function soltar(knex: any, s: Sesion, m: Mensaje, resto: (m: Mensaje) => Promise<any>) {
  clearTimeout(esperas.get(s.numero))
  await knex(T_WA_PRODUCTO).where({ numero: s.numero }).del()
  for (const p of s.datos.pendientes || []) await resto(p)
  return false
}

const foto = (m: Mensaje): Mensaje => ({ numero: m.numero, texto: "", tipo: m.tipo, mensaje_id: m.mensaje_id, mimetype: m.mimetype })

/** Guarda la foto en la tienda (JPG limpio: sin ubicación ni datos del celular). */
async function subirFoto(scope: any, logger: any, s: Sesion, m: Mensaje): Promise<string | null> {
  if (s.datos.fotos.length >= MAX_FOTOS) return `Ya tengo ${MAX_FOTOS} fotos, que es el máximo.`
  try {
    const b64 = m.base64 || (m.mensaje_id ? await bajarMediaWhatsapp(m.mensaje_id) : null)
    const crudo = Buffer.from(String(b64 || "").replace(/^data:[^,]+,/, ""), "base64")
    if (!crudo.length) throw new Error("sin contenido")
    if (crudo.length > MAX_MB * 1024 * 1024) return `Esa foto pesa más de ${MAX_MB} MB. Mándala como foto, no como documento.`
    const sharp = require("sharp")
    const jpg = await sharp(crudo).rotate().resize(2000, 2000, { fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 86 }).toBuffer()
    const { LEYENDA, fondoBlancoModo } = require("../api/vendor/fondo-blanco/middlewares")
    const modo = fondoBlancoModo()
    const blanco = modo === "apagado" ? null : await require("../utils/fondo-blanco").tieneFondoBlanco(jpg).then((r: any) => r.blanco, () => null)
    if (modo === "bloquear" && blanco === false) return `Esa foto no la guardé. ${LEYENDA}`
    const [f] = await scope.resolve(Modules.FILE).createFiles([{ filename: `producto-whatsapp-${Date.now()}.jpg`, mimeType: "image/jpeg", content: jpg.toString("base64"), access: "public" }])
    s.datos.fotos.push({ url: f.url, id: f.id, blanco })
    s.datos.ver_fotos = true
    return null
  } catch (e) {
    logger?.warn?.(`[producto-whatsapp] foto: ${(e as Error).message}`)
    return "No pude abrir una de las fotos. ¿Me la mandas otra vez como foto?"
  }
}

async function agregarFoto(scope: any, knex: any, logger: any, s: Sesion, m: Mensaje) {
  const problema = await subirFoto(scope, logger, s, m)
  await guardar(knex, s)
  if (problema) await decir(knex, s.numero, problema)
  cuandoTerminen(scope, knex, logger, s.numero)
  return true
}

/** Las fotos de un álbum llegan juntas: se contesta una sola vez, cuando deja de mandar. */
function cuandoTerminen(scope: any, knex: any, logger: any, numero: string) {
  clearTimeout(esperas.get(numero))
  esperas.set(
    numero,
    setTimeout(() => {
      esperas.delete(numero)
      void enFila(numero, async () => {
        const s = await leer(knex, numero)
        if (!s) return
        if (s.paso === "preguntar") {
          return decir(knex, numero, `📸 Recibí ${cuantasFotos(s.datos.pendientes?.length || 1)}. ¿Es un producto que quieres vender en HETNA? Responde *sí* y te ayudo a publicarlo. Si es para otra cosa, dime qué necesitas.`)
        }
        if (s.datos.fotos.length) await continuar(scope, knex, logger, s, null, async () => null)
      }).catch((e: Error) => logger?.warn?.(`[producto-whatsapp] ${e.message}`))
    }, ESPERA_FOTOS_MS())
  )
}

const miniatura = async (url: string) => {
  const r = await fetch(new URL(url, process.env.BACKEND_URL || "http://localhost:9000"), { signal: AbortSignal.timeout(15_000) })
  if (!r.ok) throw new Error(`foto ${r.status}`)
  return (await require("sharp")(Buffer.from(await r.arrayBuffer())).resize(1024, 1024, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer()).toString("base64")
}

/** Con lo que ya hay: pregunta lo que falta o enseña el resumen. `m` = mensaje que lo provocó (null si fueron fotos). */
async function continuar(scope: any, knex: any, logger: any, s: Sesion, m: Mensaje | null, resto: (m: Mensaje) => Promise<any>): Promise<boolean> {
  const { numero } = s
  const d = s.datos
  const responder = async (texto: string, paso: Sesion["paso"]) => {
    if (m) await anotarEntrada(knex, numero, String(m.texto))
    // «confirmar» hasta que el resumen salió: si no se pudo mandar, un SÍ no publica lo que no vio
    s.paso = paso === "confirmar" ? "datos" : paso
    await guardar(knex, s)
    await decir(knex, numero, texto)
    await knex(T_WA_PRODUCTO).where({ numero }).update({ paso, updated_at: new Date() })
    return true
  }
  if (!d.fotos.length) return responder("No pude guardar tus fotos. Mándamelas otra vez, por favor, o escribe *cancelar*.", "fotos")
  if (!d.textos.length) return responder(textoPregunta(null, d.fotos.length), "datos")
  // Sólo agregó fotos a un borrador completo: no hace falta volver a redactar
  if (!m && d.borrador && !faltaEn(d.borrador).length) return responder(textoResumen(d.borrador, d.fotos), "confirmar")

  if ((await usoDe(knex, s.seller_id)).ia >= TOPE_IA()) return responder(`Por hoy ya no puedo hacer más cambios por aquí. Termínalo en tu panel: ${PANEL}`, s.paso)
  await sumarUso(knex, s.seller_id, "ia")
  let l
  try {
    const categorias = (await categoriasParaPublicar(scope)).filter((c) => c.final)
    const fotos = d.ver_fotos || !d.visto ? (await Promise.all(d.fotos.slice(0, FOTOS_IA).map((f) => miniatura(f.url).catch(() => null)))).filter(Boolean) : []
    l = await leerProducto({ fotos, visto: d.visto || "", textos: d.textos, borrador: d.borrador || null, categorias })
  } catch (e) {
    logger?.warn?.(`[producto-whatsapp] IA: ${(e as Error).message}`)
    return responder(`No pude preparar tu producto en este momento. Escríbeme otra vez en un minuto, o publícalo en tu panel: ${PANEL}`, d.borrador ? s.paso : "datos")
  }
  if (l.motivo === "otra_cosa" && m) {
    d.textos.pop()
    await guardar(knex, s)
    return false
  }
  if (l.motivo === "prohibido" || l.motivo === "digital_o_servicio") {
    if (m) await anotarEntrada(knex, numero, String(m.texto))
    if (await knex(T_WA_PRODUCTO).where({ numero }).del()) await borrarFotos(scope, s)
    await decir(knex, numero, l.motivo === "prohibido" ? "Ese producto no se puede vender en HETNA, así que no lo publiqué. Si crees que es un error, dímelo y lo revisa una persona." : `Por aquí sólo publico productos físicos. Los archivos digitales y los servicios se publican en tu panel: ${VENDOR_URL}`)
    return true
  }
  d.ver_fotos = false
  d.visto = l.visto
  d.borrador = l.borrador
  if (l.motivo === "no_se_ve") return responder("En las fotos no alcanzo a distinguir el producto. ¿Me mandas otra donde se vea completo?", "datos")
  // Cambios de fotos que pidió el taller (nunca se queda sin ninguna)
  const principal = l.foto_principal ? d.fotos[l.foto_principal - 1] : null
  const quedan = d.fotos.filter((_, i) => !l.quitar_fotos.includes(i + 1))
  if (quedan.length && quedan.length < d.fotos.length) {
    const fuera = d.fotos.filter((f) => !quedan.includes(f)).map((f) => f.id)
    if (!d.intento) await scope.resolve(Modules.FILE).deleteFiles(fuera).catch(() => null)
    d.fotos = quedan
  }
  if (principal && d.fotos.includes(principal)) d.fotos = [principal, ...d.fotos.filter((f) => f !== principal)]

  const varias = l.motivo === "varias_medidas" ? `Por aquí cada publicación lleva un solo precio. Si quieres varias medidas con precios distintos, usa tu panel: ${PANEL}\n\n` : ""
  if (faltaEn(d.borrador).length) return responder(varias + textoPregunta(d.borrador, d.fotos.length), "datos")
  return responder(varias + textoResumen(d.borrador, d.fotos), "confirmar")
}

async function publicar(scope: any, knex: any, logger: any, s: Sesion): Promise<boolean> {
  const { numero, seller_id: sellerId } = s
  const no = await impedimento(scope, knex, sellerId)
  if (no) {
    await guardar(knex, s)
    await decir(knex, numero, no)
    return true
  }
  // Se aparta antes de publicar: un segundo SÍ ya no encuentra nada que publicar
  if (!(await knex(T_WA_PRODUCTO).where({ numero, paso: "confirmar" }).del())) return true
  const b = s.datos.borrador!
  try {
    const datos = validar({ ...b, fotos: s.datos.fotos.map((f) => f.url) })
    s.datos.intento = true
    const r = await publicarRapido(scope, sellerId, undefined, datos, "whatsapp")
    await sumarUso(knex, sellerId, "publicados").catch(() => null)
    logger?.info?.(`[producto-whatsapp] ${r.handle} del taller ${sellerId}`)
    await decir(knex, numero, `✅ ¡Listo! Tu producto ya está a la venta:\n${STORE_URL}/mx/products/${r.handle}\n\nCompártelo con tus clientes. Para cambiar precio o existencias entra a tu panel. Para publicar otro, escribe *vender*.`).catch(() => null)
  } catch (e) {
    const conocido = e instanceof ErrorPublicar
    if (!conocido) logger?.error?.(`[producto-whatsapp] publicar ${sellerId}: ${(e as Error).message}`)
    await guardar(knex, s)
    await decir(
      knex,
      numero,
      conocido
        ? `${(e as Error).message} Dime el dato y lo corrijo.`
        : `No pude terminar de publicarlo. Revisa en tu panel si ya aparece en Productos: ${VENDOR_URL}/products\nSi no está, responde *sí* y lo intento otra vez.`
    )
  }
  return true
}
