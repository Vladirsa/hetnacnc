// Aviso único a los talleres aprobados: ya pueden publicar productos por WhatsApp
// (lib/producto-whatsapp.ts). Correo + notificación en el celular; NO se manda por
// WhatsApp para no gastar los mensajes del día. El botón abre el chat si ya
// verificó su número; si no, lo lleva a verificarlo. Una vez por taller, en lotes
// diarios; respeta las bajas y se salta a quien ya publicó así. Misma tabla de
// campañas que el aviso de catálogo. Se apaga con AVISO_VENDER_WHATSAPP=off.
import { T_AVISO_CATALOGO } from "./aviso-catalogo-talleres"
import { estaDeBaja, ligaBaja } from "./baja"
import { VENDOR_URL, boton, esc, marco } from "./licitacion"
import { pushATalleres } from "./push"
import { sendEmail } from "./resend"
import { T_WA, numeroHetna } from "./whatsapp"

export const CAMPANA_VENDER_WA = "vender-whatsapp-2026-12"
/** Lunes después de Navidad, 00:00 del centro de México. */
export const DESDE = new Date("2026-12-28T06:00:00Z")
const LOTE_DIA = Number(process.env.AVISO_VENDER_WHATSAPP_LOTE || 30)

export const ASUNTO = "Publica tus productos por WhatsApp: manda las fotos y listo"

export function correoVenderWhatsapp(nombre: string | undefined, o: { verificado: boolean; numero: string }) {
  const directo = o.verificado && o.numero
  const p = 'style="color:#40403A;line-height:1.5"'
  return marco(
    "Publica tus productos por WhatsApp",
    `<p ${p}>Hola${nombre ? ` ${esc(nombre)}` : ""}, ya puedes poner tus productos a la venta en HETNA desde WhatsApp, sin llenar formularios:</p>
     <ol style="color:#40403A;line-height:1.7;padding-left:20px">
       ${directo ? "" : "<li><b>Verifica tu WhatsApp</b> en tu panel. Sólo se hace una vez.</li>"}
       <li>Escribe <b>vender</b> al WhatsApp de HETNA.</li>
       <li>Manda de 1 a 10 fotos del producto.</li>
       <li>Contesta en un mensaje, escrito o de voz: qué es, precio, cuántas piezas tienes y cómo va empacado.</li>
       <li>Revisa el título y la descripción que te preparamos. Pide cambios o contesta <b>sí</b> para publicarlo.</li>
     </ol>
     <div style="background:#E8F4EC;border-radius:10px;padding:12px 14px;color:#14683F;line-height:1.5"><b>Ejemplo:</b> «Repisa de triplay de 60 cm, 450 pesos, tengo 5, caja mediana»</div>
     <p ${p}>Nada se publica sin tu sí, y el precio siempre es el que tú digas.</p>
     ${directo ? boton("Publicar por WhatsApp", `https://wa.me/${o.numero}?text=Vender`) : boton("Verificar mi WhatsApp", `${VENDOR_URL}/verificacion`)}
     <p style="color:#6B675C;font-size:12px;margin-top:18px;line-height:1.5">Por WhatsApp se publican productos físicos con un solo precio. Los archivos digitales y los productos con varias medidas se suben en tu panel: <a href="${VENDOR_URL}/publicar" style="color:#C2560A">Publicar producto</a>.</p>`
  )
}

export const avisoApagado = () => process.env.AVISO_VENDER_WHATSAPP === "off" || process.env.PRODUCTO_WHATSAPP === "0"

/** Manda el lote de hoy. */
export async function loteAvisoVenderWhatsapp(knex: any, logger?: any, o: { limite?: number; ahora?: Date } = {}) {
  const limite = o.limite ?? LOTE_DIA
  if (avisoApagado() || (o.ahora || new Date()) < DESDE) return { enviados: 0 }
  if (!(await knex.schema.hasTable(T_AVISO_CATALOGO))) {
    await knex.schema.createTable(T_AVISO_CATALOGO, (t: any) => {
      t.text("seller_id").notNullable()
      t.text("campana").notNullable()
      t.timestamp("enviado_en", { useTz: true }).notNullable().defaultTo(knex.fn.now())
      t.primary(["seller_id", "campana"])
    })
  }
  // Sólo aprobados: a los demás les llega cuando se apruebe su tienda
  const filas = (await knex("seller as s")
    .leftJoin(`${T_AVISO_CATALOGO} as a`, (j: any) => j.on("a.seller_id", "s.id").andOnVal("a.campana", CAMPANA_VENDER_WA))
    .whereNull("s.deleted_at")
    .where("s.status", "open")
    .whereNotNull("s.email")
    .whereNull("a.seller_id")
    .whereRaw(`coalesce((s.metadata->>'prueba')::boolean, false) = false`)
    .orderBy("s.created_at", "asc")
    .limit(limite * 4)
    .select("s.id", "s.name", "s.email")) as { id: string; name: string; email: string }[]
  if (!filas.length) return { enviados: 0 }

  const ids = filas.map((f) => f.id)
  const buscar = async (tabla: string, filtro: (q: any) => any) =>
    new Set<string>((await knex.schema.hasTable(tabla)) ? (await filtro(knex(tabla).whereIn("seller_id", ids)).select("seller_id")).map((x: any) => x.seller_id) : [])
  const verificados = await buscar(T_WA, (q) => q.whereNotNull("verificado_en"))
  const yaPublicaron = await buscar("hetna_wa_producto_uso", (q) => q.where("publicados", ">", 0))

  const avisados: string[] = []
  const marcar = (id: string) => knex(T_AVISO_CATALOGO).insert({ seller_id: id, campana: CAMPANA_VENDER_WA }).onConflict(["seller_id", "campana"]).ignore()
  for (const f of filas) {
    if (avisados.length >= limite) break
    const correo = String(f.email).trim().toLowerCase()
    try {
      if (yaPublicaron.has(f.id) || (await estaDeBaja(knex, correo))) {
        await marcar(f.id)
        continue
      }
      const r = await sendEmail({ to: correo, bajaUrl: ligaBaja(correo), subject: ASUNTO, html: correoVenderWhatsapp(f.name, { verificado: verificados.has(f.id), numero: numeroHetna() }) })
      if (!r.sent) {
        if (r.configuracion || /quota|limit|429/i.test(String(r.reason || ""))) break
        continue
      }
      avisados.push(f.id)
      await marcar(f.id)
      await new Promise((ok) => setTimeout(ok, 700))
    } catch (e) {
      logger?.warn?.(`[aviso-vender] ${(e as Error).message}`)
    }
  }
  if (avisados.length) {
    await pushATalleres(
      knex,
      avisados,
      { titulo: "Publica por WhatsApp 📸", cuerpo: "Manda las fotos y el precio; nosotros escribimos el título y la descripción.", url: "/seller/publicar", etiqueta: CAMPANA_VENDER_WA },
      logger,
      { whatsapp: false }
    ).catch(() => null)
  }
  return { enviados: avisados.length }
}
