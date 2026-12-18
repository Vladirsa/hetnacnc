// @ts-nocheck
// "Cotización en 1 minuto" desde el panel web del taller (dic 2026).
//
// El taller arma la cotización en su panel sin abrir la app del Cotizador.
// Se guarda en la MISMA base de la app (Supabase: clientes, cotizaciones,
// cotizacion_items), así que:
//   · aparece también en su app,
//   · el folio, el token_publico y el cupo del plan los pone el servidor
//     de la app (triggers de supabase/cupo_servidor.sql y liga_cotizacion.sql),
//   · la liga pública es la de siempre: hetnacnc.com/c/<token>, donde el
//     cliente acepta y paga el anticipo (lib/cotizacion-liga.ts, que ya
//     aplica la comisión del plan; aquí no se calcula ninguna comisión).
// El taller se liga a su negocio de la app por su mismo correo (cuentaTaller),
// igual que Precio firme. Si no tiene la app, no se crea nada.
import { cuentaTaller } from "./licitacion-cobro"
import { configDe, ligaDe } from "./cotizacion-liga"
import { ErrorSuscripcion, supa } from "./cotizador-suscripciones"
import { estadoLista, ligaWhatsapp, textoWhatsapp, totalesCotizacion, validarCotizacion } from "./cotizacion-panel-calc"

export * from "./cotizacion-panel-calc"

// ── Base de la app ─────────────────────────────────────────────────────

async function negocioDelTaller(seller: { email?: string | null }) {
  const cuenta = await cuentaTaller(seller?.email, true)
  return cuenta?.negocioId || null
}

/** Lo que ve el panel: si tiene la app, sus datos para el PDF y sus últimas cotizaciones. */
export async function panelCotizaciones(seller: { email?: string | null }) {
  const negocioId = await negocioDelTaller(seller)
  if (!negocioId) return { app: false }
  const [config, filas] = await Promise.all([
    configDe(negocioId).catch(() => null),
    supa<any[]>(
      `/rest/v1/cotizaciones?negocio_id=eq.${negocioId}&select=id,folio,total,created_at,token_publico,aceptada_en,anticipo_estado,anticipo_pagado,cliente:clientes(nombre)&order=created_at.desc&limit=10`
    ).catch(() => []),
  ])
  return {
    app: true,
    taller: config
      ? { nombre: config.nombre_comercial || null, telefono: config.telefono1 || null, correo: config.correo || null, logo: config.logo_url || null, direccion: config.direccion || null, sitio: config.sitio_web || null }
      : null,
    moneda: config?.moneda || "MXN",
    ultimas: (filas || []).map((c) => ({
      folio: c.folio,
      cliente: c.cliente?.nombre || null,
      total: Number(c.total) || 0,
      creada: c.created_at,
      estado: estadoLista(c),
      liga: c.token_publico ? ligaDe(c) : null,
    })),
  }
}

/** Crea cliente, cotización y partidas en la base de la app; regresa folio y liga pública. */
export async function crearCotizacionPanel(seller: { email?: string | null }, body: any) {
  const d = validarCotizacion(body)
  const negocioId = await negocioDelTaller(seller)
  if (!negocioId) throw new ErrorSuscripcion("Primero activa la app del Cotizador con el mismo correo de tu taller.", 409)
  return crearCotizacionEnNegocio(negocioId, d, "Creado desde el panel de HETNA")
}

/** Lo mismo, para un negocio ya conocido (p. ej. el vinculado a la cuenta de la tienda). */
export async function crearCotizacionEnNegocio(negocioId: string, d: ReturnType<typeof validarCotizacion>, origen: string) {
  const t = totalesCotizacion(d)
  const json = { "Content-Type": "application/json", Prefer: "return=representation" }

  const [cliente] = await supa<any[]>(`/rest/v1/clientes`, {
    method: "POST",
    headers: json,
    body: JSON.stringify({
      negocio_id: negocioId,
      nombre: d.cliente.nombre,
      whatsapp: d.cliente.whatsapp || null,
      telefono: d.cliente.whatsapp || null,
      correo: d.cliente.correo,
      tipo_cliente: "Cliente potencial",
      notas: origen,
    }),
  })

  let cot: any
  try {
    ;[cot] = await supa<any[]>(`/rest/v1/cotizaciones`, {
      method: "POST",
      headers: json,
      // folio, token_publico y el cupo del plan los ponen los triggers de la app
      body: JSON.stringify({
        negocio_id: negocioId,
        cliente_id: cliente?.id || null,
        estado: "Enviada",
        subtotal: t.subtotal,
        descuento_pct: 0,
        descuento_fijo: 0,
        iva_pct: d.iva_pct,
        iva_monto: t.iva_monto,
        costo_envio: 0,
        total: t.total,
        vigencia_dias: d.vigencia_dias,
        notas: d.notas,
        anticipo_monto: t.anticipo > 0 ? t.anticipo : null,
        anticipo_estado: t.anticipo > 0 ? "pendiente" : "sin_anticipo",
      }),
    })
  } catch (e) {
    if (/SIN_CUPO/.test(String(e?.message))) throw new ErrorSuscripcion("Ya usaste las cotizaciones de tu plan este mes. Puedes subir de plan en la app del Cotizador.", 402)
    throw e
  }

  await supa(`/rest/v1/cotizacion_items`, {
    method: "POST",
    body: JSON.stringify(
      t.partidas.map((p, i) => ({
        cotizacion_id: cot.id,
        nombre_producto: p.concepto,
        cantidad: p.cantidad,
        precio_unitario: p.precio,
        descuento_item_pct: 0,
        subtotal: p.subtotal,
        orden: i,
      }))
    ),
  })

  const liga = ligaDe(cot)
  const config = await configDe(negocioId).catch(() => null)
  const moneda = config?.moneda || "MXN"
  const mensaje = textoWhatsapp({
    cliente: d.cliente.nombre,
    taller: config?.nombre_comercial || "tu taller",
    folio: cot.folio,
    total: t.total,
    anticipo: t.anticipo,
    vigencia_dias: d.vigencia_dias,
    liga,
    moneda,
  })
  return {
    folio: cot.folio,
    liga,
    total: t.total,
    anticipo: t.anticipo,
    whatsapp: d.cliente.whatsapp ? ligaWhatsapp(d.cliente.whatsapp, mensaje) : null,
    mensaje,
  }
}
