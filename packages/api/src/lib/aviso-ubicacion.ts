// Correo único a los talleres aprobados que no han puesto su estado: sin él no
// salen en el mapa de /talleres ni cuando un cliente busca por estado (24 dic 2026:
// 11 de 19). El registro de la página ya lo exige; quien entra por /seller o por la
// app del Cotizador todavía puede quedar sin él, y a ésos les llega 2 días después
// de registrarse. Una vez por taller (misma tabla de campañas que el aviso de
// catálogo), respeta las bajas, sin WhatsApp. Se apaga con AVISO_UBICACION=off.
import { T_AVISO_CATALOGO } from "./aviso-catalogo-talleres"
import { estaDeBaja, ligaBaja } from "./baja"
import { correosDeLaCasa } from "./cuentas-casa"
import { normalizarEstado } from "./estado-mx"
import { VENDOR_URL, boton, esc, marco } from "./licitacion"
import { sendEmail } from "./resend"

export const CAMPANA_UBICACION = "ubicacion-2026-12"
/** Miércoles 30 de diciembre, 00:00 del centro: dos días después del aviso de vender por WhatsApp. */
export const DESDE = new Date("2026-12-30T06:00:00Z")
const LOTE_DIA = Number(process.env.AVISO_UBICACION_LOTE || 30)
const ESPERA_MS = 2 * 86_400_000

export const ASUNTO = "¿En qué ciudad está tu taller? Así sales en el mapa de HETNA"

/** Misma regla que el mapa (MapaTalleres.tsx: estadoValido). Quien está o vende desde otro país no lleva estado. */
export function faltaUbicacion(perfil: Record<string, any> | null | undefined): boolean {
  if (perfil?.importacion?.pais || perfil?.fuera_mx === true) return false
  return !normalizarEstado(perfil?.estado)
}

export function correoUbicacion(nombre: string | undefined) {
  const p = 'style="color:#40403A;line-height:1.5"'
  return marco(
    "Falta tu ciudad y tu estado",
    `<p ${p}>Hola${nombre ? ` ${esc(nombre)}` : ""}, ya estás en la red de HETNA, pero en tu perfil falta tu ubicación. Por eso todavía no sales en el mapa de talleres ni cuando un cliente busca por estado.</p>
     <p ${p}>Son dos datos:</p>
     <ol style="color:#40403A;line-height:1.7;padding-left:20px">
       <li>Abre tu perfil con el botón de abajo.</li>
       <li>En <b>Ubicación</b>, escribe tu ciudad y elige tu estado.</li>
       <li>Toca <b>Guardar perfil</b>.</li>
     </ol>
     <p ${p}>¿Tu taller está en otro país? En Estado elige <b>Fuera de México</b>.</p>
     ${boton("Poner mi ubicación", `${VENDOR_URL}/perfil-taller#ubicacion`)}
     <p style="color:#6B675C;font-size:13px;margin-top:18px;line-height:1.5">El mapa sólo muestra cuántos talleres hay por estado y municipio. Tu dirección y tu teléfono no se publican.</p>`
  )
}

export const avisoApagado = () => process.env.AVISO_UBICACION === "off"

/** Manda el lote de hoy. */
export async function loteAvisoUbicacion(knex: any, logger?: any, o: { limite?: number; ahora?: Date; pausaMs?: number } = {}) {
  const limite = o.limite ?? LOTE_DIA
  const ahora = o.ahora || new Date()
  if (avisoApagado() || ahora < DESDE) return { enviados: 0 }
  if (!(await knex.schema.hasTable(T_AVISO_CATALOGO))) {
    await knex.schema.createTable(T_AVISO_CATALOGO, (t: any) => {
      t.text("seller_id").notNullable()
      t.text("campana").notNullable()
      t.timestamp("enviado_en", { useTz: true }).notNullable().defaultTo(knex.fn.now())
      t.primary(["seller_id", "campana"])
    })
  }
  const filas = (await knex("seller as s")
    .leftJoin(`${T_AVISO_CATALOGO} as a`, (j: any) => j.on("a.seller_id", "s.id").andOnVal("a.campana", CAMPANA_UBICACION))
    .whereNull("s.deleted_at")
    .where("s.status", "open")
    .whereNotNull("s.email")
    .whereNull("a.seller_id")
    .where("s.created_at", "<", new Date(ahora.getTime() - ESPERA_MS))
    .whereRaw(`coalesce((s.metadata->>'prueba')::boolean, false) = false`)
    .orderBy("s.created_at", "asc")
    .select("s.id", "s.name", "s.email", knex.raw("s.metadata->'perfil' as perfil"))) as { id: string; name: string; email: string; perfil: Record<string, any> | null }[]

  const casa = correosDeLaCasa()
  // Proveedores que se registraron en /sell-in-mexico: su país quedó en ese registro
  const extranjeros = new Set<string>(
    (await knex.schema.hasTable("hetna_taller_prospecto"))
      ? (await knex("hetna_taller_prospecto").whereRaw(`datos->'servicios' @> '["proveedor_extranjero"]'::jsonb`).select("email")).map((x: any) => String(x.email).toLowerCase())
      : []
  )
  let enviados = 0
  const marcar = (id: string) => knex(T_AVISO_CATALOGO).insert({ seller_id: id, campana: CAMPANA_UBICACION }).onConflict(["seller_id", "campana"]).ignore()
  for (const f of filas) {
    if (enviados >= limite) break
    const correo = String(f.email).trim().toLowerCase()
    if (!faltaUbicacion(f.perfil) || casa.includes(correo) || extranjeros.has(correo)) continue
    try {
      if (await estaDeBaja(knex, correo)) {
        await marcar(f.id)
        continue
      }
      const r = await sendEmail({ to: correo, bajaUrl: ligaBaja(correo), subject: ASUNTO, html: correoUbicacion(f.name) })
      if (!r.sent) {
        if (r.configuracion || /quota|limit|429/i.test(String(r.reason || ""))) break
        continue
      }
      enviados++
      await marcar(f.id)
      await new Promise((ok) => setTimeout(ok, o.pausaMs ?? 700))
    } catch (e) {
      logger?.warn?.(`[aviso-ubicacion] ${(e as Error).message}`)
    }
  }
  return { enviados }
}
