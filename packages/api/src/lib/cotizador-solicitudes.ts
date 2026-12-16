// Solicitudes de HETNA dentro de la app del Cotizador (dic 2026).
//
// El cliente cotiza en hetnacnc.com/cotizar (sin precio) y la solicitud sale a
// los talleres. Con esto el taller la ve en su app, abre su simulador ya lleno
// con la pieza en números (trabajo.pieza, lib/pieza-trabajo.ts) para sacar el
// precio con SUS costos, y manda la propuesta desde ahí.
//
// Una sola lógica: la lista y la propuesta son las mismas del panel del taller
// (api/vendor/hetna-solicitudes), llamadas con el taller de HETNA que tiene el
// mismo correo que la cuenta del Cotizador. Mismas reglas de privacidad (nunca
// el contacto del cliente), cupos, verificación y avisos.
//
// Taller de la app sin cuenta de taller en HETNA: ve las solicitudes de las que
// se le avisó (lib/te-traemos-clientes.ts) con la vista pública y puede
// simular su precio; para mandarlo activa su taller desde la app
// (lib/cotizador-activar.ts: confirma su correo con HETNA, términos y tarjeta,
// lo mismo que pide el panel). Nunca se crea un taller ni se manda una
// propuesta a nombre de nadie sin que el taller lo pida y confirme su correo.

import { ErrorSuscripcion } from "./cotizador-suscripciones"
import { tallerDesdeToken } from "./cotizador-catalogo"
import { T_SOLICITUD, folioTexto, ligaTrabajo } from "./licitacion"
import { trabajoPublicoPrivado } from "./licitacion-privacidad"
import { T_AVISO_APP } from "./te-traemos-clientes"

const SITIO = (process.env.STOREFRONT_URL || "https://hetnacnc.com").replace(/\/$/, "")
/** Página para crear la cuenta de taller en HETNA (con el mismo correo que la app) */
export const LIGA_ALTA_TALLER = `${SITIO}/mx/talleres/unete`

export type SellerApp = {
  id: string
  email: string | null
  name?: string | null
  status?: string | null
  created_at?: Date | string | null
  metadata?: Record<string, unknown> | null
}

export const correosDelTaller = (...correos: (string | null | undefined)[]) =>
  [...new Set(correos.map((c) => String(c || "").trim().toLowerCase()).filter((c) => /^[^\s@]+@[^\s@]+$/.test(c)))]

/**
 * El taller de HETNA con ese correo (sin importar su estado: lo que puede hacer
 * lo decide lib/cotizador-activar.ts, estadoCuenta).
 */
export async function sellerDeCorreos(knex: any, correos: string[]): Promise<SellerApp | null> {
  for (const c of correos) {
    const s = await knex("seller")
      .whereNull("deleted_at")
      .whereRaw("lower(email) = ?", [c])
      .first("id", "email", "name", "status", "created_at", "metadata")
      .catch(() => null)
    if (s) return s
  }
  return null
}

/**
 * Taller de la app (por su sesión de Supabase) y el taller de HETNA con el
 * correo de esa sesión. Sólo ese correo: el del negocio lo escribe el taller en
 * la app y no prueba nada. Que la app pueda usar ese taller lo decide
 * estadoCuenta (el dueño del correo tiene que haberlo confirmado con HETNA).
 */
export async function tallerApp(knex: any, token: string | undefined) {
  const { negocio, correo, usuarioId } = await tallerDesdeToken(token)
  const seller = await sellerDeCorreos(knex, correosDelTaller(correo))
  return { negocio, correo: correo.trim().toLowerCase(), usuarioId, seller }
}

/**
 * Llama una ruta del panel del taller (api/vendor/hetna-solicitudes) como ese
 * taller y devuelve lo que respondería. Así la app usa exactamente la misma lógica.
 */
export async function comoTaller(
  handler: (req: any, res: any) => Promise<unknown>,
  req: any,
  sellerId: string,
  extra: { params?: Record<string, string>; body?: unknown; query?: Record<string, unknown> } = {}
): Promise<{ status: number; body: any }> {
  let status = 200
  let body: any = null
  const res = {
    status(c: number) {
      status = c
      return res
    },
    json(d: unknown) {
      body = d
      return res
    },
    setHeader() {
      return res
    },
    end() {
      return res
    },
  }
  const falso = Object.create(req)
  falso.seller_context = { seller_id: sellerId }
  falso.params = extra.params || {}
  falso.query = extra.query || {}
  falso.body = extra.body ?? {}
  await handler(falso, res)
  return { status, body }
}

/** Solicitudes de las que se avisó a este taller de la app (sin cuenta en HETNA): vista pública. */
export async function solicitudesAvisadas(knex: any, negocioId: string) {
  const filas = (await knex(`${T_AVISO_APP} as a`)
    .join(`${T_SOLICITUD} as s`, "s.id", "a.solicitud_id")
    .where("a.negocio_id", negocioId)
    .where("s.estado", "abierta")
    .where((c: any) => c.whereNull("s.cierra_en").orWhere("s.cierra_en", ">", knex.fn.now()))
    .orderBy("a.created_at", "desc")
    .limit(30)
    .select("s.id", "s.folio", "s.trabajo", "s.privacidad", "s.modalidad", "s.modo", "s.tipo", "s.contacto", "s.cierra_en", "s.created_at")
    .catch(() => [])) as any[]
  return filas.map((s) => vistaPublica(s))
}

export function vistaPublica(s: any) {
  const t = s.trabajo || {}
  return {
    id: s.id,
    folio: folioTexto(s.folio),
    creada: s.created_at,
    cierra_en: s.cierra_en || null,
    liga: ligaTrabajo(s.folio),
    trabajo: {
      ...trabajoPublicoPrivado(s),
      servicio: t.servicio || "",
      material: t.material || "",
      cantidad: t.cantidad || "",
      medidas: t.medidas || "",
      pieza: t.pieza || null,
    },
    propuesta: null,
  }
}

/** Errores de la ruta del panel con el mismo mensaje para la app. */
export function lanzarSiError(r: { status: number; body: any }) {
  if (r.status >= 400) throw new ErrorSuscripcion(String(r.body?.message || "No se pudo completar."), r.status)
  return r.body
}
