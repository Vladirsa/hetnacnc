// Bandeja única de casos: todo lo que necesita que HETNA conteste o resuelva,
// con folio, estado y fecha límite, para que nada se pierda en Telegram.
//
// De dónde entran:
//   - Solos, cada 2 horas (jobs/centro-control-avisos.ts → sincronizarBandeja):
//     reclamos, devoluciones, pedidos sin enviar, archivos sin entregar, reseñas
//     malas, reclamos de compra que ya le tocan a HETNA y solicitudes de clientes
//     que nadie ha cotizado.
//   - De n8n (POST /hooks/bandeja): correos y WhatsApp que el agente no contestó.
//   - Del Agente de WhatsApp (lib/whatsapp-bot.ts) cuando te pasa a un cliente.
//   - Ventas que se quedaron a medias (lib/ventas-casos.ts), también cada 2 horas.
//   - Del catálogo de maquinaria: cotizaciones a un vendedor sin correo.
//   - A mano, desde el dashboard › Casos.
//
// No confundir con lib/casos-reales.ts (trabajos terminados que se publican).
import { randomUUID } from "crypto"

import { STORE_URL, T_PROPUESTA, T_SOLICITUD, folioTexto } from "./licitacion"
import { T_RECLAMO } from "./saldos-talleres"

export const T_BANDEJA = "hetna_bandeja"
export const URL_BANDEJA = `${STORE_URL}/dashboard/casos`

const HORA = 3_600_000
const DIA = 24 * HORA

/** Horas para atender cada tipo. Son metas internas: no se le prometen a nadie. */
export const ORIGENES = {
  correo: { nombre: "Correo", horas: 24 },
  whatsapp: { nombre: "WhatsApp", horas: 12 },
  solicitud: { nombre: "Solicitud sin cotizar", horas: 24 },
  maquina: { nombre: "Cotización de máquina", horas: 24 },
  reclamo: { nombre: "Reclamo", horas: 24 },
  devolucion: { nombre: "Devolución", horas: 48 },
  pedido: { nombre: "Pedido atrasado", horas: 24 },
  resena: { nombre: "Reseña mala", horas: 48 },
  venta: { nombre: "Venta por cerrar", horas: 24 },
  otro: { nombre: "Otro", horas: 48 },
} as const
export type Origen = keyof typeof ORIGENES
export const esOrigen = (o: unknown): o is Origen => typeof o === "string" && Object.prototype.hasOwnProperty.call(ORIGENES, o)

export const ESTADOS = {
  nuevo: "Nuevo",
  en_proceso: "En proceso",
  espera: "Esperando respuesta",
  resuelto: "Resuelto",
} as const

/** Avisos del Centro de control que se vuelven caso (los demás sólo informan). */
const TIPOS_AVISO: Record<string, Origen> = {
  reclamo: "reclamo",
  devolucion: "devolucion",
  pedido_sin_enviar: "pedido",
  entrega_digital: "pedido",
  resena_mala: "resena",
}
/** Éstos se cierran solos cuando el aviso desaparece (se envió, se entregó, se canceló). */
const PREFIJOS_AUTO = ["pedido_sin_enviar:", "entrega_digital:"]

export type DatosCaso = {
  origen: Origen
  clave: string
  titulo: string
  detalle?: string | null
  contacto_nombre?: string | null
  contacto_email?: string | null
  contacto_tel?: string | null
  url?: string | null
  borrador?: string | null
  vence_en?: Date | null
}

export const folioCaso = (n: number | string) => `CASO-${String(n).padStart(5, "0")}`

const texto = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n) || null
const evento = (que: string) => ({ cuando: new Date().toISOString(), que })
const ligaSegura = (u: unknown) => (/^https:\/\//i.test(String(u || "")) ? texto(u, 500) : null)

let lista = false
export async function asegurarBandeja(knex: any) {
  if (lista) return
  await knex.raw(`
    create table if not exists ${T_BANDEJA} (
      id text primary key,
      folio serial,
      clave text not null,
      origen text not null,
      titulo text not null,
      detalle text,
      contacto_nombre text,
      contacto_email text,
      contacto_tel text,
      url text,
      borrador text,
      estado text not null default 'nuevo',
      veces integer not null default 1,
      historial jsonb not null default '[]',
      vence_en timestamptz not null,
      vencido_avisado timestamptz,
      resuelto_en timestamptz,
      resuelto_solo boolean not null default false,
      creado timestamptz not null default now(),
      actualizado timestamptz not null default now()
    )`)
  // Un solo caso abierto por asunto; uno resuelto no estorba para abrir otro
  await knex.raw(`create unique index if not exists ${T_BANDEJA}_abierto on ${T_BANDEJA} (clave) where estado <> 'resuelto'`)
  await knex.raw(`create index if not exists ${T_BANDEJA}_clave on ${T_BANDEJA} (clave)`)
  lista = true
}

/**
 * Abre un caso, o suma el mensaje al que ya está abierto con la misma clave.
 * `sistema`: lo detectó la plataforma en una revisión. Entonces no cuenta como
 * mensaje nuevo, y si tú ya lo resolviste no se vuelve a abrir.
 */
export async function registrarCaso(knex: any, d: DatosCaso, o: { sistema?: boolean } = {}) {
  await asegurarBandeja(knex)
  const clave = String(d.clave).slice(0, 200)
  const abierto = await knex(T_BANDEJA).where({ clave }).whereNot({ estado: "resuelto" }).first()
  if (abierto) return o.sistema ? { caso: abierto, nuevo: false } : { caso: await sumarMensaje(knex, abierto, d), nuevo: false }

  if (o.sistema) {
    const previo = await knex(T_BANDEJA).where({ clave }).orderBy("creado", "desc").first()
    if (previo && !previo.resuelto_solo) return { caso: previo, nuevo: false }
  }
  const [caso] = await knex(T_BANDEJA)
    .insert({
      id: `cas_${randomUUID().replace(/-/g, "").slice(0, 20)}`,
      clave,
      origen: d.origen,
      titulo: texto(d.titulo, 200) || ORIGENES[d.origen].nombre,
      detalle: texto(d.detalle, 4000),
      contacto_nombre: texto(d.contacto_nombre, 120),
      contacto_email: texto(d.contacto_email, 200),
      contacto_tel: texto(d.contacto_tel, 30),
      url: ligaSegura(d.url),
      borrador: texto(d.borrador, 6000),
      vence_en: d.vence_en || new Date(Date.now() + ORIGENES[d.origen].horas * HORA),
      historial: JSON.stringify([evento("Se abrió el caso")]),
    })
    .onConflict(knex.raw("(clave) where estado <> 'resuelto'"))
    .ignore()
    .returning("*")
  if (caso) return { caso, nuevo: true }
  // Otro mensaje lo abrió en el mismo instante: se suma a ése
  const otro = await knex(T_BANDEJA).where({ clave }).whereNot({ estado: "resuelto" }).first()
  return { caso: o.sistema || !otro ? otro : await sumarMensaje(knex, otro, d), nuevo: false }
}

async function sumarMensaje(knex: any, caso: any, d: DatosCaso) {
  const esperaba = caso.estado === "espera"
  const [r] = await knex(T_BANDEJA)
    .where({ id: caso.id })
    .update({
      // Lo más nuevo arriba, sin perder lo anterior
      detalle: [texto(d.detalle, 4000), caso.detalle].filter(Boolean).join("\n\n— Antes —\n").slice(0, 8000) || null,
      borrador: texto(d.borrador, 6000) || caso.borrador,
      veces: knex.raw("veces + 1"),
      historial: conEvento(knex, "Volvió a escribir"),
      actualizado: new Date(),
      // Contestó lo que esperabas: te toca otra vez
      ...(esperaba ? { estado: "nuevo", vence_en: new Date(Date.now() + ORIGENES[d.origen].horas * HORA), vencido_avisado: null } : {}),
    })
    .returning("*")
  return r
}

const conEvento = (knex: any, que: string) => knex.raw("historial || ?::jsonb", [JSON.stringify([evento(que)])])

export class ErrorBandeja extends Error {
  constructor(public status: number, m: string) {
    super(m)
  }
}

/** Lo que se puede hacer con un caso desde el dashboard. */
export async function moverCaso(knex: any, id: string, b: { accion?: unknown; dias?: unknown; nota?: unknown }) {
  await asegurarBandeja(knex)
  const caso = await knex(T_BANDEJA).where({ id }).first()
  if (!caso) throw new ErrorBandeja(404, "Ese caso no existe.")
  const nota = texto(b.nota, 1000)
  const dias = Math.min(60, Math.max(1, Math.round(Number(b.dias)) || 1))
  const cerrado = caso.estado === "resuelto"
  const en = (d: number) => new Date(Date.now() + d * DIA)
  let cambio: Record<string, unknown>
  let que: string
  if (b.accion === "nota") {
    if (!nota) throw new ErrorBandeja(400, "Escribe la nota.")
    cambio = {}
    que = nota
  } else if (b.accion === "reabrir") {
    if (!cerrado) throw new ErrorBandeja(400, "Ese caso ya está abierto.")
    cambio = { estado: "nuevo", resuelto_en: null, resuelto_solo: false, vence_en: en(1), vencido_avisado: null }
    que = "Se reabrió"
  } else if (cerrado) {
    throw new ErrorBandeja(400, "Ese caso ya está resuelto. Reábrelo primero.")
  } else if (b.accion === "en_proceso") {
    cambio = { estado: "en_proceso" }
    que = "En proceso"
  } else if (b.accion === "espera") {
    cambio = { estado: "espera", vence_en: en(dias), vencido_avisado: null }
    que = `Ya contesté; revisar en ${dias} día(s)`
  } else if (b.accion === "resolver") {
    cambio = { estado: "resuelto", resuelto_en: new Date(), resuelto_solo: false }
    que = "Resuelto"
  } else {
    throw new ErrorBandeja(400, "Acción no válida.")
  }
  if (nota && b.accion !== "nota") que += `: ${nota}`
  try {
    const [r] = await knex(T_BANDEJA).where({ id }).update({ ...cambio, historial: conEvento(knex, que), actualizado: new Date() }).returning("*")
    return r
  } catch (e) {
    if ((e as { code?: string }).code === "23505") throw new ErrorBandeja(409, "Ya hay otro caso abierto de este mismo asunto.")
    throw e
  }
}

/**
 * WhatsApp: los casos avanzan con la plática. Le contestaste desde el celular:
 * pasan a «Esperando respuesta» y te lo recuerda en 2 días. Escribió el cliente
 * mientras esperabas: te toca otra vez.
 */
async function casosDeWhatsapp(knex: any, numero: string, estados: string[]) {
  await asegurarBandeja(knex)
  return knex(T_BANDEJA)
    .whereIn("origen", ["whatsapp", "venta"])
    .whereIn("estado", estados)
    // Del bot de talleres pueden venir como 521… y aquí como 52…
    .whereRaw("right(regexp_replace(coalesce(contacto_tel, ''), '\\D', '', 'g'), 10) = ?", [numero.replace(/\D/g, "").slice(-10)])
}

export async function contestasteWhatsapp(knex: any, numero: string) {
  for (const c of await casosDeWhatsapp(knex, numero, ["nuevo", "en_proceso"])) await moverCaso(knex, c.id, { accion: "espera", dias: 2, nota: "le escribiste desde el celular" })
}

/** «Gracias», «ok», «👍»: el cliente cierra la plática, no espera respuesta. */
export const esDespedida = (t: string) =>
  !/\?/.test(t) &&
  /^(ok(ay|ey)?|va|vale|listo|perfecto|excelente|enterad[oa]|de acuerdo|muy amables?|igualmente|(muchas |mil )?gracias|\s)*$/.test(
    t.toLowerCase().normalize("NFD").replace(/[^a-z0-9\s?]/g, " ").trim()
  )

export async function escribioWhatsapp(knex: any, numero: string, mensaje: string) {
  if (esDespedida(mensaje)) return
  for (const c of await casosDeWhatsapp(knex, numero, ["espera"])) await sumarMensaje(knex, c, { origen: "whatsapp", clave: c.clave, titulo: c.titulo, detalle: mensaje })
}

export const resolverSolos = (knex: any, ids: string[], que: string) =>
  ids.length
    ? knex(T_BANDEJA)
        .whereIn("id", ids)
        .whereNot({ estado: "resuelto" })
        .update({ estado: "resuelto", resuelto_en: new Date(), resuelto_solo: true, historial: conEvento(knex, que), actualizado: new Date() })
    : 0

type Aviso = { tipo: string; titulo: string; detalle?: string; url?: string; clave?: string; caso_clave?: string }

async function deAvisos(knex: any, avisos: Aviso[]) {
  const vigentes = new Set<string>()
  for (const a of avisos) {
    const origen = TIPOS_AVISO[a.tipo]
    const id = a.caso_clave || a.clave
    if (!origen || !id) continue
    const clave = `${a.tipo}:${id}`
    vigentes.add(clave)
    // El título dice cuántas horas lleva; eso ya lo cuenta el caso
    await registrarCaso(knex, { origen, clave, titulo: a.titulo.replace(/ lleva .+ sin enviarse$/, " sin enviarse"), detalle: a.detalle, url: a.url }, { sistema: true })
  }
  const abiertos = await knex(T_BANDEJA).where({ origen: "pedido" }).whereNot({ estado: "resuelto" }).select("id", "clave")
  const listos = abiertos.filter((c: any) => PREFIJOS_AUTO.some((p) => c.clave.startsWith(p)) && !vigentes.has(c.clave))
  await resolverSolos(knex, listos.map((c: any) => c.id), "Se cerró solo: el pedido ya no está atrasado")
}

async function deReclamos(knex: any) {
  if (!(await knex.schema.hasTable(T_RECLAMO))) return
  // Le tocan a HETNA cuando el taller ya respondió o se le pasó el plazo
  const filas = await knex(T_RECLAMO)
    .where({ estado: "respondido" })
    .orWhere((q: any) => q.where({ estado: "abierto" }).where("responder_antes", "<", new Date()))
  for (const r of filas) {
    await registrarCaso(
      knex,
      {
        origen: "reclamo",
        clave: `reclamo_compra:${r.id}`,
        titulo: `Decide el reclamo del pedido #${r.display_id ?? "?"}`,
        detalle: `${r.estado === "respondido" ? "El taller ya respondió." : "El taller no respondió a tiempo."} El cliente dice: ${r.detalle}`,
        url: `${STORE_URL}/dashboard/reclamos`,
      },
      { sistema: true }
    )
  }
  const cerrados = await knex(`${T_BANDEJA} as b`)
    .join(`${T_RECLAMO} as r`, knex.raw("b.clave = 'reclamo_compra:' || r.id"))
    .whereNot("b.estado", "resuelto")
    .where("r.estado", "resuelto")
    .select("b.id")
  await resolverSolos(knex, cerrados.map((c: any) => c.id), "Se cerró solo: ya decidiste el reclamo")
}

async function deSolicitudes(knex: any) {
  if (!(await knex.schema.hasTable(T_SOLICITUD)) || !(await knex.schema.hasTable(T_PROPUESTA))) return
  const conPropuesta = (s: string) => `exists (select 1 from ${T_PROPUESTA} p where p.solicitud_id = ${s}.id)`
  const filas = await knex(`${T_SOLICITUD} as s`)
    .where("s.estado", "abierta")
    .whereBetween("s.created_at", [new Date(Date.now() - 15 * DIA), new Date(Date.now() - 2 * HORA)])
    .whereRaw(`not ${conPropuesta("s")}`)
    .select("s.*")
  for (const s of filas) {
    const t = s.trabajo || {}
    const c = s.contacto || {}
    const cierra = s.cierra_en ? new Date(s.cierra_en) : null
    await registrarCaso(
      knex,
      {
        origen: "solicitud",
        clave: `solicitud:${s.id}`,
        titulo: `${folioTexto(s.folio)} sin propuestas${t.servicio ? `: ${t.servicio}` : ""}`,
        detalle: [
          [t.material, t.cantidad && `${t.cantidad} pza(s)`, t.medidas, t.ciudad].filter(Boolean).join(" · "),
          t.descripcion,
          cierra && `Cierra el ${cierra.toLocaleDateString("es-MX", { timeZone: "America/Mexico_City", day: "numeric", month: "long" })}.`,
          "Cotízala tú o avísale a talleres de su zona.",
        ]
          .filter(Boolean)
          .join("\n"),
        contacto_nombre: c.nombre,
        contacto_email: c.email,
        contacto_tel: c.whatsapp || c.telefono,
        url: `${STORE_URL}/dashboard/solicitudes`,
        vence_en: new Date(new Date(s.created_at).getTime() + ORIGENES.solicitud.horas * HORA),
      },
      { sistema: true }
    )
  }
  const cerradas = await knex(`${T_BANDEJA} as b`)
    .join(`${T_SOLICITUD} as s`, knex.raw("b.clave = 'solicitud:' || s.id"))
    .whereNot("b.estado", "resuelto")
    .whereRaw(`(s.estado <> 'abierta' or ${conPropuesta("s")})`)
    .select("b.id")
  await resolverSolos(knex, cerradas.map((c: any) => c.id), "Se cerró solo: ya tiene propuesta o se cerró la solicitud")
}

/** Revisión de cada 2 horas. Una fuente que falla no detiene a las otras. */
export async function sincronizarBandeja(knex: any, avisos: Aviso[], logger?: { warn: (m: string) => void }) {
  await asegurarBandeja(knex)
  for (const [nombre, f] of [
    ["avisos", () => deAvisos(knex, avisos)],
    ["reclamos", () => deReclamos(knex)],
    ["solicitudes", () => deSolicitudes(knex)],
  ] as const) {
    try {
      await f()
    } catch (e) {
      logger?.warn(`[bandeja] ${nombre}: ${(e as Error).message}`)
    }
  }
}

const haceCuanto = (d: Date | string, ahora = Date.now()) => {
  const h = Math.max(1, Math.round((ahora - new Date(d).getTime()) / HORA))
  return h < 48 ? `${h} h` : `${Math.round(h / 24)} días`
}

export type ResumenBandeja = { abiertos: number; vencidos: number; espera: number; casos: { folio: string; titulo: string; vencido: boolean; hace: string }[]; url: string }

/** Lo que va en el informe de la mañana: primero lo vencido. Lo que espera respuesta no cuenta hasta su fecha. */
export async function resumenBandeja(knex: any): Promise<ResumenBandeja> {
  await asegurarBandeja(knex)
  const filas = await knex(T_BANDEJA).whereNot({ estado: "resuelto" }).orderBy("vence_en", "asc")
  const ahora = Date.now()
  const vencido = (c: any) => new Date(c.vence_en).getTime() < ahora
  const toca = filas.filter((c: any) => c.estado !== "espera" || vencido(c))
  return {
    abiertos: toca.length,
    vencidos: toca.filter(vencido).length,
    espera: filas.length - toca.length,
    casos: toca.slice(0, 10).map((c: any) => ({ folio: folioCaso(c.folio), titulo: c.titulo, vencido: vencido(c), hace: haceCuanto(c.creado, ahora) })),
    url: URL_BANDEJA,
  }
}

/**
 * Casos que se acaban de vencer y todavía no te aviso. `enviar` regresa si salió;
 * si no salió, se intenta en la siguiente revisión.
 */
export async function avisarVencidos(knex: any, enviar: (texto: string) => Promise<boolean>) {
  await asegurarBandeja(knex)
  const filas = await knex(T_BANDEJA).whereNot({ estado: "resuelto" }).whereNull("vencido_avisado").where("vence_en", "<", new Date()).orderBy("vence_en")
  if (!filas.length) return 0
  const texto =
    `⏰ ${filas.length === 1 ? "Se venció 1 caso" : `Se vencieron ${filas.length} casos`} sin atender\n\n` +
    filas
      .slice(0, 8)
      .map((c: any) => `• ${folioCaso(c.folio)} · ${c.titulo}${c.contacto_nombre ? ` (${c.contacto_nombre})` : ""} · hace ${haceCuanto(c.creado)}`)
      .join("\n") +
    (filas.length > 8 ? `\n…y ${filas.length - 8} más.` : "") +
    `\n\nAtiéndelos aquí: ${URL_BANDEJA}`
  if (!(await enviar(texto))) return 0
  await knex(T_BANDEJA).whereIn("id", filas.map((c: any) => c.id)).update({ vencido_avisado: new Date() })
  return filas.length
}

const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

/** Sección para el correo de la mañana. */
export function htmlBandeja(r: ResumenBandeja) {
  if (!r.abiertos) return ""
  return `<h3 style="margin:18px 0 6px">Casos por atender: ${r.abiertos}${r.vencidos ? ` · <span style="color:#B42318">${r.vencidos} vencido(s)</span>` : ""}</h3>
<ul style="margin:0;padding-left:18px;font-size:13px">${r.casos.map((c) => `<li>${c.vencido ? "⏰ " : ""}<b>${c.folio}</b> ${esc(c.titulo)} · hace ${c.hace}</li>`).join("")}</ul>
<p style="margin:6px 0 0"><a href="${r.url}" style="font-size:13px;color:#C2560A">Abrir los casos</a></p>`
}

/** Lista para el dashboard. */
export async function listarCasos(knex: any, ver: "abiertos" | "resueltos") {
  await asegurarBandeja(knex)
  const q = ver === "resueltos" ? knex(T_BANDEJA).where({ estado: "resuelto" }).orderBy("resuelto_en", "desc").limit(100) : knex(T_BANDEJA).whereNot({ estado: "resuelto" }).orderBy("vence_en", "asc").limit(300)
  const ahora = Date.now()
  return (await q).map((c: any) => ({
    ...c,
    folio: folioCaso(c.folio),
    origen_nombre: ORIGENES[c.origen as Origen]?.nombre || c.origen,
    estado_nombre: ESTADOS[c.estado as keyof typeof ESTADOS] || c.estado,
    vencido: c.estado !== "resuelto" && new Date(c.vence_en).getTime() < ahora,
  }))
}
