// Constancia por correo al taller que acepta el contrato, y descarga de los PDF.
import { VENDOR_URL, esc } from "../licitacion"
import { sendEmail } from "../resend"
import { textoPlano } from "./texto"
import { textoGuardado, folioContrato, type Aceptacion } from "./aceptaciones"
import { fechaHora, pdfContrato } from "./pdf"

/** A las compras se les pone su número de pedido (al aceptar todavía era un carrito). */
export async function conPedido<A extends Aceptacion>(knex: any, filas: A[]): Promise<A[]> {
  const carritos = filas.filter((a) => a.origen === "compra" && a.referencia).map((a) => a.referencia)
  if (!carritos.length) return filas
  try {
    const pedidos: { cart_id: string; display_id: number }[] = await knex("order_cart as oc")
      .join("order as o", "o.id", "oc.order_id")
      .whereIn("oc.cart_id", carritos)
      .whereNull("oc.deleted_at")
      .select("oc.cart_id", "o.display_id")
      .orderBy("o.display_id")
    return filas.map((a) => {
      const n = pedidos.filter((p) => p.cart_id === a.referencia).map((p) => `#${p.display_id}`)
      return a.origen === "compra" && n.length ? { ...a, referencia: `Pedido ${n.join(", ")} (${a.referencia})` } : a
    })
  } catch {
    return filas // sin número de pedido, el carrito basta para ubicarlo
  }
}

export async function pdfDeAceptacion(knex: any, a0: Aceptacion): Promise<Uint8Array | null> {
  const texto = await textoGuardado(knex, a0.sha256)
  const [a] = await conPedido(knex, [a0])
  return texto ? pdfContrato({ tipo: a.tipo, version: a.version, texto, aceptacion: a }) : null
}

export async function mandarConstanciaTaller(knex: any, a: Aceptacion): Promise<void> {
  try {
    if (!a.correo) return
    const pdf = await pdfDeAceptacion(knex, a)
    if (!pdf) return
    const folio = folioContrato(a)
    const r = await sendEmail({
      to: a.correo,
      subject: `Tu contrato con HETNA CNC, folio ${folio}`,
      html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#1B1B18">
<h1 style="font-size:20px">Aceptaste el contrato para talleres</h1>
<p>Te mandamos tu constancia en PDF, con el texto completo.</p>
<p><strong>Folio:</strong> ${esc(folio)}<br><strong>Versión:</strong> ${esc(a.version)}<br><strong>Fecha:</strong> ${esc(fechaHora(a.aceptado))}${a.representado ? `<br><strong>Taller:</strong> ${esc(a.representado)}` : ""}</p>
<p>También la descargas en tu panel, en <a href="${VENDOR_URL}/requisitos">Activa tu cuenta</a>. Si no fuiste tú, responde a este correo.</p></div>`,
      adjuntos: [{ nombre: `contrato-hetna-${folio}.pdf`, contenido: pdf }],
    })
    if (!r.sent) console.warn(`[contratos] constancia ${folio}: ${r.reason}`)
  } catch (e) {
    console.warn(`[contratos] no se mandó la constancia: ${(e as Error).message}`)
  }
}

type Respuesta = { setHeader: (k: string, v: string) => unknown; status: (n: number) => { json: (x: unknown) => unknown }; send: (x: unknown) => unknown }

/** Manda el PDF de una aceptación o, con formato txt, el texto exacto de la huella (para cotejarla con sha256sum). */
export async function responderAceptacion(knex: any, res: Respuesta, a: Aceptacion | undefined, formato?: unknown) {
  if (!a) return res.status(404).json({ message: "No encontramos ese contrato." })
  const nombre = `contrato-hetna-${folioContrato(a)}`
  res.setHeader("Cache-Control", "private, no-store")
  if (formato === "txt") {
    const texto = await textoGuardado(knex, a.sha256)
    if (!texto) return res.status(404).json({ message: "No encontramos el texto de ese contrato." })
    return responderTexto(res, nombre, textoPlano(texto, a.version))
  }
  const pdf = await pdfDeAceptacion(knex, a)
  if (!pdf) return res.status(404).json({ message: "No encontramos el texto de ese contrato." })
  return responderPdf(res, nombre, pdf)
}

export function responderTexto(res: Respuesta, nombre: string, texto: string) {
  res.setHeader("Content-Type", "text/plain; charset=utf-8")
  res.setHeader("Content-Disposition", `attachment; filename="${nombre}.txt"`)
  return res.send(Buffer.from(texto, "utf8"))
}

export function responderPdf(res: Respuesta, nombre: string, pdf: Uint8Array) {
  res.setHeader("Content-Type", "application/pdf")
  res.setHeader("Content-Disposition", `attachment; filename="${nombre}.pdf"`)
  return res.send(Buffer.from(pdf))
}
