// Subida de videos grandes por partes (Estudio › Cortos desde un video). Sólo administradores.
// POST /admin/hetna-fabrica/subida { accion: "iniciar", nombre, bytes } -> { id, recibidos, parte_bytes, max_bytes }
//                                  | { accion: "terminar", id }        -> { url, nombre, bytes }
//                                  | { accion: "cancelar", id }
// GET  /admin/hetna-fabrica/subida?id=…          -> { recibidos, bytes } (para reanudar)
// GET  /admin/hetna-fabrica/subida               -> { max_bytes, parte_bytes, tipos }
// PUT  /admin/hetna-fabrica/subida?id=…&desde=N  cuerpo = bytes de la parte (application/octet-stream, hasta 8 MB)
//      409 { recibidos } si la parte no sigue donde se quedó: el panel continúa desde `recibidos`.
import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { agregarParte, cancelarSubida, ErrorSubida, estadoSubida, EXT_VIDEO, iniciarSubida, maxBytes, PARTE_BYTES, terminarSubida } from "../../../../lib/fabrica/subida-grande"

const fallo = (res: MedusaResponse, e: unknown) => {
  const s = e instanceof ErrorSubida ? e : null
  res.status(s?.codigo || 400).json({ message: (e as Error).message, ...(s?.extra || {}) })
}

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  try {
    if (req.query?.id) return res.json(estadoSubida(String(req.query.id)))
    res.json({ max_bytes: maxBytes(), parte_bytes: PARTE_BYTES, tipos: EXT_VIDEO })
  } catch (e) { fallo(res, e) }
}

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const b: any = req.body || {}
  try {
    if (b.accion === "iniciar") return res.json({ ...iniciarSubida({ nombre: String(b.nombre || ""), bytes: Number(b.bytes) }), max_bytes: maxBytes() })
    if (b.accion === "terminar") return res.json({ ok: true, ...terminarSubida(String(b.id || "")) })
    if (b.accion === "cancelar") { cancelarSubida(String(b.id || "")); return res.json({ ok: true }) }
    res.status(400).json({ message: "Acción no válida." })
  } catch (e) { fallo(res, e) }
}

export const PUT = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  try {
    // El cuerpo llega sin leer (octet-stream no lo toca el lector de JSON): se pasa directo al disco
    if (!/^application\/octet-stream/i.test(String(req.headers["content-type"] || ""))) throw new ErrorSubida("Se esperaba la parte como application/octet-stream.", 415)
    if (Number(req.headers["content-length"] || 0) > PARTE_BYTES) throw new ErrorSubida("La parte es demasiado grande.", 413)
    res.json(await agregarParte(String(req.query?.id || ""), Number(req.query?.desde), req as any))
  } catch (e) { fallo(res, e) }
}
