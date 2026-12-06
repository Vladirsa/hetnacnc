// Aviso único a talleres y artesanos para que marquen sus oficios (6 dic 2026):
// carpintería, herrería, talla, albañilería, torno, soldadura, diseño gráfico y
// vectores… Con los oficios marcados salen en /artesanos y en el filtro por
// oficio, y les llegan las solicitudes de esos servicios. Correo + aviso en el
// panel + WhatsApp sólo a quien verificó su número (pushATalleres). Una vez por
// cuenta, en lotes diarios por la cuota de correos; respeta las bajas y no le
// escribe a quien ya marcó un oficio. Misma tabla de campañas que el aviso de
// catálogo. Se apaga con AVISO_OFICIOS=off.
import { estaDeBaja, ligaBaja } from "./baja"
import { STORE_URL, VENDOR_URL, boton, esc, marco } from "./licitacion"
import { pushATalleres } from "./push"
import { sendEmail } from "./resend"
import { T_AVISO_CATALOGO } from "./aviso-catalogo-talleres"

export const CAMPANA_OFICIOS = "oficios-2026-12"
const LOTE_DIA = Number(process.env.AVISO_OFICIOS_LOTE || 60)

// Misma lista que apps/storefront/src/lib/hetna/oficios.ts (SERVICIOS_OFICIO)
export const SERVICIOS_OFICIO = [
  "Carpintería",
  "Herrería",
  "Talla en madera",
  "Albañilería",
  "Maquinado convencional (torno y fresa)",
  "Soldadura",
  "Cantería",
  "Tapicería",
  "Artesanías por encargo",
  "Diseño gráfico y vectores",
]

/** ¿Ya marcó algún oficio o servicio de oficio? Pura. */
export function tieneOficios(perfil: any): boolean {
  const oficios = Array.isArray(perfil?.oficios) ? perfil.oficios : []
  const servicios: unknown[] = Array.isArray(perfil?.servicios) ? perfil.servicios : []
  return oficios.length > 0 || servicios.some((s) => SERVICIOS_OFICIO.includes(String(s)))
}

export function correoOficios(nombre?: string) {
  return marco(
    "Marca tus oficios en HETNA",
    `<p style="color:#40403A;line-height:1.5">Hola${nombre ? ` ${esc(nombre)}` : ""}, en HETNA ahora también hay trabajos de oficio. Los clientes ya pueden pedir en el cotizador:</p>
     <ul style="color:#40403A;line-height:1.7;padding-left:20px">
       <li>Carpintería, herrería y soldadura</li>
       <li>Talla en madera, cantería y artesanías por encargo</li>
       <li>Albañilería y tapicería</li>
       <li>Torno y fresa convencional</li>
       <li>Diseño gráfico y vectores (logos, archivos para corte y grabado, letreros)</li>
     </ul>
     <p style="color:#40403A;line-height:1.5">Si haces alguno, márcalo en tu perfil: las solicitudes de ese servicio te llegan a ti y apareces en el directorio de artesanos y en el filtro por oficio. Si eres artesano y no tienes máquinas CNC, elige el tipo de cuenta «Artesano u oficio».</p>
     <p style="color:#40403A;line-height:1.5">En el cotizador para talleres también ya puedes cotizar estos oficios: pones tus precios en Mi taller → Tarifas por servicio y armas el PDF para tu cliente.</p>
     ${boton("Marcar mis oficios", `${VENDOR_URL}/perfil-taller`)}
     <p style="color:#6B675C;font-size:12px;margin-top:18px">Panel → Perfil público → Tipo de cuenta, Tus oficios y Servicios que ofreces. Así se ve el directorio: <a href="${STORE_URL}/mx/artesanos" style="color:#C2560A">${STORE_URL}/mx/artesanos</a></p>`
  )
}

async function pendientes(knex: any, limite: number) {
  return (await knex("seller as s")
    .leftJoin(`${T_AVISO_CATALOGO} as a`, (j: any) => j.on("a.seller_id", "s.id").andOnVal("a.campana", CAMPANA_OFICIOS))
    .whereNull("s.deleted_at")
    .whereNotNull("s.email")
    .whereNull("a.seller_id")
    .whereRaw(`coalesce(s.metadata->'perfil'->>'tipo_cuenta', 'taller') <> 'proveedor'`)
    .whereRaw(`coalesce((s.metadata->>'prueba')::boolean, false) = false`)
    .orderBy("s.created_at", "asc")
    .limit(limite * 4)
    .select("s.id", "s.name", "s.email", "s.metadata")) as any[]
}

/** Manda el lote de hoy. */
export async function loteAvisoOficios(knex: any, logger?: any, limite = LOTE_DIA) {
  if (process.env.AVISO_OFICIOS === "off") return { enviados: 0, motivo: "apagado" }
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
  const marcar = (id: string) => knex(T_AVISO_CATALOGO).insert({ seller_id: id, campana: CAMPANA_OFICIOS }).onConflict(["seller_id", "campana"]).ignore()
  for (const f of filas) {
    if (enviados >= limite) break
    if (tieneOficios(f.metadata?.perfil)) {
      await marcar(f.id)
      continue
    }
    const correo = String(f.email).trim().toLowerCase()
    try {
      if (await estaDeBaja(knex, correo).catch(() => false)) {
        await marcar(f.id)
        continue
      }
      const r = await sendEmail({ to: correo, bajaUrl: ligaBaja(correo), subject: "¿Haces carpintería, herrería o diseño? Márcalo en HETNA", html: correoOficios(f.name) })
      if (!r.sent) {
        if (r.configuracion || /quota|limit|429/i.test(String(r.reason || ""))) break
        continue
      }
      await marcar(f.id)
      enviados++
      avisados.push(f.id)
      await new Promise((ok) => setTimeout(ok, 700))
    } catch (e) {
      logger?.warn?.(`[aviso-oficios] ${(e as Error).message}`)
    }
  }
  if (avisados.length) {
    // pushATalleres también manda el WhatsApp, sólo a quien verificó su número
    await pushATalleres(
      knex,
      avisados,
      { titulo: "Marca tus oficios 🛠️", cuerpo: "Carpintería, herrería, talla, diseño y vectores… las solicitudes de tu oficio te llegan a ti.", url: "/seller/perfil-taller", etiqueta: CAMPANA_OFICIOS },
      logger
    ).catch(() => null)
  }
  return { enviados }
}
