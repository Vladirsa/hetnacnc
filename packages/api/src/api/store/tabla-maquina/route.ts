import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { ErrorFoto, frenoTablas, hayIaTabla, leerTablaDeFoto, MEDIOS_FOTO, type MedioFoto } from "../../../lib/tabla-maquina-ia"

// POST /store/tabla-maquina { imagen: base64, medio: "image/jpeg", proceso? }
// → las filas de la tabla de parámetros de la máquina, leídas por la IA y revisadas por reglas
// (lib/tabla-maquina-ia.ts). No guarda nada: el taller confirma cada fila antes de usarla.
export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const logger = req.scope.resolve("logger")
  try {
    if (!hayIaTabla()) throw new ErrorFoto("La lectura de tablas con IA no está disponible por ahora. Captura la tabla a mano.", 503)
    const b: any = req.body || {}
    const imagen = String(b.imagen || "").replace(/^data:[^,]+,/, "")
    const medio = String(b.medio || "") as MedioFoto
    if (!(MEDIOS_FOTO as readonly string[]).includes(medio)) throw new ErrorFoto("Sube una foto JPG, PNG o WebP.")
    if (imagen.length < 1000) throw new ErrorFoto("La imagen llegó vacía.")
    if (imagen.length > 7_000_000) throw new ErrorFoto("La imagen es muy grande (máx. 5 MB).")
    const ip = String(req.headers["x-real-ip"] || req.headers["cf-connecting-ip"] || req.ip || "?")
    const freno = frenoTablas(ip)
    if (freno) throw new ErrorFoto(freno, 429)
    res.json(await leerTablaDeFoto(imagen, medio, typeof b.proceso === "string" ? b.proceso : undefined))
  } catch (e) {
    if (e instanceof ErrorFoto) return res.status(e.status).json({ message: e.message })
    logger.warn(`[tabla-maquina] ${(e as Error).message}`)
    res.status(500).json({ message: "No se pudo leer la tabla. Captúrala a mano." })
  }
}
