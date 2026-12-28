// Marketing automático de las herramientas de diseño (muebles, cocina, molduras).
// Cada diseño guardado o crédito gastado es un cliente interesado: se le da
// seguimiento solo, sin que nadie lo haga a mano.
//
//   diseno_espera   guardó un diseño hace 3 a 7 días y desde entonces no lo ha
//                   bajado, ni sacado el presupuesto, ni pedido precio para
//                   maquilarlo (sinMandar): "tu diseño te espera" con la liga que
//                   abre ese diseño, el taller de su ciudad y los herrajes.
//   regalo_sin_usar recibió los créditos de bienvenida hace 4 a 10 días y no ha
//                   gastado ninguno: "tienes N créditos para diseñar".
//   creditos_bajos  gastó créditos en los últimos 3 días y le queda 1 o ninguno:
//                   "recarga" con el paquete más barato (máximo uno cada 14 días).
//   sin_volver      guardó su último diseño hace 10 a 21 días y no ha vuelto (ni
//                   diseño nuevo ni nada de sinMandar): segundo recordatorio.
//
// Si la persona tiene WhatsApp verificado con avisos activos, también le llega
// un mensaje corto con la misma liga (DISENOS_WHATSAPP=off lo apaga).
//
// Mismas reglas que lib/marketing-correos.ts: nunca a quien se dio de baja, liga
// de baja en cada correo, máximo un correo de marketing por persona cada 4 días,
// tope diario compartido (MARKETING_MAX_DIA) y cada correo una sola vez por su
// referencia (tabla hetna_correo_promo). DISENOS_CORREOS=off los apaga.
//
// n8n: si N8N_DISENOS_URL existe, cada evento (diseño guardado, correo enviado)
// se manda ahí para que el CRM lo registre (header x-hetna-secreto con
// N8N_PROSPECTOS_SECRETO si existe).
import { ligaBaja, T_BAJA } from "./baja"
import { STORE_URL, T_SOLICITUD, boton, esc, marco } from "./licitacion"
import { T_PROMO, asegurarTablaPromo } from "./marketing-correos"
import { PAQUETES } from "./creditos-compra"
import { T_ESTIMADO } from "./estimados"
import { T_PRESUPUESTO_USO } from "./presupuesto-cupo"
import { T_ACTIVIDAD_DISENO } from "./actividad-diseno"
import { sendEmail } from "./resend"
import { avisarWhatsapp } from "./whatsapp"

export type TipoDiseno = "diseno_espera" | "regalo_sin_usar" | "creditos_bajos" | "sin_volver"
export const disenosCorreosApagados = () => (process.env.DISENOS_CORREOS || "").toLowerCase() === "off"
const maxDia = () => Math.max(0, Number(process.env.MARKETING_MAX_DIA) || 80)
const DIAS_ENTRE_CORREOS = 4
const dias = (n: number) => new Date(Date.now() - n * 864e5)

export async function avisarN8n(evento: string, datos: Record<string, unknown>) {
  const url = process.env.N8N_DISENOS_URL
  if (!url) return
  try {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(process.env.N8N_PROSPECTOS_SECRETO ? { "x-hetna-secreto": process.env.N8N_PROSPECTOS_SECRETO } : {}) },
      body: JSON.stringify({ evento, ...datos, cuando: new Date().toISOString() }),
      signal: AbortSignal.timeout(8000),
    })
  } catch {
    // n8n caído: el correo y la herramienta siguen igual
  }
}

const utm = (url: string, tipo: string) => `${url}${url.includes("?") ? "&" : "?"}utm_source=correo&utm_medium=email&utm_campaign=${tipo}`
const p = (t: string) => `<p style="margin:0 0 12px;color:#40403A;line-height:1.6">${t}</p>`
const saludo = (n?: string | null) => (n ? `Hola ${esc(n)},` : "Hola,")
// Para empezar: el diseñador guiado (un mueble) o el cuarto completo (cocina). Las ligas
// viejas /disenar/despiece-muebles y /disenar/muebles-ensamble redirigen a /cam/muebles.
const herramientaUrl = (h: string) => `${STORE_URL}/mx/cam/muebles${h === "cocina" ? "" : h === "cuarto" ? "?modo=cuarto" : "?modo=guiado"}`

/** Abre el diseño guardado de la persona: «Mis diseños» lo carga solo con ?abrir=<id>. */
export function ligaDiseno(herramienta?: string, id?: string) {
  const base = herramienta === "moldura" ? `${STORE_URL}/mx/cam/accesorios?modo=molduras` : `${STORE_URL}/mx/cam/muebles?modo=${herramienta === "cuarto" ? "cuarto" : "avanzado"}`
  return id && /^[A-Za-z0-9_-]{4,80}$/.test(id) ? `${base}&abrir=${encodeURIComponent(id)}` : base
}

export function correoDiseno(tipo: TipoDiseno, d: { nombre?: string | null; diseno?: string; herramienta?: string; saldo?: number; ref?: string }): { asunto: string; html: string } {
  const prueba = PAQUETES.reduce((a, b) => (b.precio < a.precio ? b : a))
  switch (tipo) {
    case "diseno_espera":
      return {
        asunto: `Tu diseño «${(d.diseno || "mueble").slice(0, 40)}» te espera`,
        html: marco(
          "Tu diseño está guardado",
          p(`${saludo(d.nombre)} guardaste <b>${esc(d.diseno || "tu diseño")}</b> en HETNA. Ábrelo cuando quieras para ajustar medidas, sacar el presupuesto para tu cliente o bajar los archivos para fabricar.`) +
            p("Desde ahí también puedes mandarlo al cotizador con tus tarifas o directo al CAM de tu router.") +
            boton("Abrir mi diseño", utm(ligaDiseno(d.herramienta, d.ref), tipo)) +
            p(`<b>¿No tienes máquina?</b> Mándalo a maquilar desde el diseño: talleres de HETNA de tu ciudad te dan precio y te lo cortan. <a href="${esc(utm(`${STORE_URL}/mx/cotizar`, tipo))}" style="color:#C2560A">Pedir precio a talleres</a>.`) +
            p("Los herrajes de tu lista (bisagras, correderas, jaladeras, pijas) los agregas al carrito en un clic, en «Piezas y descarga».")
        ),
      }
    case "regalo_sin_usar":
      return {
        asunto: `Tienes ${d.saldo ?? 5} créditos para diseñar tus muebles`,
        html: marco(
          "Tus créditos de regalo te esperan",
          p(`${saludo(d.nombre)} al abrir tu cuenta te regalamos <b>${d.saldo ?? 5} créditos</b>. Alcanzan para bajar los archivos de varios muebles o de una cocina completa, listos para tu CNC.`) +
            `<ol style="margin:0 0 12px;padding-left:20px;color:#40403A;line-height:1.6">` +
            `<li>Sube la foto de un mueble o elige uno del catálogo.</li>` +
            `<li>Ajusta medidas, uniones y herrajes en 3D (gratis).</li>` +
            `<li>Baja planos, etiquetas y archivos para cortar.</li>` +
            `</ol>` +
            boton("Diseñar un mueble", utm(herramientaUrl("mueble"), tipo)) +
            p(`¿Haces cocinas integrales? <a href="${esc(utm(herramientaUrl("cocina"), tipo))}" style="color:#C2560A">Arma una cocina en L o en U</a> con esquineros, ventanas y electrodomésticos.`)
        ),
      }
    case "sin_volver":
      return {
        asunto: `¿Seguimos con «${(d.diseno || "tu diseño").slice(0, 40)}»?`,
        html: marco(
          "Tu diseño sigue guardado",
          p(`${saludo(d.nombre)} hace unos días empezaste <b>${esc(d.diseno || "un diseño")}</b> en HETNA y ahí sigue, tal como lo dejaste.`) +
            p("Si te atoraste en algo (medidas, uniones, herrajes o cómo bajar los archivos), contesta este correo y te ayudamos.") +
            boton("Seguir con mi diseño", utm(ligaDiseno(d.herramienta, d.ref), tipo)) +
            p(`¿Prefieres que te lo hagan? <a href="${esc(utm(`${STORE_URL}/mx/cotizar`, tipo))}" style="color:#C2560A">Un taller de tu ciudad te lo corta y te lo arma</a>.`) +
            p(`Mientras diseñas no gastas nada; los créditos sólo se usan al bajar los archivos. <a href="${esc(utm(`${STORE_URL}/mx/user/creditos`, tipo))}" style="color:#C2560A">Ver mis créditos</a>.`)
        ),
      }
    case "creditos_bajos":
      return {
        asunto: d.saldo ? `Te queda ${d.saldo} crédito para tus diseños` : "Te quedaste sin créditos para tus diseños",
        html: marco(
          "Recarga tus créditos",
          p(`${saludo(d.nombre)} ${d.saldo ? `te queda <b>${d.saldo} crédito</b>` : "ya usaste todos tus créditos"}. Diseñar, editar y cotizar sigue siendo gratis; los créditos son para bajar los archivos para fabricar.`) +
            p(`El paquete más chico: <b>${prueba.creditos} créditos por $${prueba.precio}</b>. Los paquetes grandes salen más baratos por crédito y no caducan.`) +
            boton("Comprar créditos", utm(`${STORE_URL}/mx/user/creditos`, tipo))
        ),
      }
  }
}

/** El mismo aviso, corto, para WhatsApp (sólo a quien lo verificó y tiene avisos activos). */
export function whatsappDiseno(tipo: TipoDiseno, d: { diseno?: string; herramienta?: string; saldo?: number; ref?: string }) {
  const diseno = (d.diseno || "tu diseño").slice(0, 40)
  const conUtm = (u: string) => `${u}${u.includes("?") ? "&" : "?"}utm_source=whatsapp&utm_medium=mensaje&utm_campaign=${tipo}`
  const liga = conUtm(tipo === "diseno_espera" || tipo === "sin_volver" ? ligaDiseno(d.herramienta, d.ref) : herramientaUrl(d.herramienta || "mueble"))
  const creditos = `${STORE_URL}/mx/user/creditos?utm_source=whatsapp&utm_medium=mensaje&utm_campaign=${tipo}`
  switch (tipo) {
    case "diseno_espera":
      return { titulo: "Tu diseño te espera", cuerpo: `«${diseno}» está guardado en HETNA. Ábrelo para sacar el presupuesto, bajar los archivos o mandarlo a maquilar con un taller de tu ciudad.`, url: liga }
    case "sin_volver":
      return { titulo: "¿Seguimos con tu diseño?", cuerpo: `«${diseno}» sigue guardado tal como lo dejaste. Si te atoraste en algo, contéstanos aquí y te ayudamos.`, url: liga }
    case "regalo_sin_usar":
      return { titulo: `Tienes ${d.saldo ?? 5} créditos de regalo`, cuerpo: "Alcanzan para bajar los archivos de varios muebles, listos para tu CNC.", url: liga }
    case "creditos_bajos":
      return { titulo: d.saldo ? `Te queda ${d.saldo} crédito` : "Te quedaste sin créditos", cuerpo: "Diseñar sigue siendo gratis; los créditos son para bajar los archivos. Recarga desde $" + PAQUETES.reduce((a, b) => (b.precio < a.precio ? b : a)).precio + ".", url: creditos }
  }
}

/**
 * Condición SQL: desde «desde» la persona no ha hecho nada con su diseño. Ni gastó
 * créditos, ni bajó archivos incluidos en su plan o ya pagados, ni abrió el PDF del
 * presupuesto (hetna_actividad_diseno y hetna_presupuesto_uso), ni pidió precio
 * (hetna_estimado) o fabricación a talleres (hetna_solicitud), por correo. Las tablas
 * que aún no existen no cuentan. Solo acepta los alias fijos de candidatosDiseno.
 */
const COLUMNAS = {
  d: { cliente: "d.customer_id", correo: "c.email", desde: "d.actualizado" },
  u: { cliente: "u.customer_id", correo: "u.correo", desde: "u.actualizado" },
} as const

export async function sinMandar(knex: any, alias: keyof typeof COLUMNAS) {
  const { cliente, correo, desde } = COLUMNAS[alias]
  const partes = [`not exists (select 1 from credit_ledger_entry l where l.customer_id = ${cliente} and l.type = 'consumo' and l.created_at >= ${desde} and l.deleted_at is null)`]
  if (await knex.schema.hasTable(T_ACTIVIDAD_DISENO))
    partes.push(`not exists (select 1 from ${T_ACTIVIDAD_DISENO} ad where ad.customer_id = ${cliente} and ad.ultimo >= ${desde})`)
  if (await knex.schema.hasTable(T_PRESUPUESTO_USO))
    partes.push(`not exists (select 1 from ${T_PRESUPUESTO_USO} pu where pu.customer_id = ${cliente} and pu.created_at >= ${desde})`)
  // guardarEstimado ya guarda el correo en minúsculas: así se usa el índice.
  if (await knex.schema.hasTable(T_ESTIMADO))
    partes.push(`not exists (select 1 from ${T_ESTIMADO} e where e.email = lower(${correo}) and e.created_at >= ${desde})`)
  if (await knex.schema.hasTable(T_SOLICITUD))
    partes.push(`not exists (select 1 from ${T_SOLICITUD} s where lower(s.contacto->>'email') = lower(${correo}) and s.created_at >= ${desde})`)
  return partes.join(" and ")
}

type Candidato = { customer_id: string; correo: string; nombre: string | null; ref: string; diseno?: string; herramienta?: string; saldo?: number }

export async function candidatosDiseno(knex: any, tipo: TipoDiseno): Promise<Candidato[]> {
  const sinBaja = `not exists (select 1 from ${T_BAJA} b where b.correo = lower(c.email))`
  if (tipo === "diseno_espera") {
    if (!(await knex.schema.hasTable("hetna_disenos"))) return []
    const { rows } = await knex.raw(
      `select distinct on (d.customer_id) d.customer_id, c.email as correo, c.first_name as nombre, d.id as ref, d.nombre as diseno, d.herramienta
       from hetna_disenos d join customer c on c.id = d.customer_id and c.deleted_at is null
       where d.actualizado between ? and ? and ${sinBaja}
         and ${await sinMandar(knex, "d")}
       order by d.customer_id, d.actualizado desc`,
      [dias(7), dias(3)]
    )
    return rows
  }
  if (tipo === "sin_volver") {
    if (!(await knex.schema.hasTable("hetna_disenos"))) return []
    const { rows } = await knex.raw(
      `select * from (
         select distinct on (d.customer_id) d.customer_id, c.email as correo, c.first_name as nombre, d.id as ref, d.nombre as diseno, d.herramienta, d.actualizado
         from hetna_disenos d join customer c on c.id = d.customer_id and c.deleted_at is null
         where ${sinBaja}
         order by d.customer_id, d.actualizado desc
       ) u
       where u.actualizado between ? and ?
         and ${await sinMandar(knex, "u")}`,
      [dias(21), dias(10)]
    )
    return rows
  }
  if (tipo === "regalo_sin_usar") {
    const { rows } = await knex.raw(
      `select l.customer_id, c.email as correo, c.first_name as nombre, l.reference_id as ref, coalesce(b.balance, 0) as saldo
       from credit_ledger_entry l join customer c on c.id = l.customer_id and c.deleted_at is null
       left join credit_balance b on b.customer_id = l.customer_id and b.deleted_at is null
       where l.reference_id like 'bienvenida:%' and l.deleted_at is null and l.created_at between ? and ? and ${sinBaja}
         and not exists (select 1 from credit_ledger_entry x where x.customer_id = l.customer_id and x.type = 'consumo' and x.deleted_at is null)
         and coalesce(b.balance, 0) > 0`,
      [dias(10), dias(4)]
    )
    return rows.map((r: any) => ({ ...r, saldo: Number(r.saldo) }))
  }
  // creditos_bajos: una referencia por quincena para no repetirlo cada día
  const quincena = `${new Date().getUTCFullYear()}-${Math.floor((Date.now() / 864e5) / 14)}`
  const { rows } = await knex.raw(
    `select b.customer_id, c.email as correo, c.first_name as nombre, b.balance as saldo
     from credit_balance b join customer c on c.id = b.customer_id and c.deleted_at is null
     where b.deleted_at is null and b.balance <= 1 and ${sinBaja}
       and exists (select 1 from credit_ledger_entry l where l.customer_id = b.customer_id and l.type = 'consumo' and l.created_at >= ? and l.deleted_at is null)`,
    [dias(3)]
  )
  return rows.map((r: any) => ({ ...r, saldo: Number(r.saldo), ref: `bajos:${r.customer_id}:${quincena}` }))
}

export async function correrCorreosDiseno(knex: any, logger: any, o: { simular?: boolean } = {}) {
  await asegurarTablaPromo(knex)
  const r: Record<TipoDiseno, number> & { omitidos: number; whatsapp: number } = { diseno_espera: 0, regalo_sin_usar: 0, creditos_bajos: 0, sin_volver: 0, omitidos: 0, whatsapp: 0 }
  const hoy = new Date()
  hoy.setUTCHours(0, 0, 0, 0)
  const [{ n }] = (await knex(T_PROMO).where("created_at", ">=", hoy).count("* as n")) as any
  let presupuesto = maxDia() - Number(n)
  // lo más cerca de una venta primero: quien ya diseñó, luego quien se quedó sin créditos
  for (const tipo of ["diseno_espera", "creditos_bajos", "regalo_sin_usar", "sin_volver"] as TipoDiseno[]) {
    for (const c of await candidatosDiseno(knex, tipo)) {
      if (presupuesto <= 0) return r
      const correo = String(c.correo || "").trim().toLowerCase()
      if (!correo) continue
      if (await knex(T_PROMO).where({ tipo, ref: c.ref, correo }).first()) continue
      if (await knex(T_PROMO).where({ correo }).where("created_at", ">=", dias(DIAS_ENTRE_CORREOS)).first()) {
        r.omitidos++
        continue
      }
      const { asunto, html } = correoDiseno(tipo, c)
      if (o.simular) {
        r[tipo]++
        presupuesto--
        continue
      }
      const env = await sendEmail({ to: correo, subject: asunto, html, bajaUrl: ligaBaja(correo) })
      if (!env.sent) {
        logger.warn(`[disenos-correos] ${tipo} a ${correo} no enviado: ${env.reason}`)
        if (env.configuracion) return r
        continue
      }
      await knex(T_PROMO).insert({ correo, tipo, ref: c.ref }).onConflict(["tipo", "ref", "correo"]).ignore()
      if ((process.env.DISENOS_WHATSAPP || "").toLowerCase() !== "off") {
        const w = whatsappDiseno(tipo, c)
        r.whatsapp += await avisarWhatsapp(knex, { customerIds: [c.customer_id] }, w, logger)
      }
      await avisarN8n(`correo_${tipo}`, { customer_id: c.customer_id, email: correo, nombre: c.nombre, diseno: c.diseno || null, saldo: c.saldo ?? null })
      r[tipo]++
      presupuesto--
    }
  }
  return r
}
