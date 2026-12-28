// Agente de ventas: cuando se acaban los recordatorios automáticos y la venta
// sigue viva, abre un caso «Venta por cerrar» en la bandeja (lib/bandeja.ts) con
// el mensaje listo. Nada se manda solo: lo mandas tú.
//
//   - Cliente caliente del Agente de WhatsApp que dejó de contestar (1 a 7 días).
//   - Estimado grande de /cotizar sin solicitud (mismos montos que lib/estimados.ts).
//   - Solicitud con propuestas que el cliente no elige (6 días después del cierre).
//   - Taller elegido sin pagar (4 días).
//   - Carrito grande después del segundo recordatorio.
//
// Se cierra solo cuando el cliente avanza (compró, eligió, pagó o mandó su
// solicitud) o cuando ya no aplica. Lo que cierras tú no se vuelve a abrir.
//
// Variables: VENTAS_CASOS=off lo apaga · ESTIMADOS_MONTO_ALTO=5000 ·
// VENTA_CARRITO_MIN=1000 (MXN) · VENTAS_CASOS_MAX=15 abiertos a la vez.
import { estaDeBaja } from "./baja"
import { T_BANDEJA, asegurarBandeja, registrarCaso, resolverSolos } from "./bandeja"
import { correosDeLaCasa } from "./cuentas-casa"
import { T_ESTIMADO, ligaSolicitud } from "./estimados"
import { STORE_URL, T_PROPUESTA, T_SOLICITUD, folioTexto, ligaPropuestas } from "./licitacion"
import { tienePagoPendiente } from "./pago-pendiente"
import { T_WA } from "./whatsapp"

const DIA = 86_400_000
const hace = (dias: number) => new Date(Date.now() - dias * DIA)
const numero = (v: string | undefined, d: number) => Number(v) || d
const pesos = (n: unknown, moneda = "mxn") => `$${Math.round(Number(n) || 0).toLocaleString("es-MX")} ${moneda.toUpperCase()}`
const ult10 = (t: unknown) => String(t || "").replace(/\D/g, "").slice(-10)
const saludo = (nombre: unknown) => {
  const n = String(nombre || "").trim().split(/\s+/)[0]
  return `Hola${n ? ` ${n}` : ""}, soy Vladimir de HETNA CNC.`
}
const objeto = (v: any) => (typeof v === "string" ? JSON.parse(v || "{}") : v) || {}

export const AVANZO = "Se cerró solo: el cliente avanzó"

type Venta = {
  clave: string
  monto: number
  titulo: string
  detalle: string
  nombre?: string | null
  email?: string | null
  tel?: string | null
  url?: string
  borrador: string
}
/** `avanzo`: true = compró, eligió, pagó o pidió; false = ya no aplica; null = sigue viva. */
type Fuente = {
  prefijo: string
  tablas: string[]
  buscar: (knex: any) => Promise<Venta[]>
  avanzo: (knex: any, id: string, caso: any) => Promise<boolean | null>
}

const solicitudDesde = (knex: any, desde: Date, q: (w: any) => void) =>
  knex(T_SOLICITUD).where("created_at", ">=", desde).where(q).first("id")
const conTelefono = (w: any, tel: string) =>
  w.whereRaw("right(regexp_replace(coalesce(contacto->>'whatsapp', contacto->>'telefono', ''), '\\D', '', 'g'), 10) = ?", [ult10(tel)])

/** ¿Compró, o se dio de alta como taller, la cuenta ligada a ese número verificado? */
async function compro(knex: any, tel: string, desde: Date) {
  const wa = await knex(T_WA).where({ numero: tel }).whereNotNull("verificado_en").first("customer_id", "seller_id", "verificado_en")
  if (wa?.seller_id && new Date(wa.verificado_en) >= desde) return true
  return !!wa?.customer_id && !!(await knex("order").where({ customer_id: wa.customer_id }).whereNull("deleted_at").whereNull("canceled_at").where("created_at", ">=", desde).first("id"))
}

const T_CHAT = "hetna_whatsapp_chat"
const T_MSG = "hetna_whatsapp_msg"

const chats: Fuente = {
  prefijo: "venta:chat:",
  tablas: [T_CHAT, T_MSG, T_WA, T_SOLICITUD],
  async buscar(knex) {
    // `ultima` es la última respuesta del Agente; su propio seguimiento sale a las 20-23 h
    const filas = await knex(T_CHAT).where({ temperatura: "caliente" }).whereBetween("ultima", [hace(7), hace(1)]).orderBy("ultima", "desc").limit(60)
    const out: Venta[] = []
    for (const c of filas) {
      const msgs = await knex(T_MSG).where({ numero: c.numero }).where("created_at", ">=", hace(8)).whereNot({ rol: "aviso" }).orderBy("id", "asc").select("rol", "texto", "created_at")
      const suyo = [...msgs].reverse().find((m: any) => m.rol === "cliente")
      // Si ya lo atiende una persona, no hay nada que retomar
      if (!suyo || msgs.some((m: any) => m.rol === "equipo")) continue
      if (await knex(T_BANDEJA).whereNot({ estado: "resuelto" }).whereIn("origen", ["whatsapp", "venta"]).whereRaw("right(regexp_replace(coalesce(contacto_tel, ''), '\\D', '', 'g'), 10) = ?", [ult10(c.numero)]).first("id")) continue
      const primero = new Date(msgs[0].created_at)
      if ((await compro(knex, c.numero, primero)) || (await solicitudDesde(knex, primero, (w) => conTelefono(w, c.numero)))) continue
      const p = objeto(c.perfil)
      out.push({
        clave: `${c.numero}:${new Date(suyo.created_at).toISOString().slice(0, 7)}`,
        monto: 0,
        titulo: `${p.nombre || `+${c.numero}`} mostró interés y dejó de contestar`,
        detalle: [[p.necesidad, p.ciudad].filter(Boolean).join(" · "), `Su último mensaje: «${String(suyo.texto).slice(0, 600)}»`].filter(Boolean).join("\n"),
        nombre: p.nombre,
        tel: c.numero,
        borrador: `${saludo(p.nombre)} Quedó pendiente lo que platicamos por aquí. ¿Le ayudo a terminarlo o tiene alguna duda?`,
      })
    }
    return out
  },
  async avanzo(knex, id, caso) {
    const tel = id.split(":")[0]
    const desde = new Date(new Date(caso.creado).getTime() - 7 * DIA)
    return (await compro(knex, tel, desde)) || (await solicitudDesde(knex, desde, (w) => conTelefono(w, tel))) ? true : null
  },
}

const estimados: Fuente = {
  prefijo: "venta:estimado:",
  tablas: [T_ESTIMADO, T_SOLICITUD],
  async buscar(knex) {
    const filas = await knex(T_ESTIMADO)
      .whereNull("herramienta")
      .where((q: any) => q.whereNull("cerrado").orWhere({ cerrado: "completo" }))
      .whereBetween("created_at", [hace(14), hace(1)])
      .where((q: any) => q.where("estimado_max", ">=", numero(process.env.ESTIMADOS_MONTO_ALTO, 5000)).orWhere("piezas_mes", ">=", 100))
      .orderBy("created_at", "desc")
      .limit(60)
    const vistos = new Set<string>()
    const out: Venta[] = []
    for (const e of filas) {
      if (vistos.has(e.email)) continue
      vistos.add(e.email)
      if (await solicitudDesde(knex, e.created_at, (w) => w.whereRaw("lower(contacto->>'email') = ?", [e.email]))) continue
      const pieza = `${e.servicio}${e.material ? ` en ${e.material}` : ""}`
      out.push({
        clave: String(e.id),
        monto: Number(e.estimado_max) || 0,
        titulo: `Estimado de ${pesos(e.estimado_min)} a ${pesos(e.estimado_max)} sin solicitud: ${pieza}`,
        detalle: [`${e.cantidad || "?"} pza${e.piezas_mes ? ` · ${e.piezas_mes} piezas al mes` : ""}${e.ciudad ? ` · ${e.ciudad}` : ""}`, "Pidió el precio en /cotizar y no mandó su solicitud."].join("\n"),
        nombre: e.nombre,
        email: e.email,
        tel: e.telefono,
        borrador: `${saludo(e.nombre)} Vi que calculó el precio de ${pieza}. Aquí está su solicitud ya llena para que los talleres le manden propuesta sin costo: ${ligaSolicitud(e, 1).replace("utm_source=correo", "utm_source=hetna").replace("utm_medium=seguimiento_estimado", "utm_medium=ventas")}\n¿Le ayudo con algo?`,
      })
    }
    return out
  },
  async avanzo(knex, id) {
    const e = await knex(T_ESTIMADO).where({ id }).first()
    if (!e || e.cerrado === "baja") return false
    return (await solicitudDesde(knex, e.created_at, (w) => w.whereRaw("lower(contacto->>'email') = ?", [e.email]))) ? true : null
  },
}

const telDe = (c: any) => c.whatsapp || c.telefono

const sinElegir: Fuente = {
  prefijo: "venta:elegir:",
  tablas: [T_SOLICITUD, T_PROPUESTA],
  async buscar(knex) {
    if (!(await knex.schema.hasColumn(T_SOLICITUD, "aviso_cierre"))) return []
    const filas = await knex(`${T_SOLICITUD} as s`)
      .where("s.estado", "abierta")
      .whereNull("s.propuesta_elegida")
      .whereBetween("s.aviso_cierre", [hace(20), hace(6)])
      .select("s.*")
      .limit(60)
    const out: Venta[] = []
    for (const s of filas) {
      const r = await knex(T_PROPUESTA).where({ solicitud_id: s.id }).whereNot({ estado: "descartada" }).count("* as n").min("precio as precio").first()
      if (!Number(r?.n)) continue
      const c = objeto(s.contacto)
      const n = Number(r.n)
      out.push({
        clave: s.id,
        monto: Number(r.precio) || 0,
        titulo: `${folioTexto(s.folio)} tiene ${n} ${n === 1 ? "propuesta" : "propuestas"} y el cliente no elige`,
        detalle: [`Propuesta más baja: ${pesos(r.precio)}.`, objeto(s.trabajo).descripcion, "Ya recibió los dos recordatorios."].filter(Boolean).join("\n"),
        nombre: c.nombre,
        email: c.email,
        tel: telDe(c),
        url: `${STORE_URL}/dashboard/solicitudes`,
        borrador: `${saludo(c.nombre)} Su solicitud ${folioTexto(s.folio)} ya tiene ${n} ${n === 1 ? "propuesta" : "propuestas"}: ${ligaPropuestas(s.token)}\n¿Tiene alguna duda para elegir? Con gusto le ayudo a compararlas.`,
      })
    }
    return out
  },
  async avanzo(knex, id) {
    const s = await knex(T_SOLICITUD).where({ id }).first()
    if (!s) return false
    if (s.propuesta_elegida) return true
    return s.estado === "abierta" ? null : false
  },
}

const sinPagar: Fuente = {
  prefijo: "venta:pagar:",
  tablas: [T_SOLICITUD, T_PROPUESTA],
  async buscar(knex) {
    if (!(await knex.schema.hasColumn(T_SOLICITUD, "etapa_desde")) || !(await knex.schema.hasColumn(T_SOLICITUD, "pago_estado"))) return []
    const filas = await knex(T_SOLICITUD)
      .where({ estado: "elegida" })
      .where((q: any) => q.whereNull("pago_estado").orWhereNot({ pago_estado: "pagado" }))
      .whereBetween("etapa_desde", [hace(30), hace(4)])
      .limit(60)
    const out: Venta[] = []
    for (const s of filas) {
      const p = s.propuesta_elegida ? await knex(T_PROPUESTA).where({ id: s.propuesta_elegida }).first("precio") : null
      const c = objeto(s.contacto)
      out.push({
        clave: s.id,
        monto: Number(p?.precio) || 0,
        titulo: `${folioTexto(s.folio)}: eligió taller y no ha pagado${p?.precio ? ` (${pesos(p.precio)})` : ""}`,
        detalle: [objeto(s.trabajo).descripcion, "Ya recibió recordatorios de pago."].filter(Boolean).join("\n"),
        nombre: c.nombre,
        email: c.email,
        tel: telDe(c),
        url: `${STORE_URL}/dashboard/solicitudes`,
        borrador: `${saludo(c.nombre)} Su trabajo ${folioTexto(s.folio)} está listo para empezar en cuanto se confirme el pago: ${ligaPropuestas(s.token)}\n¿Tuvo algún problema para pagar? Le ayudo.`,
      })
    }
    return out
  },
  async avanzo(knex, id) {
    const s = await knex(T_SOLICITUD).where({ id }).first()
    if (!s || ["cancelada", "abierta"].includes(s.estado)) return false
    return s.pago_estado === "pagado" ? true : s.estado === "elegida" ? null : false
  },
}

const carritos: Fuente = {
  prefijo: "venta:carrito:",
  tablas: ["cart", "cart_line_item", "cart_address"],
  async buscar(knex) {
    const filas = await knex("cart as c")
      .join("cart_line_item as i", "i.cart_id", "c.id")
      .leftJoin("cart_address as a", "a.id", "c.shipping_address_id")
      .whereNull("c.completed_at")
      .whereNull("c.deleted_at")
      .whereNull("i.deleted_at")
      .whereNotNull("c.email")
      .whereRaw("(c.metadata->>'abandoned_second_sent_at')::timestamptz between ? and ?", [hace(10), hace(1)])
      .groupBy("c.id", "c.email", "c.metadata", "a.first_name", "a.phone")
      // Sin envío ni impuestos: sólo para saber si es grande. En pesos; de otra moneda no se compara
      .where("c.currency_code", "mxn")
      .havingRaw("sum(i.unit_price * i.quantity) >= ?", [numero(process.env.VENTA_CARRITO_MIN, 1000)])
      .select("c.id", "c.email", "c.metadata", "a.first_name", "a.phone", knex.raw("sum(i.unit_price * i.quantity) as monto"), knex.raw("array_agg(i.title) as productos"))
      .limit(60)
    const out: Venta[] = []
    for (const c of filas) {
      if (tienePagoPendiente(objeto(c.metadata)) || (await pidioDespues(knex, c.email, new Date(objeto(c.metadata).abandoned_second_sent_at)))) continue
      const lista = c.productos as string[]
      const que = `${lista[0]}${lista.length > 1 ? ` y ${lista.length - 1} más` : ""}`
      out.push({
        clave: c.id,
        monto: Number(c.monto) || 0,
        titulo: `Carrito de ${pesos(c.monto)} sin pagar: ${que}`,
        detalle: `Productos: ${lista.slice(0, 8).join(", ")}.\nYa recibió los dos recordatorios.`,
        nombre: c.first_name,
        email: c.email,
        tel: c.phone,
        borrador: `${saludo(c.first_name)} Su carrito con ${que} sigue guardado: ${STORE_URL}/mx/cart/recuperar?id=${encodeURIComponent(c.id)}\n¿Tuvo algún problema para terminar su compra? Le ayudo.`,
      })
    }
    return out
  },
  async avanzo(knex, id, caso) {
    const c = await knex("cart").where({ id }).first("completed_at", "deleted_at")
    if (c?.completed_at || (await pidioDespues(knex, caso.contacto_email, new Date(caso.creado)))) return true
    return !c || c.deleted_at ? false : null
  },
}
const pidioDespues = async (knex: any, email: string, desde: Date) =>
  !!email && !!(await knex("order").whereRaw("lower(email) = lower(?)", [email]).whereNull("deleted_at").whereNull("canceled_at").where("created_at", ">=", desde).first("id"))

export const FUENTES = [sinPagar, sinElegir, estimados, carritos, chats]

/** Revisión de cada 2 horas (jobs/centro-control-avisos.ts), después de sincronizarBandeja. */
export async function sincronizarVentas(knex: any, logger?: { warn: (m: string) => void }) {
  if ((process.env.VENTAS_CASOS || "").toLowerCase() === "off") return
  await asegurarBandeja(knex)
  const casa = new Set(correosDeLaCasa().map((c) => c.toLowerCase()))
  const abiertosDeVenta = () => knex(T_BANDEJA).where({ origen: "venta" }).whereNot({ estado: "resuelto" })
  const nuevas: Venta[] = []

  // Una fuente que falla no detiene a las otras
  for (const f of FUENTES) {
    try {
      const hay = await Promise.all(f.tablas.map((t) => knex.schema.hasTable(t)))
      if (hay.includes(false)) continue
      for (const c of await abiertosDeVenta().whereRaw("starts_with(clave, ?)", [f.prefijo])) {
        const g = await f.avanzo(knex, c.clave.slice(f.prefijo.length), c)
        if (g !== null) await resolverSolos(knex, [c.id], g ? AVANZO : "Se cerró solo: ya no aplica")
      }
      nuevas.push(...(await f.buscar(knex)).map((v) => ({ ...v, clave: f.prefijo + v.clave })))
    } catch (e) {
      logger?.warn(`[ventas] ${f.prefijo} ${(e as Error).message}`)
    }
  }

  // Primero lo de más dinero, y nunca más casos de los que se pueden atender
  let lugar = numero(process.env.VENTAS_CASOS_MAX, 15) - Number((await abiertosDeVenta().count("* as n").first())?.n || 0)
  for (const v of nuevas.sort((a, b) => b.monto - a.monto)) {
    if (lugar <= 0) break
    try {
      const email = String(v.email || "").toLowerCase()
      if (casa.has(email) || (await knex(T_BANDEJA).where({ clave: v.clave }).first("id"))) continue
      // Un caso de venta por persona a la vez
      if (email && (await abiertosDeVenta().whereRaw("lower(contacto_email) = ?", [email]).first("id"))) continue
      const correo = email && !(await estaDeBaja(knex, email)) ? email : null
      const tel = v.tel && !(await pidioBaja(knex, v.tel)) ? v.tel : null
      if (!correo && !tel) continue // no quiere que le escriban
      const { nuevo } = await registrarCaso(
        knex,
        { origen: "venta", clave: v.clave, titulo: v.titulo, detalle: v.detalle, contacto_nombre: v.nombre, contacto_email: correo, contacto_tel: tel, url: v.url, borrador: v.borrador },
        { sistema: true }
      )
      if (nuevo) lugar--
    } catch (e) {
      logger?.warn(`[ventas] ${v.clave}: ${(e as Error).message}`)
    }
  }
}

async function pidioBaja(knex: any, tel: string) {
  if (!(await knex.schema.hasTable(T_WA))) return false
  return !!(await knex(T_WA).where({ avisos: false }).whereRaw("right(numero, 10) = ?", [ult10(tel)]).first("numero"))
}

/** Para el tablero de los lunes: cómo van las ventas por cerrar. */
export async function resumenVentas(knex: any, desde: Date) {
  await asegurarBandeja(knex)
  const r = await knex(T_BANDEJA)
    .where({ origen: "venta" })
    .select(
      knex.raw("count(*) filter (where creado >= ?)::int as nuevas", [desde]),
      knex.raw("count(*) filter (where estado <> 'resuelto')::int as abiertas"),
      knex.raw("count(*) filter (where resuelto_en >= ? and historial->-1->>'que' = ?)::int as avanzaron", [desde, AVANZO])
    )
    .first()
  return r as { nuevas: number; abiertas: number; avanzaron: number }
}
