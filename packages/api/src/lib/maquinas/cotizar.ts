// "Cotizar con este vendedor" en el catálogo de maquinaria: el cliente deja sus datos y
// su pregunta; se guarda, le llega un correo al vendedor (para que responda directo, con
// "responder a" el correo del cliente), una confirmación al cliente y un aviso a n8n
// (Telegram del dueño). La compra en línea va por el carrito normal; esto es para quien
// quiere precio final, envío, instalación o financiamiento antes de pagar.
import { randomBytes } from "crypto"

import { sendEmail } from "../resend"
import { STORE_URL, boton, esc, fila, marco } from "../licitacion"
import { registrarCaso } from "../bandeja"
import { cargarMaquinas } from "./datos"

export const T_LEAD_MAQUINA = "hetna_maquina_lead"
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export class ErrorCotizar extends Error {
  constructor(public status: number, mensaje: string) { super(mensaje) }
}

let listo = false
export async function asegurarLeadsMaquina(knex: any) {
  if (listo) return
  if (!(await knex.schema.hasTable(T_LEAD_MAQUINA))) {
    await knex.schema.createTable(T_LEAD_MAQUINA, (t: any) => {
      t.text("id").primary()
      t.text("product_id").notNullable().index()
      t.text("offer_id").notNullable()
      t.text("seller_id").notNullable().index()
      t.text("nombre").notNullable()
      t.text("email").notNullable().index()
      t.text("telefono").nullable()
      t.text("ciudad").nullable()
      t.text("mensaje").nullable()
      t.text("customer_id").nullable()
      t.text("ip").nullable()
      t.timestamp("created_at", { useTz: true }).notNullable().defaultTo(knex.fn.now())
    })
  }
  listo = true
}

type Entrada = { offer_id?: string; nombre?: string; email?: string; telefono?: string; ciudad?: string; mensaje?: string }

export async function cotizarMaquina(scope: any, knex: any, logger: any, b: Entrada, extra: { ip: string; customerId?: string | null }) {
  await asegurarLeadsMaquina(knex)
  const nombre = String(b.nombre || "").trim().slice(0, 120)
  const email = String(b.email || "").trim().toLowerCase().slice(0, 200)
  const telefono = String(b.telefono || "").replace(/[^\d+ ]/g, "").trim().slice(0, 25)
  const ciudad = String(b.ciudad || "").trim().slice(0, 80)
  const mensaje = String(b.mensaje || "").trim().slice(0, 1500)
  if (nombre.length < 2) throw new ErrorCotizar(400, "Escribe tu nombre.")
  if (!CORREO.test(email)) throw new ErrorCotizar(400, "Escribe un correo válido.")

  // Freno contra abuso: 10 por correo y 20 por IP al día
  const desde = new Date(Date.now() - 86_400_000)
  const [porCorreo, porIp] = await Promise.all([
    knex(T_LEAD_MAQUINA).where({ email }).where("created_at", ">", desde).count("* as n").first(),
    knex(T_LEAD_MAQUINA).where({ ip: extra.ip }).where("created_at", ">", desde).count("* as n").first(),
  ])
  if (Number(porCorreo?.n || 0) >= 10 || Number(porIp?.n || 0) >= 20) throw new ErrorCotizar(429, "Ya mandaste muchas solicitudes hoy. Intenta mañana.")

  const maquinas = await cargarMaquinas(scope)
  const m = maquinas.find((x) => x.ofertas.some((o) => o.id === b.offer_id))
  const oferta = m?.ofertas.find((o) => o.id === b.offer_id)
  if (!m || !oferta) throw new ErrorCotizar(404, "Esa oferta ya no está disponible.")

  const id = `mql_${Date.now().toString(36)}${randomBytes(3).toString("hex")}`
  await knex(T_LEAD_MAQUINA).insert({
    id, product_id: m.id, offer_id: oferta.id, seller_id: oferta.vendedor.id,
    nombre, email, telefono: telefono || null, ciudad: ciudad || null, mensaje: mensaje || null,
    customer_id: extra.customerId || null, ip: extra.ip,
  })

  const liga = `${STORE_URL}/mx/maquinas/${m.categoria}/${m.handle}`
  const precio = oferta.precio != null ? `$${oferta.precio.toLocaleString("es-MX")} MXN` : "Por cotizar"

  // Correo al vendedor (responde directo al cliente)
  const query = scope.resolve("query")
  const { data: sellers } = await query.graph({ entity: "seller", fields: ["id", "name", "email"], filters: { id: oferta.vendedor.id } as any }).catch(() => ({ data: [] }))
  const correoVendedor = String((sellers as any[])[0]?.email || "")
  if (CORREO.test(correoVendedor)) {
    await sendEmail({
      to: correoVendedor,
      subject: `Cotización: ${m.titulo} — ${nombre}`,
      responderA: email,
      html: marco(`Te piden cotización de ${m.titulo}`, `
        <p>Un cliente de HETNA quiere cotizar esta máquina contigo. Responde este correo y le llega directo.</p>
        <table style="width:100%;border-collapse:collapse">
          ${fila("Máquina", m.titulo)}
          ${fila("Tu precio publicado", precio)}
          ${fila("Nombre", nombre)}
          ${fila("Correo", email)}
          ${telefono ? fila("Teléfono", telefono) : ""}
          ${ciudad ? fila("Ciudad", ciudad) : ""}
        </table>
        ${mensaje ? `<p style="margin-top:12px;white-space:pre-wrap"><b>Mensaje:</b><br>${esc(mensaje)}</p>` : ""}
        ${boton("Ver la ficha en HETNA", liga)}
        <p style="color:#6B675C;font-size:12px">Si cierras la venta en línea dentro de HETNA, el cliente paga protegido y tú recibes tu pago con la comisión de tu plan.</p>`),
    }).catch((e) => logger.warn(`[maquinas] correo al vendedor falló: ${(e as Error).message}`))
  } else {
    logger.warn(`[maquinas] el vendedor ${oferta.vendedor.id} no tiene correo; cotización ${id} quedó en la bandeja de casos`)
    await registrarCaso(knex, {
      origen: "maquina",
      clave: `maquina:${id}`,
      titulo: `Cotización de ${m.titulo}: el vendedor no tiene correo`,
      detalle: `Avísale tú a ${oferta.vendedor.nombre}. Precio publicado: ${precio}.${ciudad ? ` Ciudad: ${ciudad}.` : ""}${mensaje ? `\nMensaje: ${mensaje}` : ""}`,
      contacto_nombre: nombre,
      contacto_email: email,
      contacto_tel: telefono,
      url: liga,
    }).catch((e) => logger.warn(`[bandeja] ${(e as Error).message}`))
  }

  // Confirmación al cliente
  await sendEmail({
    to: email,
    subject: `Recibimos tu solicitud: ${m.titulo}`,
    html: marco("Tu solicitud ya está con el vendedor", `
      <p>Hola ${esc(nombre)}, le mandamos tu solicitud a <b>${esc(oferta.vendedor.nombre)}</b> para la <b>${esc(m.titulo)}</b>. Te va a responder a este correo${telefono ? " o a tu teléfono" : ""}.</p>
      ${boton("Ver la máquina y otras ofertas", liga)}
      <p style="color:#6B675C;font-size:12px">Si compras en línea dentro de HETNA, tu pago queda protegido hasta que recibas tu pedido.</p>`),
  }).catch(() => {})

  // n8n → Telegram del dueño
  const url = process.env.N8N_LEAD_MAQUINA_URL || "https://n8n.hetnacnc.com/webhook/hetna-lead-maquina"
  const token = process.env.N8N_LEAD_MAQUINA_TOKEN || process.env.N8N_REDES_TOKEN || ""
  try {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { "x-hetna-token": token } : {}) },
      body: JSON.stringify({
        tipo: "lead_maquina", id, maquina: m.titulo, categoria: m.categoria, liga, precio,
        vendedor: oferta.vendedor.nombre, vendedor_con_correo: CORREO.test(correoVendedor),
        cliente: { nombre, ciudad: ciudad || null, tiene_telefono: Boolean(telefono) },
      }),
      signal: AbortSignal.timeout(8000),
    })
  } catch (e) {
    logger.warn(`[maquinas] aviso a n8n falló: ${(e as Error).message}`)
  }
  return { ok: true, vendedor: oferta.vendedor.nombre }
}
