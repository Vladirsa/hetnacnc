// Grabado de fotos: dibujo a lápiz con IA (fal.ai, flux-pro/kontext, el mismo modelo que mejora las
// imágenes al subir diseños). El cliente sube su foto y la IA la redibuja como dibujo a lápiz con fondo blanco; el
// resultado entra al flujo normal del grabado en la tienda (tramado, pizarra, PNG con DPI).
//
// Gratis con tope: 3 dibujos por cuenta cada 24 horas y un techo de toda la tienda (cada uno le cuesta
// a HETNA unos centavos de dólar; el techo frena a quien cree cuentas en serie). La foto no se guarda: se manda a fal y se regresa el dibujo. Llave: FAL_KEY.
import { fal } from "./fabrica/fal"
export { FalError, falListo } from "./fabrica/fal"

export const T_GRABADO_IA = "hetna_grabado_ia_uso"
export const LIMITE_DIARIO = 3
export const LIMITE_GLOBAL = Number(process.env.GRABADO_IA_LIMITE_GLOBAL) || 200
// la foto llega por una server action de Next (tope de 1 MB): el navegador la deja abajo de ~650 KB
const MAX_BYTES = 1024 * 1024
const MAX_RESULTADO = 12 * 1024 * 1024

export const PROMPT_LAPIZ =
  "Redraw this photo as a detailed hand-drawn graphite pencil sketch on a plain pure white background. " +
  "Keep every person exactly as they are: same faces, likeness, expressions, hair, clothes, pose and composition. " +
  "Clean confident outlines, soft realistic pencil shading and fine cross-hatching in the shadows, high contrast, " +
  "black and grey only, no color, no background scenery, no text, no frame. Suitable for laser engraving."

let tablaLista = false
export async function asegurarGrabadoIA(knex: any) {
  if (tablaLista) return
  // "if not exists": dos peticiones a la vez tras el despliegue no chocan
  await knex.raw(`create table if not exists ${T_GRABADO_IA} (
    id serial primary key,
    customer_id text not null,
    creado timestamptz not null default now()
  )`)
  await knex.raw(`create index if not exists ${T_GRABADO_IA}_cliente_idx on ${T_GRABADO_IA} (customer_id, creado)`)
  await knex.raw(`create index if not exists ${T_GRABADO_IA}_creado_idx on ${T_GRABADO_IA} (creado)`)
  tablaLista = true
}

// usos de las últimas 24 horas: de un cliente o, sin cliente, de toda la tienda
export async function usadosHoy(knex: any, customerId?: string): Promise<number> {
  const fila = await knex(T_GRABADO_IA)
    .modify((q: any) => customerId && q.where({ customer_id: customerId }))
    .andWhere("creado", ">", knex.raw("now() - interval '24 hours'"))
    .count({ n: "*" })
    .first()
  return Number(fila?.n || 0)
}

// "data:image/jpeg;base64,..." de una foto de tamaño razonable; si no, null
export function fotoValida(imagen: unknown): string | null {
  if (typeof imagen !== "string") return null
  const m = imagen.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/)
  if (!m) return null
  const bytes = Math.floor((m[2].length * 3) / 4)
  return bytes > 1000 && bytes <= MAX_BYTES ? imagen : null
}

// Sólo se baja el resultado de los servidores de fal
export function urlResultadoValida(u: unknown): string | null {
  if (typeof u !== "string") return null
  try {
    const x = new URL(u)
    return x.protocol === "https:" && (x.hostname === "fal.media" || x.hostname.endsWith(".fal.media")) ? x.toString() : null
  } catch {
    return null
  }
}

export async function dibujarConIA(imagen: string): Promise<string> {
  const r = await fal("fal-ai/flux-pro/kontext", { prompt: PROMPT_LAPIZ, image_url: imagen, output_format: "png", safety_tolerance: "2" }, 1.5)
  const u = urlResultadoValida(r?.images?.[0]?.url)
  if (!u) throw new Error("La IA no regresó el dibujo.")
  const res = await fetch(u, { signal: AbortSignal.timeout(60_000) })
  if (!res.ok) throw new Error(`No se pudo bajar el dibujo (${res.status}).`)
  const buf = Buffer.from(await res.arrayBuffer())
  if (buf.length > MAX_RESULTADO) throw new Error("El dibujo salió demasiado pesado.")
  return `data:image/png;base64,${buf.toString("base64")}`
}
