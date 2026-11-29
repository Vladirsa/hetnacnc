// @ts-nocheck
// El Agente de WhatsApp aprende de sus propias pláticas (pedido de Vlado, 28 nov 2026).
//
// 1. Revisión diaria (job agente-mejora, 7:13 de CDMX): una IA revisora lee las
//    pláticas de ayer, califica cada una (siguiente paso claro, preguntas técnicas,
//    si siguió el guion, si inventó algo, si cerró una acción) y saca hasta 6
//    LECCIONES concretas. Se guardan en hetna_social_config («whatsapp_lecciones»)
//    y el Agente las lee en cada respuesta. Nunca cambian sus reglas: precios,
//    descuentos y datos siguen saliendo sólo de la lista de HETNA.
//    A Telegram: cuántas pláticas, calificación promedio, solicitudes y talleres
//    que salieron, y la peor plática para que la revises tú.
//
// 2. Seguimiento (job cada hora): si el cliente dejó de contestar hace 20 a 23 h
//    (dentro de las 24 h en que WhatsApp deja escribirle) y la plática quedó sin
//    acción, el Agente le manda UN mensaje corto retomando donde se quedó.
//    Una sola vez por plática; nunca a quien escribió BAJA ni a un chat que atiende
//    una persona. AGENTE_SEGUIMIENTO=off lo apaga.
import Anthropic from "@anthropic-ai/sdk"

import { T_SOLICITUD } from "./licitacion"
import { T_CONFIG_S, asegurarSocial, iaSocial } from "./social-hub"
import { mandarPrivado } from "./social-telegram"
import { T_WA, enviarTexto, whatsappListo } from "./whatsapp"
import { IA_MODELO_WHATSAPP, modeloIA } from "./ia-modelo"
import { T_CHAT, T_MSG, asegurar as asegurarChat, botActivo, guardarMsg } from "./whatsapp-bot"

const CLAVE = "whatsapp_lecciones"
const MAX_LECCIONES = 6

/** Las lecciones vigentes, como bloque para el Agente ("" si no hay). */
export async function leccionesAgente(knex: any): Promise<string> {
  try {
    await asegurarSocial(knex)
    const f = await knex(T_CONFIG_S).where({ clave: CLAVE }).first()
    const l = (f?.valor?.lecciones || []) as string[]
    if (!l.length) return ""
    return "\n\nLecciones de pláticas anteriores (aplícalas cuando encajen; nunca cambian las reglas ni los datos de HETNA):\n- " + l.slice(0, MAX_LECCIONES).join("\n- ")
  } catch {
    return ""
  }
}

const ESQUEMA_REVISION = {
  type: "object", additionalProperties: false,
  required: ["platicas", "lecciones"],
  properties: {
    platicas: {
      type: "array",
      items: {
        type: "object", additionalProperties: false,
        required: ["numero", "calificacion", "resultado", "falla"],
        properties: {
          numero: { type: "string" },
          calificacion: { type: "integer" },
          resultado: { type: "string", enum: ["solicitud", "registro", "compra", "a_persona", "interesado", "sin_accion", "no_aplica"] },
          falla: { type: "string" },
        },
      },
    },
    lecciones: { type: "array", items: { type: "string" } },
  },
}

const SISTEMA_REVISION =
  "Eres el supervisor de calidad del asesor comercial por WhatsApp de HETNA CNC (marketplace mexicano de fabricación CNC: clientes que piden piezas o herramienta, talleres, proveedores, tienda y la app Cotizador para talleres).\n" +
  "Revisa cada plática y califícala del 1 al 10 con estos criterios: entendió quién es y qué necesita; hizo preguntas técnicas útiles (una a la vez); propuso una solución con beneficio; cerró con un siguiente paso claro; con talleres siguió el guion (alta de 14 días y primera cotización); no inventó precios, plazos ni datos; tono formal y técnico de usted, versátil y sin repetir fórmulas.\n" +
  "resultado: solicitud (registró una solicitud), registro (taller o cliente se registró o pidió la liga de alta), compra, a_persona (pasó a una persona), interesado (quedó caliente sin cerrar), sin_accion, no_aplica (spam, saludo suelto).\n" +
  "falla: en una línea, lo que debió hacer distinto (vacío si estuvo bien).\n" +
  "lecciones: de 0 a 6 instrucciones concretas, accionables y generales para mejorar las próximas pláticas (por ejemplo «Cuando el cliente manda un plano sin cantidad, pregunta la cantidad antes que el material»). No repitas lo que ya hace bien, no incluyas datos de clientes, no inventes precios, descuentos ni promesas, y no contradigas las reglas del asesor. Si las lecciones vigentes siguen sirviendo, puedes conservarlas.\n"

let ia: Anthropic | null = null

/** Revisión de las pláticas de las últimas `horas`. Guarda lecciones y regresa el resumen. */
export async function revisarPlaticas(knex: any, logger?: any, horas = 24) {
  if (!iaSocial()) return null
  await asegurarChat(knex)
  // Sin los avisos automáticos (propuestas, promociones): se califica lo que platicó el Agente
  const msgs = (await knex(T_MSG).where("created_at", ">=", knex.raw(`now() - interval '${horas} hours'`)).whereNot("rol", "aviso").orderBy("id", "asc").select("numero", "rol", "texto")) as any[]
  const porNumero = new Map<string, any[]>()
  for (const m of msgs) {
    if (!porNumero.has(m.numero)) porNumero.set(m.numero, [])
    porNumero.get(m.numero)!.push(m)
  }
  // Sólo pláticas con algo que revisar (cliente y agente), hasta 40
  const platicas = [...porNumero.entries()].filter(([, l]) => l.some((x) => x.rol === "cliente") && l.some((x) => x.rol === "agente")).slice(0, 40)
  if (!platicas.length) return { platicas: 0 }
  const anteriores = await leccionesAgente(knex)
  const texto = platicas
    .map(([n, l], i) => `### Plática ${i + 1} (id ${n.slice(-4)})\n` + l.slice(-24).map((x) => `${x.rol === "cliente" ? "Cliente" : x.rol === "equipo" ? "Persona de HETNA" : "Asesor"}: ${String(x.texto).slice(0, 500)}`).join("\n"))
    .join("\n\n")
  ia ??= new Anthropic()
  const r = await ia.beta.messages.create({
    ...modeloIA(IA_MODELO_WHATSAPP()),
    max_tokens: 4000,
    output_config: { effort: "medium", format: { type: "json_schema", schema: ESQUEMA_REVISION } },
    system: SISTEMA_REVISION + (anteriores ? `\nLecciones vigentes:${anteriores.split("\n").slice(2).join("\n")}` : ""),
    messages: [{ role: "user", content: `Pláticas de las últimas ${horas} horas (el id son los últimos 4 dígitos del número):\n\n${texto}` }],
  } as any)
  const d = JSON.parse(r.content.filter((b: any) => b.type === "text").map((b: any) => b.text).join(""))
  const lecciones = (d.lecciones || []).map((x: string) => String(x).trim().slice(0, 300)).filter(Boolean).slice(0, MAX_LECCIONES)
  if (lecciones.length) {
    await asegurarSocial(knex)
    await knex.raw(`insert into ?? (clave, valor) values (?, ?::jsonb) on conflict (clave) do update set valor = excluded.valor`, [T_CONFIG_S, CLAVE, JSON.stringify({ lecciones, actualizado: new Date().toISOString() })])
  }
  const cal = (d.platicas || []).map((p: any) => Number(p.calificacion)).filter((x: number) => x >= 1 && x <= 10)
  const promedio = cal.length ? Math.round((cal.reduce((a: number, b: number) => a + b, 0) / cal.length) * 10) / 10 : null
  const cuenta = (res: string) => (d.platicas || []).filter((p: any) => p.resultado === res).length
  const peor = (d.platicas || []).filter((p: any) => p.resultado !== "no_aplica").sort((a: any, b: any) => a.calificacion - b.calificacion)[0]
  // Ventas contadas con la base de datos (lib/agente-ventas), no con la opinión de la revisora
  const { ventasDelAgente, textoVentas } = require("./agente-ventas")
  const ventas = await ventasDelAgente(knex, horas).catch(() => null)
  const resumen = { platicas: platicas.length, promedio, solicitudes: cuenta("solicitud"), registros: cuenta("registro"), compras: cuenta("compra"), a_persona: cuenta("a_persona"), sin_accion: cuenta("sin_accion"), peor, lecciones }
  await mandarPrivado(knex, {
    texto:
      `🤖 Agente de WhatsApp · últimas ${horas} h\n` +
      `${resumen.platicas} pláticas · calificación ${promedio ?? "—"}/10\n` +
      `Según la revisora: solicitudes ${resumen.solicitudes} · registros ${resumen.registros} · compras ${resumen.compras} · a ti ${resumen.a_persona} · sin acción ${resumen.sin_accion}\n` +
      (ventas ? `${textoVentas(ventas)}\n` : "") +
      (peor?.falla ? `\nPara revisar (…${String(peor.numero).slice(-4)}, ${peor.calificacion}/10): ${peor.falla}\n` : "") +
      (lecciones.length ? `\nLo que aprende hoy:\n• ${lecciones.join("\n• ")}` : ""),
  }).catch(() => null)
  logger?.info?.(`[agente-mejora] ${platicas.length} pláticas, promedio ${promedio}, ${lecciones.length} lecciones`)
  return resumen
}

// ---------------------------------------------------------------------
// Seguimiento a quien dejó de contestar
// ---------------------------------------------------------------------

let columnaLista = false
async function asegurarColumna(knex: any) {
  if (columnaLista) return
  if (!(await knex.schema.hasColumn(T_CHAT, "seguimiento_en"))) await knex.schema.alterTable(T_CHAT, (t: any) => t.timestamp("seguimiento_en").nullable())
  columnaLista = true
}

const SISTEMA_SEGUIMIENTO =
  "Eres el asesor comercial de HETNA CNC por WhatsApp. El cliente dejó de contestar hace casi un día. Escribe UN mensaje breve (1 a 3 oraciones), de usted, formal y cordial, que retome exactamente donde se quedó la plática y facilite el siguiente paso con una pregunta concreta. Sin presionar, sin repetir lo que ya se dijo, sin inventar precios, plazos ni promociones, sin ligas nuevas. Si la plática ya terminó bien o no tiene sentido escribir, responde exactamente: NADA"

/** Un seguimiento por plática a quien dejó de contestar (20 a 23 h). */
export async function seguimientoPlaticas(knex: any, logger?: any) {
  if (String(process.env.AGENTE_SEGUIMIENTO || "").toLowerCase() === "off") return 0
  if (!whatsappListo() || !iaSocial() || !(await botActivo(knex))) return 0
  const h = Number(new Date().toLocaleString("en-US", { timeZone: "America/Mexico_City", hour: "numeric", hour12: false })) % 24
  if (h < 9 || h >= 20) return 0
  await asegurarChat(knex)
  await asegurarColumna(knex)
  const chats = (await knex(T_CHAT)
    .whereNull("seguimiento_en")
    .whereBetween("ultima", [knex.raw("now() - interval '23 hours'"), knex.raw("now() - interval '20 hours'")])
    .where((w: any) => w.whereNull("pausa_hasta").orWhere("pausa_hasta", "<", knex.fn.now()))
    .limit(15)
    .select("numero")) as any[]
  let n = 0
  for (const c of chats) {
    try {
      const baja = await knex(T_WA).where({ numero: c.numero }).first("avisos").catch(() => null)
      if (baja && baja.avisos === false) continue
      const historia = (await knex(T_MSG).where({ numero: c.numero }).whereNot("rol", "aviso").orderBy("id", "desc").limit(16)).reverse()
      const ultimo = historia[historia.length - 1]
      // Sólo si lo último lo dijo el asesor (el cliente no contestó) y el cliente escribió en las últimas 24 h
      if (!ultimo || ultimo.rol !== "agente") continue
      const ultimoCliente = [...historia].reverse().find((x: any) => x.rol === "cliente")
      if (!ultimoCliente || Date.now() - new Date(ultimoCliente.created_at).getTime() > 23.5 * 3600_000) continue
      // Ya registró solicitud en este tiempo: no se le insiste
      const reciente = await knex(T_SOLICITUD).whereRaw("contacto->>'whatsapp' in (?, ?)", [c.numero, c.numero.slice(2)]).where("created_at", ">=", knex.raw("now() - interval '2 days'")).first("id").catch(() => null)
      await knex(T_CHAT).where({ numero: c.numero }).update({ seguimiento_en: new Date() })
      if (reciente) continue
      ia ??= new Anthropic()
      const r = await ia.beta.messages.create({
        ...modeloIA(IA_MODELO_WHATSAPP()),
        max_tokens: 300,
        system: SISTEMA_SEGUIMIENTO,
        messages: [{ role: "user", content: historia.map((x: any) => `${x.rol === "cliente" ? "Cliente" : "Asesor"}: ${String(x.texto).slice(0, 400)}`).join("\n") }],
      } as any)
      const texto = r.content.filter((b: any) => b.type === "text").map((b: any) => b.text).join("").trim()
      if (!texto || /^NADA\b/i.test(texto)) continue
      await enviarTexto(c.numero, texto.slice(0, 600))
      await guardarMsg(knex, c.numero, "agente", texto.slice(0, 600))
      n++
    } catch (e) {
      logger?.warn?.(`[agente-seguimiento] ${(e as Error).message}`)
    }
  }
  if (n) logger?.info?.(`[agente-seguimiento] ${n} seguimientos enviados`)
  return n
}
