// @ts-nocheck
// Corte mensual de la comisión HETNA de los anticipos cobrados con PayPal.
//
// Con Mercado Pago la comisión se descuenta sola en cada cobro
// (marketplace_fee). Con PayPal el dinero llega completo al taller (PayPal sólo
// descuenta comisiones de plataforma a socios aprobados), así que cada pago se
// anota con comision_cobrada = false y el día 1 de cada mes:
//   1. se suma lo pendiente del mes anterior por taller y moneda,
//   2. se crea un cobro en `comisiones_cobros` con su liga de pago
//      (Mercado Pago para pesos, PayPal para dólares, ambos a la cuenta HETNA),
//   3. se avisa al taller (alerta en la app + correo).
//
// Si algo falla a la mitad (auditoría del 25 dic 2026, falla 26): los pagos se
// ligan a su cobro ANTES de crear la liga, así nunca entran otra vez al mes
// siguiente, y completarCobrosSinLiga() (diario) termina los que quedaron sin
// liga. Al taller se le avisa hasta que hay liga que pagar.
// Al pagarse (aviso /api/mp-comision o regreso /api/cotizador-comision/paypal),
// el cobro queda pagado y sus pagos con comision_cobrada = true.
//
// Si un taller no paga, la app lo sigue mostrando en Configuración; HETNA
// decide qué hacer (no se bloquea nada automáticamente).
import { T_PAGO as T_PAGO_LIC, comisionesPaypalPendientes } from "./licitacion-cobro"
import { avisarTaller } from "./avisos-taller"
import { supa } from "./cotizador-suscripciones"
import { paypal, paypalListo } from "./paypal-api"

const SITIO = (process.env.STOREFRONT_URL || "https://hetnacnc.com").replace(/\/$/, "")
const API = (process.env.COTIZADOR_API_URL || `${SITIO}/api`).replace(/\/$/, "")
const MP_API = "https://api.mercadopago.com"
const mpToken = () => process.env.MERCADOPAGO_ACCESS_TOKEN || ""

const dinero = (n: number, m: string) =>
  `$${Number(n || 0).toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${m}`

/** 'YYYY-MM' del mes anterior en hora de México. */
export function periodoAnterior(hoy = new Date()) {
  const mx = new Date(hoy.toLocaleString("en-US", { timeZone: "America/Mexico_City" }))
  const d = new Date(mx.getFullYear(), mx.getMonth() - 1, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
}

/** Fin de un periodo 'YYYY-MM' en México, en ISO (los pagos antes de esto son de ese corte o de uno anterior). */
export function finDePeriodo(periodo: string) {
  const [anio, mes] = periodo.split("-").map(Number)
  // 06:00 UTC = 00:00 en Ciudad de México (sin horario de verano desde 2022)
  return new Date(Date.UTC(anio, mes, 1, 6, 0, 0)).toISOString()
}

async function ligaMercadoPago(cobro) {
  if (!mpToken()) return null
  const r = await fetch(`${MP_API}/checkout/preferences`, {
    method: "POST",
    headers: { Authorization: `Bearer ${mpToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      items: [
        {
          id: cobro.id,
          title: `Cargos HETNA ${cobro.periodo} (comisión PayPal y facturas extra)`,
          quantity: 1,
          currency_id: "MXN",
          unit_price: Number(cobro.monto),
        },
      ],
      external_reference: `comision:${cobro.id}`,
      notification_url: `${API}/mp-comision`,
      back_urls: { success: `${SITIO}/mercado-pago-conectado?resultado=comision` },
      auto_return: "approved",
    }),
    signal: AbortSignal.timeout(15_000),
  })
  const j = (await r.json().catch(() => ({}))) as any
  if (!r.ok) throw new Error(`Mercado Pago ${r.status}: ${j.message || ""}`)
  return j.init_point || null
}

async function ligaPaypal(cobro) {
  if (!paypalListo()) return null
  const orden = await paypal<any>("/v2/checkout/orders", {
    method: "POST",
    // Con el monto: PayPal contesta lo mismo a la misma clave, y al retomar un cobro el monto pudo cambiar
    headers: { "PayPal-Request-Id": `comision-${cobro.id}-${Math.round(Number(cobro.monto) * 100)}` },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [
        {
          reference_id: cobro.id,
          custom_id: `comision:${cobro.id}`,
          description: `Cargos HETNA ${cobro.periodo} (comisión PayPal y facturas extra)`,
          amount: { currency_code: "USD", value: Number(cobro.monto).toFixed(2) },
        },
      ],
      payment_source: {
        paypal: {
          experience_context: {
            brand_name: "HETNA CNC",
            shipping_preference: "NO_SHIPPING",
            user_action: "PAY_NOW",
            return_url: `${API}/cotizador-comision/paypal`,
            cancel_url: `${SITIO}/mercado-pago-conectado?resultado=cancelado`,
          },
        },
      },
    }),
  })
  return (orden.links || []).find((l) => l.rel === "payer-action" || l.rel === "approve")?.href || null
}

const r2 = (n: number) => Math.round(n * 100) / 100

/** Lee facturas extra; si la tabla aún no existe (falta el SQL de la Fase 4) no hay. Otro error sí se lanza. */
async function facturasExtra(filtro: string): Promise<any[]> {
  try {
    return await supa<any[]>(`/rest/v1/cfdi_emitidos?extra=eq.true&costo_extra=gt.0&modo=eq.real&${filtro}&select=id,negocio_id,costo_extra`)
  } catch (e) {
    if (/PGRST205|42P01|does not exist|could not find the table/i.test((e as Error).message)) return []
    throw e
  }
}

/** Cambia filas de Supabase por id, en tandas (la lista de ids va en la dirección). */
async function ligarACobro(tabla: string, ids: string[], cobroId: string) {
  for (let i = 0; i < ids.length; i += 100)
    // sólo los que siguen libres: uno que ya es de otro cobro no se mueve
    await supa(`/rest/v1/${tabla}?id=in.(${ids.slice(i, i + 100).join(",")})&comision_cobro_id=is.null`, {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ comision_cobro_id: cobroId }),
    })
}

type Cobro = { id: string; negocio_id: string; periodo: string; moneda: string; monto: number }

/** Todo lo que HETNA todavía no cobra, de antes de `hasta`. */
async function sinCobrar(hasta: string, knex?: any) {
  const antes = `creado=lt.${encodeURIComponent(hasta)}`
  const [pagos, facturas, licitaciones] = await Promise.all([
    supa<any[]>(
      `/rest/v1/cotizacion_pagos?proveedor=eq.paypal&estado=eq.approved&comision_cobrada=eq.false&comision_cobro_id=is.null&${antes}&select=id,negocio_id,moneda,comision_hetna`
    ),
    // Facturas electrónicas extra (pasaron las incluidas en su plan)
    facturasExtra(`comision_cobro_id=is.null&${antes}`),
    // Licitaciones que el cliente pagó con PayPal directo al taller (Medusa DB)
    knex ? comisionesPaypalPendientes(knex, hasta) : [],
  ])
  return { pagos, facturas, licitaciones }
}

/**
 * Deja un cobro completo: le liga lo suyo, ajusta el monto a lo que de verdad
 * le pertenece, crea la liga de pago y avisa al taller. Se puede repetir: si se
 * cayó a la mitad, sigue donde se quedó. true si quedó con liga.
 */
async function completarCobro(cobro: Cobro, logger?: any, knex?: any) {
  const moneda = cobro.moneda || "MXN"
  const libres = await sinCobrar(finDePeriodo(cobro.periodo), knex)
  const mio = (x: any, m = "MXN") => x.negocio_id === cobro.negocio_id && m === moneda
  // Primero se apartan: pase lo que pase después, ya no entran al corte siguiente
  await ligarACobro("cotizacion_pagos", libres.pagos.filter((p) => mio(p, p.moneda || "MXN")).map((p) => p.id), cobro.id)
  await ligarACobro("cfdi_emitidos", libres.facturas.filter((f) => mio(f)).map((f) => f.id), cobro.id)
  const lics = libres.licitaciones.filter((l: any) => mio(l)).map((l: any) => l.id)
  if (lics.length)
    await knex(T_PAGO_LIC).whereIn("id", lics).whereNull("comision_cobro_id").update({ comision_cobro_id: cobro.id, updated_at: knex.fn.now() })

  // El monto sale de lo que quedó apartado para este cobro
  const suyo = `comision_cobro_id=eq.${cobro.id}`
  const pagos = await supa<any[]>(`/rest/v1/cotizacion_pagos?${suyo}&estado=eq.approved&select=id,comision_hetna`)
  const facturas = await facturasExtra(suyo)
  const licitaciones = knex ? ((await knex(T_PAGO_LIC).where({ comision_cobro_id: cobro.id, estado: "approved" }).select("id", "comision")) as any[]) : []
  const totalPaypal = r2(pagos.reduce((a, p) => a + Number(p.comision_hetna || 0), 0))
  const totalLic = r2(licitaciones.reduce((a, l) => a + Number(l.comision || 0), 0))
  const totalCfdi = r2(facturas.reduce((a, f) => a + Number(f.costo_extra || 0), 0))
  const monto = r2(totalPaypal + totalLic + totalCfdi)
  const cambiar = (cambios: Record<string, unknown>) =>
    supa(`/rest/v1/comisiones_cobros?id=eq.${cobro.id}&estado=eq.pendiente`, {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify(cambios),
    })
  if (monto <= 0) {
    // Un cobro atorado cuyos pagos ya se cobraron en otro mes: no se cobra dos veces
    await cambiar({ estado: "cancelado" })
    logger?.info?.(`[comisiones] cobro ${cobro.id} (${cobro.periodo}) sin nada pendiente: cancelado`)
    return false
  }
  if (Math.abs(monto - Number(cobro.monto)) > 0.001) await cambiar({ monto })

  const liga = moneda === "USD" ? await ligaPaypal({ ...cobro, monto }) : await ligaMercadoPago({ ...cobro, monto })
  if (!liga) {
    logger?.warn?.(`[comisiones] cobro ${cobro.id}: sin liga de pago todavía; se reintenta mañana`)
    return false
  }
  await cambiar({ liga_pago: liga })
  await avisarTaller(
    {
      negocioId: cobro.negocio_id,
      tipo: "comision_hetna",
      titulo: `Cargos HETNA de ${cobro.periodo}: ${dinero(monto, moneda)}`,
      cuerpo:
        [
          totalPaypal > 0 ? `Comisión de tus anticipos cobrados con PayPal: ${dinero(totalPaypal, moneda)} (con Mercado Pago se descuenta sola).` : "",
          totalLic > 0 ? `Comisión de licitaciones cobradas con PayPal: ${dinero(totalLic, "MXN")}.` : "",
          totalCfdi > 0 ? `Facturas electrónicas extra (pasaste las incluidas en tu plan): ${facturas.length} × ${dinero(totalCfdi / facturas.length, "MXN")}.` : "",
        ]
          .filter(Boolean)
          .join(" ") + ` Págalo aquí: ${liga}`,
      correo: true,
      boton: "Pagar la comisión",
      liga,
    },
    logger
  )
  return true
}

/** Corre el corte del mes anterior. Se puede repetir. Devuelve cuántos cobros quedaron con liga. */
export async function corteComisiones(logger?: any, knex?: any) {
  const periodo = periodoAnterior()
  const { pagos, facturas, licitaciones } = await sinCobrar(finDePeriodo(periodo), knex)
  const grupos = new Map<string, { negocio: string; moneda: string; total: number }>()
  const sumar = (negocio: string, moneda: string, n: unknown) => {
    const k = `${negocio}|${moneda}`
    const g = grupos.get(k) || { negocio, moneda, total: 0 }
    g.total += Number(n || 0)
    grupos.set(k, g)
  }
  for (const p of pagos) sumar(p.negocio_id, p.moneda || "MXN", p.comision_hetna)
  for (const l of licitaciones) sumar(l.negocio_id, "MXN", l.comision)
  for (const f of facturas) sumar(f.negocio_id, "MXN", f.costo_extra)

  let creados = 0
  for (const g of grupos.values()) {
    const monto = r2(g.total)
    if (monto <= 0) continue
    try {
      const filas = await supa<any[]>(`/rest/v1/comisiones_cobros?on_conflict=negocio_id,periodo,moneda`, {
        method: "POST",
        headers: { Prefer: "resolution=ignore-duplicates,return=representation" },
        body: JSON.stringify({ negocio_id: g.negocio, periodo, monto, moneda: g.moneda }),
      })
      // Si ya existía: con liga, está terminado; sin liga, lo termina completarCobrosSinLiga
      const cobro = filas?.[0]
      if (cobro && (await completarCobro(cobro, logger, knex))) creados++
    } catch (e) {
      logger?.error?.(`[comisiones] taller ${g.negocio} ${g.moneda}: ${(e as Error).message}; se reintenta mañana`)
    }
  }
  return creados
}

/** Cada día: termina los cobros que se quedaron sin liga de pago. Devuelve cuántos quedaron listos. */
export async function completarCobrosSinLiga(logger?: any, knex?: any) {
  // Del más viejo al más nuevo: cada pago se cobra en el primer cobro que le toca
  const atorados = await supa<Cobro[]>(
    `/rest/v1/comisiones_cobros?estado=eq.pendiente&liga_pago=is.null&select=id,negocio_id,periodo,moneda,monto&order=periodo.asc&limit=100`
  )
  let listos = 0
  for (const cobro of atorados) {
    try {
      if (await completarCobro(cobro, logger, knex)) listos++
    } catch (e) {
      logger?.error?.(`[comisiones] cobro ${cobro.id} (${cobro.periodo}) sigue sin liga: ${(e as Error).message}`)
    }
  }
  return listos
}

async function marcarPagado(cobroId: string, referencia: string) {
  await supa(`/rest/v1/comisiones_cobros?id=eq.${cobroId}&estado=eq.pendiente`, {
    method: "PATCH",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ estado: "pagado", pagado_en: new Date().toISOString(), referencia_pago: referencia }),
  })
  await supa(`/rest/v1/cotizacion_pagos?comision_cobro_id=eq.${cobroId}`, {
    method: "PATCH",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ comision_cobrada: true }),
  })
  // Las facturas extra quedan ligadas al cobro (comision_cobro_id); su estado lo da el cobro
}

async function cobroPorId(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  const filas = await supa<any[]>(`/rest/v1/comisiones_cobros?id=eq.${id}&select=*&limit=1`)
  return filas[0] || null
}

/** Aviso de Mercado Pago de un pago de comisión (cuenta HETNA). */
export async function pagoComisionMercadoPago(paymentId: string, logger?: any) {
  const r = await fetch(`${MP_API}/v1/payments/${encodeURIComponent(paymentId)}`, {
    headers: { Authorization: `Bearer ${mpToken()}` },
    signal: AbortSignal.timeout(15_000),
  })
  const p = (await r.json().catch(() => ({}))) as any
  // Un error pasajero se lanza para que Mercado Pago reintente el aviso
  if (!r.ok) throw Object.assign(new Error(`Mercado Pago respondió ${r.status}`), { status: r.status })
  const m = String(p.external_reference || "").match(/^comision:([0-9a-f-]{36})$/i)
  if (!m || p.status !== "approved") return null
  const cobro = await cobroPorId(m[1])
  if (!cobro || Number(p.transaction_amount || 0) + 0.01 < Number(cobro.monto)) {
    logger?.warn?.(`[comisiones] pago ${paymentId} no cubre el cobro ${m[1]}`)
    return null
  }
  await marcarPagado(cobro.id, `mp:${p.id}`)
  return cobro.id
}

/** Regreso de PayPal de un pago de comisión en dólares. */
export async function pagoComisionPaypal(ordenId: string) {
  if (!/^[A-Z0-9]{10,30}$/i.test(ordenId || "")) return false
  let orden = await paypal<any>(`/v2/checkout/orders/${ordenId}`)
  const m = String(orden.purchase_units?.[0]?.custom_id || "").match(/^comision:([0-9a-f-]{36})$/i)
  if (!m) return false
  if (orden.status === "APPROVED") {
    orden = await paypal<any>(`/v2/checkout/orders/${ordenId}/capture`, {
      method: "POST",
      headers: { "PayPal-Request-Id": `cap-${ordenId}` },
      body: "{}",
    })
  }
  const captura = orden.purchase_units?.[0]?.payments?.captures?.[0]
  if (captura?.status !== "COMPLETED") return false
  const cobro = await cobroPorId(m[1])
  if (!cobro || Number(captura.amount?.value || 0) + 0.01 < Number(cobro.monto)) return false
  await marcarPagado(cobro.id, `pp:${captura.id}`)
  return true
}
