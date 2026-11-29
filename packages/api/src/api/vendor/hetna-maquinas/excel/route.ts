// POST /vendor/hetna-maquinas/excel (multipart)
//   archivo = plantilla de máquinas llena (.xlsx)
//   fotos   = JSON { "nombre-de-archivo.jpg": "liga de /vendor/uploads" } (opcional: en la
//             columna Fotos puede ir el nombre del archivo subido o una liga https)
//   modo    = "revisar" (no cambia nada) | "importar"
// Cada máquina pasa por las mismas reglas que el formulario (lib/maquinas/publicar).
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { tiendaTaller } from "../../../../lib/importar-productos/importar"
import { validarMaquina, validarOferta } from "../../../../lib/maquinas/catalogo"
import { leerExcel, partirFila } from "../../../../lib/maquinas/excel"
import { ErrorAltaMaquina, publicarMaquina } from "../../../../lib/maquinas/publicar"
import { avisarRevision, puedeDarDeAlta } from "../../../../lib/maquinas/vendedor"
import { listaDeArchivos } from "../../../cam-multipart"

const MAX_FILAS = 50

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const sellerId = ((req as any).seller_context as { seller_id?: string } | undefined)?.seller_id
  if (!sellerId) return res.status(401).json({ message: "Vuelve a iniciar sesión." })
  const a = listaDeArchivos(req as any)[0]
  if (!a || !/\.xlsx$/i.test(a.originalname)) return res.status(400).json({ message: "Sube la plantilla llena en formato .xlsx." })
  const cuerpo = (req.body || {}) as Record<string, unknown>
  const modo = cuerpo.modo === "importar" ? "importar" : "revisar"
  let fotos: Record<string, string> = {}
  try { fotos = JSON.parse(String(cuerpo.fotos || "{}")) || {} } catch { fotos = {} }
  const filas = await leerExcel(a.buffer).catch(() => null)
  if (!filas) return res.status(400).json({ message: "No pudimos leer el archivo. Usa la plantilla de HETNA sin cambiar las hojas." })
  if (filas.length > MAX_FILAS) return res.status(400).json({ message: `El archivo trae ${filas.length} máquinas. Máximo ${MAX_FILAS} por archivo.` })
  if (modo === "importar" && !puedeDarDeAlta(sellerId, filas.length)) return res.status(429).json({ message: "Ya subiste muchas máquinas en la última hora. Intenta más tarde." })
  const logger = req.scope.resolve("logger") as any
  const tienda = await tiendaTaller(req.scope as any, sellerId)
  const resultados: { hoja: string; fila: number; titulo: string; ok: boolean; problemas: string[]; estado?: string; handle?: string }[] = []
  for (const f of filas) {
    const p = partirFila(f)
    p.imagenes = p.imagenes.map((x) => fotos[x] || x)
    const titulo = `${p.ficha.marca || "?"} ${p.ficha.modelo || "?"}`
    if (modo === "revisar") {
      const v = validarMaquina({ categoria: p.categoria, ficha: p.ficha, etiquetas: p.etiquetas, fotos: p.imagenes.length })
      const o = validarOferta(p.oferta)
      const precioOk = Number(String(p.oferta.precio_mxn ?? "").replace(/[^\d.]/g, "")) > 0
      const problemas = [...v.problemas, ...o.problemas, ...(precioOk ? [] : ["Falta: Precio en MXN"])]
      resultados.push({ hoja: f.hoja, fila: f.fila, titulo, ok: !problemas.length, problemas })
      continue
    }
    try {
      const r = await publicarMaquina(req.scope as any, { vendedor: { id: sellerId }, ...p, publicar: false })
      if (r.creado) await avisarRevision(logger, { titulo, vendedor: tienda.nombre, categoria: r.categoria, product_id: r.product_id })
      resultados.push({ hoja: f.hoja, fila: f.fila, titulo, ok: true, problemas: [], estado: r.publicado ? "publicada" : "en_revision", handle: r.handle })
    } catch (e) {
      resultados.push({ hoja: f.hoja, fila: f.fila, titulo, ok: false, problemas: e instanceof ErrorAltaMaquina ? e.problemas : [(e as Error).message] })
    }
  }
  res.json({ modo, total: filas.length, bien: resultados.filter((r) => r.ok).length, resultados })
}
