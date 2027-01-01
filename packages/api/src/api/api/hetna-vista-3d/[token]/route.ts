// GET /api/hetna-vista-3d/:token
// Imagen PNG de la pieza 3D (STL u OBJ) de una solicitud, para el WhatsApp de
// los talleres (Fase 8, enero 2027). La pide el servidor de WhatsApp al mandar
// el aviso; el archivo del cliente nunca sale de HETNA, sólo esta imagen.
//
// El token es el mismo firmado de lib/archivo-acceso, hecho sólo para este uso
// (actor "hetna", id "whatsapp-vista") y vence en 30 minutos. Al abrirlo se
// revisa otra vez la privacidad que eligió el cliente y queda anotado.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { anotarAcceso, leerTokenArchivo } from "../../../../lib/archivo-acceso"
import { getSignedDownloadUrls } from "../../../../lib/backblaze"
import { T_SOLICITUD } from "../../../../lib/licitacion"
import { modalidadDe, puedeDescargarAhora } from "../../../../lib/licitacion-privacidad"
import { EXT_VISTA_3D, ID_VISTA_WHATSAPP, MAX_BYTES_VISTA, pngDePieza } from "../../../../lib/vista-3d"

// Cada taller avisado hace que WhatsApp pida la imagen: se dibuja una vez y se
// guarda unos minutos en memoria.
const CACHE_MS = 30 * 60_000
const MAX_CACHE = 20
const cache = new Map<string, { png: Buffer; hasta: number }>()

const noHay = (res: MedusaResponse, codigo = 404) => {
  res.setHeader("Cache-Control", "no-store")
  return res.status(codigo).json({ message: "Imagen no disponible." })
}

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const logger = req.scope.resolve("logger") as any
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const p = leerTokenArchivo(String(req.params.token || ""))
  if (!p || p.a !== "hetna" || p.i !== ID_VISTA_WHATSAPP) return noHay(res, 403)

  const s = await knex(T_SOLICITUD).where({ id: p.s }).first()
  const archivo = ((s?.trabajo?.archivos || []) as { clave: string; nombre: string; tamano: number }[]).find((a) => a.clave === p.k)
  if (!s || !archivo || !EXT_VISTA_3D.test(archivo.nombre) || Number(archivo.tamano) > MAX_BYTES_VISTA) return noHay(res)

  // Lo mismo que ve un taller que todavía no participa: si el cliente cerró el
  // archivo después del aviso, ya no se dibuja.
  const rel = { invitado: modalidadDe(s) === "privada", acceso: "ninguno" as const, propuso: false, elegido: false }
  if (!puedeDescargarAhora(s, rel, archivo.nombre)) return noHay(res, 403)

  const ahora = Date.now()
  const guardada = cache.get(p.k)
  let png: Buffer | null = guardada && guardada.hasta > ahora ? guardada.png : null
  if (!png) {
    try {
      const url = (await getSignedDownloadUrls([p.k], 120).catch(() => new Map<string, string>())).get(p.k)
      if (!url) return noHay(res, 503)
      const r = await fetch(url)
      if (!r.ok) return noHay(res, 503)
      const buf = new Uint8Array(await r.arrayBuffer())
      png = await pngDePieza(buf, archivo.nombre)
    } catch (e) {
      logger.warn(`[hetna-vista-3d] no se pudo dibujar ${archivo.nombre}: ${(e as Error).message}`)
      png = null
    }
    if (!png) return noHay(res)
    if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value as string)
    cache.set(p.k, { png, hasta: ahora + CACHE_MS })
  }

  await anotarAcceso(knex, {
    solicitud_id: s.id, clave: p.k, nombre: archivo.nombre, actor: "hetna", actor_id: ID_VISTA_WHATSAPP,
    actor_nombre: "HETNA (imagen para el WhatsApp de talleres)", accion: "vista",
  }).catch(() => null)

  res.setHeader("Content-Type", "image/png")
  res.setHeader("Cache-Control", "no-store")
  res.setHeader("Content-Disposition", "inline; filename=pieza.png")
  return res.status(200).send(png)
}
