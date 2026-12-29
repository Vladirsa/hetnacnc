// POST /admin/hetna-subir-disenos/archivo-parte
//   (multipart: archivo, subida, parte, total, bytes, nombre, sku?)
//   -> { recibida: true } o, con la última, lo mismo que /archivo.
// El panel manda así todo archivo de más de 8 MB (lib/subida-por-partes.ts).
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { listaDeArchivos } from "../../../cam-multipart"
import { recibirParte } from "../../../../lib/subida-por-partes"
import { guardarArchivo, MAX_MB_ARCHIVO } from "../../../../lib/subir-disenos"

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const [f] = listaDeArchivos(req)
  if (!f) return res.status(400).json({ message: "No llegó el archivo." })
  const b = (req.body || {}) as Record<string, string>
  try {
    const todo = await recibirParte({ subida: String(b.subida || ""), parte: Number(b.parte), total: Number(b.total), bytes: Number(b.bytes), buffer: f.buffer }, MAX_MB_ARCHIVO * 1024 * 1024)
    res.json(todo ? await guardarArchivo(todo, String(b.nombre || ""), String(b.sku || "")) : { recibida: true })
  } catch (e) {
    req.scope.resolve("logger").warn(`[subir-disenos] archivo por partes: ${(e as Error).message}`)
    res.status(400).json({ message: (e as Error).message })
  }
}
