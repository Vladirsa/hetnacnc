// Invitación única a los talleres para que suban sus certificados (28 dic 2026):
// ISO, soldadura, carta de distribuidor… Al aprobarlos salen en su página, en el
// directorio y junto a sus propuestas (lib/confianza.ts). A la fecha ninguno
// tenía uno publicado.
//
// Correo + aviso en el panel + WhatsApp sólo a quien verificó su número
// (pushATalleres). Una vez por taller, en lotes diarios, respeta las bajas y no
// le escribe a quien ya subió uno. Antes de invitar comprueba que el almacén
// acepta archivos: con Backblaze lleno, a todos les fallaría la subida.
// Misma tabla de campañas del aviso de catálogo. Se apaga con AVISO_CERTIFICADOS=off.
import { T_AVISO_CATALOGO } from "./aviso-catalogo-talleres"
import { borrarArchivoDefinitivo, uploadFile } from "./backblaze"
import { estaDeBaja, ligaBaja } from "./baja"
import { PRECIO_VERIFICACION_GRATIS, T_CERT, asegurarCertificaciones, debePagarVerificacion } from "./confianza"
import { VENDOR_URL, boton, esc, marco } from "./licitacion"
import { planComision } from "./licitacion-cobro"
import { pushATalleres } from "./push"
import { sendEmail } from "./resend"

export const CAMPANA_CERT = "certificados-2026-12"
/** Primer día de envío: el 28 de diciembre un aviso así parece broma de los Inocentes. */
export const ARRANQUE_CERT = Date.parse("2026-12-29T06:00:00Z")
const LOTE_DIA = Number(process.env.AVISO_CERTIFICADOS_LOTE || 60)

export function correoCertificados(nombre: string | null | undefined, paga: boolean) {
  const p = (t: string) => `<p style="color:#40403A;line-height:1.55;margin:0 0 12px">${t}</p>`
  return {
    asunto: "¿Tu taller tiene certificados? Muéstralos en tu página de HETNA",
    html: marco(
      "Muestra los certificados de tu taller",
      p(`Hola${nombre ? ` ${esc(nombre)}` : ""},`) +
        p("Ya puedes mostrar los certificados de tu taller en HETNA. Salen en tu página, en el directorio y junto a tus propuestas, para que el cliente los vea al comparar precios.") +
        `<p style="color:#40403A;margin:0 0 6px"><b>Qué puedes subir</b></p>
         <ul style="color:#40403A;line-height:1.7;padding-left:20px;margin:0 0 12px">
           <li>ISO 9001, ISO 14001, ISO 13485, AS9100 o IATF 16949</li>
           <li>Certificación de soldadura (AWS u otra)</li>
           <li>Carta de distribuidor autorizado de una marca</li>
           <li>C-TPAT / OEA u otra certificación</li>
         </ul>` +
        p("Entra a tu panel, a <b>Verificación</b>, y baja a <b>Certificaciones</b>. Elige el tipo, escribe quién lo emitió y hasta cuándo vale, y sube el PDF o una foto donde se lea bien (máximo 15 MB).") +
        p("Lo revisamos y te avisamos si quedó aprobado o qué falta corregir. El cliente nunca ve tu documento, sólo el nombre del certificado, quién lo emitió y su vigencia.") +
        p(
          paga
            ? `<b>Costo:</b> la revisión va incluida en los planes Taller, Pro e Industrial. En el plan Gratis es un pago único de $${PRECIO_VERIFICACION_GRATIS} MXN, que incluye también la verificación de tu taller.`
            : "<b>Costo:</b> ninguno, la revisión ya va incluida en tu cuenta."
        ) +
        boton("Subir mi certificado", `${VENDOR_URL}/verificacion`) +
        `<p style="color:#6B675C;font-size:12.5px;margin:16px 0 0">Tener certificados te ayuda a salir más arriba en el directorio, pero no cambia tu calificación: ésa sale sólo de tus trabajos. Si no tienes, puedes seguir cotizando igual.</p>`
    ),
  }
}

/** ¿El almacén acepta archivos? Sube uno de unos bytes y lo borra. */
async function almacenDisponible(): Promise<{ ok: boolean; motivo?: string }> {
  const clave = "certificaciones/_prueba-de-espacio.txt"
  const r = await uploadFile(Buffer.from("ok"), clave, "text/plain").catch((e) => ({ ok: false as const, reason: (e as Error).message }))
  if (!r.ok) return { ok: false, motivo: r.reason }
  await borrarArchivoDefinitivo(clave).catch(() => null)
  return { ok: true }
}

async function pendientes(knex: any, limite: number) {
  return (await knex("seller as s")
    .leftJoin(`${T_AVISO_CATALOGO} as a`, (j: any) => j.on("a.seller_id", "s.id").andOnVal("a.campana", CAMPANA_CERT))
    .whereNull("s.deleted_at")
    .whereNotNull("s.email")
    .where("s.status", "open")
    .whereNull("a.seller_id")
    .whereNotExists(knex(`${T_CERT} as c`).whereRaw("c.seller_id = s.id").select(knex.raw("1")))
    .whereRaw(`coalesce(s.metadata->'perfil'->>'tipo_cuenta', 'taller') <> 'artesano'`)
    .whereRaw(`coalesce((s.metadata->>'prueba')::boolean, false) = false`)
    .orderBy("s.created_at", "asc")
    .limit(limite)
    .select("s.id", "s.name", "s.email", "s.metadata")) as any[]
}

const REAL = { correo: sendEmail, push: pushATalleres, almacen: almacenDisponible, plan: planComision, pausa: 700 }

/** Manda el lote de hoy. `con` y `ahora` se reemplazan en las pruebas. */
export async function loteAvisoCertificados(knex: any, logger?: any, con: Partial<typeof REAL> = {}, ahora = Date.now()) {
  const { correo, push, almacen, plan, pausa } = { ...REAL, ...con }
  if ((process.env.AVISO_CERTIFICADOS || "").toLowerCase() === "off") return { enviados: 0, motivo: "apagado" }
  if (ahora < ARRANQUE_CERT) return { enviados: 0, motivo: "todavía no empieza" }
  await asegurarCertificaciones(knex)
  await knex.raw(
    `create table if not exists ${T_AVISO_CATALOGO} (seller_id text not null, campana text not null, enviado_en timestamptz not null default now(), primary key (seller_id, campana))`
  )
  const filas = await pendientes(knex, LOTE_DIA)
  if (!filas.length) return { enviados: 0 }
  const espacio = await almacen()
  if (!espacio.ok) {
    logger?.warn?.(`[aviso-certificados] no se invita hoy: el almacén no acepta archivos (${espacio.motivo})`)
    return { enviados: 0, motivo: "almacén" }
  }

  const marcar = (id: string) => knex(T_AVISO_CATALOGO).insert({ seller_id: id, campana: CAMPANA_CERT }).onConflict(["seller_id", "campana"]).ignore()
  const avisados: string[] = []
  for (const f of filas) {
    const a = String(f.email).trim().toLowerCase()
    try {
      if (await estaDeBaja(knex, a)) {
        await marcar(f.id)
        continue
      }
      const paga = debePagarVerificacion(await plan(f).catch(() => "gratis"), f)
      const { asunto, html } = correoCertificados(f.name, paga)
      const r = await correo({ to: a, bajaUrl: ligaBaja(a), subject: asunto, html })
      if (!r.sent) {
        if (r.configuracion || /quota|limit|429/i.test(String(r.reason || ""))) break
        continue
      }
      await marcar(f.id)
      avisados.push(f.id)
      await new Promise((ok) => setTimeout(ok, pausa))
    } catch (e) {
      logger?.warn?.(`[aviso-certificados] ${(e as Error).message}`)
    }
  }
  if (avisados.length) {
    await push(
      knex,
      avisados,
      { titulo: "¿Tienes ISO u otro certificado? 🎖", cuerpo: "Súbelo y, al aprobarlo, sale en tu página y junto a tus propuestas.", url: "/seller/verificacion", etiqueta: CAMPANA_CERT },
      logger
    )
  }
  return { enviados: avisados.length }
}
