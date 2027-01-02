"use server"

// Solicitud de cotización general (opcionalmente para un taller).
// Llama a POST /store/solicitudes-taller desde el servidor.

import { getAuthHeaders } from "@/lib/data/cookies"
import { cabeceraIpCliente } from "@/lib/seguridad/ip-firmada"
import type { Desglose } from "@/lib/cotizador/partes-proyecto"
import { eventoSocial } from "@/lib/hetna/social-evento"
import { reportarLeadMeta } from "@/lib/analytics/meta-lead"

const MEDUSA_BACKEND_URL = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"

// Lo que devuelve /api/solicitud-archivo por cada archivo subido.
export type ArchivoSubido = { clave: string; nombre: string; tamano: number }

export type SolicitudTallerInput = {
  /** Medición: la persona aceptó cookies de publicidad (no viaja al backend) */
  rastreo?: boolean
  /** «Que HETNA elija por mí» y lo más que quiere pagar (los talleres no lo ven) */
  hetna_elige?: boolean
  tope_precio?: string
  /** De dónde llegó la visita (lib/hetna/origen-visita.ts) */
  origen?: { fuente: string; medio: string; campana: string; contenido: string } | null
  taller?: string
  /** Sin sesión: crear la cuenta y dar número de afiliado (packages/api/src/lib/afiliacion.ts) */
  crear_cuenta?: boolean
  abierta?: boolean
  nombre?: string
  email: string
  telefono?: string
  whatsapp?: string
  ciudad?: string
  estado_mx?: string
  cp?: string
  medidas?: string
  frecuencia?: string
  presupuesto?: string
  acepta_envio?: string
  necesidad?: string
  tiene_archivo?: string
  acabado?: string
  tolerancia?: string
  // Estrategia 2.4: orden de compra, factura con los datos de Mi empresa y pedido repetido
  orden_compra?: string
  con_factura?: boolean
  repite_folio?: string
  medidas_archivo?: string
  /** Medidas en números para el simulador de la app del taller (packages/api/src/lib/pieza-trabajo.ts) */
  pieza?: Record<string, unknown>
  archivos?: ArchivoSubido[]
  servicio?: string
  material?: string
  cantidad?: string
  fecha?: string
  descripcion: string
  archivo_url?: string
  sitio_web?: string
  // Licitaciones 3.0 (Fase 1)
  empresa?: string
  modalidad?: string
  privacidad?: string
  difundir_redes?: boolean
  invitados?: string
  // Fase 3: sólo talleres verificados (Membresía Empresarial)
  solo_verificados?: boolean
  // Fase 2: suministro de material e insumos (lo cotizan proveedores)
  tipo?: "fabricacion" | "suministro"
  marca?: string
  unidad?: string
}

export type AfiliacionNueva = { numero: string; activar: string | null }
export type SolicitudTallerResultado =
  | { ok: true; folio?: string; afiliacion?: AfiliacionNueva | null }
  | { ok: false; mensaje: string }

export async function enviarSolicitudTaller(
  entrada: SolicitudTallerInput
): Promise<SolicitudTallerResultado> {
  const { rastreo, ...input } = entrada
  try {
    const res = await fetch(`${MEDUSA_BACKEND_URL}/store/solicitudes-taller`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string,
        // Con sesión, la solicitud queda en "Mis solicitudes"
        ...(await getAuthHeaders()),
        ...(await cabeceraIpCliente()),
      },
      // Los tres formularios que llaman aquí muestran <AceptaTerminos /> junto al botón
      body: JSON.stringify({ ...input, acepta_terminos: true }),
    })
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      return { ok: false, mensaje: body.message || "No se pudo enviar tu solicitud. Intenta de nuevo." }
    }
    const body = await res.json().catch(() => ({}))
    await eventoSocial("solicitud", String(body.folio || ""))
    // Lead para Meta (mismo event_id que el Pixel: sol_<folio>)
    if (rastreo && body.folio)
      await reportarLeadMeta({ eventId: `sol_${body.folio}`, contenido: "Solicitud de fabricación", email: input.email, telefono: input.whatsapp, ciudad: input.ciudad, estado: input.estado_mx, cp: input.cp })
    return { ok: true, folio: body.folio, afiliacion: body.afiliacion || null }
  } catch (e) {
    console.error("[cotizar] fallo llamando a solicitudes-taller", e)
    return { ok: false, mensaje: "No se pudo enviar tu solicitud. Intenta de nuevo." }
  }
}

// ---- Vista privada de propuestas (liga del correo) ----

export type HitoProduccion = {
  clave: string
  nombre: string
  orden: number
  fecha_plan: string | null
  fecha_real: string | null
  estado: "hecho" | "pendiente" | "atrasado"
  dias_diferencia: number | null
  nota: string | null
  fotos: { clave: string; nombre: string; url: string | null }[]
}

// Plano del taller que el cliente aprueba antes de fabricar (una entrada por versión)
export type PlanoPedido = {
  id: string
  version: number
  nombre: string
  es_pdf: boolean
  url: string | null
  nota: string | null
  estado: "pendiente" | "aprobado" | "cambios" | "reemplazado"
  comentario: string | null
  subido_en: string
  respondido_en: string | null
  vigente: boolean
}

/** Fase 12: conceptos, envío e IVA de la cotización del taller, con sus totales */
export type CotizacionPropuesta = {
  conceptos: { descripcion: string; cantidad: number; precio_unitario: number }[]
  envio: number
  mas_iva: boolean
  subtotal: number
  iva: number
  total: number
}

export type Propuesta = {
  id: string
  precio: number
  dias: number
  vigencia_dias: number
  /** Fase 4: ya pasó su vigencia; el taller tiene que confirmarla */
  vencida?: boolean
  vence_en?: string | null
  incluye_envio: boolean
  condiciones: string
  estado: string
  fecha: string
  /** Horas desde que se le avisó al taller hasta que cotizó (null si no se sabe) */
  cotizo_en_horas?: number | null
  /** Fue la primera propuesta en llegar (con 2 o más propuestas) */
  primera?: boolean
  destacado: boolean
  // Anticipo que pide el taller si le pagas directo (null = pago completo)
  anticipo_pct?: number | null
  /** Fase B3: precio por partes (la suma es el precio total) */
  desglose?: Desglose | null
  /** Fase 12: la cotización que el taller armó en HETNA (el total es el precio) */
  cotizacion?: CotizacionPropuesta | null
  taller: {
    nombre: string
    handle: string
    estado: string
    calificacion: number | null
    resenas?: number
    verificado?: boolean
    /** Certificados que HETNA revisó y siguen vigentes */
    certificaciones?: { nombre: string; emisor: string | null; vigencia: string | null }[]
    /** Estrategia 3.4: tiene máquina libre esta semana (y el descuento que dice dar) */
    capacidad_libre?: { descuento_pct: number; hasta: string; nota: string } | null
    /** Lo que el taller hizo en HETNA: entregas a tiempo, trabajos terminados, reclamos */
    medido?: {
      terminados: number
      puntualidad_pct: number | null
      terminados_pct: number | null
      reclamos: number
      reclamos_resueltos: number
      puntaje: number | null
      suficiente: boolean
      respuesta_horas?: number | null
      /** % de avisos en que contestó (cotizó o dijo que no) */
      tasa_respuesta_pct?: number | null
    } | null
    /** Máquinas que declaró en su perfil y su área de trabajo más grande */
    capacidad?: { maquinas: number; resumen: string; area_mayor: string | null } | null
    /** Fase 20: hasta 4 fotos de su galería pública */
    galeria?: string[]
  }
  /** Versión actual (1 = nunca la corrigió) y las versiones anteriores */
  version?: number
  historial?: { version: number; precio: number | null; dias: number | null; fecha_entrega: string | null; motivo: string | null; origen: string; fecha: string }[]
  /** Contraofertas del cliente a esta propuesta y su respuesta */
  contraofertas?: { id: string; precio: number | null; dias: number | null; mensaje: string | null; estado: string; nota_taller: string | null; fecha: string; respondida_en: string | null }[]
  // Licitaciones 3.0 (Fase 2): propuesta formal
  moneda?: string
  materiales?: string
  operaciones?: string
  fecha_entrega?: string | null
  condiciones_pago?: string
  garantia?: string
  observaciones?: string
  adjuntos?: { nombre: string; tamano: number; url: string | null }[]
}

export type CobroSolicitud = {
  modo: "taller" | "hetna"
  metodos: ("mercadopago" | "stripe")[]
  total: number
  pagado: number
  saldo: number
  anticipo_pct: number
  siguiente: { tipo: "anticipo" | "resto" | "total"; monto: number } | null
  comision_pct: number
}

export type PreguntaSolicitud = { id: string; pregunta: string; respuesta: string | null; respondida_en: string | null; fecha: string }

export type VistaSolicitud = {
  folio: string
  modo: string
  estado: string
  creada: string
  cierra_en: string | null
  trabajo: Record<string, string> & { archivos?: ArchivoSubido[] }
  propuesta_elegida: string | null
  pago_url: string | null
  pago_estado: string | null
  propuestas: Propuesta[]
  /** Estrategia 3.3: la que mejor equilibra precio, plazo y cumplimiento del taller (lib/asignacion del API) */
  recomendada?: { id: string; puntaje: number; razones: string[]; hetna_elige?: boolean } | null
  // Seguimiento (ver lib/seguimiento del API)
  etapa?: string
  etapa_nombre?: string
  etapa_explica?: string
  linea?: { etapa: string; nombre: string; explica: string; fecha: string | null; estado: "hecha" | "actual" | "pendiente" | "omitida" }[]
  historial?: { fecha: string; quien: string; nota: string }[]
  /** Hitos de producción: fecha planeada contra la real, nota y fotos del taller */
  hitos?: HitoProduccion[]
  planos?: PlanoPedido[]
  envio?: { paqueteria: string; guia: string } | null
  puede_confirmar?: boolean
  // Problema reportado por el cliente (cancelar | retraso | defecto | otro):
  // HETNA retiene lo cobrado, media y decide.
  puede_reportar?: boolean
  cobro_directo?: boolean
  // Problema 4: quién bajó los archivos del cliente y su conservación
  archivos_protegidos?: {
    descargas: { fecha: string; archivo: string; quien: string; accion: string }[]
    borrados_en: string | null
    borrados: string[]
    puede_borrar: boolean
    dias_conservacion: number
    /** Cuántos archivos más puede agregar */
    libres?: number
  }
  disputa?: { tipo: string; nombre: string; desde: string | null } | null
  // Licitaciones 2.0
  cobro?: CobroSolicitud | null
  preguntas?: PreguntaSolicitud[]
  resena?: ({ calidad: number; tiempo: number; trato: number; comentario: string } & Partial<Record<"comunicacion" | "precio" | "capacidad" | "profesionalismo" | "posventa", number | null>>) | null
  /** Fotos de su pieza para «Trabajos reales»; null si el pedido no está entregado */
  compartir?: { estado: "ninguno" | "revision" | "publicado"; permiso: string; ciudad: string | null; max: number } | null
  // Fase 4 (Trust & Ranking)
  evaluaciones?: {
    recibida: ({ id: string; promedio: number; comentario: string | null; respuesta: string | null; fecha: string } & Record<string, unknown>) | null
    recibida_pendiente: boolean
    dias_publicacion: number
  } | null
  puede_resenar?: boolean
  // Licitaciones 3.0 (Fase 1)
  modalidad?: "publica" | "privada" | "restringida"
  privacidad?: Record<string, string>
  difundir_redes?: boolean
  accesos?: { seller_id: string; estado: "pendiente" | "aprobado" | "rechazado"; mensaje: string | null; created_at: string; taller: string; handle: string }[]
  invitados?: { seller_id: string; taller: string; handle: string }[]
  // Talleres que aceptaron el acuerdo de confidencialidad (si lo pediste)
  ndas?: { taller: string; aceptado_en: string; version: string }[]
  comparacion?: { mediana: number | null; notas: { id: string; notas: string[]; faltan: string[] }[] }
}

const cabeceras = () => ({
  "Content-Type": "application/json",
  "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string,
})

export async function verSolicitud(token: string): Promise<VistaSolicitud | null> {
  try {
    const res = await fetch(`${MEDUSA_BACKEND_URL}/store/solicitudes-taller/${encodeURIComponent(token)}`, {
      // Con sesión iniciada, la solicitud se guarda en "Mis solicitudes"
      headers: { ...cabeceras(), ...(await getAuthHeaders()) },
      cache: "no-store",
    })
    if (!res.ok) return null
    return (await res.json()) as VistaSolicitud
  } catch {
    return null
  }
}

export async function elegirPropuesta(
  token: string,
  propuestaId: string,
  compartirContacto = false
): Promise<{ ok: true; pago_url: string | null } | { ok: false; mensaje: string }> {
  try {
    const res = await fetch(`${MEDUSA_BACKEND_URL}/store/solicitudes-taller/${encodeURIComponent(token)}/elegir`, {
      method: "POST",
      headers: cabeceras(),
      body: JSON.stringify({ propuesta_id: propuestaId, compartir_contacto: compartirContacto }),
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) return { ok: false, mensaje: body.message || "No se pudo elegir la propuesta." }
    return { ok: true, pago_url: body.pago_url || null }
  } catch {
    return { ok: false, mensaje: "No se pudo elegir la propuesta. Intenta de nuevo." }
  }
}

/** El cliente le propone al taller el precio y/o los días que le funcionan. */
export async function mandarContraoferta(
  token: string,
  propuestaId: string,
  datos: { precio?: number | null; dias?: number | null; mensaje?: string }
): Promise<{ ok: true } | { ok: false; mensaje: string }> {
  try {
    const res = await fetch(`${MEDUSA_BACKEND_URL}/store/solicitudes-taller/${encodeURIComponent(token)}/contraoferta`, {
      method: "POST",
      headers: cabeceras(),
      body: JSON.stringify({ propuesta_id: propuestaId, ...datos }),
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) return { ok: false, mensaje: body.message || "No se pudo mandar la contraoferta." }
    return { ok: true }
  } catch {
    return { ok: false, mensaje: "No se pudo mandar la contraoferta. Intenta de nuevo." }
  }
}

export async function confirmarRecibido(token: string): Promise<{ ok: true } | { ok: false; mensaje: string }> {
  try {
    const res = await fetch(`${MEDUSA_BACKEND_URL}/store/solicitudes-taller/${encodeURIComponent(token)}/recibido`, {
      method: "POST",
      headers: cabeceras(),
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) return { ok: false, mensaje: body.message || "No se pudo confirmar. Intenta de nuevo." }
    return { ok: true }
  } catch {
    return { ok: false, mensaje: "No se pudo confirmar. Intenta de nuevo." }
  }
}

/** El cliente aprueba el plano del taller o pide cambios (sólo la versión vigente). */
export async function responderPlano(
  token: string, planoId: string, accion: "aprobar" | "cambios", comentario = ""
): Promise<{ ok: true } | { ok: false; mensaje: string }> {
  try {
    const res = await fetch(`${MEDUSA_BACKEND_URL}/store/solicitudes-taller/${encodeURIComponent(token)}/plano`, {
      method: "POST",
      headers: cabeceras(),
      body: JSON.stringify({ plano_id: planoId, accion, comentario }),
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) return { ok: false, mensaje: body.message || "No se pudo guardar tu respuesta. Intenta de nuevo." }
    return { ok: true }
  } catch {
    return { ok: false, mensaje: "No se pudo guardar tu respuesta. Intenta de nuevo." }
  }
}

// ---- Licitaciones 2.0 ----

async function postar(ruta: string, cuerpo: unknown, porDefecto: string, method: "POST" | "DELETE" = "POST"): Promise<{ ok: true; body: any } | { ok: false; mensaje: string }> {
  try {
    const res = await fetch(`${MEDUSA_BACKEND_URL}${ruta}`, { method, headers: cabeceras(), body: method === "DELETE" ? undefined : JSON.stringify(cuerpo ?? {}) })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) return { ok: false, mensaje: body.message || porDefecto }
    return { ok: true, body }
  } catch {
    return { ok: false, mensaje: porDefecto }
  }
}

/** Borra para siempre los archivos de una solicitud cerrada o cancelada. */
export async function borrarArchivosSolicitud(token: string) {
  return postar(`/store/solicitudes-taller/${encodeURIComponent(token)}/borrar-archivos`, {}, "No se pudieron borrar. Intenta de nuevo.")
}

/** Agrega a su solicitud archivos que el cliente acaba de subir (lib/subir-archivo). */
export async function agregarArchivosSolicitud(token: string, archivos: ArchivoSubido[]) {
  return postar(`/store/solicitudes-taller/${encodeURIComponent(token)}/archivos`, { archivos }, "No se pudo agregar tu archivo. Intenta de nuevo.")
}

export type TipoProblema = "cancelar" | "retraso" | "defecto" | "otro"

/** Reporta un problema con el trabajo: abre una disputa que HETNA media. */
export async function reportarProblema(token: string, tipo: TipoProblema, detalle: string) {
  return postar(`/store/solicitudes-taller/${encodeURIComponent(token)}/problema`, { tipo, detalle }, "No se pudo enviar. Intenta de nuevo o escríbenos.")
}

/** Liga del siguiente pago (anticipo, resto o total) con Mercado Pago o Stripe. */
export async function pagarSolicitud(
  token: string,
  proveedor: "mercadopago" | "stripe"
): Promise<{ ok: true; url: string } | { ok: false; mensaje: string }> {
  const r = await postar(`/store/solicitudes-taller/${encodeURIComponent(token)}/pagar`, { proveedor }, "No se pudo crear la liga de pago. Intenta de nuevo.")
  return r.ok ? { ok: true, url: r.body.url } : r
}

export async function responderPregunta(token: string, preguntaId: string, respuesta: string): Promise<{ ok: true } | { ok: false; mensaje: string }> {
  const r = await postar(
    `/store/solicitudes-taller/${encodeURIComponent(token)}/preguntas/${encodeURIComponent(preguntaId)}`,
    { respuesta },
    "No se pudo guardar tu respuesta."
  )
  return r.ok ? { ok: true } : r
}

export async function enviarResena(
  token: string,
  datos: Record<string, number | string>
): Promise<{ ok: true } | { ok: false; mensaje: string }> {
  const r = await postar(`/store/solicitudes-taller/${encodeURIComponent(token)}/resena`, datos, "No se pudo guardar tu calificación.")
  return r.ok ? { ok: true } : r
}

/** Sube una foto de la pieza terminada (ya reducida en el navegador). */
export async function subirFotoTrabajo(token: string, imagen: string): Promise<{ ok: true; id: string } | { ok: false; mensaje: string }> {
  if (typeof imagen !== "string" || imagen.length > 2_100_000) return { ok: false, mensaje: "La foto es muy pesada." }
  const r = await postar(`/store/solicitudes-taller/${encodeURIComponent(token)}/compartir/foto`, { imagen }, "No se pudo subir la foto. Intenta de nuevo.")
  return r.ok ? { ok: true, id: String(r.body.id) } : r
}

/** Manda sus fotos con permiso para «Trabajos reales». */
export async function compartirTrabajo(token: string, datos: { fotos: string[]; permiso: boolean; ciudad: boolean }) {
  return postar(`/store/solicitudes-taller/${encodeURIComponent(token)}/compartir`, datos, "No se pudieron mandar. Intenta de nuevo.")
}

/** Retira el permiso: se borran las fotos y la ficha. */
export async function retirarTrabajo(token: string) {
  return postar(`/store/solicitudes-taller/${encodeURIComponent(token)}/compartir`, undefined, "No se pudo retirar. Intenta de nuevo.", "DELETE")
}

export type MiSolicitud = {
  folio: string
  liga: string
  etapa: string
  etapa_nombre: string
  resumen: string
  propuestas: number
  taller: { nombre: string; precio: number } | null
  falta_pago: boolean
  creada: string
}

/** Solicitudes del cliente con sesión. `sesion: false` si no ha entrado. */
export async function misSolicitudes(): Promise<{ sesion: boolean; solicitudes: MiSolicitud[] }> {
  const auth = await getAuthHeaders()
  if (!("authorization" in auth)) return { sesion: false, solicitudes: [] }
  try {
    const res = await fetch(`${MEDUSA_BACKEND_URL}/store/mis-solicitudes`, { headers: { ...cabeceras(), ...auth }, cache: "no-store" })
    if (res.status === 401) return { sesion: false, solicitudes: [] }
    const body = await res.json().catch(() => ({}))
    return { sesion: true, solicitudes: (body.solicitudes || []) as MiSolicitud[] }
  } catch {
    return { sesion: true, solicitudes: [] }
  }
}

// ---- Licitaciones 3.0 (Fase 1) ----

/** El cliente aprueba o rechaza que un taller vea sus planos. */
export async function decidirAcceso(token: string, sellerId: string, decision: "aprobar" | "rechazar") {
  return postar(`/store/solicitudes-taller/${encodeURIComponent(token)}/acceso`, { seller_id: sellerId, decision }, "No se pudo guardar tu decisión.")
}

/** El cliente invita talleres por el nombre de su tienda. */
export async function invitarTalleresSolicitud(token: string, talleres: string) {
  return postar(`/store/solicitudes-taller/${encodeURIComponent(token)}/invitar`, { talleres }, "No se pudo invitar a esos talleres.")
}

/** Resumen de las propuestas escrito por IA (no elige ganador). */
export async function analizarPropuestas(token: string): Promise<{ disponible: boolean; resumen: string | null; motivo?: string }> {
  const r = await postar(`/store/solicitudes-taller/${encodeURIComponent(token)}/analisis`, {}, "No se pudo preparar el resumen.")
  if (!r.ok) return { disponible: true, resumen: null, motivo: r.mensaje }
  return { disponible: !!r.body.disponible, resumen: r.body.resumen || null, motivo: r.body.motivo }
}

// ---- Licitaciones 3.0 (Fase 3) ----

/** ¿El cliente con sesión tiene Membresía Empresarial? */
export async function miMembresia(): Promise<{ miembro: boolean; sesion: boolean }> {
  const auth = await getAuthHeaders()
  if (!("authorization" in auth)) return { miembro: false, sesion: false }
  try {
    const res = await fetch(`${MEDUSA_BACKEND_URL}/store/mi-membresia`, { headers: { ...cabeceras(), ...auth }, cache: "no-store" })
    const body = await res.json().catch(() => ({}))
    return { miembro: !!body.miembro, sesion: !!body.sesion }
  } catch {
    return { miembro: false, sesion: true }
  }
}

// ---- Licitaciones 3.0 (Fase 4): conversación privada y SafeDeal ----

const rutaSol = (token: string, resto: string) => `/store/solicitudes-taller/${encodeURIComponent(token)}/${resto}`

async function leer(ruta: string): Promise<any | null> {
  try {
    const res = await fetch(`${MEDUSA_BACKEND_URL}${ruta}`, { headers: cabeceras(), cache: "no-store" })
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null
  }
}

export type MensajeSol = { id: string; autor: string; texto: string; fecha: string; mio: boolean }

export async function verMensajes(token: string): Promise<MensajeSol[]> {
  return ((await leer(rutaSol(token, "mensajes")))?.mensajes || []) as MensajeSol[]
}

export async function mandarMensaje(token: string, texto: string) {
  return postar(rutaSol(token, "mensajes"), { texto }, "No se pudo enviar tu mensaje.")
}

export async function verAcuerdo(token: string): Promise<any | null> {
  return leer(rutaSol(token, "acuerdo"))
}

export async function accionAcuerdo(token: string, cuerpo: Record<string, unknown>) {
  return postar(rutaSol(token, "acuerdo"), cuerpo, "No se pudo completar la acción.")
}

/** El cliente responde o reclama la evaluación que el taller hizo de él (Fase 4). */
export async function accionEvaluacion(token: string, accion: "responder" | "reclamar", texto: string) {
  return postar(rutaSol(token, "evaluacion"), { accion, texto }, "No se pudo guardar.")
}

// ---- Estrategia 2.4: Mis piezas (repetir pedido) y Mi empresa (factura) ----

export type MiPieza = {
  folio: string
  descripcion: string
  servicio: string
  material: string
  medidas: string
  cantidad: string
  acabado: string
  necesidad: string
  archivos: ArchivoSubido[]
  archivos_borrados: number
  medidas_archivo: string
  creada: string
  etapa: string | null
  taller: { nombre: string; handle: string; precio: number | null } | null
}

export async function misPiezas(): Promise<{ sesion: boolean; piezas: MiPieza[] }> {
  const auth = await getAuthHeaders()
  if (!("authorization" in auth)) return { sesion: false, piezas: [] }
  try {
    const res = await fetch(`${MEDUSA_BACKEND_URL}/store/mis-piezas`, { headers: { ...cabeceras(), ...auth }, cache: "no-store" })
    if (res.status === 401) return { sesion: false, piezas: [] }
    const body = await res.json().catch(() => ({}))
    return { sesion: true, piezas: (body.piezas || []) as MiPieza[] }
  } catch {
    return { sesion: true, piezas: [] }
  }
}

export type MiEmpresa = { razon_social: string; rfc: string; regimen: string; uso_cfdi: string; cp: string; correo: string }

export async function miEmpresa(): Promise<{ sesion: boolean; empresa: MiEmpresa | null }> {
  const auth = await getAuthHeaders()
  if (!("authorization" in auth)) return { sesion: false, empresa: null }
  try {
    const res = await fetch(`${MEDUSA_BACKEND_URL}/store/mi-empresa`, { headers: { ...cabeceras(), ...auth }, cache: "no-store" })
    if (res.status === 401) return { sesion: false, empresa: null }
    const body = await res.json().catch(() => ({}))
    return { sesion: true, empresa: (body.empresa || null) as MiEmpresa | null }
  } catch {
    return { sesion: true, empresa: null }
  }
}

export async function guardarMiEmpresa(e: Partial<MiEmpresa>): Promise<{ ok: boolean; mensaje?: string }> {
  const auth = await getAuthHeaders()
  if (!("authorization" in auth)) return { ok: false, mensaje: "Inicia sesión." }
  try {
    const res = await fetch(`${MEDUSA_BACKEND_URL}/store/mi-empresa`, { method: "POST", headers: { ...cabeceras(), ...auth }, body: JSON.stringify(e), cache: "no-store" })
    const body = await res.json().catch(() => ({}))
    return res.ok ? { ok: true } : { ok: false, mensaje: body.message || "No se pudo guardar." }
  } catch {
    return { ok: false, mensaje: "No se pudo guardar. Intenta de nuevo." }
  }
}

// ---- Empresas, parte 2: equipo y aprobación de pedidos ----
export type MiEquipo = {
  empresa: { id: string; nombre: string; aprobacion: boolean } | null
  rol?: "admin" | "comprador"
  miembros?: { email: string; rol: string; estado: string }[]
  por_aprobar?: { folio: string; quien: string; resumen: string; descripcion: string; creada: string }[]
}

export async function miEquipo(): Promise<{ sesion: boolean; equipo: MiEquipo }> {
  const auth = await getAuthHeaders()
  if (!("authorization" in auth)) return { sesion: false, equipo: { empresa: null } }
  try {
    const res = await fetch(`${MEDUSA_BACKEND_URL}/store/mi-equipo`, { headers: { ...cabeceras(), ...auth }, cache: "no-store" })
    if (res.status === 401) return { sesion: false, equipo: { empresa: null } }
    return { sesion: true, equipo: ((await res.json().catch(() => ({}))) as MiEquipo) || { empresa: null } }
  } catch {
    return { sesion: true, equipo: { empresa: null } }
  }
}

export async function accionEquipo(cuerpo: Record<string, unknown>): Promise<{ ok: boolean; mensaje?: string; estado?: string }> {
  const auth = await getAuthHeaders()
  if (!("authorization" in auth)) return { ok: false, mensaje: "Inicia sesión." }
  try {
    const res = await fetch(`${MEDUSA_BACKEND_URL}/store/mi-equipo`, { method: "POST", headers: { ...cabeceras(), ...auth }, body: JSON.stringify(cuerpo), cache: "no-store" })
    const body = await res.json().catch(() => ({}))
    return res.ok ? { ok: true, estado: body.estado } : { ok: false, mensaje: body.message || "No se pudo." }
  } catch {
    return { ok: false, mensaje: "No se pudo. Intenta de nuevo." }
  }
}
