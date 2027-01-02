"use client"

import { T } from "@/components/hetna/i18n/Idioma"
import { certificadoCorto } from "@/lib/hetna/certificados"
import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"

import { textoRespuesta } from "@/lib/hetna/respuesta"
import { analizarPropuestas, elegirPropuesta, type Propuesta, type VistaSolicitud } from "@/lib/cotizar/solicitud-taller"

import PagoSolicitud from "./PagoSolicitud"
import { PARTES_DESGLOSE } from "@/lib/cotizador/partes-proyecto"
import TablaPropuestas from "./TablaPropuestas"
import NegociacionPropuesta from "./NegociacionPropuesta"

const pesos = (n: number) => `$${n.toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

type Orden = "recomendado" | "precio" | "tiempo"

export default function ComparadorPropuestas({ token, solicitud, elegir: elegirLiga }: { token: string; solicitud: VistaSolicitud; elegir?: string }) {
  const router = useRouter()
  const [orden, setOrden] = useState<Orden>("recomendado")
  // Licitaciones 3.0: contacto "por autorización" → casilla al elegir
  const [compartir, setCompartir] = useState(false)
  const contactoPorAutorizacion = solicitud.privacidad?.contacto === "autorizacion"
  // Fase 2: notas de la comparación y resumen con IA
  const notasDe = new Map((solicitud.comparacion?.notas || []).map((n) => [n.id, n]))
  const [ia, setIa] = useState<{ cargando: boolean; resumen: string | null; motivo?: string } | null>(null)
  const pedirIa = async () => {
    setIa({ cargando: true, resumen: null })
    const r = await analizarPropuestas(token)
    setIa({ cargando: false, resumen: r.resumen, motivo: r.disponible ? r.motivo || (r.resumen ? undefined : "No se pudo preparar el resumen ahora.") : "El resumen con IA todavía no está disponible." })
  }
  const [soloEnvio, setSoloEnvio] = useState(false)
  // Con 2 o más propuestas se abre en tabla (lado a lado); se puede cambiar a tarjetas
  const [vista, setVista] = useState<"tabla" | "tarjetas">(solicitud.propuestas.length >= 2 ? "tabla" : "tarjetas")
  // Liga del aviso de propuesta nueva (?elegir=<id>): abre la confirmación de
  // esa propuesta. Sólo la abre; elegir sigue siendo el clic en «Sí, elegir».
  // Si ya se eligió, se pagó o ya no está abierta, se ve la comparación normal.
  const [confirmar, setConfirmar] = useState<Propuesta | null>(() =>
    elegirLiga && solicitud.estado === "abierta" && !solicitud.propuesta_elegida && !solicitud.cobro && solicitud.pago_estado !== "pagado"
      ? solicitud.propuestas.find((p) => p.id === elegirLiga) || null
      : null
  )
  const [error, setError] = useState("")
  const [pendiente, iniciar] = useTransition()

  const abierta = solicitud.estado === "abierta"
  const lista = useMemo(() => {
    let l = [...solicitud.propuestas]
    if (soloEnvio) l = l.filter((p) => p.incluye_envio)
    if (orden === "precio") l.sort((a, b) => a.precio - b.precio)
    if (orden === "tiempo") l.sort((a, b) => a.dias - b.dias)
    return l
  }, [solicitud.propuestas, orden, soloEnvio])

  // Fase 14: una propuesta vieja en dólares no se compara con las de pesos
  const enPesos = (p: Propuesta) => !p.moneda || p.moneda === "MXN"
  // Fase 17: "Mejor precio" y "Más rápida" sólo entre las que hoy se pueden
  // elegir; una vencida o en dólares no debe ganarle a una vigente.
  const elegible = (p: Propuesta) => enPesos(p) && !p.vencida
  const elegibles = solicitud.propuestas.filter(elegible)
  const minPrecio = Math.min(...elegibles.map((p) => p.precio))
  const minDias = Math.min(...elegibles.map((p) => p.dias))

  const elegir = (p: Propuesta) =>
    iniciar(async () => {
      setError("")
      const r = await elegirPropuesta(token, p.id, compartir)
      if (!r.ok) {
        setError(r.mensaje)
        setConfirmar(null)
        return
      }
      setConfirmar(null)
      if (r.pago_url) {
        window.location.href = r.pago_url
        return
      }
      router.refresh()
    })

  if (!solicitud.propuestas.length) {
    return (
      <section className="mt-6 rounded-2xl border border-dashed border-[#D9D5C9] bg-[#FAF9F5] p-8 text-center">
        <p className="text-3xl">⏳</p>
        <h2 className="mt-2 text-lg font-extrabold text-[#142033]"><T>Aún no llegan propuestas</T></h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-[#6B675C]">
          <T>Los talleres ya recibieron tu solicitud. Te avisaremos por correo cada vez que llegue una propuesta; vuelve a esta misma liga para compararlas.</T>
        </p>
      </section>
    )
  }

  return (
    <section className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-extrabold text-[#142033]">
          {solicitud.propuestas.length} {solicitud.propuestas.length === 1 ? "propuesta" : "propuestas"}
        </h2>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {(["recomendado", "precio", "tiempo"] as Orden[]).map((o) => (
            <button
              key={o}
              type="button"
              onClick={() => setOrden(o)}
              className={`rounded-full px-3 py-1.5 font-semibold ${orden === o ? "bg-[#142033] text-white" : "bg-[#FFFFFF] text-[#40403A]"}`}
            >
              {o === "recomendado" ? "Recomendadas" : o === "precio" ? "Menor precio" : "Entrega más rápida"}
            </button>
          ))}
          <label className="ml-1 flex items-center gap-1.5 text-[#40403A]">
            <input type="checkbox" checked={soloEnvio} onChange={(e) => setSoloEnvio(e.target.checked)} className="accent-[#C2560A]" />
            <T>Con envío incluido</T>
          </label>
          {solicitud.propuestas.length >= 2 && (
            <span className="ml-1 inline-flex overflow-hidden rounded-full border border-[#D9D5C9]">
              {(["tabla", "tarjetas"] as const).map((v) => (
                <button key={v} type="button" onClick={() => setVista(v)}
                  className={`px-3 py-1.5 font-semibold ${vista === v ? "bg-[#C2560A] text-white" : "bg-white text-[#40403A]"}`}>
                  {v === "tabla" ? "Tabla" : "Tarjetas"}
                </button>
              ))}
            </span>
          )}
        </div>
      </div>

      {error && <p className="mt-3 rounded-xl bg-[#FDECEA] p-3 text-sm text-[#B3261E]">{error}</p>}

      {solicitud.cobro ? (
        <PagoSolicitud token={token} s={solicitud} />
      ) : solicitud.pago_estado === "pagado" ? (
        <div className="mt-4 rounded-2xl border border-[#1E7B3A]/30 bg-[#E6F4EA] p-5 text-[#1E7B3A]">
          <p className="font-extrabold"><T>✓ Pago recibido</T></p>
          <p className="mt-1 text-sm"><T>El taller ya está trabajando en tu pedido. Te avisaremos cuando salga el envío.</T></p>
        </div>
      ) : (
        solicitud.pago_url && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C2560A]/30 bg-[#FFF1E6] p-5">
            <div>
              <p className="font-extrabold text-[#142033]"><T>Falta tu pago</T></p>
              <p className="text-sm text-[#40403A]"><T>Paga con Mercado Pago para que el taller empiece a fabricar.</T></p>
            </div>
            <a href={solicitud.pago_url} className="rounded-xl bg-[#C2560A] px-5 py-2.5 font-semibold text-white hover:brightness-110">
              <T>Pagar ahora</T>
            </a>
          </div>
        )
      )}

      {solicitud.recomendada && !solicitud.propuesta_elegida && (() => {
        const r = solicitud.recomendada!
        const p = solicitud.propuestas.find((x) => x.id === r.id)
        if (!p) return null
        return (
          <div className="mt-4 rounded-2xl border border-[#1E7B3A]/30 bg-[#E6F4EA] p-4">
            <p className="text-sm font-extrabold text-[#0F5C2A]"><T>⭐ HETNA te recomienda:</T> {p.taller.nombre}</p>
            {r.razones.length > 0 && (
              <ul className="mt-1 list-disc pl-5 text-sm text-[#1E4D2B]">
                {r.razones.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-xs text-[#40403A]">
              <T>La que mejor equilibra precio, plazo y lo que el taller ha cumplido en HETNA (entregas a tiempo, calificación, verificación). La membresía no cuenta. Tú decides.</T>
            </p>
          </div>
        )
      })()}

      {solicitud.propuestas.length >= 2 && (
        <div className="mt-4 rounded-2xl border border-[#E7E4DC] bg-[#FFFFFF] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold text-[#142033]"><T>🤖 Resumen de las propuestas con IA</T></p>
            {!ia?.resumen && (
              <button type="button" onClick={pedirIa} disabled={ia?.cargando} className="rounded-xl bg-[#142033] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
                {ia?.cargando ? "Analizando…" : "Explícame las diferencias"}
              </button>
            )}
          </div>
          {ia?.resumen && <div className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#40403A]"><T>{ia.resumen}</T></div>}
          {ia && !ia.cargando && !ia.resumen && ia.motivo && <p className="mt-2 text-sm text-[#6B675C]">{ia.motivo}</p>}
          <p className="mt-2 text-xs text-[#8A867B]"><T>La IA sólo explica lo que escribieron los talleres; no elige por ti. La decisión es tuya.</T></p>
        </div>
      )}

      {vista === "tabla" && lista.length >= 1 && solicitud.propuestas.length >= 2 ? (
        <TablaPropuestas propuestas={lista} faltan={new Map([...notasDe].map(([id, n]) => [id, n.faltan]))}
          elegida={solicitud.propuesta_elegida} abierta={abierta} onElegir={setConfirmar}
          negociacion={(p) => <NegociacionPropuesta token={token} p={p} abierta={abierta} compacta />} />
      ) : (
      <div className="mt-4 grid gap-4">
        {lista.map((p) => {
          const elegida = solicitud.propuesta_elegida === p.id
          return (
            <article
              key={p.id}
              className={`rounded-2xl border bg-white p-5 sm:p-6 ${elegida ? "border-[#1E7B3A] ring-2 ring-[#1E7B3A]/20" : "border-[#E7E4DC]"}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-extrabold text-[#142033]">{p.taller.nombre}</h3>
                    {p.taller.verificado ? (
                      <span className="rounded-full bg-[#E6F4EA] px-2 py-0.5 text-xs font-bold text-[#1E7B3A]" title="HETNA revisó su identificación y su taller"><T>✓ Verificado</T></span>
                    ) : (
                      <span className="rounded-full bg-[#FFFFFF] px-2 py-0.5 text-xs font-bold text-[#6B675C]" title="Se registró en HETNA; todavía no revisamos su identificación ni su taller"><T>Registrado · sin verificar</T></span>
                    )}
                    {p.taller.certificaciones?.map((c) => (
                      <span key={c.nombre} className="rounded-full border border-[#CFE3D6] bg-white px-2 py-0.5 text-xs font-bold text-[#1E7B3A]">🎖 <T>{certificadoCorto(c.nombre)}</T></span>
                    ))}
                    {p.taller.capacidad_libre && (
                      <span className="rounded-full bg-[#FFF6E0] px-2 py-0.5 text-xs font-bold text-[#8A5A00]" title={p.taller.capacidad_libre.nota || "Tiene máquina libre esta semana"}>
                        <T>⚡ Máquina libre</T>{p.taller.capacidad_libre.descuento_pct ? ` · ofrece hasta ${p.taller.capacidad_libre.descuento_pct}%` : ""}
                      </span>
                    )}
                    {p.primera && <span className="rounded-full bg-[#EAF1FB] px-2 py-0.5 text-xs font-bold text-[#1D4E89]" title="Fue el primer taller en mandarte precio">🥇 Primero en cotizar</span>}
                    {p.cotizo_en_horas != null && p.cotizo_en_horas <= 4 && (
                      <span className="rounded-full bg-[#EAF1FB] px-2 py-0.5 text-xs font-bold text-[#1D4E89]" title="Tiempo desde que recibió tu solicitud hasta que te cotizó">⏱ Cotizó en {textoRespuesta(p.cotizo_en_horas)}</span>
                    )}
                    {p.taller.medido?.respuesta_horas != null && p.taller.medido.respuesta_horas <= 4 && (p.taller.medido.tasa_respuesta_pct ?? 100) >= 70 && (
                      <span className="rounded-full bg-[#FFF6E0] px-2 py-0.5 text-xs font-bold text-[#8A5A00]" title="Suele cotizar en menos de 4 horas y contesta casi todas las solicitudes">⚡ Responde rápido</span>
                    )}
                    {solicitud.recomendada?.id === p.id && <span className="rounded-full bg-[#E6F4EA] px-2 py-0.5 text-xs font-bold text-[#0F5C2A]">{solicitud.recomendada?.hetna_elige ? "✓ HETNA la eligió para ti" : "⭐ Recomendada por HETNA"}</span>}
                    {p.destacado && <span className="rounded-full bg-[#FFF1E6] px-2 py-0.5 text-xs font-bold text-[#C2560A]"><T>Destacado</T></span>}
                    {elegida && <span className="rounded-full bg-[#E6F4EA] px-2 py-0.5 text-xs font-bold text-[#1E7B3A]"><T>Elegida</T></span>}
                  </div>
                  <p className="text-sm text-[#6B675C]">
                    {p.taller.estado || "México"}
                    {p.taller.calificacion
                      ? ` · ★ ${Number(p.taller.calificacion).toFixed(1)}${p.taller.resenas ? ` (${p.taller.resenas} ${p.taller.resenas === 1 ? "reseña" : "reseñas"})` : ""}`
                      : " · Sin reseñas todavía"}
                  </p>
                  <HistorialMedido m={p.taller.medido} calificacion={p.taller.calificacion} resenas={p.taller.resenas} />
                </div>
                <div className="text-right">
                  <p className="text-2xl font-extrabold text-[#142033]">{pesos(p.precio)} <span className="text-sm font-semibold text-[#6B675C]">{p.moneda || "MXN"}</span></p>
                  <p className="text-sm text-[#6B675C]">{p.incluye_envio ? "Envío incluido" : "Envío aparte"}</p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2 text-sm">
                <span className="rounded-full bg-[#FFFFFF] px-3 py-1 text-[#40403A]"><T>Entrega en</T> {p.dias} {p.dias === 1 ? "día" : "días"}</span>
                {!enPesos(p) ? (
                  <span className="rounded-full bg-[#FDECEA] px-3 py-1 font-semibold text-[#B42318]"><T>En dólares: el taller tiene que pasarla a pesos</T></span>
                ) : p.vencida ? (
                  <span className="rounded-full bg-[#FDECEA] px-3 py-1 font-semibold text-[#B42318]"><T>Vencida: el taller tiene que confirmarla</T></span>
                ) : (
                  <span className="rounded-full bg-[#FFFFFF] px-3 py-1 text-[#40403A]"><T>Vigencia</T> {p.vigencia_dias} <T>días</T></span>
                )}
                {p.anticipo_pct ? (
                  <span className="rounded-full bg-[#FFFFFF] px-3 py-1 text-[#40403A]"><T>Anticipo</T> {p.anticipo_pct}%</span>
                ) : null}
                {elegible(p) && p.precio === minPrecio && elegibles.length > 1 && (
                  <span className="rounded-full bg-[#E6F4EA] px-3 py-1 font-semibold text-[#1E7B3A]"><T>Mejor precio</T></span>
                )}
                {elegible(p) && p.dias === minDias && elegibles.length > 1 && (
                  <span className="rounded-full bg-[#E8EEF7] px-3 py-1 font-semibold text-[#142033]"><T>Más rápida</T></span>
                )}
              </div>

              {p.condiciones && <p className="mt-3 whitespace-pre-line text-sm text-[#40403A]">{p.condiciones}</p>}

              {/* Fase 20: ficha del taller (máquinas y fotos de sus trabajos) */}
              <FichaTaller t={p.taller} />

              {/* Fase 12: la cotización que el taller armó en HETNA */}
              {p.cotizacion && <CotizacionTaller c={p.cotizacion} moneda={p.moneda || "MXN"} />}
              {/* Fase 13: PDF de la cotización hecho por HETNA, para el área de compras del cliente */}
              <a
                href={`/api/cotizacion/${token}/${p.id}`}
                download
                data-testid="pdf-cotizacion"
                className="mt-2 inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-[#B34D07] hover:underline"
              >
                <T>Descargar cotización en PDF</T>
              </a>

              {/* Fase B3: precio por partes */}
              {p.desglose && (
                <div className="mt-3 rounded-xl bg-[#F8F7F2] px-3 py-2 text-sm" data-testid="desglose-propuesta">
                  <p className="font-semibold text-[#142033]"><T>Precio por partes</T> <span className="text-xs font-normal text-[#6B675C]">{p.moneda || "MXN"}</span></p>
                  <dl className="mt-1 grid gap-x-6 gap-y-0.5 sm:grid-cols-2">
                    {PARTES_DESGLOSE.filter(([k]) => p.desglose?.[k]).map(([k, nombre]) => (
                      <div key={k} className="flex justify-between gap-3">
                        <dt className="text-[#40403A]"><T>{nombre}</T></dt>
                        <dd className="font-semibold text-[#142033]">{pesos(p.desglose![k] as number)}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}

              {/* Propuesta formal (Fase 2) */}
              {(p.materiales || p.operaciones || p.fecha_entrega || p.condiciones_pago || p.garantia || p.observaciones) && (
                <dl className="mt-3 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
                  {(
                    [
                      ["Materiales", p.materiales],
                      ["Procesos", p.operaciones],
                      ["Entrega estimada", p.fecha_entrega ? new Date(`${p.fecha_entrega}T12:00:00`).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" }) : ""],
                      ["Forma de pago", p.condiciones_pago],
                      ["Garantía", p.garantia],
                      ["Observaciones técnicas", p.observaciones],
                    ] as [string, string | null | undefined][]
                  )
                    .filter(([, v]) => v)
                    .map(([k, v]) => (
                      <div key={k}>
                        <dt className="font-semibold text-[#142033]">{k}</dt>
                        <dd className="whitespace-pre-line text-[#40403A]">{v}</dd>
                      </div>
                    ))}
                </dl>
              )}
              {p.adjuntos && p.adjuntos.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-xs font-semibold text-[#6B675C]"><T>Fotos del taller</T></span>
                  {p.adjuntos.map((a) =>
                    a.url ? (
                      <a key={a.nombre} href={a.url} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-[#E7E4DC] px-2.5 py-1 font-semibold text-[#C2560A] hover:border-[#C2560A]">
                        📎 {a.nombre}
                      </a>
                    ) : (
                      <span key={a.nombre} className="rounded-lg border border-[#E7E4DC] px-2.5 py-1 text-[#6B675C]">📎 {a.nombre}</span>
                    )
                  )}
                </div>
              )}
              {(notasDe.get(p.id)?.notas.length || notasDe.get(p.id)?.faltan.length) ? (
                <div className="mt-3 rounded-xl bg-[#FFFFFF] px-3 py-2 text-[13px] text-[#40403A]">
                  {notasDe.get(p.id)!.notas.map((n) => (
                    <p key={n}>• {n}</p>
                  ))}
                  {notasDe.get(p.id)!.faltan.length > 0 && (
                    <p className="mt-1 text-[#8A5A00]"><T>Antes de elegir, pregúntale:</T> {notasDe.get(p.id)!.faltan.join(" · ")}.</p>
                  )}
                </div>
              ) : null}

              <NegociacionPropuesta token={token} p={p} abierta={abierta} />

              <div className="mt-4 flex flex-wrap items-center gap-3">
                {abierta && !p.vencida && enPesos(p) && (
                  <button
                    type="button"
                    onClick={() => setConfirmar(p)}
                    className="rounded-xl bg-[#C2560A] px-5 py-2.5 font-semibold text-white hover:brightness-110"
                  >
                    <T>Elegir esta propuesta</T>
                  </button>
                )}
                <a href={`/mx/talleres/${p.taller.handle}`} target="_blank" rel="noopener" className="text-sm font-semibold text-[#142033] underline">
                  <T>Ver perfil del taller</T>
                </a>
              </div>
            </article>
          )
        })}
      </div>
      )}

      {confirmar && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-2xl bg-white p-6">
            <h3 className="text-lg font-extrabold text-[#142033]"><T>¿Elegir a</T> {confirmar.taller.nombre}?</h3>
            <p className="mt-2 text-sm text-[#40403A]">
              {pesos(confirmar.precio)} <T>MXN · entrega en</T> {confirmar.dias} <T>días.</T>
              {confirmar.anticipo_pct ? ` El taller pide ${confirmar.anticipo_pct}% de anticipo para empezar.` : ""} <T>Al confirmar te llevamos a pagar y
              las demás propuestas se cierran (a los otros talleres les avisamos sin dar tus datos).</T>
            </p>
            {solicitud.propuestas.length === 1 && (
              <p className="mt-2 rounded-xl bg-[#F7F6F2] p-3 text-sm text-[#40403A]" data-testid="aviso-mas-propuestas">
                <T>Es la primera propuesta y pueden llegar más. Si prefieres esperar a compararlas, cancela: te avisamos por correo cuando llegue otra.</T>
              </p>
            )}
            {contactoPorAutorizacion && (
              <label className="mt-3 flex items-start gap-2 rounded-xl bg-[#FFFFFF] p-3 text-sm text-[#40403A]">
                <input type="checkbox" checked={compartir} onChange={(e) => setCompartir(e.target.checked)} className="mt-1 accent-[#C2560A]" />
                <span><T>Compartir mi nombre, correo, teléfono y WhatsApp con</T> <b>{confirmar.taller.nombre}</b> <T>para coordinar directamente.</T></span>
              </label>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmar(null)} className="rounded-xl px-4 py-2 font-semibold text-[#40403A]">
                <T>Cancelar</T>
              </button>
              <button
                type="button"
                disabled={pendiente}
                onClick={() => elegir(confirmar)}
                className="rounded-xl bg-[#C2560A] px-4 py-2 font-semibold text-white disabled:opacity-60"
              >
                {pendiente ? "Guardando…" : "Sí, elegir"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

/** Reputación del taller (auditoría 19 nov 2026, punto 4.3): lo que hizo en
 *  HETNA, en cifras fáciles de comparar entre propuestas. */
function HistorialMedido({ m, calificacion, resenas }: { m?: Propuesta["taller"]["medido"]; calificacion?: number | null; resenas?: number }) {
  const celdas: [string, string, string?][] = [
    ["Trabajos terminados", m?.terminados ? String(m.terminados) : "0", m?.terminados ? undefined : "Todavía ninguno en HETNA"],
    ["Entregas a tiempo", m?.puntualidad_pct != null ? `${m.puntualidad_pct}%` : "—"],
    ["Calificación", calificacion ? `★ ${Number(calificacion).toFixed(1)}` : "—", resenas ? `${resenas} ${resenas === 1 ? "reseña" : "reseñas"}` : "Sin reseñas"],
    ["Responde en", m?.respuesta_horas != null ? textoRespuesta(m.respuesta_horas) : "—", m?.tasa_respuesta_pct != null ? `Contesta ${m.tasa_respuesta_pct}% de las solicitudes` : undefined],
  ]
  return (
    <div className="mt-2">
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {celdas.map(([t, v, nota]) => (
          <div key={t} className="rounded-lg bg-[#FFFFFF] px-2.5 py-1.5">
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-[#8A867B]">{t}</dt>
            <dd className="m-0 text-[15px] font-extrabold text-[#142033]">{v}</dd>
            {nota && <dd className="m-0 text-[11px] text-[#6B675C]"><T>{nota}</T></dd>}
          </div>
        ))}
      </dl>
      <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs text-[#40403A]">
        {m?.suficiente && m.puntaje != null ? (
          <span
            className={`rounded-full px-2 py-0.5 font-bold ${m.puntaje >= 80 ? "bg-[#E6F4EA] text-[#1E7B3A]" : m.puntaje >= 60 ? "bg-[#FFF6E0] text-[#8A5A00]" : "bg-[#FDECEC] text-[#B42318]"}`}
            title="Puntaje HETNA: trabajos terminados 30%, calidad calificada 30%, entregas a tiempo 25%, tiempo de respuesta 10%, reclamos 5%. Pagar plan o verificación no lo cambia."
          >
            <T>Cumplimiento</T> {m.puntaje}/100
          </span>
        ) : (
          <span className="text-[#6B675C]"><T>El puntaje de cumplimiento aparece a partir de 3 trabajos terminados.</T></span>
        )}
        {m && m.reclamos > 0 && <span>{m.reclamos_resueltos} <T>de</T> {m.reclamos} <T>reclamos resueltos</T></span>}
      </p>
    </div>
  )
}

// Fase 12: la cotización del taller, con el mismo formato en todas las propuestas
function CotizacionTaller({ c, moneda }: { c: NonNullable<Propuesta["cotizacion"]>; moneda: string }) {
  const num = (n: number) => n.toLocaleString("es-MX", { maximumFractionDigits: 3 })
  return (
    <div className="mt-3 overflow-x-auto rounded-xl border border-[#E7E4DC] bg-[#FFFFFF] text-sm" data-testid="cotizacion-propuesta">
      <table className="w-full min-w-[420px] border-collapse">
        <caption className="px-3 pt-2 text-left font-semibold text-[#142033]">
          <T>Cotización</T> <span className="text-xs font-normal text-[#6B675C]">{moneda}</span>
        </caption>
        <thead>
          <tr className="text-left text-xs text-[#6B675C]">
            <th className="px-3 py-1.5 font-semibold"><T>Concepto</T></th>
            <th className="px-3 py-1.5 text-right font-semibold"><T>Cantidad</T></th>
            <th className="px-3 py-1.5 text-right font-semibold"><T>Precio unitario</T></th>
            <th className="px-3 py-1.5 text-right font-semibold"><T>Importe</T></th>
          </tr>
        </thead>
        <tbody>
          {c.conceptos.map((x, i) => (
            <tr key={i} className="border-t border-[#F0EEE8]">
              <td className="px-3 py-1.5 text-[#40403A]">{x.descripcion}</td>
              <td className="px-3 py-1.5 text-right text-[#40403A]">{num(x.cantidad)}</td>
              <td className="px-3 py-1.5 text-right text-[#40403A]">{pesos(x.precio_unitario)}</td>
              <td className="px-3 py-1.5 text-right font-semibold text-[#142033]">{pesos(Math.round(x.cantidad * x.precio_unitario * 100) / 100)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot className="text-[#40403A]">
          <tr className="border-t border-[#E7E4DC]">
            <td colSpan={3} className="px-3 py-1 text-right"><T>Subtotal</T></td>
            <td className="px-3 py-1 text-right">{pesos(c.subtotal)}</td>
          </tr>
          <tr>
            <td colSpan={3} className="px-3 py-1 text-right"><T>Envío</T></td>
            <td className="px-3 py-1 text-right">{c.envio > 0 ? pesos(c.envio) : <T>Sin costo aparte</T>}</td>
          </tr>
          <tr>
            <td colSpan={3} className="px-3 py-1 text-right"><T>IVA</T></td>
            <td className="px-3 py-1 text-right">{c.mas_iva ? pesos(c.iva) : <T>Incluido en los precios</T>}</td>
          </tr>
          <tr className="border-t border-[#E7E4DC] font-semibold text-[#142033]">
            <td colSpan={3} className="px-3 py-1.5 text-right"><T>Total</T></td>
            <td className="px-3 py-1.5 text-right">{pesos(c.total)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  )
}

// Fase 20: junto a cada propuesta, con qué máquinas trabaja el taller y fotos
// de su galería, para decidir sin salir de la página. El perfil completo sigue
// en "Ver perfil del taller".
function FichaTaller({ t }: { t: Propuesta["taller"] }) {
  const fotos = t.galeria || []
  if (!t.capacidad && !fotos.length) return null
  return (
    <div className="mt-3 rounded-xl border border-[#E7E4DC] bg-[#FFFFFF] px-3 py-2 text-sm" data-testid="ficha-taller">
      {t.capacidad && (
        <p className="text-[#40403A]">
          <span className="font-semibold text-[#142033]"><T>Máquinas:</T></span> <T>{t.capacidad.resumen}</T>
          {t.capacidad.area_mayor && (
            <span className="text-[#6B675C]"> · <T>área mayor</T> {t.capacidad.area_mayor}</span>
          )}
        </p>
      )}
      {fotos.length > 0 && (
        <div className="mt-2 grid grid-cols-4 gap-2">
          {fotos.map((u, i) => (
            <a key={u} href={`/mx/talleres/${t.handle}`} target="_blank" rel="noopener" className="block aspect-square overflow-hidden rounded-lg bg-[#F8F7F2]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={u} alt={`${t.nombre}: trabajo ${i + 1}`} loading="lazy" className="h-full w-full object-cover" />
            </a>
          ))}
        </div>
      )}
    </div>
  )
}
