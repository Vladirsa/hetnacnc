"use client"

import { T } from "@/components/hetna/i18n/Idioma"
import { useMemo, useState } from "react"

import {
  anticipoMinimo,
  calcular,
  descripcionLinea,
  grupoAplica,
  REGIMENES,
  RFC_VALIDO,
  siguienteEscalon,
  USOS_CFDI,
  type Seleccion,
  type SeleccionLinea,
  type VistaAjustable,
} from "@/lib/hetna/cotizacion-ajustable"

// Cotización ajustable: el cliente cambia material, tamaño, grabado/tallado,
// cantidad y suma productos del taller; elige su anticipo, pide factura y la
// manda aprobada. Dic 2026: grupos (grosor, acabado…), con o sin factura, nota
// para el taller y el "antes y después" contra la cotización original. El precio que se ve aquí es para orientar: el servidor lo
// recalcula con las tarifas del taller (packages/api/src/lib/cotizacion-ajustable.ts).

type Props = {
  token: string
  aj: VistaAjustable
  nombreInicial: string
  dinero: (n: number) => string
  moneda: string
  aceptada: boolean
  alEnviar: () => Promise<void>
}

const caja = "rounded-[18px] border border-[#E7E4DC] bg-white p-5 md:p-7"
const etiqueta = "m-0 text-[13px] font-semibold text-[#44433D]"
const campo =
  "w-full rounded-[10px] border border-[#D6D3CA] bg-white px-3 py-2.5 text-[15px] text-[#1B1B18] focus:border-[#C2560A] focus:outline-none"
const pastilla = (activa: boolean) =>
  `min-h-[44px] rounded-[10px] border px-3.5 text-[14px] font-semibold transition-colors ${
    activa ? "border-[#C2560A] bg-[#FFF1E6] text-[#8F3D05]" : "border-[#D6D3CA] bg-white text-[#44433D] hover:border-[#C2560A]"
  }`
const botonCant = "h-11 w-11 rounded-[10px] border border-[#D6D3CA] bg-white text-[20px] text-[#1B1B18] disabled:opacity-40"

export function CotizacionAjustable({ token, aj, nombreInicial, dinero, moneda, aceptada, alEnviar }: Props) {
  const op = aj.opciones
  const [sel, setSel] = useState<Seleccion>(aj.seleccion)
  const [abierta, setAbierta] = useState(!aceptada)
  const [antModo, setAntModo] = useState<number | "otro">(op.anticipo_min_pct)
  const [antOtro, setAntOtro] = useState("")
  // Si el cliente puede elegir con o sin factura, "Con factura" pide los datos fiscales
  const conEleccionIva = Boolean(op.iva_opcional) && (op.iva_pct ?? aj.base.iva_pct) > 0
  const [factura, setFactura] = useState(
    aj.factura || { quiere: conEleccionIva && !aj.seleccion.sin_iva, rfc: "", razon_social: "", cp: "", regimen: "", uso: "G03", correo: "" }
  )
  const [nombre, setNombre] = useState(nombreInicial)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState("")

  const calc = useMemo(() => calcular(op, sel, aj.base), [op, sel, aj.base])
  const minimo = anticipoMinimo(calc.total, op.anticipo_min_pct)
  const ivaPctOriginal = op.iva_pct ?? aj.base.iva_pct
  const ivaElegible = conEleccionIva
  const original = aj.original || null
  const totalOriginal = original?.total ?? aj.original_total
  const anticipo =
    antModo === "otro" ? Math.min(calc.total, Number(antOtro) || 0) : Math.round(Math.max(minimo, (calc.total * antModo) / 100) * 100) / 100
  const antBajo = anticipo + 0.005 < minimo
  const opcionesAnticipo = Array.from(new Set([op.anticipo_min_pct, 70, 100])).filter((p) => p >= op.anticipo_min_pct && p <= 100)
  const rfcMal = factura.quiere && factura.rfc !== "" && !RFC_VALIDO.test(factura.rfc)
  const facturaIncompleta =
    factura.quiere && !sel.sin_iva && (!RFC_VALIDO.test(factura.rfc) || !factura.razon_social.trim() || !/^\d{5}$/.test(factura.cp) || !factura.regimen || !factura.uso)

  const cambiarLinea = (id: string, cambio: Partial<SeleccionLinea>) =>
    setSel((s) => ({ ...s, lineas: { ...s.lineas, [id]: { ...s.lineas[id], ...cambio } } }))
  const cambiarExtra = (id: string, q: number, max: number) =>
    setSel((s) => ({ ...s, extras: { ...s.extras, [id]: Math.max(0, Math.min(max, q)) } }))

  const signo = (n: number) => (n > 0 ? `+${dinero(n)}` : n < 0 ? `−${dinero(-n)}` : "")

  const enviar = async () => {
    setError("")
    if (!nombre.trim()) return setError("Escribe tu nombre para aprobarla.")
    if (antBajo) return setError(`El anticipo mínimo es ${dinero(minimo)}.`)
    if (facturaIncompleta) return setError("Completa los datos de la factura como vienen en tu constancia.")
    setEnviando(true)
    try {
      const res = await fetch(`/api/cotizacion-liga/${token}/ajustar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version: aj.version, nombre, seleccion: sel, anticipo, factura: sel.sin_iva ? { ...factura, quiere: false } : factura }),
      })
      const d = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) throw new Error(d.error || "No se pudo enviar. Intenta de nuevo.")
      setAbierta(false)
      await alEnviar()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setEnviando(false)
    }
  }

  if (!aj.editable) return null

  if (!abierta)
    return (
      <section className={caja}>
        <p className="m-0 text-[15px] text-[#1B1B18]">
          <T>Esta cotización se puede ajustar.</T> <T>Versión</T> {aj.version}.
        </p>
        <button type="button" className={`${pastilla(false)} mt-3`} onClick={() => setAbierta(true)}>
          <T>Volver a ajustar</T>
        </button>
      </section>
    )

  return (
    <section className="space-y-4">
      <div className="rounded-[12px] border border-[#E7E4DC] bg-[#FFF6EE] px-4 py-3 text-[14px] text-[#44433D]">
        <T>Ajusta material, grosor, acabado, cantidad y si lleva grabado. El precio se recalcula con las tarifas del taller y abajo ves el antes y el después. Cuando quede a tu gusto, envíala aprobada.</T>
      </div>

      {calc.lineas.map(({ l, sel: s, precio, subtotal }) => {
        const sig = siguienteEscalon(l, s.cantidad)
        return (
          <div key={l.item_id} className={caja}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h3 className="m-0 text-[17px] font-bold text-[#142033]">{l.nombre}</h3>
              <div className="text-right">
                <p className="m-0 text-[19px] font-bold text-[#1B1B18]">{dinero(subtotal)}</p>
                <p className="m-0 text-[13px] text-[#6B6A63]">{dinero(precio)} <T>c/u</T></p>
              </div>
            </div>

            <fieldset className="mt-4 border-0 p-0">
              <legend className={etiqueta}><T>Material</T></legend>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {l.materiales.map((m, i) => (
                  <button key={i} type="button" aria-pressed={s.material === i} className={pastilla(s.material === i)} onClick={() => cambiarLinea(l.item_id, { material: i })}>
                    {m.nombre}
                  </button>
                ))}
              </div>
            </fieldset>

            {(l.grupos || []).map((g, gi) =>
              grupoAplica(g, s.material) ? (
                <fieldset key={gi} className="mt-4 border-0 p-0">
                  <legend className={etiqueta}><T>{g.nombre}</T></legend>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {g.opciones.map((o, oi) => {
                      const activa = ((s.grupos || [])[gi] ?? 0) === oi
                      return (
                        <button
                          key={oi}
                          type="button"
                          aria-pressed={activa}
                          className={pastilla(activa)}
                          onClick={() => {
                            const grupos = (l.grupos || []).map((_, k) => (s.grupos || [])[k] ?? 0)
                            grupos[gi] = oi
                            cambiarLinea(l.item_id, { grupos })
                          }}
                        >
                          {o.nombre}
                          {o.extra ? <span className="ml-1 font-normal">{signo(o.extra)}</span> : null}
                        </button>
                      )
                    })}
                  </div>
                </fieldset>
              ) : null
            )}

            {l.tamanos.length ? (
              <fieldset className="mt-4 border-0 p-0">
                <legend className={etiqueta}><T>Tamaño</T></legend>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {l.tamanos.map((t, i) => (
                    <button key={i} type="button" aria-pressed={s.tamano === i} className={pastilla(s.tamano === i)} onClick={() => cambiarLinea(l.item_id, { tamano: i })}>
                      {t.nombre}
                    </button>
                  ))}
                </div>
              </fieldset>
            ) : null}

            {l.trabajos.length ? (
              <fieldset className="mt-4 border-0 p-0">
                <legend className={etiqueta}><T>Trabajo adicional</T></legend>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {l.trabajos.map((t, i) => {
                    const on = s.trabajos.includes(i)
                    return (
                      <button
                        key={i}
                        type="button"
                        aria-pressed={on}
                        className={pastilla(on)}
                        onClick={() =>
                          cambiarLinea(l.item_id, { trabajos: on ? s.trabajos.filter((x) => x !== i) : [...s.trabajos, i].sort((a, b) => a - b) })
                        }
                      >
                        {on ? "✓ " : "+ "}
                        {t.nombre} +{dinero(t.precio)} <T>c/u</T>
                      </button>
                    )
                  })}
                </div>
              </fieldset>
            ) : null}

            <div className="mt-4 flex flex-wrap items-end gap-4">
              <div>
                <p className={etiqueta}><T>Cantidad</T></p>
                <div className="mt-1.5 flex items-center gap-1.5">
                  <button type="button" aria-label="Menos" className={botonCant} disabled={s.cantidad <= l.cantidad.min} onClick={() => cambiarLinea(l.item_id, { cantidad: s.cantidad - 1 })}>−</button>
                  <input
                    aria-label={`Cantidad de ${l.nombre}`}
                    inputMode="numeric"
                    className="h-11 w-20 rounded-[10px] border border-[#D6D3CA] text-center text-[16px]"
                    value={s.cantidad}
                    onChange={(e) => {
                      const n = parseInt(e.target.value.replace(/\D/g, ""), 10)
                      cambiarLinea(l.item_id, { cantidad: Math.max(l.cantidad.min, Math.min(l.cantidad.max, n || l.cantidad.min)) })
                    }}
                  />
                  <button type="button" aria-label="Más" className={botonCant} disabled={s.cantidad >= l.cantidad.max} onClick={() => cambiarLinea(l.item_id, { cantidad: s.cantidad + 1 })}>+</button>
                </div>
              </div>
              {sig ? (
                <p className="m-0 mb-2.5 text-[13px] font-semibold text-[#2F5A23]">
                  <T>Desde</T> {sig.desde} <T>piezas:</T> −{Math.round((1 - sig.factor) * 100)}% <T>en material</T>
                </p>
              ) : null}
            </div>

            {(() => {
              // Antes y después de esta partida contra lo que mandó el taller
              const o = original?.items.find((x) => x.id === l.item_id)
              if (!o) return null
              const dif = Math.round((subtotal - o.subtotal) * 100) / 100
              const ahora = descripcionLinea(l, s)
              if (Math.abs(dif) < 0.005 && o.cantidad === s.cantidad && (o.descripcion || "") === ahora) return null
              return (
                <div className="mt-4 grid gap-2 rounded-[12px] bg-[#F7F5F0] p-3 text-[13px] sm:grid-cols-2" data-testid="antes-despues">
                  <div>
                    <p className="m-0 font-semibold text-[#6B6A63]"><T>Antes</T></p>
                    <p className="m-0 text-[#44433D]">{o.descripcion || l.nombre}</p>
                    <p className="m-0 text-[#44433D]">{o.cantidad} × {dinero(o.precio_unitario)} = {dinero(o.subtotal)}</p>
                  </div>
                  <div>
                    <p className="m-0 font-semibold text-[#142033]"><T>Ahora</T></p>
                    <p className="m-0 text-[#1B1B18]">{ahora}</p>
                    <p className="m-0 text-[#1B1B18]">
                      {s.cantidad} × {dinero(precio)} = {dinero(subtotal)}{" "}
                      {dif ? <span className={`font-semibold ${dif > 0 ? "text-[#9B3225]" : "text-[#2F5A23]"}`}>({signo(dif)})</span> : null}
                    </p>
                  </div>
                </div>
              )
            })()}
          </div>
        )
      })}

      {op.extras.length ? (
        <div className={`${caja} border-dashed`}>
          <h3 className="m-0 text-[16px] font-bold text-[#142033]"><T>Agregar productos del taller</T></h3>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {op.extras.map((e) => {
              const q = sel.extras[e.id] || 0
              return (
                <div key={e.id} className="flex items-center justify-between gap-2 rounded-[12px] border border-[#E7E4DC] p-3">
                  <div className="min-w-0">
                    <p className="m-0 text-[14px] font-semibold text-[#1B1B18]">{e.nombre}</p>
                    <p className="m-0 text-[13px] text-[#6B6A63]">{dinero(e.precio)} <T>c/u</T></p>
                  </div>
                  {q ? (
                    <div className="flex items-center gap-1.5">
                      <button type="button" aria-label={`Quitar uno de ${e.nombre}`} className={botonCant} onClick={() => cambiarExtra(e.id, q - 1, e.max)}>−</button>
                      <span className="w-8 text-center text-[15px] font-semibold">{q}</span>
                      <button type="button" aria-label={`Agregar uno de ${e.nombre}`} className={botonCant} disabled={q >= e.max} onClick={() => cambiarExtra(e.id, q + 1, e.max)}>+</button>
                    </div>
                  ) : (
                    <button type="button" className={pastilla(false)} onClick={() => cambiarExtra(e.id, 1, e.max)}><T>Agregar</T></button>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      ) : null}

      <div className={caja}>
        <dl className="m-0 space-y-1 text-[14px] text-[#40403A]">
          <div className="flex justify-between"><dt><T>Subtotal</T></dt><dd className="m-0">{dinero(calc.subtotal)}</dd></div>
          {calc.descuento ? <div className="flex justify-between"><dt><T>Descuento</T></dt><dd className="m-0">− {dinero(calc.descuento)}</dd></div> : null}
          {aj.base.envio ? <div className="flex justify-between"><dt><T>Envío</T></dt><dd className="m-0">{dinero(aj.base.envio)}</dd></div> : null}
          {calc.iva ? <div className="flex justify-between"><dt><T>IVA</T> {calc.iva_pct}%</dt><dd className="m-0">{dinero(calc.iva)}</dd></div> : null}
          <div className="flex justify-between pt-1 text-[20px] font-bold text-[#142033]"><dt><T>Total</T></dt><dd className="m-0">{dinero(calc.total)} {moneda}</dd></div>
          {totalOriginal && Math.abs(totalOriginal - calc.total) > 0.005 ? (
            <div className="mt-2 flex flex-wrap justify-between gap-2 rounded-[10px] bg-[#F7F5F0] px-3 py-2 text-[13px]" data-testid="total-antes-despues">
              <span className="text-[#6B6A63]"><T>Cotización original:</T> {dinero(totalOriginal)}</span>
              <span className={`font-semibold ${calc.total > totalOriginal ? "text-[#9B3225]" : "text-[#2F5A23]"}`}>
                <T>Ahora:</T> {dinero(calc.total)} ({signo(Math.round((calc.total - totalOriginal) * 100) / 100)})
              </span>
            </div>
          ) : null}
        </dl>

        <fieldset className="mt-5 border-0 border-t border-[#E7E4DC] p-0 pt-4">
          <legend className={etiqueta}><T>¿Cuánto quieres dejar de anticipo?</T></legend>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {opcionesAnticipo.map((p) => (
              <button key={p} type="button" aria-pressed={antModo === p} className={pastilla(antModo === p)} onClick={() => setAntModo(p)}>
                {p === 100 ? <T>Pago total</T> : `${p}%`}
              </button>
            ))}
            <button type="button" aria-pressed={antModo === "otro"} className={pastilla(antModo === "otro")} onClick={() => setAntModo("otro")}>
              <T>Otra cantidad</T>
            </button>
          </div>
          {antModo === "otro" ? (
            <div className="mt-2">
              <label htmlFor="anticipo-otro" className="text-[12px] text-[#6B6A63]"><T>Cantidad (mínimo</T> {dinero(minimo)})</label>
              <input id="anticipo-otro" inputMode="decimal" className={campo} value={antOtro} onChange={(e) => setAntOtro(e.target.value.replace(/[^\d.]/g, ""))} />
            </div>
          ) : null}
          <p className={`m-0 mt-2 text-[13px] font-semibold ${antBajo ? "text-[#9B3225]" : "text-[#2F5A23]"}`}>
            {antBajo ? (
              <><T>El mínimo es</T> {dinero(minimo)} ({op.anticipo_min_pct}%)</>
            ) : (
              <><T>Dejas</T> {dinero(anticipo)} <T>y pagas</T> {dinero(Math.max(0, calc.total - anticipo))} <T>al entregar</T></>
            )}
          </p>
        </fieldset>

        <div className="mt-5 border-t border-[#E7E4DC] pt-4">
          {ivaElegible ? (
            <fieldset className="border-0 p-0">
              <legend className={etiqueta}><T>¿Necesitas factura?</T></legend>
              <div className="mt-1.5 flex flex-wrap gap-2">
                <button type="button" aria-pressed={!sel.sin_iva} className={pastilla(!sel.sin_iva)}
                  onClick={() => { setSel((x) => ({ ...x, sin_iva: false })); setFactura({ ...factura, quiere: true }) }}>
                  <T>Con factura</T> (+<T>IVA</T> {ivaPctOriginal}%)
                </button>
                <button type="button" aria-pressed={Boolean(sel.sin_iva)} className={pastilla(Boolean(sel.sin_iva))}
                  onClick={() => { setSel((x) => ({ ...x, sin_iva: true })); setFactura({ ...factura, quiere: false }) }}>
                  <T>Sin factura (sin IVA)</T>
                </button>
              </div>
            </fieldset>
          ) : (
            <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-[15px] font-semibold text-[#1B1B18]">
              <input type="checkbox" className="h-5 w-5 accent-[#C2560A]" checked={factura.quiere} onChange={(e) => setFactura({ ...factura, quiere: e.target.checked })} />
              <T>Necesito factura (CFDI)</T>
            </label>
          )}
          {factura.quiere && !sel.sin_iva ? (
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="f-rfc" className={etiqueta}><T>RFC</T></label>
                <input id="f-rfc" className={`${campo} uppercase ${rfcMal ? "border-[#9B3225]" : ""}`} maxLength={13} autoComplete="off" value={factura.rfc}
                  onChange={(e) => setFactura({ ...factura, rfc: e.target.value.toUpperCase().replace(/\s/g, "") })} />
                {rfcMal ? <p className="m-0 mt-1 text-[12px] text-[#9B3225]"><T>Revisa el RFC: 12 o 13 letras y números.</T></p> : null}
              </div>
              <div>
                <label htmlFor="f-cp" className={etiqueta}><T>Código postal fiscal</T></label>
                <input id="f-cp" inputMode="numeric" maxLength={5} className={campo} value={factura.cp} onChange={(e) => setFactura({ ...factura, cp: e.target.value.replace(/\D/g, "") })} />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="f-razon" className={etiqueta}><T>Razón social (como viene en tu constancia)</T></label>
                <input id="f-razon" className={campo} maxLength={254} value={factura.razon_social} onChange={(e) => setFactura({ ...factura, razon_social: e.target.value })} />
              </div>
              <div>
                <label htmlFor="f-regimen" className={etiqueta}><T>Régimen fiscal</T></label>
                <select id="f-regimen" className={campo} value={factura.regimen} onChange={(e) => setFactura({ ...factura, regimen: e.target.value })}>
                  <option value="">Elige…</option>
                  {REGIMENES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="f-uso" className={etiqueta}><T>Uso del CFDI</T></label>
                <select id="f-uso" className={campo} value={factura.uso} onChange={(e) => setFactura({ ...factura, uso: e.target.value })}>
                  {USOS_CFDI.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="f-correo" className={etiqueta}><T>Correo para recibir la factura (opcional)</T></label>
                <input id="f-correo" type="email" className={campo} maxLength={160} value={factura.correo || ""} onChange={(e) => setFactura({ ...factura, correo: e.target.value })} />
              </div>
            </div>
          ) : null}
        </div>

        <div className="mt-5 border-t border-[#E7E4DC] pt-4">
          <label htmlFor="aj-nota" className={etiqueta}><T>Notas para el taller (opcional)</T></label>
          <textarea
            id="aj-nota"
            rows={3}
            maxLength={500}
            className={campo}
            placeholder="Ej.: lo necesito para el viernes, esquinas redondeadas, color nogal…"
            value={sel.nota || ""}
            onChange={(e) => setSel((x) => ({ ...x, nota: e.target.value }))}
          />
        </div>

        <div className="mt-5 border-t border-[#E7E4DC] pt-4">
          <label htmlFor="aj-nombre" className={etiqueta}><T>Tu nombre</T></label>
          <input id="aj-nombre" className={campo} maxLength={120} value={nombre} onChange={(e) => setNombre(e.target.value)} />
          {error ? <p className="m-0 mt-2 text-[14px] font-semibold text-[#9B3225]">{error}</p> : null}
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-[12px] bg-[#C2560A] px-5 text-[16px] font-bold text-white hover:bg-[#A84A08] disabled:opacity-60"
              disabled={enviando}
              onClick={enviar}
            >
              {enviando ? <T>Enviando…</T> : <T>Enviar aprobada</T>}
            </button>
            <button type="button" className={pastilla(false)} disabled={enviando} onClick={() => { setSel(aj.seleccion); setFactura((f) => ({ ...f, quiere: conEleccionIva ? !aj.seleccion.sin_iva : f.quiere })) }}>
              <T>Deshacer cambios</T>
            </button>
          </div>
          <p className="m-0 mt-2 text-[12px] text-[#6B6A63]"><T>Al enviarla, el taller recibe el aviso con tus cambios y puedes pagar el anticipo aquí mismo.</T></p>
        </div>
      </div>
    </section>
  )
}
