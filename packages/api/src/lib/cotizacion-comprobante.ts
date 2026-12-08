// @ts-nocheck
// Cotizador: el cliente paga por transferencia o depósito directo a la cuenta
// del taller y sube su comprobante desde la liga (hetnacnc.com/c/<token>).
// Pedido de Vlado (7 dic 2026, opción 1): HETNA no puede ver el banco del
// taller, así que no "detecta" el depósito; lo que sí hace es avisarle al
// taller al instante, con el comprobante, y dejarle confirmarlo con un botón.
//
//   1. Cliente: POST /api/cotizacion-liga/<token>/comprobante (multipart:
//      archivo, monto, nombre, nota, sitio_web = trampa para robots).
//      El archivo va al bucket privado "solicitudes" en <negocio>/comprobantes/<id>/.
//      Se anota en cotizacion_pagos con estado "en_revision" (NO cuenta como
//      pagado: trasPago sólo suma los "approved").
//   2. Taller: le llega el aviso (alerta en la app, push y correo) con una liga
//      firmada /api/comprobante/<id>?f=<firma>. Ahí ve el comprobante y
//      confirma (con el monto que de verdad recibió) o dice que no le llegó.
//   3. Confirmado: estado "approved" y trasPago hace lo mismo que con un pago en
//      línea: marca el anticipo, crea el pedido si se completó y avisa.
//      Rechazado: estado "rejected"; el cliente lo ve en su liga.
import { createHmac, randomUUID, timingSafeEqual } from "crypto"

import { avisarTaller } from "./avisos-taller"
import { extension, ligaFirmada, limitador, nombreSeguro, subirArchivo } from "./cotizador-archivos"
import { anticipoDe, configDe, cotizacionPorId, cotizacionPorToken, dinero, guardarPago, ligaDe, monedaDe, trasPago, vencida } from "./cotizacion-liga"
import { ErrorSuscripcion, supa } from "./cotizador-suscripciones"
import { secretoLigas } from "./secreto-ligas"

const API = (process.env.STOREFRONT_URL || "https://hetnacnc.com").replace(/\/$/, "")
export const PREFIJO = "comp_"
export const ARCHIVO_MAX_MB = 10
const EXT = ["jpg", "jpeg", "png", "webp", "heic", "pdf"]
const PENDIENTES_MAX = 3
const permitido = limitador(6, 3_600_000)

const limpio = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max)
const num = (v: unknown) => {
  const n = Number(String(v ?? "").replace(/[$,\s]/g, ""))
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0
}

/** Firma de la liga del taller (sin secreto propio no hay firma y ninguna vale). */
export function firmaComprobante(pagoId: string): string {
  const s = secretoLigas()
  return s ? createHmac("sha256", s).update(`comprobante:${pagoId}`).digest("base64url").slice(0, 32) : ""
}
export function firmaValida(pagoId: string, firma: string): boolean {
  const esperada = firmaComprobante(pagoId)
  if (!esperada || typeof firma !== "string" || firma.length !== esperada.length) return false
  return timingSafeEqual(Buffer.from(esperada), Buffer.from(firma))
}
export const ligaTaller = (pagoId: string) => `${API}/api/comprobante/${encodeURIComponent(pagoId)}?f=${firmaComprobante(pagoId)}`

/** El cliente sube su comprobante desde la liga. */
export async function subirComprobante(token: string, campos: Record<string, any>, archivos: any[], ip: string, logger?: any) {
  if (limpio(campos.sitio_web, 10)) return { ok: true }
  if (!permitido(ip)) throw new ErrorSuscripcion("Ya mandaste varios comprobantes. Intenta de nuevo en una hora.", 429)

  const c = await cotizacionPorToken(token)
  if (c.estado === "Rechazada") throw new ErrorSuscripcion("Esta cotización fue rechazada. Escríbele al taller.")
  if (vencida(c) && !c.aceptada_en) throw new ErrorSuscripcion("Esta cotización ya venció. Pide al taller que la renueve.")
  const anticipo = anticipoDe(c)
  const resta = Math.round((anticipo - Number(c.anticipo_pagado || 0)) * 100) / 100
  if (!(anticipo > 0) || resta <= 0) throw new ErrorSuscripcion("Esta cotización no tiene anticipo pendiente.")

  const f = (archivos || [])[0]
  if (!f?.buffer?.length) throw new ErrorSuscripcion("Sube la foto o el PDF de tu comprobante.")
  const ext = extension(f.originalname)
  if (!EXT.includes(ext) || !(/^image\//.test(f.mimetype || "") || f.mimetype === "application/pdf"))
    throw new ErrorSuscripcion("El comprobante debe ser foto (JPG, PNG, WEBP o HEIC) o PDF.")
  if (f.size > ARCHIVO_MAX_MB * 1024 * 1024) throw new ErrorSuscripcion(`El comprobante puede pesar hasta ${ARCHIVO_MAX_MB} MB.`)

  const monto = num(campos.monto) || resta
  if (!(monto > 0) || monto > Number(c.total || anticipo) * 1.5) throw new ErrorSuscripcion("Revisa el monto que depositaste.")
  const nombre = limpio(campos.nombre, 120) || null
  const nota = limpio(campos.nota, 300) || null

  const previos = await supa<any[]>(`/rest/v1/cotizacion_pagos?cotizacion_id=eq.${c.id}&estado=eq.en_revision&select=mp_payment_id`)
  if ((previos || []).filter((p) => String(p.mp_payment_id).startsWith(PREFIJO)).length >= PENDIENTES_MAX)
    throw new ErrorSuscripcion("Ya hay comprobantes esperando que el taller los revise. Te avisará por aquí mismo.")

  const id = `${PREFIJO}${randomUUID().replace(/-/g, "")}`
  const ruta = `${c.negocio_id}/comprobantes/${id}/${nombreSeguro(f.originalname, `comprobante.${ext || "jpg"}`)}`
  await subirArchivo(ruta, f.buffer, f.mimetype)

  const moneda = monedaDe(await configDe(c.negocio_id).catch(() => null))
  await guardarPago({
    cotizacion_id: c.id,
    negocio_id: c.negocio_id,
    mp_payment_id: id,
    proveedor: "comprobante",
    moneda,
    monto,
    estado: "en_revision",
    metodo: "transferencia",
    creado: new Date().toISOString(),
    detalle: { comprobante: ruta, nombre, nota, monto_declarado: monto },
  })

  const quien = nombre || "Tu cliente"
  await avisarTaller(
    {
      negocioId: c.negocio_id,
      tipo: "comprobante_pago",
      titulo: `🧾 ${quien} subió un comprobante de ${dinero(monto, moneda)} (cotización ${c.folio})`,
      cuerpo: `Dice que te depositó ${dinero(monto, moneda)}${nota ? `: "${nota}"` : ""}. Revisa tu banco y confírmalo para marcar el anticipo.`,
      cotizacionId: c.id,
      clienteId: c.cliente_id,
      boton: "Revisar y confirmar",
      liga: ligaTaller(id),
    },
    logger
  ).catch((e: Error) => logger?.warn?.(`[comprobante] aviso ${c.folio}: ${e.message}`))

  return { ok: true, monto, estado: "en_revision" }
}

async function pagoComprobante(pagoId: string) {
  if (!/^comp_[a-f0-9]{32}$/.test(pagoId)) throw new ErrorSuscripcion("Liga no válida.", 404)
  const filas = await supa<any[]>(`/rest/v1/cotizacion_pagos?mp_payment_id=eq.${pagoId}&select=*&limit=1`)
  const p = filas?.[0]
  if (!p) throw new ErrorSuscripcion("Ese comprobante ya no existe.", 404)
  const c = await cotizacionPorId(p.cotizacion_id)
  if (!c || c.negocio_id !== p.negocio_id) throw new ErrorSuscripcion("Ese comprobante ya no existe.", 404)
  return { p, c }
}

/** Datos para la página del taller (con la liga temporal del archivo). */
export async function verComprobante(pagoId: string, firma: string) {
  if (!firmaValida(pagoId, firma)) throw new ErrorSuscripcion("Esta liga no es válida o ya no sirve.", 403)
  const { p, c } = await pagoComprobante(pagoId)
  const moneda = monedaDe(await configDe(c.negocio_id).catch(() => null))
  const ruta = String(p.detalle?.comprobante || "")
  return {
    folio: c.folio,
    estado: p.estado,
    monto: Number(p.monto || 0),
    moneda,
    nombre: p.detalle?.nombre || null,
    nota: p.detalle?.nota || null,
    fecha: p.creado,
    anticipo: anticipoDe(c),
    pagado: Number(c.anticipo_pagado || 0),
    archivo: ruta.startsWith(`${c.negocio_id}/comprobantes/`) ? await ligaFirmada(ruta, 3600) : null,
    esPdf: /\.pdf$/i.test(ruta),
    liga: ligaDe(c),
  }
}

/** El taller confirma (con el monto que recibió) o dice que no le llegó. */
export async function resolverComprobante(pagoId: string, firma: string, accion: string, montoRecibido: unknown, logger?: any) {
  if (!firmaValida(pagoId, firma)) throw new ErrorSuscripcion("Esta liga no es válida o ya no sirve.", 403)
  const { p, c } = await pagoComprobante(pagoId)
  if (p.estado !== "en_revision") return { estado: p.estado, ya: true }
  if (accion === "rechazar") {
    await supa(`/rest/v1/cotizacion_pagos?mp_payment_id=eq.${pagoId}&estado=eq.en_revision`, {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ estado: "rejected" }),
    })
    return { estado: "rejected" }
  }
  if (accion !== "confirmar") throw new ErrorSuscripcion("Acción no válida.")
  const monto = num(montoRecibido) || Number(p.monto || 0)
  if (!(monto > 0)) throw new ErrorSuscripcion("Escribe cuánto recibiste.")
  // Sólo pasa si sigue en revisión (dos clics juntos no lo suman dos veces)
  const cambiados = await supa<any[]>(`/rest/v1/cotizacion_pagos?mp_payment_id=eq.${pagoId}&estado=eq.en_revision`, {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({ estado: "approved", monto, detalle: { ...(p.detalle || {}), confirmado_en: new Date().toISOString(), monto_confirmado: monto } }),
  })
  if (!Array.isArray(cambiados) || !cambiados.length) return { estado: "approved", ya: true }
  await trasPago(
    c,
    { monto, recienAprobado: true, pagador: p.detalle?.nombre || null, nombre: p.detalle?.nombre || null, dondeLlega: "Lo confirmaste tú: el depósito llegó a tu cuenta.", pagoId: pagoId, metodo: "transferencia" },
    logger
  )
  return { estado: "approved", monto }
}
