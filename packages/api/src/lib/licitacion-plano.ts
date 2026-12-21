// Plano aprobado antes de fabricar.
//
// Muchos clientes piden con una foto y sin medidas: el taller cotiza al tanteo y
// la pieza no sale como la esperaban. Ya pagado el pedido, el taller sube su
// plano (dibujo con medidas, PDF o imagen) y el cliente lo aprueba o pide
// cambios desde su liga. Cada plano subido es una versión que NO se borra: la
// aprobada (con fecha, huella del archivo e IP) queda como prueba si hay reclamo.
//
// Al aprobar se marca solo el hito "Archivo aprobado"; mientras el plano espera
// respuesta, el taller no lo puede marcar a mano. Los pedidos sin plano siguen
// exactamente igual que antes. No bloquea los demás hitos ni el pago.
import { getSignedDownloadUrls } from "./backblaze"
import { nuevoId, ocultarContacto } from "./licitacion"
import { T_HITO, asegurarHitos } from "./licitacion-hitos"

export const T_PLANO = "hetna_solicitud_plano"
export const MAX_PLANOS = 12
export const HITO_PLANO = "archivo_aprobado"
export type EstadoPlano = "pendiente" | "aprobado" | "cambios" | "reemplazado"

let listo = false
export async function asegurarPlanos(knex: any) {
  if (listo) return
  if (!(await knex.schema.hasTable(T_PLANO))) {
    await knex.schema.createTable(T_PLANO, (t: any) => {
      t.text("id").primary()
      t.text("solicitud_id").notNullable().index()
      t.integer("version").notNullable()
      t.text("clave").notNullable()
      t.text("nombre").notNullable()
      t.text("sha256").nullable()
      t.text("nota").nullable()
      t.text("estado").notNullable().defaultTo("pendiente")
      t.text("comentario").nullable()
      t.timestamp("respondido_en", { useTz: true }).nullable()
      t.text("ip").nullable()
      t.text("agente").nullable()
      t.timestamp("created_at", { useTz: true }).notNullable().defaultTo(knex.fn.now())
      t.unique(["solicitud_id", "version"])
    })
  }
  listo = true
}

export class ErrorPlano extends Error {
  constructor(public status: number, mensaje: string) { super(mensaje) }
}

export const planosDe = async (knex: any, solicitudId: string) => {
  await asegurarPlanos(knex)
  return (await knex(T_PLANO).where({ solicitud_id: solicitudId }).orderBy("version", "asc")) as any[]
}

/** El plano vigente: el de la versión más alta. */
export const vigente = (filas: any[]) => (filas.length ? filas[filas.length - 1] : null)

/** ¿El taller puede marcar a mano "Archivo aprobado"? No, si mandó un plano y el cliente no lo ha aprobado. */
export function esperaAlCliente(filas: any[]): boolean {
  const v = vigente(filas)
  return Boolean(v && (v.estado === "pendiente" || v.estado === "cambios"))
}

export type Decision = "aprobar" | "cambios"
type Resultado = { ok: true; repetido: boolean; estado: EstadoPlano; comentario: string | null } | { ok: false; status: number; mensaje: string }

/** Qué pasa con la respuesta del cliente, sin tocar la base (para probarlo). */
export function decidir(filas: any[], planoId: string, accion: string, comentario: unknown): Resultado {
  const v = vigente(filas)
  if (!v) return { ok: false, status: 404, mensaje: "El taller todavía no sube el plano." }
  if (accion !== "aprobar" && accion !== "cambios") return { ok: false, status: 400, mensaje: "Elige aprobar el plano o pedir cambios." }
  if (v.id !== planoId) return { ok: false, status: 409, mensaje: "El taller subió un plano más nuevo. Actualiza la página y revisa ese." }
  const estado: EstadoPlano = accion === "aprobar" ? "aprobado" : "cambios"
  if (v.estado === estado) return { ok: true, repetido: true, estado, comentario: v.comentario || null }
  if (v.estado !== "pendiente") {
    return { ok: false, status: 409, mensaje: v.estado === "aprobado" ? "Ya aprobaste este plano." : "Ya pediste cambios a este plano: espera la nueva versión del taller." }
  }
  const texto = ocultarContacto(String(comentario || "").trim().slice(0, 1000)) || null
  if (accion === "cambios" && (!texto || texto.length < 5)) return { ok: false, status: 400, mensaje: "Escribe qué hay que cambiar en el plano." }
  return { ok: true, repetido: false, estado, comentario: texto }
}

/** El taller sube una versión nueva: la anterior sin responder queda reemplazada. */
export async function subirPlano(knex: any, s: any, a: { clave: string; nombre: string; sha256?: string | null; nota?: unknown }) {
  const filas = await planosDe(knex, s.id)
  if (filas.length >= MAX_PLANOS) throw new ErrorPlano(400, `Máximo ${MAX_PLANOS} versiones del plano por pedido.`)
  const version = (vigente(filas)?.version || 0) + 1
  const fila = {
    id: nuevoId("plano"), solicitud_id: s.id, version, clave: a.clave, nombre: a.nombre, sha256: a.sha256 || null,
    nota: ocultarContacto(String(a.nota || "").trim().slice(0, 600)) || null, estado: "pendiente",
  }
  await knex.transaction(async (trx: any) => {
    await trx(T_PLANO).where({ solicitud_id: s.id, estado: "pendiente" }).update({ estado: "reemplazado" })
    await trx(T_PLANO).insert(fila)
    // Un plano nuevo espera respuesta: "Archivo aprobado" deja de estar hecho
    await asegurarHitos(trx)
    await trx(T_HITO).where({ solicitud_id: s.id, clave: HITO_PLANO }).update({ fecha_real: null, updated_at: trx.fn.now() })
  })
  return fila
}

/** El cliente aprueba o pide cambios. Sólo el plano vigente y sólo una vez. */
export async function responderPlano(
  knex: any, s: any, b: { plano_id?: unknown; accion?: unknown; comentario?: unknown }, quien: { ip?: string | null; agente?: string | null } = {}
) {
  const filas = await planosDe(knex, s.id)
  const r = decidir(filas, String(b.plano_id || ""), String(b.accion || ""), b.comentario)
  if (!r.ok) throw new ErrorPlano(r.status, r.mensaje)
  const plano = vigente(filas)
  if (r.repetido) return { plano, repetido: true }
  const n = await knex(T_PLANO).where({ id: plano.id, estado: "pendiente" }).update({
    estado: r.estado, comentario: r.comentario, respondido_en: knex.fn.now(), ip: quien.ip || null, agente: quien.agente || null,
  })
  if (!n) throw new ErrorPlano(409, "El plano cambió mientras respondías. Actualiza la página.")
  if (r.estado === "aprobado") {
    await asegurarHitos(knex)
    await knex(T_HITO).where({ solicitud_id: s.id, clave: HITO_PLANO }).whereNull("fecha_real")
      .update({ fecha_real: knex.fn.now(), updated_at: knex.fn.now() })
  }
  return { plano: { ...plano, estado: r.estado, comentario: r.comentario }, repetido: false }
}

export type PlanoVista = {
  id: string; version: number; nombre: string; es_pdf: boolean; url: string | null; nota: string | null
  estado: EstadoPlano; comentario: string | null; subido_en: string; respondido_en: string | null; vigente: boolean
}

/** Las versiones del plano con liga firmada (1 hora), de la más nueva a la más vieja. */
export async function planosConLigas(knex: any, solicitudId: string): Promise<PlanoVista[]> {
  const filas = await planosDe(knex, solicitudId)
  if (!filas.length) return []
  const ligas = await getSignedDownloadUrls(filas.map((f) => f.clave), 3600).catch(() => new Map<string, string>())
  const ultimo = vigente(filas).id
  return filas
    .map((f) => ({
      id: f.id, version: f.version, nombre: f.nombre, es_pdf: /\.pdf$/i.test(f.nombre), url: ligas.get(f.clave) || null, nota: f.nota || null,
      estado: f.estado as EstadoPlano, comentario: f.comentario || null,
      subido_en: new Date(f.created_at).toISOString(), respondido_en: f.respondido_en ? new Date(f.respondido_en).toISOString() : null,
      vigente: f.id === ultimo,
    }))
    .reverse()
}
