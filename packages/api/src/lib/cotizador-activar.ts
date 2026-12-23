// Activar el taller de HETNA desde la app del Cotizador (dic 2026).
//
// Antes, un taller de la app que quería mandar su precio a una solicitud tenía
// que ir a hetnacnc.com/talleres/unete, llenar otro formulario y crear otra
// contraseña. Ahora lo hace desde la app con sus mismos datos:
//
//   1. "Activar mi taller" (con su confirmación y los Términos para vendedores
//      aceptados con una casilla): se crea su tienda con el correo de su sesión
//      de la app (lib/cuenta-taller.ts, el mismo flujo de /talleres/unete), con
//      una contraseña al azar que nadie ve. Para entrar después al panel usa
//      "¿Olvidaste tu contraseña?" con su correo. Si ese correo ya es de una
//      cuenta de compras de la tienda, no se toca: se le pide activarlo en
//      /talleres/unete con la contraseña de esa cuenta.
//   2. HETNA le manda "confirma tu correo" (el suscriptor de seller.created).
//      Al confirmarlo se aprueba solo, como cualquier taller (lib/aprobar-taller.ts).
//   3. Manda su primera propuesta. Desde la segunda verifica una tarjeta (lo
//      mismo que pide el panel: lib/primera-propuesta.ts), también desde la app.
//
// Por qué se confirma el correo con HETNA y no con la app: la cuenta de la app
// se puede abrir con cualquier correo, y si la app no pide confirmarlo, ese
// correo no prueba nada. Sin esto, alguien podría abrir la app con el correo de
// un taller de HETNA y mandar propuestas a su nombre.
//
// Talleres que ya tenían cuenta en HETNA con ese correo: se les manda una liga
// para "usar mi taller desde la app" (firmada con el id del usuario de la app);
// hasta que la abran, la app sólo ve la vista pública. Se manda sola al abrir
// las solicitudes en la app (una vez al día), así también le llega a quien
// tiene una versión de la app sin el botón.
//
// Lo que se guarda en la tienda: metadata.cotizador_usuarios = [ids de usuario
// de Supabase que pueden usarla desde la app].
import { createHmac, timingSafeEqual } from "crypto"

import { correoConfirmado } from "./alta-taller"
import { STORE_URL, VENDOR_URL, boton, esc, marco } from "./licitacion"
import { primeraPropuestaLibre } from "./primera-propuesta"
import { TERMINOS_VERSION, esExento, estadoRequisitos } from "./requisitos-vendedor"
import { secretoLigas } from "./secreto-ligas"
import type { SellerApp } from "./cotizador-solicitudes"

export const LIGA_TERMINOS = `${STORE_URL}/mx/terminos-vendedores`
/** Bajo /api/ del dominio de la tienda (nginx lo manda al API). */
const API_APP = `${STORE_URL}/api/cotizador-solicitudes`
export const LIGA_VINCULAR = `${API_APP}/vincular`
/** A donde regresa el taller después de verificar su tarjeta (Stripe / Mercado Pago). */
export const REGRESO_TARJETA = `${API_APP}/tarjeta-lista`
const VIGENCIA_VINCULAR_DIAS = 7

export type EstadoCuenta =
  | "sin_taller" // no hay tienda con su correo: puede activarla
  | "por_vincular" // ya hay tienda con su correo, falta abrir la liga del correo
  | "falta_correo" // tienda creada desde la app, falta confirmar el correo
  | "en_revision" // correo confirmado, la tienda todavía no se aprueba
  | "falta_terminos"
  | "falta_tarjeta"
  | "suspendido"
  | "listo"

export type Cuenta = {
  estado: EstadoCuenta
  mensaje: string
  correo: string
  /** Versión vigente de los términos (la que hay que mandar al aceptarlos) */
  terminos_version: string
  terminos: string
  panel: string
  /** Formas de verificar la tarjeta disponibles */
  tarjeta?: { stripe: boolean; mercadopago: boolean }
}

const meta = (s: any): Record<string, any> => (s?.metadata && typeof s.metadata === "object" ? s.metadata : {})

/** ¿Este usuario de la app puede usar esta tienda? */
export function usuarioLigado(s: SellerApp | null | undefined, usuarioId: string): boolean {
  const ids = meta(s).cotizador_usuarios
  return Boolean(usuarioId) && Array.isArray(ids) && ids.includes(usuarioId)
}

const MENSAJES: Record<EstadoCuenta, (correo: string) => string> = {
  sin_taller: () =>
    "Para mandar tu precio a los clientes activa tu taller en HETNA. Usamos los datos de tu app; no tienes que llenar otro formulario.",
  por_vincular: (c) =>
    `Ya tienes un taller en HETNA con ${c}. Te mandamos un correo para usarlo desde la app: abre la liga y presiona "Usar mi taller desde la app".`,
  falta_correo: (c) =>
    `Te mandamos un correo a ${c} para confirmarlo. Abre la liga y presiona "Confirmar mi correo" (búscalo también en spam).`,
  en_revision: () => "Tu taller está en revisión. Te avisamos por correo en cuanto quede aprobado.",
  falta_terminos: () => "Falta aceptar los Términos para vendedores de HETNA.",
  falta_tarjeta: () => "Para mandar otra propuesta verifica una tarjeta de débito o crédito. Es lo mismo que se pide a todos los talleres desde su segunda propuesta.",
  suspendido: () => "Tu taller en HETNA está suspendido. Escríbenos por WhatsApp para revisarlo.",
  listo: () => "Tu taller de HETNA está activo: ya puedes mandar tu precio a los clientes.",
}

/**
 * En qué paso va el taller de la app. Con "listo" puede mandar propuestas:
 * es lo mismo que exige el panel (api/vendor/hetna-alta/middlewares.ts,
 * `cotizar`: tienda aprobada, términos vigentes y, desde la segunda propuesta,
 * tarjeta verificada). `primeraLibre`: todavía no manda su primera propuesta.
 */
export function estadoDeCuenta(s: SellerApp | null | undefined, usuarioId: string, primeraLibre = false): EstadoCuenta {
  if (!s) return "sin_taller"
  if (s.status === "suspended" || s.status === "terminated") return "suspendido"
  if (!usuarioLigado(s, usuarioId)) return "por_vincular"
  if (!correoConfirmado(s as any)) return "falta_correo"
  if (s.status !== "open") return "en_revision"
  if (esExento(s)) return "listo"
  const r = estadoRequisitos(s)
  if (!r.terminos.ok) return "falta_terminos"
  if (!r.tarjeta.ok && !primeraLibre) return "falta_tarjeta"
  return "listo"
}

/** La app ve las solicitudes del panel (no sólo la vista pública) desde que el correo está confirmado. */
export const veSolicitudesDelPanel = (e: EstadoCuenta) => ["en_revision", "falta_terminos", "falta_tarjeta", "listo"].includes(e)

export function cuentaDe(s: SellerApp | null | undefined, usuarioId: string, correo: string, primeraLibre = false): Cuenta {
  const estado = estadoDeCuenta(s, usuarioId, primeraLibre)
  const c: Cuenta = {
    estado,
    mensaje: MENSAJES[estado](correo),
    correo,
    terminos_version: TERMINOS_VERSION,
    terminos: LIGA_TERMINOS,
    panel: VENDOR_URL,
  }
  if (estado === "falta_tarjeta") {
    const m = estadoRequisitos(s).metodos
    c.tarjeta = { stripe: m.stripe, mercadopago: m.mercadopago }
  }
  return c
}

/** cuentaDe revisando en la base si le queda libre su primera propuesta (o corrige la que mandó a `solicitudId`). */
export async function cuentaParaCotizar(knex: any, s: SellerApp | null | undefined, usuarioId: string, correo: string, solicitudId?: string): Promise<Cuenta> {
  const c = cuentaDe(s, usuarioId, correo)
  if (!s || c.estado !== "falta_tarjeta") return c
  return (await primeraPropuestaLibre(knex, s.id, solicitudId)) ? cuentaDe(s, usuarioId, correo, true) : c
}

/** Datos del Cotizador con los que se crea la tienda (lo que se le muestra antes de confirmar). */
export function datosAlta(negocio: { nombre: string | null; telefono: string | null }, correo: string) {
  return {
    nombre_taller: String(negocio.nombre || "").trim().slice(0, 120) || correo.split("@")[0],
    email: correo,
    whatsapp: String(negocio.telefono || "").trim().slice(0, 40),
  }
}

// --- Liga "usar mi taller desde la app" (talleres que ya tenían cuenta) ---

const firmarVinculo = (sellerId: string, usuarioId: string, exp: number, correo: string) => {
  const s = secretoLigas()
  if (!s) return ""
  return createHmac("sha256", s)
    .update(`cotizador-vincular:${sellerId}:${usuarioId}:${exp}:${correo.trim().toLowerCase()}`)
    .digest("base64url")
    .slice(0, 32)
}

/** "" si no hay secreto para firmar. */
export function ligaVincular(sellerId: string, usuarioId: string, correo: string, ahora = Date.now()) {
  const exp = Math.floor(ahora / 1000) + VIGENCIA_VINCULAR_DIAS * 86400
  const t = firmarVinculo(sellerId, usuarioId, exp, correo)
  if (!t) return ""
  const q = new URLSearchParams({ s: sellerId, u: usuarioId, e: String(exp), t })
  return `${LIGA_VINCULAR}?${q.toString()}`
}

/** La firma vale para este taller, este usuario y el correo actual del taller (y no venció). */
export function vinculoValido(d: { s?: unknown; u?: unknown; e?: unknown; t?: unknown }, correoTaller: string | null | undefined, ahora = Date.now()) {
  const id = String(d.s || "")
  const u = String(d.u || "")
  const n = Number(d.e)
  if (!id || !u || !correoTaller || !Number.isFinite(n) || n * 1000 < ahora) return false
  const esperada = firmarVinculo(id, u, n, correoTaller)
  if (!esperada) return false
  const a = Buffer.from(esperada)
  const b = Buffer.from(String(d.t || ""))
  return a.length === b.length && timingSafeEqual(a, b)
}

/** Agrega el usuario de la app a la tienda (sin tocar lo demás de metadata). */
export async function ligarUsuario(knex: any, sellerId: string, usuarioId: string) {
  await knex.raw(
    `update seller set metadata = jsonb_set(coalesce(metadata, '{}'::jsonb), '{cotizador_usuarios}',
       (select coalesce(jsonb_agg(distinct x), '[]'::jsonb) from jsonb_array_elements_text(
          coalesce(metadata->'cotizador_usuarios', '[]'::jsonb) || to_jsonb(?::text)) as x)),
     updated_at = now() where id = ?`,
    [usuarioId, sellerId]
  )
}

// Para no mandar diez correos si presiona "Activar" muchas veces
const enviados = new Map<string, number>()
export function puedeMandar(clave: string, ahora = Date.now(), esperaMs = 10 * 60_000) {
  if (ahora - (enviados.get(clave) || 0) < esperaMs) return false
  enviados.set(clave, ahora)
  return true
}

/**
 * Manda la liga "usar mi taller desde la app" al correo del taller que ya
 * existía. `esperaMs`: lo mínimo entre un correo y otro para este taller y usuario.
 */
export async function mandarVincular(
  seller: SellerApp,
  usuarioId: string,
  nombre: string,
  enviar: (d: { to: string; subject: string; html: string }) => Promise<{ sent: boolean; reason?: string }>,
  esperaMs = 10 * 60_000
): Promise<{ sent: boolean; reason?: string }> {
  if (!seller.email || seller.status === "suspended" || seller.status === "terminated") return { sent: false, reason: "sin correo o suspendido" }
  // La clave no lleva la espera: el botón no repite el correo que mandó la lista hace un minuto
  if (!puedeMandar(`vincular:${seller.id}:${usuarioId}`, Date.now(), esperaMs)) return { sent: false, reason: "ya se mandó hace poco" }
  const liga = ligaVincular(seller.id, usuarioId, seller.email)
  if (!liga) return { sent: false, reason: "falta el secreto para firmar la liga (BAJA_SECRET)" }
  return enviar({ to: seller.email, subject: "Usa tu taller de HETNA desde la app del Cotizador", html: correoVincular(seller.name || nombre, liga) })
}

export function correoVincular(nombre: string, liga: string) {
  return marco(
    "Usa tu taller desde la app",
    `<p style="margin:0 0 12px;color:#40403A;line-height:1.5">Hola: desde la app del Cotizador pidieron usar <strong>${esc(nombre || "tu taller")}</strong> de HETNA CNC para ver las solicitudes de los clientes y mandarles tu precio.</p>` +
      boton("Usar mi taller desde la app", liga) +
      `<p style="margin:16px 0 0;color:#6B6A63;font-size:13px;line-height:1.5">La liga sirve ${VIGENCIA_VINCULAR_DIAS} días. Si no fuiste tú, ignora este correo: nadie podrá usar tu taller desde la app.</p>`
  )
}

/** Página sencilla (la liga del correo y el regreso de la tarjeta se abren en el navegador). */
export function pagina(titulo: string, cuerpo: string) {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(titulo)} · HETNA CNC</title></head>` +
    `<body style="margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#F6F5F1;color:#1F1F1B">` +
    `<main style="max-width:480px;margin:0 auto;padding:40px 20px"><h1 style="font-size:24px;margin:0 0 12px">${esc(titulo)}</h1>${cuerpo}</main></body></html>`
}
