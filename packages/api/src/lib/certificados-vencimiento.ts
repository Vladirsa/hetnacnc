// Vencimiento de los certificados que HETNA aprobó (lib/confianza.ts).
//
// Antes sólo se comparaba la fecha al pintar el perfil: el taller no se enteraba
// y su certificado vencido seguía contando para el orden en las listas. Una vez
// al día (jobs/certificados-vencimiento.ts):
//   · 30 días antes: se le avisa para que suba el nuevo.
//   · Al vencer: se quita del perfil y se le avisa.
// Cada aviso sale una sola vez y no sale si ya subió la renovación.
import { T_CERT, asegurarCertificaciones, nombreCert, sincronizarCertificacionesPerfil } from "./confianza"
import { VENDOR_URL, boton, esc, marco } from "./licitacion"
import { pushATalleres } from "./push"
import { sendEmail } from "./resend"

const DIA = 86_400_000
export const DIAS_AVISO = 30
/** Vencidas hace más de esto se quitan del perfil, pero ya no se avisa. */
export const DIAS_AVISO_VENCIDA = 30

const dia = (v: unknown) => Math.floor(new Date(v as string).getTime() / DIA)

/** Qué toca hacer hoy con un certificado aprobado. Pura. */
export function queToca(
  c: { vigencia?: unknown; aviso_por_vencer_en?: unknown; aviso_vencida_en?: unknown },
  renovado: boolean,
  ahora = Date.now()
): "por_vencer" | "vencida" | "vencida_sin_aviso" | null {
  if (!c.vigencia) return null
  const faltan = dia(c.vigencia) - Math.floor(ahora / DIA)
  // El último día todavía vale (igual que certVigente)
  if (faltan < 0) {
    if (c.aviso_vencida_en) return null
    return renovado || -faltan > DIAS_AVISO_VENCIDA ? "vencida_sin_aviso" : "vencida"
  }
  return faltan <= DIAS_AVISO && !c.aviso_por_vencer_en && !renovado ? "por_vencer" : null
}

/** ¿Ya subió otro igual que vence después (en revisión o aprobado)? Pura. */
export const yaRenovo = (c: any, todas: any[]) =>
  todas.some(
    (o) =>
      o.id !== c.id && o.seller_id === c.seller_id && o.tipo === c.tipo && o.estado !== "rechazada" &&
      nombreCert(o).trim().toLowerCase() === nombreCert(c).trim().toLowerCase() &&
      (!o.vigencia || new Date(o.vigencia).getTime() > new Date(c.vigencia).getTime())
  )

const fechaLarga = (v: unknown) =>
  new Date(v as string).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })

export async function revisarVencimientos(
  knex: any,
  logger?: any,
  // Se reemplazan en las pruebas
  enviar: { push: typeof pushATalleres; correo: typeof sendEmail } = { push: pushATalleres, correo: sendEmail }
) {
  await asegurarCertificaciones(knex)
  const todas = (await knex(T_CERT).whereNot({ estado: "rechazada" })) as any[]
  const r = { por_vencer: 0, vencidas: 0 }
  for (const c of todas) {
    if (c.estado !== "aprobada") continue
    const toca = queToca(c, yaRenovo(c, todas))
    if (!toca) continue
    try {
      // La marca va primero y con condición: si dos procesos corren a la vez, sólo uno avisa
      const campo = toca === "por_vencer" ? "aviso_por_vencer_en" : "aviso_vencida_en"
      const mio = await knex(T_CERT).where({ id: c.id, estado: "aprobada" }).whereNull(campo).update({ [campo]: knex.fn.now() })
      if (!mio) continue
      if (toca !== "por_vencer") {
        await sincronizarCertificacionesPerfil(knex, c.seller_id)
        r.vencidas++
      } else r.por_vencer++
      if (toca === "vencida_sin_aviso") continue

      const taller = await knex("seller").where({ id: c.seller_id }).whereNull("deleted_at").first("email", "status", "metadata")
      if (!taller || taller.status === "terminated" || taller.metadata?.prueba === true) continue
      const nombre = nombreCert(c)
      const vencio = toca === "vencida"
      const titulo = vencio ? "Tu certificado venció" : "Tu certificado está por vencer"
      const cuando = fechaLarga(c.vigencia)
      await enviar.push(
        knex,
        [c.seller_id],
        {
          titulo,
          cuerpo: vencio ? `${nombre} venció el ${cuando} y ya no sale en tu perfil. Sube el nuevo.` : `${nombre} vence el ${cuando}. Sube el nuevo para que siga en tu perfil.`,
          url: "/seller/verificacion",
          etiqueta: `cert-${toca}-${c.id}`,
        },
        logger
      )
      if (taller.email) {
        await enviar.correo({
          to: taller.email,
          subject: vencio ? `${nombre} ya no sale en tu perfil: venció` : `${nombre} vence el ${cuando}`,
          html: marco(
            titulo,
            `<p style="color:#40403A">${
              vencio
                ? `<b>${esc(nombre)}</b> venció el ${cuando}, así que lo quitamos de tu página de HETNA. Si ya lo renovaste, sube el documento nuevo y, cuando lo revisemos, vuelve a aparecer.`
                : `<b>${esc(nombre)}</b> vence el ${cuando}. Ese día se quita solo de tu página de HETNA. Si ya lo renovaste, sube desde ahora el documento nuevo para que no deje de verse.`
            }</p>` + boton("Subir el certificado nuevo", `${VENDOR_URL}/verificacion`)
          ),
        })
      }
    } catch (e) {
      logger?.warn?.(`[certificados] ${c.id}: ${(e as Error).message}`)
    }
  }
  return r
}
