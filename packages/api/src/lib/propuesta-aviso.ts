// Aviso al cliente de que llegó una propuesta nueva (panel del taller y
// propuesta por WhatsApp usan el mismo).
import { pushACliente } from "./push"
import { sendEmail } from "./resend"
import { boton, fila, folioTexto, ligaElegir, ligaPropuestas, marco } from "./licitacion"
import { ligaPanelSolicitud } from "./seguimiento"

export async function avisarPropuestaNueva(knex: any, logger: any, s: any, p: { id?: string; precio: number; moneda: string; dias: number }) {
  const folio = folioTexto(s.folio)
  // Al cliente: directo a la confirmación de esta propuesta (un clic a pagar)
  const liga = ligaElegir(s.token, p.id)
  await pushACliente(
    knex,
    { customerId: s.cliente_id, email: s.contacto?.email },
    {
      titulo: "Tienes una nueva propuesta",
      cuerpo: `${folio}: $${p.precio.toLocaleString("es-MX")} ${p.moneda}, entrega en ${p.dias} días. Elígela y paga, o compárala con las demás.`,
      url: liga,
      etiqueta: `sol-${s.id}`,
    },
    logger
  )
  // Por WhatsApp a quien ya platica con HETNA por ahí (respeta BAJA)
  const { avisarClienteWhatsapp } = require("./cliente-whatsapp")
  await avisarClienteWhatsapp(
    knex,
    s,
    `Tiene una nueva propuesta para su solicitud *${folio}*: $${p.precio.toLocaleString("es-MX")} ${p.moneda}, entrega en ${p.dias} días.\n\nPara elegirla y pagar: ${liga}\nPara compararla con las demás: ${ligaPropuestas(s.token)}`,
    logger
  )
  // A HETNA: cada propuesta es una venta en camino (Telegram y el celular del dueño).
  // La liga abre el panel, no la página del cliente (que es su llave).
  try {
    const { mandarPrivado } = require("./social-telegram")
    await mandarPrivado(knex, { texto: `💰 Nueva propuesta en ${folio}: $${p.precio.toLocaleString("es-MX")} ${p.moneda}, ${p.dias} días.\n${ligaPanelSolicitud(s.folio)}` }).catch(() => null)
    const { correosDeLaCasa } = require("./cuentas-casa")
    const casa = (await knex("customer").whereNull("deleted_at").whereIn(knex.raw("lower(email)"), correosDeLaCasa()).pluck("id").catch(() => [])) as string[]
    for (const id of casa)
      await pushACliente(
        knex,
        { customerId: id },
        { titulo: `💰 Nueva propuesta en ${folio}`, cuerpo: `$${p.precio.toLocaleString("es-MX")} ${p.moneda}, entrega en ${p.dias} días.`, url: ligaPanelSolicitud(s.folio), etiqueta: `hetna-prop-${s.id}` },
        logger,
        { whatsapp: false }
      )
  } catch (e) {
    logger?.warn?.(`[licitacion] aviso de propuesta a HETNA: ${(e as Error).message}`)
  }
  if (s.contacto?.email) {
    const r = await sendEmail({
      to: s.contacto.email,
      subject: `[${folio}] Recibiste una nueva propuesta`,
      html: marco(
        "Tienes una nueva propuesta",
        `<table style="border-collapse:collapse;font-size:14px">` +
          fila("Folio", folio) +
          fila("Precio", `$${p.precio.toLocaleString("es-MX", { minimumFractionDigits: 2 })} ${p.moneda}`) +
          fila("Entrega", `${p.dias} días`) +
          `</table>` +
          boton("Elegir y pagar esta propuesta", liga) +
          `<p style="margin:12px 0 0;font-size:13px;color:#6B675C">Pueden llegar más propuestas. Si prefieres esperar, ` +
          `<a href="${ligaPropuestas(s.token)}" style="color:#C2560A">compáralas aquí</a> antes de decidir. Nada se cobra hasta que confirmes.</p>`
      ),
    })
    if (!r.sent) logger?.info?.(`[licitacion] aviso de propuesta no enviado: ${r.reason}`)
  }
}
