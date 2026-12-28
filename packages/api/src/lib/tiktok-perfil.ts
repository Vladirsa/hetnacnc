// TikTok de los talleres ligado a su perfil público de HETNA (pedido del dueño,
// 25 dic 2026). Se enciende solo con TIKTOK_AUDITADA=1; antes no cambia nada.
//
//   - Para subir videos, el taller debe tener completo su perfil público: así la
//     liga lleva a una página que vende.
//   - El taller PUEDE agregar su liga al texto con un botón, y editarla o borrarla.
//     Nunca se pone sola ni se exige: TikTok pide que la persona controle lo que
//     publica y prohíbe ligas o marcas nuestras en el video.
//   - Se cuentan las visitas al perfil que llegan de TikTok (sin datos personales).
import { HETNA } from "./tiktok"
import { ErrorTikTok } from "./tiktok-errores"

export const T_VISITA_TIKTOK = "hetna_tiktok_visita"
export const MIN_FOTOS = 3
const DIAS = 30
const SITIO = "hetnacnc.com/mx/talleres/"

const lleno = (v: unknown) => typeof v === "string" && !!v.trim()
type Falta = { es: string; en: string }

/** Lo que le falta al perfil público para usar TikTok (vacío = listo). */
export function faltaParaTikTok(s: { status?: string | null; metadata?: any } | null | undefined): Falta[] {
  const p = s?.metadata?.perfil || {}
  const f: Falta[] = []
  if (s?.status !== "open") f.push({ es: "que HETNA apruebe tu taller", en: "HETNA’s approval of your shop" })
  if ((!lleno(p.estado) && p.fuera_mx !== true) || !lleno(p.ciudad)) f.push({ es: "estado y ciudad", en: "state and city" })
  if (!(Array.isArray(p.servicios) && p.servicios.length)) f.push({ es: "servicios", en: "services" })
  if (!(Array.isArray(p.galeria) && p.galeria.length >= MIN_FOTOS)) f.push({ es: `${MIN_FOTOS} fotos en tu galería`, en: `${MIN_FOTOS} photos in your gallery` })
  return f
}

/** `texto` va en la publicación (corta: ahí no se puede tocar); `perfil`, en su perfil de TikTok (medida). */
export const ligasTaller = (handle: string) => ({
  texto: `${SITIO}${handle}`,
  perfil: `https://${SITIO}${handle}?utm_source=tiktok&utm_medium=perfil&utm_campaign=taller_${handle}`,
})

let lista = false
async function asegurar(knex: any) {
  if (lista) return
  await knex.raw(`create table if not exists ${T_VISITA_TIKTOK} (seller_id text not null, dia date not null, n integer not null default 0, primary key (seller_id, dia))`)
  lista = true
}

/** Suma una visita que llegó de TikTok. Un handle que no existe no guarda nada. */
export async function contarVisitaTikTok(knex: any, handle: unknown) {
  if (typeof handle !== "string" || !/^[a-z0-9][a-z0-9_-]{0,119}$/i.test(handle)) return
  await asegurar(knex)
  await knex.raw(
    `insert into ${T_VISITA_TIKTOK} (seller_id, dia, n) select id, current_date, 1 from seller where handle = ? and deleted_at is null
     on conflict (seller_id, dia) do update set n = ${T_VISITA_TIKTOK}.n + 1`,
    [handle]
  )
}

/** Para la pantalla del taller. */
export async function perfilTikTok(knex: any, sellerId: string) {
  const s = await knex("seller").where({ id: sellerId }).first("handle", "status", "metadata")
  if (!s) return null
  await asegurar(knex)
  const r = await knex.raw(`select coalesce(sum(n), 0)::int as n from ${T_VISITA_TIKTOK} where seller_id = ? and dia > current_date - ${DIAS}`, [sellerId])
  return { faltan: faltaParaTikTok(s), ligas: ligasTaller(s.handle), visitas: Number(r.rows[0]?.n || 0), dias: DIAS }
}

/** Para el Social Hub: qué talleres traen visitas desde TikTok. */
export async function visitasPorTaller(knex: any, dueno: string) {
  if (dueno !== HETNA) return []
  await asegurar(knex)
  const r = await knex.raw(
    `select s.name as nombre, s.handle, sum(v.n)::int as n from ${T_VISITA_TIKTOK} v join seller s on s.id = v.seller_id
     where v.dia > current_date - ${DIAS} group by s.id, s.name, s.handle order by n desc limit 20`
  )
  return r.rows as { nombre: string; handle: string; n: number }[]
}

export function exigirPerfil(faltan: Falta[]) {
  if (!faltan.length) return
  throw new ErrorTikTok("perfil_incompleto", {
    es: `Completa tu perfil de HETNA para usar TikTok. Falta: ${faltan.map((x) => x.es).join(", ")}.`,
    en: `Complete your HETNA profile to use TikTok. Missing: ${faltan.map((x) => x.en).join(", ")}.`,
  })
}
