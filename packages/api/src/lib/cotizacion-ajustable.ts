// @ts-nocheck
// Cotización ajustable — el cliente ajusta su cotización desde la liga
// hetnacnc.com/c/<token> y la manda aprobada.
//
// El taller marca qué partidas se pueden ajustar y con qué opciones (material,
// tamaño, grabado/tallado, cantidad, productos extra de su catálogo, anticipo
// mínimo). El cliente elige dentro de eso, decide cuánto deja de anticipo y si
// quiere factura. El precio se calcula aquí (lib/cotizacion-ajustable-motor.ts)
// con las tarifas del taller: el cliente sólo manda índices y cantidades.
//
// Al enviarla: se guarda una versión nueva, se actualizan las partidas y los
// totales de la cotización, queda aceptada con el nombre del cliente, el
// anticipo pasa a ser el que eligió y el taller recibe el aviso con los cambios.
//
// Rutas:
//   POST /api/cotizacion-liga/<token>/ajustar        (cliente, público)
//   GET|PUT|DELETE /api/cotizacion-ajustes/<cotId>   (taller, sesión de Supabase)
//
// Tablas en el Supabase del Cotizador: docs/cotizador/cotizacion-ajustable.sql
import {
  anticipoElegido,
  calcular,
  cambios,
  ErrorAjuste,
  seleccionPorDefecto,
  validarFactura,
  validarOpciones,
  validarSeleccion,
} from "./cotizacion-ajustable-motor"
import { avisarTaller } from "./avisos-taller"
import { tallerDeSesion } from "./cotizador-cfdi"
import { configDe, cotizacionPorId, cotizacionPorToken, dinero, ligaDe, monedaDe, vencida } from "./cotizacion-liga"
import { ErrorSuscripcion, supa } from "./cotizador-suscripciones"

export const SKU_EXTRA = "AJ-EXTRA-"
const MAX_VERSIONES = 30
const num = (v) => Number(v || 0)
const texto = (v, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max)
const uuid = (v: string) => /^[0-9a-f-]{36}$/i.test(v)

/** Pasa los errores del motor al formato de las rutas ({ error }, 400). */
async function conErrores<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn()
  } catch (e) {
    if (e instanceof ErrorAjuste) throw new ErrorSuscripcion(e.message, 400)
    throw e
  }
}

/** La fila de ajustes de la cotización, o null si no es ajustable (o aún no se corre el SQL). */
export async function ajustesDe(cotId: string) {
  try {
    const filas = await supa<any[]>(`/rest/v1/cotizacion_ajustes?cotizacion_id=eq.${cotId}&select=*&limit=1`)
    return filas[0] || null
  } catch {
    return null
  }
}

async function itemsCompletos(cotId: string) {
  return supa<any[]>(
    `/rest/v1/cotizacion_items?cotizacion_id=eq.${cotId}&select=id,nombre_producto,sku,cantidad,precio_unitario,subtotal,descripcion,orden&order=orden.asc`
  )
}

/** Si el taller editó la cotización en la app, las partidas se vuelven a crear
 *  con otro id y las opciones ya no corresponden: deja de ser ajustable hasta
 *  que el taller la vuelva a marcar. */
export function opcionesVigentes(op, items: any[]): boolean {
  const ids = new Set(items.map((i) => String(i.id)))
  return op.lineas.every((l) => ids.has(String(l.item_id)))
}

/** Suma de las partidas que no se ajustan (ni son extras del cliente). */
function fijasDe(items: any[], op) {
  const ajustables = new Set(op.lineas.map((l) => l.item_id))
  return items
    .filter((i) => !ajustables.has(String(i.id)) && !String(i.sku || "").startsWith(SKU_EXTRA))
    .reduce((t, i) => t + num(i.subtotal), 0)
}

/** Si el IVA de la cotización original incluyó el envío (la misma regla que usa la página). */
export function ivaConEnvio(c): boolean {
  const envio = num(c.costo_envio)
  const pct = num(c.iva_pct)
  if (!envio || !pct || !num(c.iva_monto)) return false
  const desc = (num(c.subtotal) * num(c.descuento_pct)) / 100 + num(c.descuento_fijo)
  const base = num(c.iva_monto) / (pct / 100)
  const conEnvio = num(c.subtotal) - desc + envio
  return Math.abs(base - conEnvio) < Math.abs(base - (conEnvio - envio))
}

const baseDe = (c, fijas: number) => ({
  fijas,
  descuento_pct: num(c.descuento_pct),
  descuento_fijo: num(c.descuento_fijo),
  iva_pct: num(c.iva_pct),
  envio: num(c.costo_envio),
  iva_con_envio: ivaConEnvio(c),
})

/** Se puede ajustar mientras no haya dinero de por medio ni esté cerrada. */
export function sePuedeAjustar(c): boolean {
  if (["Rechazada", "Pedido"].includes(c.estado)) return false
  if (num(c.anticipo_pagado) > 0 || c.anticipo_estado === "pagado") return false
  if (vencida(c) && !c.aceptada_en) return false
  return true
}

/** Lo que la página pública necesita para dibujar los controles. */
export async function vistaAjustable(c, items?: any[]) {
  const aj = await ajustesDe(c.id)
  if (!aj?.opciones) return null
  const op = aj.opciones
  const lista = items || (await itemsCompletos(c.id))
  if (!opcionesVigentes(op, lista)) return null
  return {
    version: aj.version,
    // Ya mandó al menos una versión ajustada
    ajustada: Boolean(aj.seleccion),
    editable: sePuedeAjustar(c),
    opciones: op,
    seleccion: aj.seleccion || seleccionPorDefecto(op),
    base: baseDe(c, fijasDe(lista, op)),
    original_total: num(aj.original?.total) || null,
    // Para el "antes y después" pieza por pieza (dic 2026)
    original: aj.original
      ? {
          items: (aj.original.items || []).map((i) => ({ id: String(i.id), cantidad: num(i.cantidad), precio_unitario: num(i.precio_unitario), subtotal: num(i.subtotal), descripcion: i.descripcion || null })),
          subtotal: num(aj.original.subtotal),
          iva: num(aj.original.iva),
          total: num(aj.original.total),
        }
      : null,
    factura: aj.factura ? { quiere: true, ...aj.factura } : null,
  }
}

// ── Cliente: manda su versión aprobada ─────────────────────────────────
export async function ajustar(token: string, b: Record<string, any>, logger?: any) {
  return conErrores(async () => {
    const c = await cotizacionPorToken(token)
    const aj = await ajustesDe(c.id)
    if (!aj?.opciones) throw new ErrorSuscripcion("Esta cotización no se puede ajustar en línea.", 404)
    if (!sePuedeAjustar(c)) throw new ErrorSuscripcion("Esta cotización ya no se puede ajustar. Escríbele al taller.", 409)
    if (Number(b.version) !== Number(aj.version))
      throw new ErrorSuscripcion("La cotización cambió mientras la ajustabas. Recarga la página para ver la versión nueva.", 409)
    if (aj.version >= MAX_VERSIONES) throw new ErrorSuscripcion("Llegaste al límite de cambios en línea. Escríbele al taller.", 409)
    const nombre = texto(b.nombre, 120)
    if (!nombre) throw new ErrorSuscripcion("Escribe tu nombre para aprobarla.")

    const op = aj.opciones
    const sel = validarSeleccion(op, b.seleccion)
    const factura = validarFactura(b.factura)
    if (sel.sin_iva && factura) throw new ErrorSuscripcion("Elegiste sin factura: quita los datos fiscales o elige con factura.")
    const items = await itemsCompletos(c.id)
    if (!opcionesVigentes(op, items))
      throw new ErrorSuscripcion("El taller cambió esta cotización. Recarga la página para ver la versión nueva.", 409)
    const calc = calcular(op, sel, baseDe(c, fijasDe(items, op)))
    if (!(calc.total > 0)) throw new ErrorSuscripcion("El total no puede quedar en cero.")
    const ant = anticipoElegido(calc.total, num(op.anticipo_min_pct), b.anticipo)
    const nueva = aj.version + 1
    const ahora = new Date().toISOString()

    // 1) Candado: sólo una petición gana la versión nueva
    const gano = await supa<any[]>(`/rest/v1/cotizacion_ajustes?cotizacion_id=eq.${c.id}&version=eq.${aj.version}`, {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ version: nueva, seleccion: sel, factura, updated_at: ahora }),
    })
    if (!gano?.length) throw new ErrorSuscripcion("La cotización cambió mientras la ajustabas. Recarga la página.", 409)

    // 2) Partidas: las ajustables se actualizan; los extras se reemplazan
    for (const p of calc.partidas.filter((x) => x.item_id)) {
      await supa(`/rest/v1/cotizacion_items?id=eq.${p.item_id}&cotizacion_id=eq.${c.id}`, {
        method: "PATCH",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ cantidad: p.cantidad, precio_unitario: p.precio, subtotal: p.subtotal, descuento_item_pct: 0, descripcion: p.descripcion }),
      })
    }
    await supa(`/rest/v1/cotizacion_items?cotizacion_id=eq.${c.id}&sku=like.${SKU_EXTRA}*`, { method: "DELETE", headers: { Prefer: "return=minimal" } })
    const extras = calc.partidas.filter((x) => x.extra_id)
    if (extras.length) {
      await supa(`/rest/v1/cotizacion_items`, {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify(
          extras.map((p, i) => ({
            cotizacion_id: c.id,
            nombre_producto: p.nombre,
            sku: `${SKU_EXTRA}${p.extra_id}`,
            descripcion: p.descripcion,
            cantidad: p.cantidad,
            precio_unitario: p.precio,
            descuento_item_pct: 0,
            subtotal: p.subtotal,
            orden: 1000 + i,
          }))
        ),
      })
    }

    // 3) Totales, anticipo y aceptación
    await supa(`/rest/v1/cotizaciones?id=eq.${c.id}`, {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({
        subtotal: calc.subtotal,
        iva_monto: calc.iva,
        iva_pct: calc.iva_pct,
        total: calc.total,
        anticipo_monto: ant.monto,
        aceptada_en: ahora,
        aceptada_por: nombre,
        estado: "Aprobada",
        updated_at: ahora,
      }),
    })

    // 4) Historial (si falla, la versión ya quedó guardada)
    supa(`/rest/v1/cotizacion_versiones`, {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({
        cotizacion_id: c.id,
        version: nueva,
        seleccion: sel,
        partidas: calc.partidas,
        totales: { subtotal: calc.subtotal, descuento: calc.descuento, iva: calc.iva, total: calc.total },
        anticipo: ant.monto,
        factura,
        aprobada_por: nombre,
      }),
    }).catch((e) => logger?.warn?.(`[cotizacion-ajustable] historial ${c.folio}: ${(e as Error).message}`))

    // 5) Aviso al taller
    const moneda = monedaDe(await configDe(c.negocio_id).catch(() => null))
    const lista = cambios(op, aj.seleccion || seleccionPorDefecto(op), sel)
    await avisarTaller(
      {
        negocioId: c.negocio_id,
        tipo: "cotizacion_ajustada",
        titulo: `✅ ${nombre} ajustó y aprobó la cotización ${c.folio} (versión ${nueva})`,
        cuerpo:
          (lista.length ? `Cambios: ${lista.join("; ")}. ` : "Sin cambios a las opciones. ") +
          `Total ${dinero(calc.total, moneda)}. Anticipo elegido ${dinero(ant.monto, moneda)}.` +
          (factura ? ` Quiere factura: ${factura.rfc}, ${factura.razon_social}, CP ${factura.cp}, régimen ${factura.regimen}, uso ${factura.uso}.` : sel.sin_iva ? " Sin factura (sin IVA)." : " Sin factura.") +
          (sel.nota ? ` Nota del cliente: "${sel.nota}"` : ""),
        cotizacionId: c.id,
        clienteId: c.cliente_id,
        mensajeCliente: `¡Gracias, ${nombre}! Recibimos tu cotización ${c.folio} aprobada por ${dinero(calc.total, moneda)}. Puedes pagar el anticipo de ${dinero(ant.monto, moneda)} aquí: ${ligaDe(c)}`,
        liga: ligaDe(c),
      },
      logger
    )

    return { ok: true, version: nueva, total: calc.total, anticipo: ant.monto, cambios: lista }
  })
}

// ── Taller: define las opciones ────────────────────────────────────────
async function cotizacionDelTaller(sesion: string | undefined, cotId: string) {
  const n = await tallerDeSesion(sesion)
  if (!uuid(cotId)) throw new ErrorSuscripcion("Cotización no válida.", 404)
  const c = await cotizacionPorId(cotId)
  if (!c || String(c.negocio_id) !== String(n.id)) throw new ErrorSuscripcion("No encontramos esa cotización en tu taller.", 404)
  return c
}

export async function leerAjustes(sesion: string | undefined, cotId: string) {
  const c = await cotizacionDelTaller(sesion, cotId)
  const aj = await ajustesDe(c.id)
  const versiones = await supa<any[]>(
    `/rest/v1/cotizacion_versiones?cotizacion_id=eq.${c.id}&select=version,totales,anticipo,factura,aprobada_por,creada,seleccion&order=version.desc&limit=${MAX_VERSIONES}`
  ).catch(() => [])
  // vigente = false si el taller editó la cotización después de hacerla ajustable
  const vigente = aj?.opciones ? opcionesVigentes(aj.opciones, await itemsCompletos(c.id)) : false
  return { ajustable: Boolean(aj?.opciones), vigente, version: aj?.version || null, opciones: aj?.opciones || null, factura: aj?.factura || null, versiones }
}

export async function guardarOpciones(sesion: string | undefined, cotId: string, opciones: any) {
  return conErrores(async () => {
    const c = await cotizacionDelTaller(sesion, cotId)
    if (!sePuedeAjustar(c)) throw new ErrorSuscripcion("Esta cotización ya tiene pago o está cerrada: ya no se puede hacer ajustable.", 409)
    const aj = await ajustesDe(c.id)
    const items = await itemsCompletos(c.id)
    // Si el taller editó la cotización, las opciones viejas ya no aplican y se puede volver a marcar
    const vigente = Boolean(aj?.opciones) && opcionesVigentes(aj.opciones, items)
    if (aj?.seleccion && vigente)
      throw new ErrorSuscripcion("El cliente ya mandó una versión ajustada. Haz una cotización nueva para cambiar las opciones.", 409)
    const op = validarOpciones(opciones, new Set(items.map((i) => String(i.id))))
    // El IVA de la cotización se guarda con las opciones: si el cliente elige "sin
    // factura", la cotización queda con IVA 0 % y luego puede volver al original.
    const ivaOriginal = vigente && aj?.opciones?.iva_pct != null ? num(aj.opciones.iva_pct) : num(c.iva_pct)
    op.iva_pct = ivaOriginal
    if (!(ivaOriginal > 0)) op.iva_opcional = false
    // La versión nunca baja: así una página abierta con opciones viejas no puede enviar
    const ultima = await supa<any[]>(`/rest/v1/cotizacion_versiones?cotizacion_id=eq.${c.id}&select=version&order=version.desc&limit=1`).catch(() => [])
    const version = Math.max(Number(aj?.version || 0), Number(ultima?.[0]?.version || 0)) + 1
    const original = (vigente && aj?.original) || {
      items: items.map((i) => ({ id: i.id, cantidad: num(i.cantidad), precio_unitario: num(i.precio_unitario), subtotal: num(i.subtotal), descripcion: i.descripcion || null })),
      subtotal: num(c.subtotal),
      iva: num(c.iva_monto),
      total: num(c.total),
      anticipo_monto: c.anticipo_monto,
    }
    try {
      await supa(`/rest/v1/cotizacion_ajustes?on_conflict=cotizacion_id`, {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({ cotizacion_id: c.id, opciones: op, version, seleccion: null, factura: null, original, updated_at: new Date().toISOString() }),
      })
    } catch (e) {
      if (/cotizacion_ajustes|relation|does not exist/i.test((e as Error).message))
        throw new ErrorSuscripcion("Falta preparar la base: corre docs/cotizador/cotizacion-ajustable.sql en Supabase.", 503)
      throw e
    }
    return { ok: true, opciones: op, liga: ligaDe(c) }
  })
}

export async function quitarAjustes(sesion: string | undefined, cotId: string) {
  const c = await cotizacionDelTaller(sesion, cotId)
  await supa(`/rest/v1/cotizacion_ajustes?cotizacion_id=eq.${c.id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } })
  return { ok: true }
}
