// Ritmo semanal del Social Hub: menos anuncios y más videos de taller.
// En una semana de diciembre de 2026 salieron en Instagram 25 imágenes (casi todas anuncios) y sumaron
// 3 me gusta. El dueño pidió: 4 videos de taller por semana y máximo un anuncio.
//
//  - Anuncio = lo que genera el sistema solo (promociones, plan, planos, productos, talleres nuevos, foro…).
//  - No son anuncios: las solicitudes de clientes, los videos (Estudio y talleres), lo que escribe el dueño
//    a mano y lo que él aprueba o programa (columna `aprobada`): eso sale siempre.
//  - Sólo cuida Instagram y Facebook en las cuentas de México; Telegram, LinkedIn y las historias siguen igual.
import { T_POST, redesDelMercado } from "./social-hub"
import type { ConfigSocial } from "./social-hub"

export type RitmoSemanal = { activo: boolean; videos: number; anuncios: number }
export const RITMO_INICIAL: RitmoSemanal = { activo: true, videos: 4, anuncios: 1 }
export const REDES_RITMO = ["instagram", "facebook"]
const ZONA = "America/Mexico_City"

const entero = (x: unknown, min: number, max: number, omision: number) =>
  x == null || x === "" || !Number.isFinite(Number(x)) ? omision : Math.max(min, Math.min(max, Math.round(Number(x))))

export function limpiarRitmo(v: any, actual: RitmoSemanal = RITMO_INICIAL): RitmoSemanal {
  return {
    activo: v?.activo != null ? !!v.activo : actual.activo,
    videos: entero(v?.videos, 1, 7, actual.videos),
    anuncios: entero(v?.anuncios, 0, 21, actual.anuncios),
  }
}

type Pub = { origen?: string | null; fuente?: string | null; redes?: unknown; aprobada?: boolean | null }
const lista = (r: unknown): string[] => (Array.isArray(r) ? r : [])

/** ¿Es contenido que el sistema genera solo y va a Instagram o Facebook? */
export function esAnuncio(p: Pub): boolean {
  if (!lista(p.redes).some((r) => REDES_RITMO.includes(r))) return false
  if (p.origen === "licitacion" || p.origen === "taller_video" || p.fuente === "estudio") return false
  if (p.origen === "manual" && !p.fuente) return false // lo escribió el dueño
  return true
}

/** Con el cupo lleno: null = sale igual; si no, las redes que quedan (vacío = no sale). */
export function redesConCupo(p: Pub, r: RitmoSemanal, yaSalieron: number): string[] | null {
  if (!r.activo || p.aprobada || !esAnuncio(p) || yaSalieron < r.anuncios) return null
  const quedan = lista(p.redes).filter((x) => !REDES_RITMO.includes(x))
  // Una historia sola no justifica la publicación: era el acompañamiento del anuncio
  return quedan.every((x) => x === "instagram_historia") ? [] : quedan
}

// Días en que el Estudio hace el video con clips reales (0 = domingo), repartidos en la semana
const DIAS: Record<number, number[]> = { 1: [3], 2: [2, 5], 3: [1, 3, 5], 4: [1, 3, 5, 6], 5: [1, 2, 3, 4, 5], 6: [1, 2, 3, 4, 5, 6] }
export const tocaVideo = (r: RitmoSemanal, diaSemana: number) => !r.activo || r.videos >= 7 || (DIAS[r.videos] || DIAS[4]).includes(diaSemana)

/** Lo que ya salió en Instagram o Facebook desde el lunes (hora de México). */
export async function salidasSemana(knex: any, cfg: ConfigSocial): Promise<{ anuncios: number; videos: number }> {
  const lunes = knex.raw(`date_trunc('week', now() at time zone ?) at time zone ?`, [ZONA, ZONA])
  const filas = await knex(T_POST)
    .whereIn("estado", ["publicada", "parcial"])
    // Instagram a veces queda «procesando» sin fecha de publicación: se cuenta por su último cambio
    .whereRaw("coalesce(publicada_en, updated_at) >= ?", [lunes])
    .select("origen", "fuente", "redes", "mercado", "medios", "resultado")
  return contarSalidas(filas, cfg)
}

export function contarSalidas(filas: any[], cfg: Pick<ConfigSocial, "cuentas_mercado">) {
  const c = { anuncios: 0, videos: 0 }
  for (const p of filas) {
    const m = p.mercado || "mx"
    if (m !== "mx" && redesDelMercado(cfg as ConfigSocial, m)) continue // salió en otras cuentas
    if (!REDES_RITMO.some((r) => (p.resultado?.[r]?.ok && !p.resultado[r].manual) || p.resultado?.[r]?.pendiente)) continue
    if (esAnuncio(p)) c.anuncios++
    else if (p.medios?.[0]?.tipo === "video" || /\.(mp4|mov|webm)(\?|$)/i.test(String(p.medios?.[0]?.url || ""))) c.videos++
  }
  return c
}
