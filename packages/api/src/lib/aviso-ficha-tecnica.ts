// Aviso único a los talleres para que llenen su «Ficha técnica» (1 dic 2026):
// tolerancias, tamaño máximo de pieza, capacidad, inspección, formatos que
// reciben, industrias y documentos. Se ve en su página pública, pestaña
// Capacidades. Correo + aviso en el panel + WhatsApp sólo a quien verificó su
// número (pushATalleres). Una vez por taller, en lotes diarios por la cuota de
// correos, respeta las bajas y no le escribe a quien ya la llenó.
// Usa la misma tabla de campañas del aviso de catálogo. Se apaga con AVISO_FICHA_TECNICA=off.
import { estaDeBaja, ligaBaja } from "./baja"
import { STORE_URL, VENDOR_URL, boton, esc, marco } from "./licitacion"
import { pushATalleres } from "./push"
import { sendEmail } from "./resend"
import { T_AVISO_CATALOGO } from "./aviso-catalogo-talleres"

export const CAMPANA_FICHA = "ficha-tecnica-2026-12"
const LOTE_DIA = Number(process.env.AVISO_FICHA_TECNICA_LOTE || 60)

const lleno = (v: unknown) =>
  Array.isArray(v) ? v.length > 0 : typeof v === "boolean" ? v : typeof v === "number" ? v > 0 : typeof v === "string" ? v.trim() !== "" : false

/** ¿El taller ya puso algo en su ficha técnica? Pura. */
export function tieneFichaTecnica(perfil: any): boolean {
  const t = perfil?.tecnica
  if (!t || typeof t !== "object") return false
  return Object.values(t).some(lleno)
}

export function correoFichaTecnica(nombre?: string, handle?: string) {
  const pagina = handle ? `${STORE_URL}/mx/talleres/${encodeURIComponent(handle)}?tab=capacidades` : ""
  return marco(
    "Tu página de taller ahora tiene «Ficha técnica»",
    `<p style="color:#40403A;line-height:1.5">Hola${nombre ? ` ${esc(nombre)}` : ""}, agregamos a tu página de HETNA una sección de datos técnicos, como la que revisan los compradores industriales antes de mandar a hacer una pieza. Hoy tu ficha está vacía.</p>
     <p style="color:#40403A;line-height:1.5;margin-bottom:6px">Puedes llenar:</p>
     <ul style="color:#40403A;line-height:1.7;padding-left:20px;margin-top:0">
       <li>Tolerancia que manejas y tamaño y espesor máximo de pieza</li>
       <li>Pedido mínimo, capacidad al mes, turnos y volúmenes (prototipo, lote, serie)</li>
       <li>Cómo inspeccionas (calibrador, micrómetro, CMM…) y formatos que recibes (DXF, STEP, STL…)</li>
       <li>Software, industrias que atiendes y documentos que entregas (certificado de material, reporte de inspección…)</li>
       <li>Si aceptas urgentes y si firmas convenio de confidencialidad</li>
     </ul>
     <p style="color:#40403A;line-height:1.5">El área de trabajo máxima se calcula sola con las máquinas que ya registraste. Pon sólo lo que de verdad puedes cumplir: el cliente lo ve tal como lo escribes.</p>
     ${boton("Llenar mi ficha técnica", `${VENDOR_URL}/perfil-taller`)}
     <p style="color:#6B675C;font-size:12px;margin-top:18px">Panel del taller → Perfil del taller → Ficha técnica. Toma unos 5 minutos.${pagina ? ` Así se ve tu página: <a href="${pagina}" style="color:#C2560A">${esc(pagina)}</a>` : ""}</p>`
  )
}

async function pendientes(knex: any, limite: number) {
  return (await knex("seller as s")
    .leftJoin(`${T_AVISO_CATALOGO} as a`, (j: any) => j.on("a.seller_id", "s.id").andOnVal("a.campana", CAMPANA_FICHA))
    .whereNull("s.deleted_at")
    .whereNotNull("s.email")
    .whereNull("a.seller_id")
    .whereRaw(`coalesce(s.metadata->'perfil'->>'tipo_cuenta', 'taller') not in ('proveedor', 'artesano')`)
    .whereRaw(`coalesce((s.metadata->>'prueba')::boolean, false) = false`)
    .orderBy("s.created_at", "asc")
    .limit(limite * 4)
    .select("s.id", "s.name", "s.handle", "s.email", "s.metadata")) as any[]
}

/** Manda el lote de hoy. */
export async function loteAvisoFichaTecnica(knex: any, logger?: any, limite = LOTE_DIA) {
  if (process.env.AVISO_FICHA_TECNICA === "off") return { enviados: 0, motivo: "apagado" }
  if (!(await knex.schema.hasTable(T_AVISO_CATALOGO))) {
    await knex.schema.createTable(T_AVISO_CATALOGO, (t: any) => {
      t.text("seller_id").notNullable()
      t.text("campana").notNullable()
      t.timestamp("enviado_en", { useTz: true }).notNullable().defaultTo(knex.fn.now())
      t.primary(["seller_id", "campana"])
    })
  }
  const filas = await pendientes(knex, limite)
  let enviados = 0
  const avisados: string[] = []
  const marcar = (id: string) => knex(T_AVISO_CATALOGO).insert({ seller_id: id, campana: CAMPANA_FICHA }).onConflict(["seller_id", "campana"]).ignore()
  for (const f of filas) {
    if (enviados >= limite) break
    // Quien ya la llenó no recibe nada
    if (tieneFichaTecnica(f.metadata?.perfil)) {
      await marcar(f.id)
      continue
    }
    const correo = String(f.email).trim().toLowerCase()
    try {
      if (await estaDeBaja(knex, correo).catch(() => false)) {
        await marcar(f.id)
        continue
      }
      const r = await sendEmail({
        to: correo,
        bajaUrl: ligaBaja(correo),
        subject: "Llena la ficha técnica de tu taller en HETNA",
        html: correoFichaTecnica(f.name, f.handle),
      })
      if (!r.sent) {
        if (r.configuracion || /quota|limit|429/i.test(String(r.reason || ""))) break
        continue
      }
      await marcar(f.id)
      enviados++
      avisados.push(f.id)
      await new Promise((ok) => setTimeout(ok, 700))
    } catch (e) {
      logger?.warn?.(`[aviso-ficha] ${(e as Error).message}`)
    }
  }
  if (avisados.length) {
    // pushATalleres también manda el WhatsApp, sólo a quien verificó su número
    await pushATalleres(
      knex,
      avisados,
      { titulo: "Llena la ficha técnica de tu taller 📐", cuerpo: "Tolerancias, tamaño máximo, capacidad y más: se ve en tu página pública.", url: "/seller/perfil-taller", etiqueta: CAMPANA_FICHA },
      logger
    ).catch(() => null)
  }
  return { enviados }
}
