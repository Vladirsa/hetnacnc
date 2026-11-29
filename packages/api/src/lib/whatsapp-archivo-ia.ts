// @ts-nocheck
// Fotos y planos que llegan al WhatsApp sin solicitud abierta (pedido de Vlado,
// 29 nov 2026): el Agente sabe qué le mandaron.
//   - DXF: se mide en el servidor (lib/cad/archivo-cad, la misma lectura del
//     cotizador de la tienda): tamaño, largo de corte, perforaciones.
//   - Foto o PDF: Claude la ve y dice si es un producto (inserto, fresa,
//     herramienta, con su código si se lee) o una pieza / plano (medidas,
//     material, cantidad).
// El resultado se le pasa al Agente como texto: con eso busca el producto en
// la tienda o junta los datos para el precio aproximado (que sigue calculando
// lib/whatsapp-estimado, nunca la IA). Máximo 5 MB.
import Anthropic from "@anthropic-ai/sdk"

import { IA_MODELO_WHATSAPP, modeloIA } from "./ia-modelo"

const MAX_BYTES = 5 * 1024 * 1024
const IMAGENES: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif" }

const redondo = (n: number) => Math.round(Number(n) || 0)

/** Resumen de un DXF en una línea. null si no se pudo leer. */
export function resumenDxf(texto: string) {
  try {
    const { leerDxf } = require("./cad/archivo-cad")
    const g = leerDxf(texto)
    if (!g || !(g.largo > 0) || !(g.ancho > 0)) return null
    return (
      `plano DXF de ${redondo(g.largo)} × ${redondo(g.ancho)} mm, ${redondo(g.corte_mm)} mm de corte, ` +
      `${g.perforaciones || 0} perforaciones y ${g.contornos || 0} contornos` +
      (g.avisos?.length ? ` (aviso del archivo: ${String(g.avisos[0]).slice(0, 120)})` : "")
    )
  } catch {
    return null
  }
}

const ESQUEMA = {
  type: "object", additionalProperties: false,
  required: ["que_es", "descripcion", "codigo", "medidas", "material", "cantidad", "servicio"],
  properties: {
    que_es: { type: "string", enum: ["producto", "plano", "pieza", "otro"] },
    descripcion: { type: "string" },
    codigo: { type: "string" },
    medidas: { type: "string" },
    material: { type: "string" },
    cantidad: { type: "string" },
    servicio: { type: "string" },
  },
}

let ia: Anthropic | null = null

/** Qué es la foto o el PDF, en una línea. null si no se pudo o pesa demasiado. */
export async function verArchivo(b64: string, nombre: string, mimetype?: string | null, logger?: any) {
  const datos = String(b64 || "").replace(/^data:[^,]+,/, "")
  const bytes = Math.floor((datos.length * 3) / 4)
  if (!datos || bytes > MAX_BYTES) return null
  const ext = (String(nombre).split(".").pop() || "").toLowerCase()
  const tipo = String(mimetype || "").split(";")[0] || IMAGENES[ext] || (ext === "pdf" ? "application/pdf" : "")
  const bloque =
    tipo === "application/pdf"
      ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: datos } }
      : /^image\/(jpeg|png|webp|gif)$/.test(tipo)
      ? { type: "image", source: { type: "base64", media_type: tipo, data: datos } }
      : null
  if (!bloque) return null
  try {
    ia ??= new Anthropic()
    const r = await ia.beta.messages.create({
      ...modeloIA(IA_MODELO_WHATSAPP()),
      max_tokens: 600,
      output_config: { effort: "low", format: { type: "json_schema", schema: ESQUEMA } },
      system:
        "Eres el asistente técnico de HETNA CNC. Te llega una foto o un PDF que un cliente mandó por WhatsApp. Di qué es: " +
        "«producto» si es una herramienta o insumo que se compra (inserto, fresa, broca, porta, cortador, refacción, material en lámina), con su código o designación si se lee (por ejemplo CCMT 060204); " +
        "«plano» si es un dibujo con cotas; «pieza» si es la foto de una pieza que quiere fabricar o copiar; «otro» si no es nada de eso. " +
        "En medidas, material, cantidad y servicio (corte láser, router, plasma, torno, fresado, impresión 3D) pon sólo lo que se ve o se lee; si no se ve, deja vacío. Nunca inventes cotas ni precios. Descripción corta, en español.",
      messages: [{ role: "user", content: [bloque, { type: "text", text: `Archivo: ${nombre}` }] }],
    } as any)
    const d = JSON.parse(r.content.filter((b: any) => b.type === "text").map((b: any) => b.text).join(""))
    const partes = [
      d.que_es === "producto" ? "foto de un producto" : d.que_es === "plano" ? "plano" : d.que_es === "pieza" ? "foto de una pieza" : "archivo",
      d.descripcion,
      d.codigo && `código ${d.codigo}`,
      d.medidas && `medidas ${d.medidas}`,
      d.material && `material ${d.material}`,
      d.cantidad && `cantidad ${d.cantidad}`,
      d.servicio && `servicio ${d.servicio}`,
    ].filter(Boolean)
    return partes.join("; ").slice(0, 600)
  } catch (e) {
    logger?.warn?.(`[whatsapp-archivo] no se pudo ver ${nombre}: ${(e as Error).message}`)
    return null
  }
}

/** Lo que el Agente lee de un archivo: «(Envió plano.dxf: plano DXF de …)». */
export async function describirArchivo(b64: string | null, nombre: string, mimetype?: string | null, logger?: any) {
  if (!b64 || (process.env.WHATSAPP_VER_ARCHIVOS || "").toLowerCase() === "off") return null
  const ext = (String(nombre).split(".").pop() || "").toLowerCase()
  if (ext === "dxf") {
    const datos = Buffer.from(String(b64).replace(/^data:[^,]+,/, ""), "base64")
    if (datos.length > MAX_BYTES * 4) return null
    return resumenDxf(datos.toString("utf8"))
  }
  return verArchivo(b64, nombre, mimetype, logger)
}
