// «Trabajos reales» que manda el propio cliente (28 dic 2026).
//
// Cuando su pedido ya se entregó, el cliente sube sus fotos de la pieza y marca
// una casilla de permiso. Queda guardado qué aceptó y cuándo, llega al admin sin
// publicar (y abre un caso por atender), y sale en el sitio sólo cuando HETNA lo
// aprueba. Puede retirarlo cuando quiera: se borran las fotos y la ficha.
//
// Son fotos DEL CLIENTE: las de avance que sube el taller no se usan, porque el
// taller no dio permiso para publicarlas. Nunca sale el nombre del cliente ni el
// folio, y la ciudad sólo si él lo marca.
//
// Las fotos se guardan en la base ya reducidas (WebP de 1280 y 480 px) y sin los
// datos ocultos de la cámara, que traen la ubicación.
import { randomBytes, randomUUID } from "crypto"

import { T_BANDEJA, asegurarBandeja, registrarCaso, resolverSolos } from "./bandeja"
import { T_CASO, asegurarCasos, idsFotos, urlFoto } from "./casos-reales"
import { ADMIN_URL, T_EVENTO, asegurarSeguimiento, etapaDe } from "./seguimiento"
import { T_PROPUESTA, T_SOLICITUD, folioTexto } from "./licitacion"
import { materialClaro } from "./licitacion-privacidad"

export const T_FOTO_CASO = "hetna_caso_foto"
export const MAX_FOTOS_CASO = 4
const MAX_BYTES = 1_500_000
const ID_FOTO = /^tfoto_[a-f0-9]{24}$/

/** Lo que acepta el cliente. Si cambia el texto, se guarda el nuevo con cada permiso. */
export const TEXTO_PERMISO =
  "Las fotos son mías y doy permiso a HETNA CNC para mostrarlas, gratis, en su sitio y en sus redes como ejemplo de trabajo realizado. No saldrá mi nombre. Puedo retirarlas cuando quiera desde esta página."

export class ErrorCaso extends Error {
  constructor(public status: number, mensaje: string) {
    super(mensaje)
  }
}

let listo = false
async function asegurarFotos(knex: any) {
  if (listo) return
  await asegurarCasos(knex)
  await knex.raw(`
    create table if not exists ${T_FOTO_CASO} (
      id text primary key,
      solicitud_id text not null,
      en_uso boolean not null default false,
      datos bytea not null,
      mini bytea not null,
      created_at timestamptz not null default now()
    )`)
  await knex.raw(`create index if not exists ${T_FOTO_CASO}_sol on ${T_FOTO_CASO} (solicitud_id)`)
  listo = true
}

/** Sólo de un pedido hecho y entregado por HETNA, sin problema abierto. */
export const puedeCompartir = (s: any) =>
  !!s?.propuesta_elegida && !s.disputa && ["entregada", "cerrada"].includes(etapaDe(s)) && (s.pago_estado === "pagado" || s.pago_estado === "anticipo")

async function solicitudDe(knex: any, token: string) {
  await asegurarFotos(knex)
  await asegurarSeguimiento(knex)
  const s = token.length >= 32 ? await knex(T_SOLICITUD).where({ token }).first() : null
  if (!s) throw new ErrorCaso(404, "Solicitud no encontrada.")
  return s
}

/** Sube una foto suelta (data URL). Las que no se mandan se borran solas al día. */
export async function subirFoto(knex: any, token: string, dataUrl: unknown): Promise<string> {
  const s = await solicitudDe(knex, token)
  if (!puedeCompartir(s)) throw new ErrorCaso(409, "Podrás compartir fotos cuando tu pedido esté entregado.")
  const m = String(dataUrl || "").match(/^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/)
  if (!m) throw new ErrorCaso(400, "Sube una foto JPG, PNG o WEBP.")
  const original = Buffer.from(m[1], "base64")
  if (!original.length || original.length > MAX_BYTES) throw new ErrorCaso(400, "La foto es muy pesada.")
  await knex(T_FOTO_CASO).where({ en_uso: false }).where("created_at", "<", new Date(Date.now() - 86_400_000)).del()
  const n = await knex(T_FOTO_CASO).where({ solicitud_id: s.id, en_uso: false }).count("* as n").first()
  if (Number(n?.n || 0) >= 12) throw new ErrorCaso(429, "Subiste muchas fotos. Manda las que elegiste o intenta mañana.")

  const sharp = require("sharp")
  const reducir = (lado: number, calidad: number) =>
    sharp(original, { limitInputPixels: 40_000_000 }).rotate().resize(lado, lado, { fit: "inside", withoutEnlargement: true }).webp({ quality: calidad }).toBuffer()
  let datos: Buffer, mini: Buffer
  try {
    ;[datos, mini] = await Promise.all([reducir(1280, 80), reducir(480, 74)])
  } catch {
    throw new ErrorCaso(400, "El archivo no es una foto que podamos leer.")
  }
  const id = `tfoto_${randomBytes(12).toString("hex")}`
  await knex(T_FOTO_CASO).insert({ id, solicitud_id: s.id, datos, mini })
  return id
}

/** Días entre el pago y la entrega, de la bitácora del pedido. */
export function tiempoEntrega(eventos: { etapa: string | null; created_at: any }[]): string | null {
  const de = (e: string) => eventos.filter((x) => x.etapa === e).map((x) => new Date(x.created_at).getTime())
  const [ini, fin] = [Math.min(...de("en_produccion")), Math.min(...de("entregada"))]
  if (!Number.isFinite(ini) || !Number.isFinite(fin) || fin < ini) return null
  const d = Math.max(1, Math.round((fin - ini) / 86_400_000))
  return `${d} ${d === 1 ? "día" : "días"}`
}

/** «Corte láser en MDF 6 mm»: HETNA lo puede cambiar antes de publicar. */
export function tituloDe(trabajo: any): string {
  const servicio = String(trabajo?.servicio || "").trim()
  const material = materialClaro(trabajo?.material)
  return [servicio && servicio !== "Otro" ? servicio : "Pieza a la medida", material].filter(Boolean).join(" en ").slice(0, 120)
}

const claveBandeja = (solicitudId: string) => `trabajo-real:${solicitudId}`
async function cerrarAviso(knex: any, solicitudId: string, que: string) {
  await asegurarBandeja(knex)
  const abiertos = await knex(T_BANDEJA).where({ clave: claveBandeja(solicitudId) }).whereNot({ estado: "resuelto" }).select("id")
  if (abiertos.length) await resolverSolos(knex, abiertos.map((c: any) => c.id), que)
}

/** El cliente manda sus fotos con permiso. Si ya había mandado, las cambia y se vuelve a revisar. */
export async function compartirTrabajo(knex: any, token: string, b: { fotos?: unknown; permiso?: unknown; ciudad?: unknown }) {
  const s = await solicitudDe(knex, token)
  if (!puedeCompartir(s)) throw new ErrorCaso(409, "Podrás compartir fotos cuando tu pedido esté entregado.")
  if (b.permiso !== true) throw new ErrorCaso(400, "Marca la casilla de permiso para mandarlas.")
  const pedidas = [...new Set((Array.isArray(b.fotos) ? b.fotos : []).map(String).filter((x) => ID_FOTO.test(x)))].slice(0, MAX_FOTOS_CASO)
  const suyas = new Set((await knex(T_FOTO_CASO).where({ solicitud_id: s.id }).whereIn("id", pedidas).select("id")).map((f: any) => f.id))
  const fotos = pedidas.filter((id) => suyas.has(id))
  if (!fotos.length) throw new ErrorCaso(400, "Sube por lo menos una foto.")

  const [p, eventos, previo] = await Promise.all([
    knex(T_PROPUESTA).where({ id: s.propuesta_elegida }).first("seller_id"),
    knex(T_EVENTO).where({ solicitud_id: s.id }).select("etapa", "created_at"),
    knex(T_CASO).where({ solicitud_id: s.id }).first(),
  ])
  const t = s.trabajo || {}
  const datos = {
    foto_url: urlFoto(fotos[0]),
    fotos: JSON.stringify(fotos),
    ciudad: b.ciudad === true ? String(t.ciudad || "").trim().slice(0, 80) || null : null,
    permiso_cliente: true,
    permiso_en: knex.fn.now(),
    permiso_texto: TEXTO_PERMISO,
    publicado: false,
    updated_at: knex.fn.now(),
  }
  await knex.transaction(async (trx: any) => {
    if (previo) await trx(T_CASO).where({ id: previo.id }).update(datos)
    else
      await trx(T_CASO).insert({
        id: `caso_${randomUUID().replace(/-/g, "").slice(0, 20)}`,
        solicitud_id: s.id,
        seller_id: p?.seller_id || null,
        titulo: tituloDe(t),
        material: materialClaro(t.material).slice(0, 80) || null,
        tipo_trabajo: String(t.servicio || "").trim().slice(0, 80) || null,
        tiempo_entrega: tiempoEntrega(eventos),
        ...datos,
      })
    await trx(T_FOTO_CASO).where({ solicitud_id: s.id }).whereNotIn("id", fotos).del()
    await trx(T_FOTO_CASO).whereIn("id", fotos).update({ en_uso: true })
  })
  await registrarCaso(knex, {
    origen: "otro",
    clave: claveBandeja(s.id),
    titulo: `Fotos para Trabajos reales: ${folioTexto(s.folio)}`,
    detalle: "El cliente dio permiso y mandó fotos de su pieza. Revísalas y publícalas en Trabajos reales.",
    url: `${ADMIN_URL}/trabajos-reales`,
  })
  return { estado: "revision" as const, fotos }
}

/** Borra las fotos y la ficha. Lo usan el cliente (retira su permiso) y el admin. */
async function borrarDeSolicitud(knex: any, solicitudId: string, que: string) {
  await asegurarFotos(knex)
  await knex.transaction(async (trx: any) => {
    await trx(T_CASO).where({ solicitud_id: solicitudId }).del()
    await trx(T_FOTO_CASO).where({ solicitud_id: solicitudId }).del()
  })
  await cerrarAviso(knex, solicitudId, que)
}

export async function retirarTrabajo(knex: any, token: string) {
  const s = await solicitudDe(knex, token)
  await borrarDeSolicitud(knex, s.id, "El cliente retiró sus fotos")
}

export async function borrarCaso(knex: any, id: string) {
  await asegurarFotos(knex)
  const c = await knex(T_CASO).where({ id }).first("solicitud_id")
  if (c?.solicitud_id) return borrarDeSolicitud(knex, c.solicitud_id, "Lo descartaste en Trabajos reales")
  await knex(T_CASO).where({ id }).del()
}

/** Lo que ve el cliente en la página de su pedido. */
export async function estadoCompartido(knex: any, s: any) {
  if (!puedeCompartir(s)) return null
  await asegurarFotos(knex)
  const c = await knex(T_CASO).where({ solicitud_id: s.id }).first("publicado")
  return { estado: c ? (c.publicado ? "publicado" : "revision") : "ninguno", permiso: TEXTO_PERMISO, ciudad: String(s.trabajo?.ciudad || "").trim() || null, max: MAX_FOTOS_CASO }
}

/** La foto, sólo si su trabajo está publicado. */
export async function leerFotoPublica(knex: any, id: string, mini: boolean): Promise<Buffer | null> {
  if (!ID_FOTO.test(id)) return null
  await asegurarFotos(knex)
  const f = await knex(`${T_FOTO_CASO} as f`)
    .join(`${T_CASO} as c`, "c.solicitud_id", "f.solicitud_id")
    .where({ "f.id": id, "f.en_uso": true, "c.publicado": true, "c.permiso_cliente": true })
    .first(mini ? "f.mini as x" : "f.datos as x")
  return f?.x || null
}

/** Para el admin: cada trabajo con su folio y las miniaturas (también sin publicar). */
export async function casosAdmin(knex: any) {
  await asegurarFotos(knex)
  const filas = await knex(`${T_CASO} as c`)
    .leftJoin(`${T_SOLICITUD} as s`, "s.id", "c.solicitud_id")
    .leftJoin("seller as v", "v.id", "c.seller_id")
    .orderBy([{ column: "c.orden" }, { column: "c.created_at", order: "desc" }])
    .select("c.*", "s.folio", "v.name as taller")
  const ids = filas.flatMap((c: any) => idsFotos(c.fotos))
  const minis = new Map<string, string>()
  if (ids.length) for (const f of await knex(T_FOTO_CASO).whereIn("id", ids).select("id", "mini")) minis.set(f.id, `data:image/webp;base64,${f.mini.toString("base64")}`)
  return filas.map(({ folio, ...c }: any) => ({
    ...c,
    folio: folio ? folioTexto(folio) : null,
    fotos: idsFotos(c.fotos).filter((id) => minis.has(id)).map((id) => ({ id, vista: minis.get(id) })),
  }))
}

/** El admin corrige los datos y publica; en los del cliente no cambia el permiso ni agrega fotos. */
export async function actualizarCaso(knex: any, id: string, datos: Record<string, any>, portada?: unknown) {
  await asegurarFotos(knex)
  const c = await knex(T_CASO).where({ id }).first()
  if (!c) return null
  let cambios: Record<string, any> = { ...datos, updated_at: knex.fn.now() }
  if (c.solicitud_id) {
    const { permiso_cliente: _p, foto_url: _f, ...resto } = cambios
    const fotos = idsFotos(c.fotos)
    const primera = fotos.includes(String(portada)) ? String(portada) : fotos[0]
    cambios = { ...resto, foto_url: urlFoto(primera), fotos: JSON.stringify([primera, ...fotos.filter((x) => x !== primera)]) }
  }
  await knex(T_CASO).where({ id }).update(cambios)
  if (c.solicitud_id && cambios.publicado) await cerrarAviso(knex, c.solicitud_id, "Lo publicaste en Trabajos reales")
  return knex(T_CASO).where({ id }).first()
}
