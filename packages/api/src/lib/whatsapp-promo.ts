// @ts-nocheck
// Seguimiento por WhatsApp con las herramientas que cada quien NO ha usado
// (pedido de Vlado, 29 nov 2026). Sólo a números VERIFICADOS que no
// escribieron BAJA (el aviso de privacidad lo cubre como finalidad adicional:
// «promociones y novedades por correo o WhatsApp», con BAJA para dejar de
// recibirlas).
//
// Reglas para cuidar el número (WhatsApp por Evolution: si nos reportan, se
// cae el canal de todo el negocio):
//   - Una promoción cada 7 días por número como máximo (WHATSAPP_PROMO_DIAS).
//   - Nada si en los últimos 3 días ya le llegó otro mensaje de HETNA (avisos,
//     carrito, perfil, seguimiento) o si está platicando (escribió en 3 días).
//   - Tres promociones seguidas sin respuesta y ya no se le mandan más.
//   - Lunes a viernes de 10 a 18 h (Ciudad de México), tope de 10 al día
//     (WHATSAPP_PROMO_TOPE). WHATSAPP_PROMO=off lo apaga.
// El texto lo arma el código con la descripción real de cada herramienta (no
// la IA). Si contesta, el Agente ve la promoción en la plática y sigue desde ahí.
import { STORE_URL, T_SOLICITUD } from "./licitacion"
import { T_WA, enviarTexto, whatsappListo } from "./whatsapp"

export const T_PROMO_WA = "hetna_wa_promo"
export const T_PROACTIVO = "hetna_wa_proactivo"
const DIAS_ENTRE = () => Number(process.env.WHATSAPP_PROMO_DIAS || 7)
const TOPE_DIA = () => Number(process.env.WHATSAPP_PROMO_TOPE || 10)
const SIN_RESPUESTA_MAX = 3
const DIAS_QUIETO = 3

// Herramientas que no van por WhatsApp: la factura del Cotizador depende de que
// FACTURAPI esté en modo real (el Agente dice «próximamente») y «Anúnciate» es
// para proveedores.
const FUERA = new Set(["cotizador_factura", "anunciate", "calculadora_laser"])
// Familias que sí sabemos si ya usa: con una basta para no ofrecer las demás
export const FAMILIA: Record<string, string> = {
  cotizador: "cotizador", cotizador_whatsapp: "cotizador", cotizador_gratis: "cotizador", cotizador_prueba: "cotizador", cotizador_seguimiento: "cotizador",
  cam: "cam", cam2d: "cam",
  licitaciones: "solicitud",
}
// Lo que se cobra va primero
const PRIMERO: Record<string, string[]> = {
  taller: ["cotizador_prueba", "cotizador_seguimiento", "cam", "cam2d", "calculadora"],
  cliente: ["licitaciones", "imagen_3d", "litofania", "llaveros", "caja_juntas"],
}
const PUBLICOS: Record<string, string[]> = { taller: ["talleres"], cliente: ["clientes_particulares", "clientes_empresa"] }

let listo = false
export async function asegurarPromo(knex: any) {
  if (listo) return
  for (const t of [T_PROMO_WA, T_PROACTIVO])
    if (!(await knex.schema.hasTable(t)))
      await knex.schema.createTable(t, (x: any) => {
        x.increments("id").primary()
        x.text("numero").notNullable().index()
        x.text(t === T_PROMO_WA ? "clave" : "tipo").notNullable()
        x.timestamp("created_at", { useTz: true }).defaultTo(knex.fn.now())
      })
  listo = true
}

/** Anota un mensaje que HETNA mandó sin que la persona escribiera (avisos, carrito…). */
export async function anotarProactivo(knex: any, numero: string, tipo: string) {
  try {
    await asegurarPromo(knex)
    await knex(T_PROACTIVO).insert({ numero, tipo: String(tipo).slice(0, 40) })
  } catch {}
}

/**
 * Qué herramienta ofrecerle: la primera de su público que no usa (familias
 * conocidas) y que no se le ha ofrecido. null si ya no hay nada que ofrecer.
 */
export function elegirHerramienta(herramientas: any[], quien: "taller" | "cliente", usadas: Set<string>, ofrecidas: Set<string>) {
  const publicos = PUBLICOS[quien] || []
  const familiasOfrecidas = new Set([...ofrecidas].map((c) => FAMILIA[c]).filter(Boolean))
  const nombres = new Set<string>()
  const lista = herramientas.filter((h) => {
    if (!h?.texto || FUERA.has(h.clave) || !publicos.includes(h.publico) || ofrecidas.has(h.clave)) return false
    const fam = FAMILIA[h.clave]
    if (fam && (usadas.has(fam) || familiasOfrecidas.has(fam))) return false
    if (nombres.has(h.nombre)) return false
    nombres.add(h.nombre)
    return true
  })
  const orden = PRIMERO[quien] || []
  lista.sort((a, b) => (orden.indexOf(a.clave) < 0 ? 99 : orden.indexOf(a.clave)) - (orden.indexOf(b.clave) < 0 ? 99 : orden.indexOf(b.clave)))
  return lista[0] || null
}

/** El mensaje: corto, con la descripción real, la liga y cómo darse de baja. */
export function textoPromo(h: any, nombre?: string | null, quien: "taller" | "cliente" = "cliente") {
  const saludo = nombre ? `Hola ${String(nombre).split(" ")[0]}, ` : "Hola, "
  return (
    `${saludo}le escribe HETNA CNC. Una herramienta que todavía no ha probado y le puede servir:\n\n` +
    `*${h.nombre}*: ${h.texto}\n\n` +
    `${STORE_URL}${h.ruta}\n\n` +
    `Si tiene dudas, contésteme por aquí. Si ya no quiere recibir novedades, las pausa en ${require("./whatsapp").ligaAvisos(quien)}`
  )
}

/** Familias que ya usa esta persona (por su cuenta de taller o de cliente). */
async function familiasUsadas(knex: any, f: any) {
  const usadas = new Set<string>()
  const hay = (t: string) => knex.schema.hasTable(t).catch(() => false)
  const correos: string[] = []
  const clientes: string[] = []
  if (f.customer_id) {
    clientes.push(f.customer_id)
    const c = await knex("customer").where({ id: f.customer_id }).first("email").catch(() => null)
    if (c?.email) correos.push(String(c.email).toLowerCase())
  }
  if (f.seller_id) {
    const s = await knex("seller").where({ id: f.seller_id }).first("email").catch(() => null)
    if (s?.email) {
      correos.push(String(s.email).toLowerCase())
      const c = await knex("customer").whereRaw("lower(email) = ?", [String(s.email).toLowerCase()]).whereNull("deleted_at").select("id").catch(() => [])
      clientes.push(...c.map((x: any) => x.id))
    }
  }
  if (await hay("hetna_cotizador_vinculo")) {
    const v = await knex("hetna_cotizador_vinculo")
      .where((w: any) => {
        if (clientes.length) w.whereIn("customer_id", clientes)
        if (correos.length) w.orWhereRaw(`lower(correo_app) in (${correos.map(() => "?").join(",")})`, correos)
        if (!clientes.length && !correos.length) w.whereRaw("false")
      })
      .first("negocio_id")
      .catch(() => null)
    if (v) usadas.add("cotizador")
  }
  for (const t of ["hetna_cam_uso", "hetna_cam_proyecto"])
    if (clientes.length && (await hay(t)) && (await knex(t).whereIn("customer_id", clientes).first("customer_id").catch(() => null))) usadas.add("cam")
  if (await hay(T_SOLICITUD)) {
    const s = await knex(T_SOLICITUD)
      .where((w: any) => {
        w.whereRaw("contacto->>'whatsapp' in (?, ?)", [f.numero, String(f.numero).slice(2)])
        if (f.customer_id) w.orWhere("cliente_id", f.customer_id)
      })
      .first("id")
      .catch(() => null)
    if (s) usadas.add("solicitud")
  }
  return usadas
}

const horaMx = () => {
  const d = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Mexico_City" }))
  return { h: d.getHours(), dia: d.getDay() }
}

/** Corrida del job: manda las promociones del día. */
export async function correrPromosWhatsapp(knex: any, logger?: any, o: { forzarHora?: boolean } = {}) {
  if ((process.env.WHATSAPP_PROMO || "").toLowerCase() === "off" || !whatsappListo()) return { enviados: 0 }
  const { h, dia } = horaMx()
  if (!o.forzarHora && (dia === 0 || dia === 6 || h < 10 || h >= 18)) return { enviados: 0 }
  await asegurarPromo(knex)
  const { asegurar: asegurarChat, T_CHAT, T_MSG, guardarMsg } = require("./whatsapp-bot")
  await asegurarChat(knex)
  const { HERRAMIENTAS } = require("./fabrica/promociones")
  const hoy = (await knex(T_PROMO_WA).where("created_at", ">=", knex.raw("now() - interval '20 hours'")).count({ n: "*" }).first())?.n || 0
  let cupo = TOPE_DIA() - Number(hoy)
  if (cupo <= 0) return { enviados: 0 }

  const filas = (await knex(T_WA)
    .whereNotNull("verificado_en")
    .where((w: any) => w.where("avisos", true).orWhereNull("avisos"))
    .where((w: any) => w.whereNotNull("seller_id").orWhereNotNull("customer_id"))
    .whereNotExists(knex(T_PROMO_WA).whereRaw(`${T_PROMO_WA}.numero = ${T_WA}.numero`).where("created_at", ">=", knex.raw(`now() - interval '${DIAS_ENTRE()} days'`)))
    .whereNotExists(knex(T_PROACTIVO).whereRaw(`${T_PROACTIVO}.numero = ${T_WA}.numero`).where("created_at", ">=", knex.raw(`now() - interval '${DIAS_QUIETO} days'`)))
    .whereNotExists(knex(T_MSG).whereRaw(`${T_MSG}.numero = ${T_WA}.numero`).where("created_at", ">=", knex.raw(`now() - interval '${DIAS_QUIETO} days'`)))
    .orderByRaw("random()")
    .limit(200)
    .select("numero", "quien", "seller_id", "customer_id")) as any[]

  let enviados = 0
  for (const f of filas) {
    if (cupo <= 0) break
    try {
      const chat = await knex(T_CHAT).where({ numero: f.numero }).first().catch(() => null)
      if (chat?.pausa_hasta && new Date(chat.pausa_hasta).getTime() > Date.now()) continue
      // Tres promociones sin que conteste nada: ya no se le mandan
      const ultimoCliente = await knex(T_MSG).where({ numero: f.numero, rol: "cliente" }).max({ t: "created_at" }).first().catch(() => null)
      const sinRespuesta = await knex(T_PROMO_WA)
        .where({ numero: f.numero })
        .modify((q: any) => ultimoCliente?.t && q.where("created_at", ">", ultimoCliente.t))
        .count({ n: "*" })
        .first()
      if (Number(sinRespuesta?.n || 0) >= SIN_RESPUESTA_MAX) continue

      const quien = f.seller_id ? "taller" : "cliente"
      const ofrecidas = new Set(((await knex(T_PROMO_WA).where({ numero: f.numero }).select("clave")) as any[]).map((x) => x.clave))
      const h = elegirHerramienta(HERRAMIENTAS, quien, await familiasUsadas(knex, f), ofrecidas)
      if (!h) continue
      const nombre = chat?.perfil?.nombre || (f.customer_id ? (await knex("customer").where({ id: f.customer_id }).first("first_name").catch(() => null))?.first_name : null)
      const texto = textoPromo(h, nombre, quien)
      await enviarTexto(f.numero, texto)
      await knex(T_PROMO_WA).insert({ numero: f.numero, clave: h.clave })
      await anotarProactivo(knex, f.numero, "promo")
      // En la plática como «aviso»: si contesta, el Agente sabe qué se le ofreció
      await guardarMsg(knex, f.numero, "aviso", texto)
      enviados++
      cupo--
    } catch (e) {
      logger?.warn?.(`[whatsapp-promo] ${(e as Error).message}`)
      if (/Tope diario/i.test((e as Error).message)) break
    }
  }
  if (enviados) logger?.info?.(`[whatsapp-promo] ${enviados} promociones de herramientas por WhatsApp`)
  return { enviados }
}
