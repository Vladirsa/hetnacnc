// @ts-nocheck
// Cotizador 2.0 · Fase 4 — Factura electrónica (CFDI 4.0) desde la app.
//
// Facturapi en modo multi-organización: HETNA tiene UNA cuenta (llave de
// usuario) y cada taller es una "organización" con su RFC y su CSD. El taller
// no contrata nada: captura sus datos fiscales y sube su CSD una vez, y
// factura sus pedidos con un toque. Las llaves de cada organización las
// guarda sólo el servidor (tabla negocios_facturapi, sin acceso desde la app).
//
// Rutas (sesión de Supabase del taller):
//   GET  /api/cotizador-cfdi                    estado, datos, cupo del mes
//   POST /api/cotizador-cfdi/datos              datos fiscales (crea la organización)
//   POST /api/cotizador-cfdi/certificado        CSD: cer + key + contraseña (multipart)
//   POST /api/cotizador-cfdi/emitir             factura de un pedido
//   GET  /api/cotizador-cfdi/:id/pdf | /xml     descargar
//   POST /api/cotizador-cfdi/:id/enviar         mandar por correo
//   POST /api/cotizador-cfdi/:id/cancelar       cancelar (motivo 01, 02, 03 o 04)
//
// Sustitución (motivo 01, pedido del contador, 14 nov 2026): se emite la
// factura nueva con { sustituye: <id de la anterior> }; sale relacionada con
// el tipo 04 y la anterior se cancela sola con motivo 01 y el folio sustituto.
//
// Facturas incluidas por plan (al mes, sólo modo real): Taller 30, Pro 150,
// Industrial sin límite, prueba vigente 10. Las extra se anotan a
// COTIZADOR_CFDI_EXTRA ($2) y se cobran en el corte del día 1
// (lib/cotizador-comisiones.ts).
//
// Variables (.env de packages/api):
//   FACTURAPI_USER_KEY   llave secreta de USUARIO (sk_user_...), dashboard.facturapi.io/integration
//   FACTURAPI_MODO       "prueba" (por defecto: facturas sin validez, gratis) o "real"
import { cifrarCampos, descifrar } from "./cifrado-llaves"
import { ErrorSuscripcion, supa } from "./cotizador-suscripciones"

const API = "https://www.facturapi.io/v2"
const llaveUsuario = () => process.env.FACTURAPI_USER_KEY || ""
export const modoCfdi = () => ((process.env.FACTURAPI_MODO || "prueba").toLowerCase() === "real" ? "real" : "prueba")
export const cfdiDisponible = () => Boolean(llaveUsuario() && process.env.COTIZADOR_SUPABASE_SERVICE_KEY)
const PRECIO_EXTRA = Number(process.env.COTIZADOR_CFDI_EXTRA || 2)
const supaUrl = () => (process.env.COTIZADOR_SUPABASE_URL || "https://ldfmkfbhcbsbecfbzsny.supabase.co").replace(/\/$/, "")
const supaKey = () => process.env.COTIZADOR_SUPABASE_SERVICE_KEY || ""

const RFC = /^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/
const limpio = (v, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max)
const r2 = (n: number) => Math.round(n * 100) / 100

// ── Receptor de la factura ─────────────────────────────────────────────
// Tres casos (reglas del SAT para CFDI 4.0, como las pide Facturapi):
//  - nacional: RFC, razón social, CP y régimen de su Constancia.
//  - publico: RFC genérico XAXX010101000, régimen 616, uso S01 y sin CP
//    (Facturapi pone el del taller). Si va a nombre de "PUBLICO EN GENERAL"
//    el SAT pide los datos de factura global: se manda diaria, del mes y año
//    de hoy (hora de México). Con el nombre del cliente va sin global.
//  - extranjero: razón social y país (ISO de 3 letras, distinto de MEX);
//    su número fiscal en su país es opcional. Facturapi pone XEXX010101000,
//    régimen 616 y uso S01.
export const RFC_PUBLICO = "XAXX010101000"
export const RFC_EXTRANJERO = "XEXX010101000"
export const NOMBRE_PUBLICO = "PUBLICO EN GENERAL"
export type TipoReceptor = "nacional" | "publico" | "extranjero"

export function tipoReceptor(b: Record<string, any>): TipoReceptor {
  const t = String(b?.tipo_receptor || "")
  if (t === "publico" || t === "extranjero") return t
  const rfc = String(b?.rfc || "").toUpperCase().replace(/\s/g, "")
  if (rfc === RFC_PUBLICO) return "publico"
  if (rfc === RFC_EXTRANJERO) return "extranjero"
  return "nacional"
}

export function receptorCfdi(b: Record<string, any>, ahora = new Date()) {
  const tipo = tipoReceptor(b)
  const correo = limpio(b.correo, 160).toLowerCase()
  const conCorreo = correo ? { email: correo } : {}
  if (tipo === "publico") {
    const razon = limpio(b.razon_social, 254).toUpperCase() || NOMBRE_PUBLICO
    const partes = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City", year: "numeric", month: "2-digit" }).formatToParts(ahora)
    const mes = partes.find((p) => p.type === "month")?.value || "01"
    const anio = Number(partes.find((p) => p.type === "year")?.value) || ahora.getFullYear()
    return {
      tipo,
      customer: { legal_name: razon, tax_id: RFC_PUBLICO, tax_system: "616", ...conCorreo },
      uso: "S01",
      global: razon === NOMBRE_PUBLICO ? { periodicity: "day", months: mes, year: anio } : null,
      guardar: { rfc: RFC_PUBLICO, razon, cp: "", regimen: "616", correo },
    }
  }
  if (tipo === "extranjero") {
    const razon = limpio(b.razon_social, 254).toUpperCase()
    const pais = String(b.pais || "").toUpperCase().trim()
    const idFiscal = limpio(b.id_fiscal, 40).toUpperCase().replace(/[^A-Z0-9-]/g, "")
    const cp = limpio(b.cp, 12).toUpperCase().replace(/[^A-Z0-9 -]/g, "")
    if (!razon) throw new ErrorSuscripcion("Escribe el nombre o razón social del cliente extranjero.")
    if (!/^[A-Z]{3}$/.test(pais) || pais === "MEX") throw new ErrorSuscripcion("Elige el país del cliente extranjero.")
    return {
      tipo,
      customer: {
        legal_name: razon,
        ...(idFiscal ? { tax_id: idFiscal } : {}),
        tax_system: "616",
        address: { country: pais, ...(cp ? { zip: cp } : {}) },
        ...conCorreo,
      },
      uso: "S01",
      global: null,
      guardar: { rfc: RFC_EXTRANJERO, razon, cp, regimen: "616", correo, pais, id_fiscal: idFiscal },
    }
  }
  const rfc = String(b.rfc || "").toUpperCase().replace(/\s/g, "")
  const razon = limpio(b.razon_social, 254).toUpperCase()
  const cp = String(b.cp || "").replace(/\D/g, "")
  const regimen = String(b.regimen || "")
  const uso = String(b.uso || "G03")
  if (!RFC.test(rfc)) throw new ErrorSuscripcion("El RFC del cliente no es válido.")
  if (!razon) throw new ErrorSuscripcion("Escribe la razón social del cliente como aparece en su Constancia de Situación Fiscal.")
  if (cp.length !== 5) throw new ErrorSuscripcion("El código postal fiscal del cliente debe tener 5 dígitos.")
  if (!REGIMENES[regimen]) throw new ErrorSuscripcion("Elige el régimen fiscal del cliente.")
  return {
    tipo,
    customer: { legal_name: razon, tax_id: rfc, tax_system: regimen, address: { zip: cp }, ...conCorreo },
    uso,
    global: null,
    guardar: { rfc, razon, cp, regimen, correo },
  }
}

// ── Facturapi ──────────────────────────────────────────────────────────
async function fapi<T = any>(ruta: string, llave: string, init: RequestInit = {}, binario = false): Promise<T> {
  const r = await fetch(`${API}${ruta}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${llave}`,
      ...(init.body && !(init.body instanceof FormData) ? { "Content-Type": "application/json" } : {}),
      ...(init.headers || {}),
    },
    signal: AbortSignal.timeout(45_000),
  })
  if (binario && r.ok) return Buffer.from(await r.arrayBuffer()) as any
  const texto = await r.text()
  let cuerpo: any = texto
  try {
    cuerpo = texto ? JSON.parse(texto) : {}
  } catch {
    // respuesta en texto plano (p. ej. una llave)
  }
  if (!r.ok) {
    const msg = (typeof cuerpo === "object" && (cuerpo.message || cuerpo.error)) || `HTTP ${r.status}`
    // Los errores de Facturapi explican qué dato está mal (RFC, régimen, CP...): se le muestran al taller
    throw new ErrorSuscripcion(`Facturación: ${msg}`, r.status >= 500 ? 502 : 400)
  }
  return cuerpo as T
}

// ── Sesión: cualquier usuario activo del taller ────────────────────────
export async function tallerDeSesion(token: string | undefined, soloAdmin = false) {
  if (!token) throw new ErrorSuscripcion("Inicia sesión en el Cotizador.", 401)
  const r = await fetch(`${supaUrl()}/auth/v1/user`, {
    headers: { apikey: supaKey(), Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(10_000),
  })
  if (!r.ok) throw new ErrorSuscripcion("Tu sesión expiró. Vuelve a iniciar sesión.", 401)
  const user = (await r.json()) as { id: string }
  const filas = await supa<any[]>(`/rest/v1/usuarios_negocio?user_id=eq.${user.id}&activo=eq.true&select=negocio_id,rol&limit=1`)
  const fila = filas[0]
  if (!fila) throw new ErrorSuscripcion("Tu cuenta no tiene taller.", 403)
  if (soloAdmin && !["administrador", "super_admin"].includes(fila.rol))
    throw new ErrorSuscripcion("Sólo el administrador del taller puede cambiar los datos fiscales.", 403)
  const n = (await supa<any[]>(`/rest/v1/negocios?id=eq.${fila.negocio_id}&select=id,nombre,plan,trial_hasta&limit=1`))[0]
  if (!n) throw new ErrorSuscripcion("No encontramos tu taller.", 404)
  return n
}

export function facturasIncluidas(n): number | null {
  const p = String(n?.plan || "")
  if (p === "industrial" || p === "master") return null
  if (p === "pro" || p === "premium") return 150
  if (p === "taller") return 30
  if ((p === "trial" || p === "prueba") && n?.trial_hasta && new Date(n.trial_hasta) > new Date()) return 10
  return 0
}

async function registroDe(negocioId: string) {
  try {
    return (await supa<any[]>(`/rest/v1/negocios_facturapi?negocio_id=eq.${negocioId}&select=*&limit=1`))[0] || null
  } catch {
    throw new ErrorSuscripcion("Falta activar la facturación en el servidor (supabase/fase4_factura_costos_mantenimiento.sql).", 503)
  }
}

// Las llaves de Facturapi se guardan cifradas (lib/cifrado-llaves.ts) y se
// descifran sólo en llaveDe(); registroDe() regresa la fila tal cual.
const LLAVES_FACTURAPI = ["llave_prueba", "llave_real"]

async function guardarRegistro(negocioId: string, cambios: Record<string, any>) {
  await supa(`/rest/v1/negocios_facturapi?on_conflict=negocio_id`, {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({ negocio_id: negocioId, ...cifrarCampos(cambios, LLAVES_FACTURAPI), actualizado: new Date().toISOString() }),
  })
}

const inicioMesMx = () => {
  const mx = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Mexico_City" }))
  return new Date(Date.UTC(mx.getFullYear(), mx.getMonth(), 1, 6, 0, 0)).toISOString()
}

async function usadasEsteMes(negocioId: string) {
  const filas = await supa<any[]>(
    `/rest/v1/cfdi_emitidos?negocio_id=eq.${negocioId}&modo=eq.real&creado=gte.${encodeURIComponent(inicioMesMx())}&select=id`
  )
  return filas.length
}

/** Llave de la organización para el modo actual (la pide a Facturapi la primera vez).
 *  Si la guardada no se puede descifrar, el error sube: NO se pide otra llave
 *  a Facturapi (eso cambiaría la llave real del taller sin necesidad). */
export async function llaveDe(reg, modo = modoCfdi()) {
  if (modo === "prueba") {
    if (reg.llave_prueba) return descifrar(reg.llave_prueba)
    const k = await fapi<any>(`/organizations/${reg.org_id}/apikeys/test`, llaveUsuario())
    const llave = typeof k === "string" ? k : k?.key || k?.api_key
    if (!llave) throw new Error("Facturapi no devolvió la llave de prueba")
    await guardarRegistro(reg.negocio_id, { org_id: reg.org_id, llave_prueba: llave })
    return llave
  }
  if (reg.llave_real) return descifrar(reg.llave_real)
  let k
  try {
    k = await fapi<any>(`/organizations/${reg.org_id}/apikeys/live`, llaveUsuario(), { method: "POST" })
  } catch {
    k = await fapi<any>(`/organizations/${reg.org_id}/apikeys/live`, llaveUsuario(), { method: "PUT" })
  }
  const llave = typeof k === "string" ? k : k?.key || k?.api_key
  if (!llave) throw new Error("Facturapi no devolvió la llave real")
  await guardarRegistro(reg.negocio_id, { org_id: reg.org_id, llave_real: llave })
  return llave
}

// ── Estado y configuración ─────────────────────────────────────────────
const REGIMENES = {
  "601": "General de Ley Personas Morales",
  "603": "Personas Morales con Fines no Lucrativos",
  "605": "Sueldos y Salarios",
  "606": "Arrendamiento",
  "612": "Personas Físicas con Actividades Empresariales y Profesionales",
  "616": "Sin obligaciones fiscales",
  "621": "Incorporación Fiscal",
  "625": "Actividades Empresariales con ingresos a través de Plataformas Tecnológicas",
  "626": "Régimen Simplificado de Confianza (RESICO)",
}

export async function estadoCfdi(token: string | undefined) {
  const n = await tallerDeSesion(token)
  const incluidas = facturasIncluidas(n)
  const base = {
    disponible: cfdiDisponible(),
    modo: modoCfdi(),
    plan_permite: incluidas !== 0,
    cupo: { incluidas, usadas: 0, precio_extra: PRECIO_EXTRA },
    regimenes: REGIMENES,
  }
  if (!cfdiDisponible()) return { ...base, configurado: false, listo: false, pendientes: ["La facturación se está activando en HETNA."] }
  const reg = await registroDe(n.id)
  const usadas = await usadasEsteMes(n.id).catch(() => 0)
  if (!reg) return { ...base, cupo: { ...base.cupo, usadas }, configurado: false, listo: false, pendientes: ["Captura tus datos fiscales.", "Sube tu CSD (.cer, .key y contraseña)."] }
  let org: any = {}
  try {
    org = await fapi<any>(`/organizations/${reg.org_id}`, llaveUsuario())
  } catch {
    org = {}
  }
  const pendientes = (org.pending_steps || []).map((p) => p.description || p.type).filter(Boolean)
  const tieneCsd = Boolean(org.certificate?.expires_at || reg.csd_vence)
  return {
    ...base,
    cupo: { ...base.cupo, usadas },
    configurado: true,
    // En prueba basta con datos + CSD; en real Facturapi dice si ya está lista
    listo: modoCfdi() === "real" ? org.is_production_ready === true : Boolean(reg.razon_social && tieneCsd),
    pendientes: pendientes.length ? pendientes : tieneCsd ? [] : ["Sube tu CSD (.cer, .key y contraseña)."],
    datos: {
      razon_social: reg.razon_social || org.legal?.legal_name || "",
      rfc: reg.rfc || org.legal?.tax_id || "",
      regimen: reg.regimen || org.legal?.tax_system || "",
      cp: reg.cp || org.legal?.address?.zip || "",
      csd_vence: org.certificate?.expires_at || reg.csd_vence || null,
      clave_producto: reg.config?.clave_producto || "01010101",
      clave_unidad: reg.config?.clave_unidad || "E48",
      serie: reg.config?.serie || "A",
    },
  }
}

export async function guardarDatosFiscales(token: string | undefined, b: Record<string, any>) {
  if (!cfdiDisponible()) throw new ErrorSuscripcion("La facturación se está activando en HETNA. Intenta más tarde.", 503)
  const n = await tallerDeSesion(token, true)
  const razon = limpio(b.razon_social, 254).toUpperCase()
  const regimen = String(b.regimen || "")
  const cp = String(b.cp || "").replace(/\D/g, "")
  if (!razon) throw new ErrorSuscripcion("Escribe tu razón social tal como aparece en tu Constancia de Situación Fiscal (sin S.A. de C.V. al final si eres persona moral).")
  if (!REGIMENES[regimen]) throw new ErrorSuscripcion("Elige tu régimen fiscal.")
  if (cp.length !== 5) throw new ErrorSuscripcion("El código postal fiscal debe tener 5 dígitos.")
  const config = {
    clave_producto: /^\d{8}$/.test(String(b.clave_producto || "")) ? String(b.clave_producto) : "01010101",
    clave_unidad: /^[A-Z0-9]{2,3}$/.test(String(b.clave_unidad || "")) ? String(b.clave_unidad) : "E48",
    serie: /^[A-Z]{1,10}$/.test(String(b.serie || "").toUpperCase()) ? String(b.serie).toUpperCase() : "A",
  }

  let reg = await registroDe(n.id)
  if (!reg) {
    const cfg = (await supa<any[]>(`/rest/v1/configuracion_empresa?negocio_id=eq.${n.id}&select=nombre_comercial&limit=1`).catch(() => []))[0]
    const org = await fapi<any>(`/organizations`, llaveUsuario(), {
      method: "POST",
      body: JSON.stringify({ name: limpio(cfg?.nombre_comercial || n.nombre || razon, 100) }),
    })
    await guardarRegistro(n.id, { org_id: org.id })
    reg = { negocio_id: n.id, org_id: org.id }
  }
  await fapi(`/organizations/${reg.org_id}/legal`, llaveUsuario(), {
    method: "PUT",
    body: JSON.stringify({ legal_name: razon, tax_system: regimen, address: { zip: cp } }),
  })
  await guardarRegistro(n.id, { org_id: reg.org_id, razon_social: razon, regimen, cp, config })
  return estadoCfdi(token)
}

export async function subirCsd(token: string | undefined, archivos: Record<string, any[]>, password: string) {
  if (!cfdiDisponible()) throw new ErrorSuscripcion("La facturación se está activando en HETNA. Intenta más tarde.", 503)
  const n = await tallerDeSesion(token, true)
  const reg = await registroDe(n.id)
  if (!reg) throw new ErrorSuscripcion("Primero guarda tus datos fiscales.")
  const cer = archivos?.cer?.[0]
  const key = archivos?.key?.[0]
  if (!cer?.buffer?.length || !key?.buffer?.length) throw new ErrorSuscripcion("Sube los dos archivos del CSD: el .cer y el .key.")
  if (!/\.cer$/i.test(cer.originalname || "") || !/\.key$/i.test(key.originalname || ""))
    throw new ErrorSuscripcion("Revisa los archivos: uno termina en .cer y el otro en .key.")
  if (!String(password || "").trim()) throw new ErrorSuscripcion("Escribe la contraseña de tu CSD.")
  const fd = new FormData()
  fd.append("cer", new Blob([cer.buffer]), cer.originalname)
  fd.append("key", new Blob([key.buffer]), key.originalname)
  fd.append("password", String(password))
  const org = await fapi<any>(`/organizations/${reg.org_id}/certificate`, llaveUsuario(), { method: "PUT", body: fd })
  // El RFC lo saca Facturapi del certificado
  await guardarRegistro(n.id, {
    org_id: reg.org_id,
    rfc: org?.legal?.tax_id || reg.rfc || null,
    csd_vence: org?.certificate?.expires_at || null,
    // la llave real cambia al estar lista: se pide de nuevo al emitir
    llave_real: null,
  })
  return estadoCfdi(token)
}

// ── Ventas de mostrador (Punto de venta del Cotizador) ─────────────────
// Una venta de mostrador (ventas_mostrador + venta_mostrador_items, ver
// supabase/punto_venta.sql en el Cotizador) se factura con sus partidas: cada
// una con su precio sin impuesto (si el taller capturó precios con impuesto
// incluido, se le quita), el descuento repartido en proporción y sin IVA las
// que el taller marcó sin impuesto (objeto de impuesto 01). La forma de pago
// sale de cómo se cobró. Pura (se prueba).
export type ConceptoCfdi = { descripcion: string; cantidad: number; precio: number; tasa: number }
export const FORMA_PAGO_VENTA: Record<string, string> = { efectivo: "01", tarjeta: "04", transferencia: "03" }
const r6 = (n: number) => Math.round(n * 1e6) / 1e6

export function conceptosDeVenta(venta: any, items: any[]): { conceptos: ConceptoCfdi[]; subtotal: number; iva: number } {
  const tasa = Math.max(0, Math.min(100, Number(venta?.impuesto_pct) || 0)) / 100
  const conImpuesto = venta?.precios_con_impuesto === true
  const bruto = items.reduce((s, i) => s + (Number(i.importe) || 0), 0)
  const desc = Math.min(Math.max(Number(venta?.descuento) || 0, 0), bruto)
  const factor = bruto > 0 ? (bruto - desc) / bruto : 0
  const conceptos: ConceptoCfdi[] = []
  let subtotal = 0
  let iva = 0
  for (const i of items) {
    const cantidad = Number(i.cantidad) || 1
    const neto = (Number(i.importe) || 0) * factor
    if (neto <= 0) continue
    const t = i.aplica_impuesto === false ? 0 : tasa
    const base = conImpuesto && t > 0 ? neto / (1 + t) : neto
    conceptos.push({ descripcion: limpio(i.nombre, 1000) || "Producto", cantidad, precio: r6(base / cantidad), tasa: t })
    subtotal += base
    iva += base * t
  }
  return { conceptos, subtotal: r2(subtotal), iva: r2(iva) }
}

// ── Emitir ─────────────────────────────────────────────────────────────
// Un pedido sólo se timbra una vez a la vez: con dos clics seguidos (o dos
// pestañas) las dos peticiones pasaban la revisión de "ya tiene factura" antes
// de que la primera la guardara, y salían dos CFDI (auditoría del 14 nov 2026).
// El API corre en un solo proceso (pm2), así que basta un candado en memoria.
const timbrando = new Set<string>()

export async function emitirFactura(token: string | undefined, b: Record<string, any>, logger?: any) {
  const llaveCandado = String(b?.pedido_id || b?.venta_id || "")
  if (llaveCandado && timbrando.has(llaveCandado)) {
    throw new ErrorSuscripcion("Esta factura ya se está emitiendo. Espera unos segundos.", 409)
  }
  if (llaveCandado) timbrando.add(llaveCandado)
  try {
    return await emitirFacturaUnaVez(token, b, logger)
  } finally {
    if (llaveCandado) timbrando.delete(llaveCandado)
  }
}

/** Moneda del taller. Sin la columna (falta moneda_impuesto.sql) es MXN; otro error se lanza. */
export async function monedaDelTaller(negocioId: string): Promise<string> {
  try {
    const fila = (await supa<any[]>(`/rest/v1/configuracion_empresa?negocio_id=eq.${negocioId}&select=moneda&limit=1`))[0]
    return String(fila?.moneda || "MXN").toUpperCase()
  } catch (e) {
    if (/42703|column .*moneda/i.test((e as Error).message)) return "MXN"
    throw e
  }
}

async function emitirFacturaUnaVez(token: string | undefined, b: Record<string, any>, logger?: any) {
  if (!cfdiDisponible()) throw new ErrorSuscripcion("La facturación se está activando en HETNA. Intenta más tarde.", 503)
  // Sustituir cancela la anterior: sólo el administrador del taller
  const sustituye = String(b.sustituye || "")
  if (sustituye && !/^[0-9a-f-]{36}$/i.test(sustituye)) throw new ErrorSuscripcion("La factura a sustituir no es válida.")
  const n = await tallerDeSesion(token, !!sustituye)
  const incluidas = facturasIncluidas(n)
  if (incluidas === 0) throw new ErrorSuscripcion("La factura electrónica viene desde el plan Taller.", 402)
  const reg = await registroDe(n.id)
  if (!reg?.razon_social) throw new ErrorSuscripcion("Primero configura tus datos fiscales y tu CSD en Configuración → Factura electrónica.")
  const modo = modoCfdi()
  // Los importes van tal cual al CFDI, que se timbra en pesos: 1,000 dólares
  // saldrían como $1,000 MXN. Un timbre no se corrige, así que se detiene aquí
  // (falla 21 de la auditoría del 25 dic 2026). Si no se puede leer la moneda, tampoco se timbra.
  const moneda = await monedaDelTaller(n.id)
  if (moneda !== "MXN")
    throw new ErrorSuscripcion(`Tu taller cotiza en ${moneda} y por ahora sólo se timbran facturas en pesos mexicanos. Hazla con tu contador para que lleve la moneda y el tipo de cambio correctos.`, 409)

  // Receptor (nacional, público en general o extranjero)
  const receptor = receptorCfdi(b)
  const { rfc, razon, cp, regimen, correo } = receptor.guardar
  const uso = receptor.uso

  // Lo que se factura: un pedido (con su cotización) o una venta de mostrador
  const ventaId = String(b.venta_id || "")
  const esVenta = !!ventaId
  let ped: any = null
  let venta: any = null
  if (esVenta) {
    if (!/^[0-9a-f-]{36}$/i.test(ventaId)) throw new ErrorSuscripcion("Elige la venta a facturar.")
    venta = (
      await supa<any[]>(`/rest/v1/ventas_mostrador?id=eq.${ventaId}&negocio_id=eq.${n.id}&select=id,folio,cliente_id,total,estado,metodo,descuento,impuesto_pct,precios_con_impuesto&limit=1`)
    )[0]
    if (!venta) throw new ErrorSuscripcion("No encontramos esa venta.", 404)
    if (venta.estado !== "pagada") throw new ErrorSuscripcion("Esa venta está cancelada: no se puede facturar.", 409)
  } else {
    const pedidoId = String(b.pedido_id || "")
    if (!/^[0-9a-f-]{36}$/i.test(pedidoId)) throw new ErrorSuscripcion("Elige el pedido a facturar.")
    ped = (await supa<any[]>(`/rest/v1/pedidos?id=eq.${pedidoId}&negocio_id=eq.${n.id}&select=id,folio,cotizacion_id,cliente_id,total&limit=1`))[0]
    if (!ped) throw new ErrorSuscripcion("No encontramos ese pedido.", 404)
  }
  const filtroDoc = esVenta ? `venta_id=eq.${venta.id}` : `pedido_id=eq.${ped.id}`
  let previas = await supa<any[]>(`/rest/v1/cfdi_emitidos?${filtroDoc}&estado=neq.cancelada&modo=eq.${modo}&select=id,uuid,estado,facturapi_id`)
  if (previas.some((p) => p.estado === "cancelacion_pendiente")) {
    const llavePrev = await llaveDe(reg, modo)
    const estados = await Promise.all(previas.map((p) => (p.estado === "cancelacion_pendiente" ? refrescarCancelacion(p, llavePrev) : p.estado)))
    previas = previas.filter((_, i) => estados[i] !== "cancelada")
  }
  // Ya no se acepta "forzar" desde el cliente: para otra factura, cancelar
  // primero o sustituirla (motivo 01).
  const anterior = sustituye ? previas.find((p) => p.id === sustituye && p.estado !== "cancelacion_pendiente") : null
  if (sustituye && !anterior?.uuid) throw new ErrorSuscripcion(`La factura a sustituir no es una factura vigente de ${esVenta ? "esta venta" : "este pedido"}.`, 409)
  if (anterior) previas = previas.filter((p) => p.id !== anterior.id)
  if (previas.length) throw new ErrorSuscripcion(`${esVenta ? "Esta venta" : "Este pedido"} ya tiene una factura vigente. Cancélala primero si necesitas otra.`, 409)
  const cot = ped?.cotizacion_id
    ? (await supa<any[]>(`/rest/v1/cotizaciones?id=eq.${ped.cotizacion_id}&select=id,descuento_pct,descuento_fijo,iva_pct,costo_envio,subtotal,total&limit=1`))[0]
    : null
  const items = cot ? await supa<any[]>(`/rest/v1/cotizacion_items?cotizacion_id=eq.${cot.id}&select=nombre_producto,descripcion,cantidad,precio_unitario,descuento_item_pct,subtotal&order=orden.asc`) : []
  const ivaPct = Number(cot?.iva_pct ?? 16)
  const tasa = ivaPct / 100
  const cfg = reg.config || {}
  const claveProducto = cfg.clave_producto || "01010101"
  const claveUnidad = cfg.clave_unidad || "E48"

  // Partidas: precio sin IVA; el descuento general se reparte proporcional
  let conceptos = items.map((i) => ({
    descripcion: [limpio(i.nombre_producto, 600), limpio(i.descripcion, 400)].filter(Boolean).join(" — ").slice(0, 1000),
    cantidad: Number(i.cantidad) || 1,
    importe: Number(i.subtotal) || (Number(i.cantidad) || 1) * (Number(i.precio_unitario) || 0) * (1 - (Number(i.descuento_item_pct) || 0) / 100),
  }))
  if (!conceptos.length && !esVenta) {
    const total = Number(ped.total) || 0
    conceptos = [{ descripcion: `Pedido ${ped.folio}`, cantidad: 1, importe: r2(total / (1 + tasa)) }]
  }
  const suma = conceptos.reduce((s, c) => s + c.importe, 0)
  const descuento = cot ? suma * (Number(cot.descuento_pct) || 0) / 100 + (Number(cot.descuento_fijo) || 0) : 0
  const factor = suma > 0 ? Math.max(0, (suma - descuento) / suma) : 1
  if (cot && Number(cot.costo_envio) > 0) conceptos.push({ descripcion: "Envío", cantidad: 1, importe: Number(cot.costo_envio) / factor })

  // Partidas finales para Facturapi (precio sin impuesto por pieza y su IVA)
  let partidas: ConceptoCfdi[]
  let totalesVenta: { subtotal: number; iva: number } | null = null
  if (esVenta) {
    const its = await supa<any[]>(`/rest/v1/venta_mostrador_items?venta_id=eq.${venta.id}&select=nombre,cantidad,precio_unitario,aplica_impuesto,importe&order=orden.asc`)
    const cv = conceptosDeVenta(venta, its)
    if (!cv.conceptos.length) throw new ErrorSuscripcion("La venta no tiene partidas con importe para facturar.")
    partidas = cv.conceptos
    totalesVenta = { subtotal: cv.subtotal, iva: cv.iva }
  } else {
    partidas = conceptos.filter((c) => c.importe > 0).map((c) => ({ descripcion: c.descripcion || "Servicio de maquinado CNC", cantidad: c.cantidad, precio: r2((c.importe * factor) / c.cantidad), tasa }))
  }

  const cuerpo = {
    customer: receptor.customer,
    items: partidas.map((c) => ({
      quantity: c.cantidad,
      product: {
        description: c.descripcion,
        product_key: claveProducto,
        unit_key: claveUnidad,
        price: c.precio,
        tax_included: false,
        // sin impuesto: "no objeto de impuesto" (01)
        ...(c.tasa > 0 ? { taxes: [{ type: "IVA", rate: c.tasa }] } : { taxes: [], taxability: "01" }),
      },
    })),
    use: uso,
    payment_form: /^\d{2}$/.test(String(b.forma_pago || "")) ? String(b.forma_pago) : esVenta ? FORMA_PAGO_VENTA[venta.metodo] || "01" : "03",
    payment_method: b.metodo_pago === "PPD" ? "PPD" : "PUE",
    series: cfg.serie || "A",
    currency: "MXN",
    ...(receptor.global ? { global: receptor.global } : {}),
  }
  if (cuerpo.payment_method === "PPD") cuerpo.payment_form = "99"
  // Relación 04: sustitución de los CFDI previos
  if (anterior) (cuerpo as any).related_documents = [{ relationship: "04", documents: [anterior.uuid] }]

  // Cupo del mes (sólo modo real)
  const usadas = modo === "real" ? await usadasEsteMes(n.id) : 0
  const extra = modo === "real" && incluidas !== null && usadas >= incluidas

  const llave = await llaveDe(reg, modo)
  const inv = await fapi<any>(`/invoices`, llave, { method: "POST", body: JSON.stringify(cuerpo) })

  const fila = {
    negocio_id: n.id,
    pedido_id: ped?.id || null,
    ...(esVenta ? { venta_id: venta.id } : {}),
    cotizacion_id: cot?.id || null,
    cliente_id: (esVenta ? venta.cliente_id : ped.cliente_id) || null,
    facturapi_id: inv.id,
    uuid: inv.uuid || null,
    serie: inv.series || cuerpo.series,
    folio: inv.folio_number || null,
    receptor_rfc: rfc,
    receptor_nombre: razon,
    receptor_correo: correo || null,
    subtotal: totalesVenta ? totalesVenta.subtotal : r2(Number(inv.total || 0) / (1 + tasa)),
    iva: totalesVenta ? r2(Number(inv.total || 0) - totalesVenta.subtotal) : r2(Number(inv.total || 0) - Number(inv.total || 0) / (1 + tasa)),
    total: Number(inv.total || 0),
    modo,
    extra,
    costo_extra: extra ? PRECIO_EXTRA : 0,
  }
  // Facturapi ya timbró: si no queda registro, el pedido se podría facturar otra
  // vez y la factura no contaría en el cupo. Se reintenta y, si aun así falla,
  // queda en el log con el id de Facturapi para registrarla a mano.
  let guardada: any[] | null = null
  for (let intento = 1; intento <= 3 && !guardada; intento++) {
    guardada = await supa<any[]>(`/rest/v1/cfdi_emitidos`, { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify(fila) }).catch(
      (e: Error) => {
        logger?.error?.(`[cfdi] intento ${intento}: no se guardó el CFDI ${inv.id} (${inv.uuid || "sin uuid"}) de ${n.id}: ${e.message}`)
        return null
      }
    )
    if (!guardada && intento < 3) await new Promise((r) => setTimeout(r, 1000 * intento))
  }
  if (!guardada) logger?.error?.(`[cfdi] CFDI TIMBRADO SIN REGISTRO: facturapi=${inv.id} uuid=${inv.uuid || "?"} negocio=${n.id} ${esVenta ? `venta=${venta.id}` : `pedido=${ped.id}`}. Regístralo a mano en cfdi_emitidos.`)

  // Datos fiscales del cliente para la próxima vez
  const clienteFiscal = esVenta ? venta.cliente_id : ped.cliente_id
  if (clienteFiscal && receptor.tipo === "nacional") {
    supa(`/rest/v1/clientes?id=eq.${clienteFiscal}`, {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ rfc_fiscal: rfc, razon_social: razon, cp_fiscal: cp, regimen_fiscal: regimen, uso_cfdi: uso }),
    }).catch(() => {})
  }
  if (correo) {
    fapi(`/invoices/${inv.id}/email`, llave, { method: "POST", body: JSON.stringify({ email: correo }) }).catch((e) =>
      logger?.warn?.(`[cfdi] correo ${inv.id}: ${(e as Error).message}`)
    )
  }
  logger?.info?.(`[cfdi] ${modo} ${fila.serie}${fila.folio || ""} de ${n.id} por $${fila.total}${extra ? " (extra)" : ""}`)

  // La nueva ya está timbrada: se cancela la anterior con motivo 01. Si el SAT
  // o Facturapi fallan aquí, la nueva queda bien y la anterior se puede
  // cancelar después con motivo 01 y esta factura como sustituta.
  let anteriorEstado: string | null = null
  if (anterior) {
    anteriorEstado = await cancelarEnFacturapi(anterior, llave, "01", inv.id).catch((e: Error) => {
      logger?.error?.(`[cfdi] no se canceló ${anterior.facturapi_id} (sustituida por ${inv.id}): ${e.message}`)
      return "vigente"
    })
  }
  return {
    ...(anterior ? { sustituida: { id: anterior.id, estado: anteriorEstado } } : {}),
    id: guardada?.[0]?.id,
    uuid: fila.uuid,
    serie: fila.serie,
    folio: fila.folio,
    total: fila.total,
    modo,
    extra,
    precio_extra: extra ? PRECIO_EXTRA : 0,
    enviada_a: correo || null,
  }
}

async function facturaDelTaller(token: string | undefined, id: string, soloAdmin = false) {
  const n = await tallerDeSesion(token, soloAdmin)
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new ErrorSuscripcion("Factura no válida.", 404)
  const f = (await supa<any[]>(`/rest/v1/cfdi_emitidos?id=eq.${id}&negocio_id=eq.${n.id}&select=*&limit=1`))[0]
  if (!f) throw new ErrorSuscripcion("No encontramos esa factura.", 404)
  const reg = await registroDe(n.id)
  const llave = await llaveDe(reg, f.modo)
  return { f, llave }
}

export async function archivoFactura(token: string | undefined, id: string, tipo: "pdf" | "xml") {
  const { f, llave } = await facturaDelTaller(token, id)
  const datos: Buffer = await fapi(`/invoices/${f.facturapi_id}/${tipo}`, llave, {}, true)
  return { datos, nombre: `${f.serie || ""}${f.folio || f.uuid || f.facturapi_id}.${tipo}`, tipo }
}

export async function enviarFactura(token: string | undefined, id: string, correo: string) {
  const { f, llave } = await facturaDelTaller(token, id)
  const c = limpio(correo || f.receptor_correo, 160)
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(c)) throw new ErrorSuscripcion("Escribe un correo válido.")
  await fapi(`/invoices/${f.facturapi_id}/email`, llave, { method: "POST", body: JSON.stringify({ email: c }) })
  return { ok: true, enviada_a: c }
}

// Una cancelación que el receptor tiene que aceptar queda pendiente: se vuelve
// a preguntar a Facturapi cuando el taller lo intenta otra vez.
async function refrescarCancelacion(f: any, llave: string): Promise<string> {
  const inv = await fapi<any>(`/invoices/${f.facturapi_id}`, llave).catch(() => null)
  if (inv?.status === "canceled") {
    await supa(`/rest/v1/cfdi_emitidos?id=eq.${f.id}`, {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ estado: "cancelada" }),
    })
    return "cancelada"
  }
  return f.estado
}

// Motivos del SAT: 01 con errores con relación (lleva el folio sustituto),
// 02 con errores sin relación, 03 no se llevó a cabo, 04 operación nominativa
// relacionada en una factura global.
async function cancelarEnFacturapi(f: any, llave: string, m: string, sustitutaFacturapi?: string) {
  const q = `motive=${m}${m === "01" ? `&substitution=${encodeURIComponent(sustitutaFacturapi || "")}` : ""}`
  const inv = await fapi<any>(`/invoices/${f.facturapi_id}?${q}`, llave, { method: "DELETE" })
  // Si el receptor tiene que aceptar la cancelación, queda pendiente. Una
  // respuesta desconocida ya no se toma como "cancelada" (eso dejaba volver a
  // facturar el pedido con la factura original todavía vigente).
  const estado = inv?.status === "canceled" ? "cancelada" : "cancelacion_pendiente"
  // Facturapi ya canceló: si el registro falla se reintenta, para que la base
  // no se quede con una factura "vigente" que el SAT ya canceló (auditoría
  // Thermos, 15 nov 2026). Si aun así falla, refrescarCancelacion lo arregla
  // la próxima vez que se consulte o cancele esa factura.
  const cuerpo = JSON.stringify({ estado, motivo_cancelacion: m, cancelado_en: new Date().toISOString() })
  for (let intento = 1; intento <= 3; intento++) {
    try {
      await supa(`/rest/v1/cfdi_emitidos?id=eq.${f.id}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: cuerpo })
      break
    } catch (e) {
      if (intento === 3) throw new ErrorSuscripcion(`La factura se canceló en el SAT, pero no se guardó el registro (${(e as Error).message}). Vuelve a cancelarla para actualizarla.`, 502)
      await new Promise((r) => setTimeout(r, 500 * intento))
    }
  }
  return estado
}

export async function cancelarFactura(token: string | undefined, id: string, motivo: string, sustituta?: string) {
  const { f, llave } = await facturaDelTaller(token, id, true)
  if (f.estado === "cancelada") return { ok: true, estado: "cancelada" }
  if (f.estado === "cancelacion_pendiente") return { ok: true, estado: await refrescarCancelacion(f, llave) }
  // Si ya está cancelada en Facturapi (un registro que no se guardó antes), sólo se actualiza la base
  if ((await refrescarCancelacion(f, llave)) === "cancelada") return { ok: true, estado: "cancelada" }
  const m = ["01", "02", "03", "04"].includes(motivo) ? motivo : "02"
  let sustitutaFapi: string | undefined
  if (m === "01") {
    // La sustituta se emite antes: del mismo taller, vigente, otra y del mismo modo
    if (!sustituta) throw new ErrorSuscripcion("Con el motivo 01 indica la factura que sustituye a ésta (emítela primero).")
    const { f: nueva } = await facturaDelTaller(token, sustituta, true)
    if (nueva.id === f.id || String(nueva.estado || "").startsWith("cancel")) throw new ErrorSuscripcion("La factura sustituta debe ser otra factura vigente.")
    if (nueva.pedido_id !== f.pedido_id) throw new ErrorSuscripcion("La factura sustituta debe ser del mismo pedido.")
    if (nueva.modo !== f.modo) throw new ErrorSuscripcion("La factura sustituta debe ser del mismo modo (prueba o real).")
    sustitutaFapi = nueva.facturapi_id
  }
  return { ok: true, estado: await cancelarEnFacturapi(f, llave, m, sustitutaFapi) }
}
