// Series de YouTube programadas a mano (por ejemplo, las 20 prácticas de Muebles).
// El tope general del Social Hub (lib/social-hub.ts) cuida a Facebook, Instagram y las demás: mueve lo
// que choca y descarta lo que tiene más de 4 días de creado. Una serie se programa con semanas de
// anticipación, así que se perdería casi toda. Aquí sale en la fecha que eligió el dueño.
// La serie también puede salir en Facebook e Instagram (29 dic 2026): si lleva video y va a YouTube,
// conserva su fecha; antes, al sumarle una red, volvía al tope general y se descartaba.
// Corre antes que publicarPendientes (jobs/social-hub-publicar.ts).
import { T_POST, dentroDeHorario, horaEn, leerConfig, publicar, zonaDe } from "./social-hub"

const DIA = 24 * 3600_000

/** Redes que puede llevar una serie además de YouTube. */
const REDES_SERIE = ["youtube", "facebook", "instagram"]

const llevaVideo = (medios: unknown) => {
  const m = Array.isArray(medios) ? medios[0] : null
  return m?.tipo === "video" || /\.(mp4|mov|webm)(\?|$)/i.test(String(m?.url || ""))
}

/** Programada a mano (sin fuente automática) para YouTube; con Facebook o Instagram, sólo si lleva video. */
export const esSerieYoutube = (p: { origen?: string | null; fuente?: string | null; redes?: unknown; medios?: unknown }) => {
  if (p.origen !== "manual" || p.fuente || !Array.isArray(p.redes) || !p.redes.includes("youtube")) return false
  if (!p.redes.every((x) => REDES_SERIE.includes(x))) return false
  return p.redes.every((x) => x === "youtube") || llevaVideo(p.medios)
}

/** Publica la que ya toca. Si se juntaron varias (servidor apagado), las demás pasan a los días que siguen. */
export async function publicarSerieYoutube(knex: any, logger?: any): Promise<number> {
  const filas = await knex(T_POST)
    .where({ estado: "programada", origen: "manual" })
    .where("programada_para", "<=", knex.fn.now())
    .where((q: any) => q.whereNull("mercado").orWhere("mercado", "mx"))
    .orderBy("programada_para")
    .select("id", "origen", "fuente", "redes", "medios", "mercado")
  const serie = filas.filter(esSerieYoutube)
  if (!serie.length) return 0
  const { horario } = await leerConfig(knex)
  const zona = zonaDe("mx")
  const hora = horaEn(new Date(), zona)
  const abierto = hora >= horario.desde && hora < horario.hasta
  for (const [i, p] of serie.entries()) {
    if (i === 0 && abierto) continue
    const cuando = dentroDeHorario(new Date(Date.now() + i * DIA), horario, zona)
    await knex(T_POST).where({ id: p.id, estado: "programada" }).update({ programada_para: cuando })
  }
  if (!abierto) return 0
  await publicar(knex, serie[0].id, logger)
  return 1
}
