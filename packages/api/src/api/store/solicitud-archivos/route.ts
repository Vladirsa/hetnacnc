import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { randomBytes } from "crypto"

import { listaDeArchivos } from "../../cam-multipart"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { uploadFile } from "../../../lib/backblaze"
import { T_SUBIDA, asegurarSubidas, revisarArchivo } from "../../../lib/archivo-seguro"
import { ipCliente } from "../../../lib/ip-cliente"
import { EXT_ARCHIVO_SOLICITUD, MAX_MB_ARCHIVO_SOLICITUD } from "../../../lib/licitacion"
import { CARPETA_IMAGENES, EXT_IMAGEN, MAX_MB_IMAGEN } from "../../../lib/personalizacion"

// La foto o el logo para personalizar un producto: JPEG o PNG de verdad (por su contenido)
const esImagen = (b: Buffer) => (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) || (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47)

// POST /store/solicitud-archivos  (multipart, campo "archivo")
//
// Sube el plano, modelo o foto de una solicitud de fabricación al bucket
// PRIVADO de B2 y devuelve la clave. El formulario manda esas claves junto
// con la solicitud; los talleres las ven con una liga firmada desde su panel.
// El archivo nunca queda en una URL pública.
//
// Antes de guardarlo se revisa el contenido real, los ZIP y, si está instalado,
// el antivirus (lib/archivo-seguro). Es el ÚNICO camino de subida: el boleto
// de subida directa a B2 se quitó porque su token servía para escribir
// cualquier archivo del bucket.

const nombreSeguro = (nombre: string) =>
  nombre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+/, "")
    .slice(-100) || "archivo"

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const logger = req.scope.resolve("logger") as any
  const [archivo] = listaDeArchivos(req)
  if (!archivo) {
    return res.status(400).json({ message: "No llegó ningún archivo." })
  }

  const ext = (archivo.originalname.split(".").pop() || "").toLowerCase()
  const destino = String((req.body as Record<string, string> | undefined)?.destino || "")
  // destino=personalizacion: la foto o el logo que el cliente sube en "Personalizar"
  if (destino === "personalizacion") {
    if (!EXT_IMAGEN.includes(ext) || !esImagen(archivo.buffer)) return res.status(400).json({ message: "Sube una imagen JPEG o PNG." })
    if (archivo.size > MAX_MB_IMAGEN * 1024 * 1024) return res.status(400).json({ message: `La imagen puede pesar hasta ${MAX_MB_IMAGEN} MB.` })
  }
  if (!EXT_ARCHIVO_SOLICITUD.includes(ext)) {
    return res.status(400).json({
      message: `Ese tipo de archivo no se acepta. Sube ${EXT_ARCHIVO_SOLICITUD.slice(0, 12).join(", ")}…`,
    })
  }
  if (!archivo.size) {
    return res.status(400).json({ message: "El archivo está vacío." })
  }

  // destino=taller: fotos del portafolio de un taller que se registra. Van
  // a otra carpeta para no mezclarlas con los planos de los clientes.
  // destino=envio: evidencia de un paquete de Envíos HETNA (medidas y báscula).
  // destino=personalizacion: imagen para personalizar un producto (lib/personalizacion).
  const carpeta = destino === "taller" ? "talleres" : destino === "envio" ? "envios" : destino === "personalizacion" ? CARPETA_IMAGENES : "solicitudes"
  const mes = new Date().toISOString().slice(0, 7)
  const nombre = nombreSeguro(archivo.originalname)
  const clave = `${carpeta}/${mes}/${randomBytes(12).toString("hex")}/${nombre}`

  const revision = await revisarArchivo(archivo.buffer, archivo.originalname)
  if (!revision.ok) {
    logger.warn(`[solicitud-archivos] rechazado ${nombre} (${ipCliente(req)}): ${revision.motivo}`)
    return res.status(400).json({ message: `No aceptamos "${archivo.originalname.slice(0, 80)}": ${revision.motivo}.` })
  }

  // b2/x-auto: B2 deduce el tipo; nunca se confía en el que manda el navegador.
  const r = await uploadFile(archivo.buffer, clave, "b2/x-auto")
  if (!r.ok) {
    logger.error(`[solicitud-archivos] no se pudo subir ${clave}: ${r.reason}`)
    return res.status(503).json({ message: "No pudimos guardar tu archivo. Intenta de nuevo en un momento." })
  }

  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  await asegurarSubidas(knex)
  await knex(T_SUBIDA)
    .insert({ clave, carpeta, nombre: archivo.originalname.slice(0, 200), tamano: archivo.size, sha256: revision.sha256, tipo: revision.tipo, antivirus: revision.antivirus, ip: ipCliente(req) })
    .catch((e: Error) => logger.error(`[solicitud-archivos] no se registró ${clave}: ${e.message}`))

  return res.status(201).json({
    clave,
    nombre: archivo.originalname.slice(0, 120),
    tamano: archivo.size,
    tope_mb: MAX_MB_ARCHIVO_SOLICITUD,
  })
}
