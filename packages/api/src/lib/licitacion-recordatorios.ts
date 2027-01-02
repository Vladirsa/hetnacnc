// Recordatorios automáticos de licitaciones: empujan los tratos que se quedaron
// detenidos, sin que nadie tenga que estar encima.
//
//   1. Cliente con propuestas que no ha elegido (la solicitud ya cerró): a los
//      2 y a los 5 días del cierre.
//   2. Cliente que eligió y no ha pagado: a 1, 3, 7 y 14 días de elegir.
//   3. Taller con una contraoferta sin responder: a las 24 y a las 72 horas.
//   4. Taller con hitos de producción atrasados: al día de atraso y luego cada
//      3 días mientras siga atrasado (si mueve la fecha, la cuenta empieza de nuevo).
//
// Cada aviso tiene una clave única en hetna_recordatorio: aunque el job corra
// varias veces, cada recordatorio sale una sola vez.
import { venceEn } from "./licitacion-propuesta"
import { T_PROPUESTA, T_SOLICITUD, folioTexto } from "./licitacion"
import { T_CONTRA } from "./licitacion-versiones"
import { T_HITO } from "./licitacion-hitos"
import { HITO_PLANO, T_PLANO } from "./licitacion-plano"

export const T_RECORDATORIO = "hetna_recordatorio"
const DIA = 86_400_000
const HORA = 3_600_000
/** Días desde que el cliente eligió taller en que se le recuerda el pago. */
export const PASOS_PAGO = [DIA, 3 * DIA, 7 * DIA, 14 * DIA]

let listo = false
export async function asegurarRecordatorios(knex: any) {
  if (listo) return
  if (!(await knex.schema.hasTable(T_RECORDATORIO))) {
    await knex.schema.createTable(T_RECORDATORIO, (t: any) => {
      t.text("clave").primary()
      t.timestamp("created_at", { useTz: true }).notNullable().defaultTo(knex.fn.now())
    })
  }
  listo = true
}

/** Aparta la clave; true sólo la primera vez (así cada recordatorio sale una vez). */
export async function apartar(knex: any, clave: string) {
  const r = await knex(T_RECORDATORIO).insert({ clave }).onConflict("clave").ignore().returning("clave")
  return Array.isArray(r) && r.length > 0
}

/** Suelta la clave si el aviso no se pudo mandar, para reintentar en la próxima corrida. */
export const soltar = (knex: any, clave: string) => knex(T_RECORDATORIO).where({ clave }).delete()

/** En qué número de recordatorio va algo, según el tiempo transcurrido y los umbrales. */
export function paso(transcurridoMs: number, umbralesMs: number[]) {
  let n = 0
  umbralesMs.forEach((u, i) => { if (transcurridoMs >= u) n = i + 1 })
  return n
}

export type Pendiente =
  | { tipo: "elegir"; clave: string; n: number; s: any; propuestas: number; mejorPrecio: number | null; menosDias: number | null }
  | { tipo: "pagar"; clave: string; n: number; s: any }
  | { tipo: "contraoferta"; clave: string; n: number; s: any; c: any; sellerId: string }
  | { tipo: "hitos"; claves: string[]; s: any; sellerId: string; hitos: { nombre: string; fecha_plan: string; dias: number }[] }
  // Fase 16: la propuesta del taller vence pronto y el cliente todavía no elige
  | { tipo: "vence"; clave: string; s: any; sellerId: string; propuestaId: string; vence: Date }
  // Fase 18: al cliente, sus propuestas que vencen pronto y todavía no elige
  | { tipo: "vence_cliente"; clave: string; s: any; vence: Date; propuestas: { taller: string; precio: number; vence: Date }[] }

const CAMPOS_SOL = ["id", "folio", "token", "contacto", "cliente_id", "estado", "etapa", "propuesta_elegida", "trabajo"]
const campos = async (knex: any) => {
  const cols = await knex(T_SOLICITUD).columnInfo()
  return CAMPOS_SOL.filter((c) => c in cols)
}

/** Lo que toca recordar hoy (sin mandar nada todavía). */
export async function pendientes(knex: any, ahora = new Date()): Promise<Pendiente[]> {
  const t = ahora.getTime()
  const out: Pendiente[] = []
  const sel = await campos(knex)
  const cols = await knex(T_SOLICITUD).columnInfo()

  // 1. Propuestas sin elegir, ya cerrada la solicitud (hasta 10 días después)
  if ("aviso_cierre" in cols) {
    const sinElegir = (await knex(T_SOLICITUD)
      .where({ estado: "abierta" })
      .whereNull("propuesta_elegida")
      .whereNotNull("aviso_cierre")
      .where("aviso_cierre", ">=", new Date(t - 10 * DIA))
      .where("aviso_cierre", "<=", new Date(t - 2 * DIA))
      .limit(200)
      .select([...sel, "aviso_cierre"])) as any[]
    if (sinElegir.length) {
      const props = (await knex(T_PROPUESTA)
        .whereIn("solicitud_id", sinElegir.map((s) => s.id))
        .whereNot({ estado: "descartada" })
        .select("solicitud_id", "precio", "dias", "moneda", "vigencia_dias", "updated_at", "created_at")) as any[]
      const por = resumenElegir(props, t)
      for (const s of sinElegir) {
        const r = por[s.id]
        if (!r || !Number(r.n)) continue
        const n = paso(t - new Date(s.aviso_cierre).getTime(), [2 * DIA, 5 * DIA])
        if (n) out.push({ tipo: "elegir", clave: `elegir:${s.id}:${n}`, n, s, propuestas: Number(r.n), mejorPrecio: r.precio != null ? Number(r.precio) : null, menosDias: r.dias != null ? Number(r.dias) : null })
      }
    }
  }

  // 2. Eligió y no ha pagado (hasta 21 días)
  if ("etapa_desde" in cols) {
    const sinPagar = (await knex(T_SOLICITUD)
      .where({ estado: "elegida" })
      .where((q: any) => q.whereNull("pago_estado").orWhereNot({ pago_estado: "pagado" }))
      .where("etapa_desde", ">=", new Date(t - 21 * DIA))
      .where("etapa_desde", "<=", new Date(t - DIA))
      .limit(200)
      .select([...sel, "etapa_desde"])) as any[]
    for (const s of sinPagar) {
      const n = paso(t - new Date(s.etapa_desde).getTime(), PASOS_PAGO)
      if (n) out.push({ tipo: "pagar", clave: `pagar:${s.id}:${n}`, n, s })
    }
  }

  // 3. Contraofertas sin responder (hasta 7 días)
  if (await knex.schema.hasTable(T_CONTRA)) {
    const contras = (await knex(`${T_CONTRA} as c`)
      .join(`${T_PROPUESTA} as p`, "p.id", "c.propuesta_id")
      .join(`${T_SOLICITUD} as s`, "s.id", "c.solicitud_id")
      .where("c.estado", "pendiente")
      .where("s.estado", "abierta")
      .where("c.created_at", ">=", new Date(t - 7 * DIA))
      .where("c.created_at", "<=", new Date(t - 24 * HORA))
      .limit(200)
      .select("c.id", "c.precio", "c.dias", "c.created_at", "p.seller_id", ...sel.map((k) => `s.${k} as s_${k}`))) as any[]
    for (const c of contras) {
      const n = paso(t - new Date(c.created_at).getTime(), [24 * HORA, 72 * HORA])
      const s = Object.fromEntries(sel.map((k) => [k, c[`s_${k}`]]))
      if (n) out.push({ tipo: "contraoferta", clave: `contra:${c.id}:${n}`, n, s, c, sellerId: c.seller_id })
    }
  }

  // 4. Hitos atrasados de pedidos en producción
  if (await knex.schema.hasTable(T_HITO)) {
    const hoy = new Date(t).toISOString().slice(0, 10)
    const filas = (await knex(`${T_HITO} as h`)
      .join(`${T_SOLICITUD} as s`, "s.id", "h.solicitud_id")
      .join(`${T_PROPUESTA} as p`, "p.id", "s.propuesta_elegida")
      .whereNull("h.fecha_real")
      .whereNotNull("h.fecha_plan")
      .where("h.fecha_plan", "<", hoy)
      .where("s.etapa", "en_produccion")
      .orderBy("h.orden")
      .limit(500)
      .select("h.id as hito_id", "h.clave as hito_clave", "h.nombre as hito_nombre", "h.fecha_plan", "p.seller_id", ...sel.map((k) => `s.${k} as s_${k}`))) as any[]
    // "Archivo aprobado" no es atraso del taller mientras su plano espera al cliente
    const esperan = new Set<string>(
      (await knex.schema.hasTable(T_PLANO))
        ? ((await knex(T_PLANO).where({ estado: "pendiente" }).select("solicitud_id")) as any[]).map((x) => x.solicitud_id)
        : []
    )
    const grupos = new Map<string, Extract<Pendiente, { tipo: "hitos" }>>()
    for (const f of filas) {
      if (f.hito_clave === HITO_PLANO && esperan.has(f.s_id)) continue
      const plan = new Date(f.fecha_plan).toISOString().slice(0, 10)
      const dias = Math.floor((t - new Date(`${plan}T23:59:59Z`).getTime()) / DIA) + 1
      if (dias < 1) continue
      const clave = `hito:${f.hito_id}:${plan}:${Math.floor((dias - 1) / 3)}`
      const sid = f.s_id
      if (!grupos.has(sid)) grupos.set(sid, { tipo: "hitos", claves: [], s: Object.fromEntries(sel.map((k) => [k, f[`s_${k}`]])), sellerId: f.seller_id, hitos: [] })
      const g = grupos.get(sid)!
      g.claves.push(clave)
      g.hitos.push({ nombre: f.hito_nombre, fecha_plan: plan, dias })
    }
    out.push(...grupos.values())
  }

  // 5. Fase 16: propuestas que vencen en las próximas 48 horas sin que el cliente
  // elija. Vencida, el cliente ya no la puede elegir hasta que el taller la
  // confirme (elegir/route.ts), y muchas veces el cliente se va antes. Se le
  // avisa al taller una vez por cada fecha de vencimiento: si la confirma, la
  // vigencia vuelve a empezar y el siguiente aviso sale con la fecha nueva.
  const porVencer = (await knex(`${T_PROPUESTA} as p`)
    .join(`${T_SOLICITUD} as s`, "s.id", "p.solicitud_id")
    .where("p.estado", "enviada")
    .where("s.estado", "abierta")
    .whereNull("s.propuesta_elegida")
    .where("p.updated_at", ">=", new Date(t - 366 * DIA))
    .leftJoin("seller as v", "v.id", "p.seller_id")
    .limit(1000)
    .select("p.id as p_id", "p.seller_id", "p.vigencia_dias", "p.updated_at", "p.created_at", "p.precio", "p.moneda", "v.name as taller", ...sel.map((k) => `s.${k} as s_${k}`))) as any[]
  out.push(...avisosPorVencer(porVencer, sel, t))
  return out
}

/**
 * Por solicitud: cuántas propuestas tiene el cliente y, de las que hoy puede
 * elegir (vigentes y en pesos), el menor precio y la entrega más rápida.
 * Fase 17: antes el "desde $X" del recordatorio podía ser el de una vencida. Pura.
 */
export function resumenElegir(props: any[], ahoraMs = Date.now()) {
  const por: Record<string, { n: number; precio: number | null; dias: number | null }> = {}
  for (const p of props) {
    const r = (por[p.solicitud_id] ||= { n: 0, precio: null, dias: null })
    r.n++
    const vence = venceEn(p)
    const sirve = (!p.moneda || String(p.moneda).toUpperCase() === "MXN") && !(vence && vence.getTime() < ahoraMs)
    if (!sirve) continue
    const precio = Number(p.precio), dias = Number(p.dias)
    if (Number.isFinite(precio) && (r.precio == null || precio < r.precio)) r.precio = precio
    if (Number.isFinite(dias) && (r.dias == null || dias < r.dias)) r.dias = dias
  }
  return por
}

/**
 * Fase 16 y 18: de las propuestas sin elegir, las que vencen en las próximas
 * 48 horas. Un aviso al taller por propuesta, y uno al cliente por solicitud
 * con sus propuestas en pesos que vencen (la primera en vencer manda). Pura.
 */
export function avisosPorVencer(filas: any[], sel: string[], t: number): Pendiente[] {
  const out: Pendiente[] = []
  const alCliente = new Map<string, Extract<Pendiente, { tipo: "vence_cliente" }>>()
  for (const f of filas) {
    const vence = venceEn({ vigencia_dias: f.vigencia_dias, updated_at: f.updated_at, created_at: f.created_at })
    if (!vence || !porVencerPronto(vence, t)) continue
    const s = Object.fromEntries(sel.map((k) => [k, f[`s_${k}`]]))
    out.push({ tipo: "vence", clave: `vence:${f.p_id}:${vence.toISOString().slice(0, 10)}`, s, sellerId: f.seller_id, propuestaId: f.p_id, vence })
    // Al cliente sólo le sirve una propuesta que hoy puede elegir: en pesos
    if (f.moneda && String(f.moneda).toUpperCase() !== "MXN") continue
    const g = alCliente.get(s.id) || { tipo: "vence_cliente" as const, clave: "", s, vence, propuestas: [] }
    g.propuestas.push({ taller: String(f.taller || "Un taller"), precio: Number(f.precio), vence })
    if (vence < g.vence) g.vence = vence
    alCliente.set(s.id, g)
  }
  // Un aviso por solicitud y por día de la primera que vence
  for (const g of alCliente.values()) {
    g.propuestas.sort((a, b) => a.vence.getTime() - b.vence.getTime())
    g.clave = `vence-cliente:${g.s.id}:${g.vence.toISOString().slice(0, 10)}`
    out.push(g)
  }
  return out
}

/** Fase 16: ¿vence dentro de las próximas 48 horas (y todavía no)? Pura. */
export const porVencerPronto = (vence: Date, ahoraMs = Date.now()) => {
  const falta = vence.getTime() - ahoraMs
  return falta > 0 && falta <= 48 * HORA
}

export const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`
export const pesos = (n: number) => `$${Math.round(n).toLocaleString("es-MX")}`
export { folioTexto }
