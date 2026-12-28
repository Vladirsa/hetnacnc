// @ts-nocheck
// Borra del almacenamiento del servidor las imágenes y videos que el sistema
// GENERÓ para redes (Estudio, plan, promociones, temporada, Fábrica…) cuando ya
// pasaron N días (Configuración → borrar_medios_dias; 0 = nunca). Las redes
// guardan su propia copia, así que lo publicado no se pierde.
//
// Nunca toca: fotos de productos, archivos de talleres o clientes, la
// Biblioteca de fondos y música, ni lo que todavía está en una publicación
// pendiente (borrador / programada / publicando).
import fs from "fs"
import path from "path"

import { T_POST, leerConfig } from "./social-hub"

// Sólo archivos con estos prefijos (los pone fabrica/index.subir: "<marca de tiempo>-<prefijo>-…")
export const GENERADOS = /^\d{10,}-(estudio|plan|promo|promov2|temporada|fabrica|tarjeta|tarjetav2|semanal|oportunidad|campana)-[\w.-]+\.(mp4|png|jpe?g|webp|wav|mp3)$/i

export const carpetaArchivos = () => path.resolve(process.env.FILE_UPLOAD_DIR || "static")

export function candidatos(archivos: { nombre: string; mtimeMs: number }[], dias: number, ahora = Date.now()) {
  if (!dias || dias <= 0) return []
  const limite = ahora - dias * 86_400_000
  return archivos.filter((a) => GENERADOS.test(a.nombre) && a.mtimeMs < limite)
}

/** Texto con todas las URLs/metadata que usa la tienda (productos, ofertas, talleres). */
export async function usadosEnTienda(knex: any): Promise<string[]> {
  const consultas = [
    `select url as t from image where deleted_at is null`,
    `select thumbnail as t from product where thumbnail is not null and deleted_at is null`,
    `select coalesce(metadata::text, '') as t from product where metadata is not null and deleted_at is null`,
    `select row_to_json(s)::text as t from seller s where deleted_at is null`,
  ]
  const salida: string[] = []
  for (const q of consultas) {
    const r = await knex.raw(q)
    for (const f of r.rows || []) if (f.t) salida.push(String(f.t))
  }
  return salida
}

export async function limpiarMedios(knex: any, logger?: any, o: { dias?: number; simular?: boolean } = {}) {
  const cfg: any = await leerConfig(knex)
  const dias = o.dias ?? Number(cfg.borrar_medios_dias ?? 30)
  const dir = carpetaArchivos()
  if (!dias || dias <= 0 || !fs.existsSync(dir)) return { borrados: 0, mb: 0, dias }
  const archivos = fs.readdirSync(dir).map((nombre) => {
    try { return { nombre, mtimeMs: fs.statSync(path.join(dir, nombre)).mtimeMs, tam: fs.statSync(path.join(dir, nombre)).size } } catch { return null }
  }).filter(Boolean) as any[]
  const lista = candidatos(archivos, dias)
  if (!lista.length) return { borrados: 0, mb: 0, dias }
  // Lo que sigue en una publicación pendiente no se borra
  const pendientes = await knex(T_POST).whereIn("estado", ["borrador", "programada", "publicando"]).pluck("medios").catch(() => [])
  // Lo que usa la tienda tampoco: el proveedor de archivos nombra TODA subida como
  // "<marca de tiempo>-<nombre>", así que la foto "plan-mesa.png" de un taller también
  // encaja en GENERADOS. Se revisan fotos y miniaturas de productos y lo del taller.
  // Si no se puede revisar, no se borra nada.
  let tienda: string[]
  try {
    tienda = await usadosEnTienda(knex)
  } catch (e) {
    logger?.warn?.(`[limpieza] no pude revisar qué usa la tienda; no se borra nada: ${(e as Error)?.message || e}`)
    return { borrados: 0, mb: 0, dias }
  }
  const enUso = JSON.stringify(pendientes) + "\n" + tienda.join("\n")
  let borrados = 0, bytes = 0
  for (const a of lista) {
    if (enUso.includes(a.nombre)) continue
    if (!o.simular) {
      try { fs.unlinkSync(path.join(dir, a.nombre)) } catch { continue }
    }
    borrados++
    bytes += a.tam || 0
  }
  const mb = +(bytes / 1048576).toFixed(1)
  if (borrados) logger?.info?.(`[limpieza] ${o.simular ? "se borrarían" : "borrados"} ${borrados} archivos generados de más de ${dias} días (${mb} MB)`)
  return { borrados, mb, dias }
}
