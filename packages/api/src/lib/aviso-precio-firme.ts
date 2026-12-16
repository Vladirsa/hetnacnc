// Invitación a los talleres para activar el «Precio firme» (lib/precio-firme.ts):
// sin talleres inscritos, quien diseña en el Estudio o sube su archivo en /cotizar
// no ve ningún precio para pagar al momento y le toca esperar propuestas.
//
// Un correo por taller (corte láser, router, plasma o impresión 3D) que todavía no
// lo tiene activo, con liga a su panel (Precio firme), que le explica qué hacer
// tenga o no la app del Cotizador. Aviso en su panel y WhatsApp verificado con
// pushATalleres. Una sola vez por campaña, en lotes diarios, respeta las bajas.
// Se apaga con AVISO_PRECIO_FIRME=off.
import { estaDeBaja, ligaBaja } from "./baja"
import { VENDOR_URL, boton, esc, marco } from "./licitacion"
import { T_PRECIO_FIRME, asegurarPrecioFirme, HORAS_CONFIRMAR } from "./precio-firme"
import { pushATalleres } from "./push"
import { sendEmail } from "./resend"

export const T_AVISO_PF = "hetna_aviso_precio_firme"
export const CAMPANA_PF = "precio-firme-2026-12"
const LOTE_DIA = Number(process.env.AVISO_PRECIO_FIRME_LOTE || 60)

let lista = false
async function asegurar(knex: any) {
  if (lista) return
  if (!(await knex.schema.hasTable(T_AVISO_PF))) {
    await knex.schema
      .createTable(T_AVISO_PF, (t: any) => {
        t.text("seller_id").notNullable()
        t.text("campana").notNullable()
        t.timestamp("enviado_en", { useTz: true }).notNullable().defaultTo(knex.fn.now())
        t.primary(["seller_id", "campana"])
      })
      .catch(async (e: unknown) => {
        if (!(await knex.schema.hasTable(T_AVISO_PF))) throw e
      })
  }
  lista = true
}

/** ¿El taller hace algo que tiene precio firme? (servicios de su perfil). Pura. */
export function haceServicioPF(perfil: any): boolean {
  const s: unknown[] = Array.isArray(perfil?.servicios) ? perfil.servicios : []
  return s.some((x) => /l[aá]ser|router|plasma|impres|3d|cnc/i.test(String(x)))
}

export function correoPrecioFirme(nombre?: string | null) {
  const p = (t: string) => `<p style="color:#40403A;line-height:1.55;margin:0 0 12px">${t}</p>`
  return {
    asunto: "Que te paguen al momento en HETNA: activa tu precio firme",
    html: marco(
      "Cobra al instante con tu precio firme",
      p(`Hola${nombre ? ` ${esc(nombre)}` : ""},`) +
        p("Hoy, cuando un cliente sube su archivo en HETNA o lo manda a fabricar desde una herramienta de diseño, tiene que esperar propuestas. Con el <b>precio firme</b> ve tu precio en ese momento, calculado con <b>tus tarifas</b> de la app del Cotizador, y paga ahí mismo.") +
        p(`Tú eliges qué trabajos ofreces (corte láser, router, plasma o impresión 3D) y en cuántos días entregas. Cuando te llega un pedido pagado tienes ${HORAS_CONFIRMAR} horas para confirmarlo; si no puedes, se le ofrece a otro taller.`) +
        boton("Activar mi precio firme", `${VENDOR_URL}/precio-firme`) +
        `<p style="color:#6B675C;font-size:12.5px;margin:16px 0 0">Panel del taller → Precio firme. Si todavía no usas la app del Cotizador, ahí mismo te dice cómo empezar. La comisión es la misma de siempre.</p>`
    ),
  }
}

async function pendientes(knex: any, limite: number) {
  return (await knex("seller as s")
    .leftJoin(`${T_AVISO_PF} as a`, (j: any) => j.on("a.seller_id", "s.id").andOnVal("a.campana", CAMPANA_PF))
    .leftJoin(`${T_PRECIO_FIRME} as pf`, "pf.seller_id", "s.id")
    .whereNull("s.deleted_at")
    .whereNotNull("s.email")
    .whereNull("a.seller_id")
    .where((q: any) => q.whereNull("pf.seller_id").orWhere("pf.activo", false))
    .whereRaw(`coalesce(s.metadata->'perfil'->>'tipo_cuenta', 'taller') <> 'proveedor'`)
    .whereRaw(`coalesce((s.metadata->>'prueba')::boolean, false) = false`)
    .orderBy("s.created_at", "asc")
    .limit(limite * 4)
    .select("s.id", "s.name", "s.email", "s.metadata")) as any[]
}

/** Manda el lote de hoy. `probar`: no manda nada, sólo dice a quién le tocaría. */
export async function loteAvisoPrecioFirme(knex: any, logger?: any, o: { limite?: number; probar?: boolean } = {}) {
  if ((process.env.AVISO_PRECIO_FIRME || "").toLowerCase() === "off") return { enviados: 0, tocaria: [] as string[], motivo: "apagado" }
  const limite = o.limite ?? LOTE_DIA
  await asegurarPrecioFirme(knex)
  await asegurar(knex)
  const filas = await pendientes(knex, limite)
  const marcar = (id: string) => knex(T_AVISO_PF).insert({ seller_id: id, campana: CAMPANA_PF }).onConflict(["seller_id", "campana"]).ignore()
  let enviados = 0
  const avisados: string[] = []
  const tocaria: string[] = []
  for (const f of filas) {
    if (enviados >= limite || tocaria.length >= limite) break
    if (!haceServicioPF(f.metadata?.perfil)) {
      if (!o.probar) await marcar(f.id)
      continue
    }
    const correo = String(f.email).trim().toLowerCase()
    try {
      if (await estaDeBaja(knex, correo).catch(() => false)) {
        if (!o.probar) await marcar(f.id)
        continue
      }
      if (o.probar) {
        tocaria.push(f.name || f.id)
        continue
      }
      const { asunto, html } = correoPrecioFirme(f.name)
      const r = await sendEmail({ to: correo, bajaUrl: ligaBaja(correo), subject: asunto, html })
      if (!r.sent) {
        if (r.configuracion || /quota|limit|429/i.test(String(r.reason || ""))) break
        continue
      }
      await marcar(f.id)
      enviados++
      avisados.push(f.id)
      await new Promise((ok) => setTimeout(ok, 700))
    } catch (e) {
      logger?.warn?.(`[aviso-precio-firme] ${(e as Error).message}`)
    }
  }
  if (avisados.length) {
    await pushATalleres(
      knex,
      avisados,
      { titulo: "Cobra al instante con tu precio firme 💳", cuerpo: "Los clientes ven tu precio con tus tarifas y pagan en ese momento. Actívalo en tu panel.", url: "/seller/precio-firme", etiqueta: CAMPANA_PF },
      logger
    ).catch(() => null)
  }
  return { enviados, tocaria }
}
