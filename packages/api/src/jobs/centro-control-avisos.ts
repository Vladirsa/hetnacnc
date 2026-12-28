// @ts-nocheck
// Avisos automáticos del Centro de control (lib/centro-control.ts).
//
//   - Cada mañana (7:40 del centro): el resumen de ayer y todo lo que necesita
//     atención, aunque no haya nada urgente ("todo en orden" también es dato).
//   - Cada 2 horas, de 8 a 22 h: SOLO si apareció algo URGENTE nuevo (pedido
//     sin enviar, reclamo, reseña mala, guía sin saldo). Cada aviso sale una vez:
//     se anota en hetna_control_aviso para no repetirlo.
//
// UN SOLO CORREO AL DÍA: el de la mañana junta el centro de control y el
// resumen de ayer (antes eran dos correos más las alertas sueltas). Lo urgente
// que aparece durante el día llega como notificación al celular de la cuenta
// de la casa (lib/push.ts), no por correo; si no hay celular con avisos
// activados, se espera al informe del día siguiente. Para volver a recibir las
// alertas por correo: CONTROL_URGENTES_CORREO=on.
//
// TELEGRAM: si el chat del dueño ya está vinculado (Panel → Social Hub →
// Telegram, el mismo bot de n8n), cada aviso urgente nuevo llega también ahí,
// a cualquier hora de revisión (saldos por acabarse, servicios por vencer,
// Supabase en bucle…). Para apagarlo: CONTROL_TELEGRAM=off.
//
// A quién: CONTROL_AVISOS_PARA (o RESUMEN_DIARIO_PARA, o la cuenta de la casa).
// Se puede poner más de un correo separado por comas (por ejemplo, el tuyo y el
// de tu esposa). Para apagarlo: CONTROL_AVISOS=off.
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { avisarVencidos, htmlBandeja, resumenBandeja, sincronizarBandeja } from "../lib/bandeja"
import { ADMIN, calcularCentroControl, correoCentroControl } from "../lib/centro-control"
import { claveAviso, claveAvisoAnterior } from "../lib/control-aviso-clave"
import { correosDeLaCasa } from "../lib/cuentas-casa"
import { pushACliente } from "../lib/push"
import { sendEmail } from "../lib/resend"
import { mandarPrivado } from "../lib/social-telegram"
import { calcularResumenDiario } from "../lib/resumen-diario"
import { sincronizarVentas } from "../lib/ventas-casos"

const pesos = (n) => Number(n || 0).toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 })
const fila = (k, v) => `<tr><td style="padding:6px 0;border-bottom:1px solid #eee;color:#555;font-size:13px">${k}</td><td style="padding:6px 0;border-bottom:1px solid #eee;text-align:right;font-weight:700;font-size:14px">${v}</td></tr>`

// Los datos del antiguo "resumen de ayer" (lib/resumen-diario.ts), como una
// sección más del informe de la mañana.
async function seccionResumen(container) {
  try {
    const r = await calcularResumenDiario(container)
    const cambio = r.pedidos - r.pedidos_antier
    const talleres = (r.talleres || []).slice(0, 5)
    return `<h3 style="margin:18px 0 6px">Más datos de ayer</h3>
<table style="width:100%;border-collapse:collapse">
${fila("Pedidos contra antier", `${r.pedidos} (${cambio >= 0 ? "+" : ""}${cambio})`)}
${fila("Pedidos sin pagar", r.pedidos_sin_pagar)}
${fila("Clientes nuevos", r.clientes_nuevos)}
${fila("Carritos abandonados", `${r.carritos_abandonados} · ${pesos(r.valor_abandonado)}`)}
${fila("Reseñas nuevas", r.resenas_nuevas)}
${fila("Totales históricos", `${r.total_pedidos} pedidos · ${r.total_clientes} clientes`)}
</table>
${talleres.length ? `<p style="margin:10px 0 4px;font-size:13px;color:#555">Talleres que vendieron ayer:</p><ul style="margin:0;padding-left:18px;font-size:13px">${talleres.map((t) => `<li>${t.nombre}: ${t.pedidos} pedido(s), ${pesos(t.ingresos)}</li>`).join("")}</ul>` : ""}`
  } catch {
    return ""
  }
}

const T = "hetna_control_aviso"

const destinatarios = () =>
  String(process.env.CONTROL_AVISOS_PARA || process.env.RESUMEN_DIARIO_PARA || correosDeLaCasa()[0] || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)

// Clave estable (sin las cifras que cambian: horas, saldos…), ver lib/control-aviso-clave.ts
const clave = claveAviso

export default async function centroControlAvisos(container) {
  const logger = container.resolve("logger")
  if ((process.env.CONTROL_AVISOS || "").toLowerCase() === "off") return
  // Sin RESEND_API_KEY sólo se salta el correo: el aviso al celular y Telegram siguen
  const conCorreo = !!process.env.RESEND_API_KEY
  const para = destinatarios()
  if (!para.length && (process.env.CONTROL_TELEGRAM || "").toLowerCase() === "off") return

  try {
    const knex = container.resolve(ContainerRegistrationKeys.PG_CONNECTION)
    if (!(await knex.schema.hasTable(T))) {
      await knex.schema.createTable(T, (t) => {
        t.text("clave").primary()
        t.timestamp("enviado", { useTz: true }).notNullable().defaultTo(knex.fn.now())
      })
    }

    // La hora de México decide si es el correo de la mañana o una revisión
    const hora = Number(new Intl.DateTimeFormat("es-MX", { hour: "numeric", hour12: false, timeZone: "America/Mexico_City" }).format(new Date()))
    const manana = hora === 7

    const d = await calcularCentroControl(container, { dias: 1 })
    // Bandeja de casos (lib/bandeja.ts): abre los nuevos y cierra los que ya se arreglaron
    await sincronizarBandeja(knex, d.avisos, logger).catch((e) => logger.warn(`[bandeja] ${e?.message || e}`))
    await sincronizarVentas(knex, logger).catch((e) => logger.warn(`[ventas] ${e?.message || e}`))
    const urgentes = d.avisos.filter((a) => a.nivel === "rojo")
    // También cuenta como enviado lo anotado con la clave anterior (título exacto), para no repetir todo al cambiar de formato
    // La clave anterior sólo vale para los avisos sin clave propia: con ella, todas las
    // reseñas malas compartían una sola clave y una ya avisada tapaba a las nuevas
    const anterior = (a) => (a.clave ? clave(a) : claveAvisoAnterior(a))
    const vigentes = [...new Set([...urgentes.map(clave), ...urgentes.map(anterior)])]
    const ya = new Set((await knex(T).whereIn("clave", vigentes).select("clave")).map((f) => f.clave))
    const nuevos = urgentes.filter((a) => !ya.has(clave(a)) && !ya.has(anterior(a)))

    if (manana && conCorreo && para.length) {
      const { asunto, html } = correoCentroControl(d)
      const casos = await resumenBandeja(knex).then(htmlBandeja).catch(() => "")
      const extra = casos + (await seccionResumen(container))
      const completo = extra ? html.replace(/<p style="margin-top:20px">/, (p) => extra + p) : html
      for (const to of para) await sendEmail({ to, subject: `Informe diario · ${asunto.replace(/^HETNA: /, "")}`, html: completo })
    } else if (nuevos.length && para.length && (!conCorreo || (process.env.CONTROL_URGENTES_CORREO || "").toLowerCase() !== "on")) {
      // Sin correo: aviso al celular del dueño
      const knexPush = container.resolve(ContainerRegistrationKeys.PG_CONNECTION)
      for (const correo of para) {
        await pushACliente(
          knexPush,
          { email: correo },
          {
            titulo: `⚠ ${nuevos[0].titulo}`,
            cuerpo: nuevos.length > 1 ? `y ${nuevos.length - 1} aviso(s) más. Toca para abrir el centro de control.` : nuevos[0].detalle || "Toca para abrir el centro de control.",
            url: `${ADMIN}/control`,
            etiqueta: "control-urgente",
          },
          logger
        )
      }
    } else if (nuevos.length && para.length) {
      const html = `<div style="font-family:Arial,Helvetica,sans-serif;max-width:620px;margin:0 auto;color:#142033">
<h2 style="margin:0 0 10px;color:#B42318">Atiende esto hoy</h2>
${nuevos
  .map(
    (a) => `<p style="margin:0 0 12px"><b>${esc(a.titulo)}</b><br><span style="color:#555;font-size:13px">${esc(a.detalle || "")}</span>${
      a.url ? `<br><a href="${esc(a.url)}" style="color:#C2560A;font-size:13px">Abrir</a>` : ""
    }</p>`
  )
  .join("")}
<p><a href="${ADMIN}/control" style="background:#C2560A;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px;font-weight:700">Abrir el centro de control</a></p></div>`
      for (const to of para) await sendEmail({ to, subject: `⚠ HETNA: ${nuevos[0].titulo}${nuevos.length > 1 ? ` y ${nuevos.length - 1} más` : ""}`, html })
    }

    // Telegram (además del correo o del aviso al celular)
    if (nuevos.length && (process.env.CONTROL_TELEGRAM || "").toLowerCase() !== "off") {
      const texto =
        `⚠ HETNA: ${nuevos.length === 1 ? "1 aviso urgente" : `${nuevos.length} avisos urgentes`}\n\n` +
        nuevos
          .slice(0, 6)
          .map((a) => `• ${a.titulo}${a.detalle ? `\n  ${String(a.detalle).slice(0, 220)}` : ""}${a.url ? `\n  ${a.url}` : ""}`)
          .join("\n\n") +
        (nuevos.length > 6 ? `\n\n…y ${nuevos.length - 6} más.` : "") +
        `\n\nCentro de control: ${ADMIN}/control`
      try {
        const r = await mandarPrivado(knex, { texto })
        if (!r?.ok && r?.error) logger.info(`[centro-control] Telegram: ${r.error}`)
      } catch (e) {
        logger.warn(`[centro-control] Telegram: ${e?.message || e}`)
      }
    }

    // Casos que se vencieron sin atender: un aviso por caso. En la mañana no se
    // manda aparte porque van en el reporte de las 8:12 (n8n «Contador diario»).
    if ((process.env.CONTROL_TELEGRAM || "").toLowerCase() !== "off") {
      await avisarVencidos(knex, async (texto) => manana || !!(await mandarPrivado(knex, { texto }))?.ok).catch((e) =>
        logger.warn(`[bandeja] vencidos: ${e?.message || e}`)
      )
    }

    if (nuevos.length) await knex(T).insert(nuevos.map((a) => ({ clave: clave(a) }))).onConflict("clave").ignore()
    // Lo que ya no está urgente se olvida: si vuelve a pasar (un servicio que se
    // recargó y se acaba otra vez), se avisa de nuevo
    await knex(T).whereNotIn("clave", vigentes.length ? vigentes : [""]).del()
    // Lo de hace más de 30 días se puede volver a avisar si sigue igual
    await knex(T).where("enviado", "<", new Date(Date.now() - 30 * 86_400_000)).del()
    logger.info(`[centro-control] ${manana ? "resumen de la mañana" : "revisión"}: ${urgentes.length} urgentes, ${nuevos.length} nuevos`)
  } catch (e) {
    logger.error(`[centro-control] avisos: ${e?.message || e}`)
  }
}

// Los títulos y detalles traen texto de fuera (nombre de un taller, una reseña):
// se escapan para que no puedan meter HTML ni ligas en el correo del dueño
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c])

export const config = {
  name: "centro-control-avisos",
  // Cada 2 horas de 7:40 a 21:40 del centro (13:40 a 03:40 UTC)
  schedule: "40 13,15,17,19,21,23,1,3 * * *",
}
