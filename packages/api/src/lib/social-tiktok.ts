// Social Hub — ¿de verdad llegó el borrador a TikTok?
//
// Subir el video no basta: TikTok lo revisa después y puede rechazarlo. Aquí se le
// pregunta por cada envío de HETNA y se apunta en la publicación
// (resultado.tiktok.entrega): "procesando" → "bandeja" → "publicada". Si lo rechazó,
// la publicación queda con error y su motivo. El dueño recibe un solo aviso por
// Telegram en cada caso: al llegar (con el texto para pegar), al fallar, o si
// pasan horas sin respuesta.
import { HETNA } from "./tiktok"
import { estadosDe, publicaciones } from "./tiktok-directo"

const T_POST = "hetna_social_post"
/** Sin respuesta de TikTok después de esto, se avisa una vez. */
export const HORAS_SIN_CONFIRMAR = 3

/** Qué cambia en la publicación según el envío; null = sigue igual. */
export function pasoEntrega(r: any, envio: any, ahora = Date.now()): { resultado: any; aviso: "llego" | "fallo" | "sin_confirmar" | null } | null {
  if (!r?.envio || !envio) return null
  const e = envio.estado
  if (e === "error" || e === "dudoso") {
    const { entrega: _e, sin_confirmar: _s, ...resto } = r
    return { resultado: { ...resto, ok: false, error: envio.motivo?.es || "TikTok no aceptó el borrador." }, aviso: "fallo" }
  }
  if ((e === "bandeja" || e === "publicada") && r.entrega !== e) {
    const { sin_confirmar: _s, ...resto } = r
    return { resultado: { ...resto, entrega: e }, aviso: e === "bandeja" ? "llego" : null }
  }
  if (r.entrega === "procesando" && !r.sin_confirmar && ahora - +new Date(r.en) > HORAS_SIN_CONFIRMAR * 3600_000) return { resultado: { ...r, sin_confirmar: true }, aviso: "sin_confirmar" }
  return null
}

export function textoAviso(aviso: "llego" | "fallo" | "sin_confirmar", titulo: string, r: any) {
  const t = `"${String(titulo || "").slice(0, 60)}"`
  if (aviso === "llego") return `🎵 Tu video ${t} ya llegó a TikTok. Abre la app, entra a la bandeja de entrada (no a Borradores) y toca el aviso. Pon un sonido de moda${r.texto ? ` y pega este texto:\n\n${r.texto}` : " y publícalo."}`
  if (aviso === "fallo") return `⚠️ Tu video ${t} no llegó a TikTok.\n\n${r.error}`
  return `⏳ TikTok lleva más de ${HORAS_SIN_CONFIRMAR} horas sin confirmar tu video ${t}. Revisa la bandeja de entrada de la app antes de mandarlo otra vez.`
}

/** Job: pregunta a TikTok por los borradores abiertos y pone al día sus publicaciones. */
export async function revisarEntregasTikTok(knex: any, avisar: (texto: string) => Promise<any>, logger?: any) {
  const posts = await knex(T_POST)
    .whereRaw(`resultado->'tiktok'->>'entrega' in ('procesando', 'bandeja') and updated_at > now() - interval '8 days'`)
    .orderBy("updated_at", "desc")
    .limit(60)
    .select("id", "titulo", "estado", "resultado")
  if (!posts.length) return 0
  await publicaciones(knex, HETNA)
  const envios = await estadosDe(knex, HETNA, posts.map((p: any) => p.resultado.tiktok.envio).filter(Boolean))
  let n = 0
  for (const p of posts) {
    const r = p.resultado.tiktok
    const paso = pasoEntrega(r, envios.find((e: any) => e.id === r.envio))
    if (!paso) continue
    const cambio: any = { resultado: knex.raw(`jsonb_set(resultado::jsonb, '{tiktok}', ?::jsonb)`, [JSON.stringify(paso.resultado)]) }
    if (paso.aviso === "fallo") {
      cambio.estado = Object.entries(p.resultado).some(([red, x]: any) => red !== "tiktok" && x?.ok && !x.manual) ? "parcial" : "error"
      if (cambio.estado === "error") cambio.publicada_en = null
    }
    // updated_at no se toca: es la fecha de la publicación. Sólo gana quien ve el mismo resultado: no hay avisos dobles
    const hecho = await knex(T_POST)
      .where({ id: p.id, estado: p.estado })
      .whereRaw(`(resultado->'tiktok')::jsonb = ?::jsonb`, [JSON.stringify(r)])
      .update(cambio)
    if (!hecho) continue
    n++
    if (paso.aviso === "fallo") logger?.warn?.(`[social] ${p.id} tiktok: ${paso.resultado.error}`)
    if (paso.aviso) await avisar(textoAviso(paso.aviso, p.titulo, paso.resultado)).catch(() => {})
  }
  return n
}
