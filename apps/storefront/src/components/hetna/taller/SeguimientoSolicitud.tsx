"use client"

import { T } from "@/components/hetna/i18n/Idioma"
import HitosProduccion from "./HitosProduccion"
import PlanoAprobacion from "./PlanoAprobacion"
import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"

import { confirmarRecibido, reportarProblema, type TipoProblema, type VistaSolicitud } from "@/lib/cotizar/solicitud-taller"
import { DIAS_CIERRE_AUTOMATICO, DIAS_HABILES_DECISION_DISPUTA, DIAS_RETRASO_CANCELACION } from "@/lib/hetna/promesas"

// Línea de tiempo de la solicitud en la liga privada del cliente: en qué va,
// qué ya pasó y qué sigue, más lo que escribieron HETNA y el taller.
const QUIEN: Record<string, string> = { hetna: "HETNA", taller: "Taller", cliente: "Tú", sistema: "HETNA" }
const TIPOS: { v: TipoProblema; t: string; ayuda: string }[] = [
  { v: "defecto", t: "La pieza llegó mal o distinta a lo acordado", ayuda: "Describe qué está mal. Ten a la mano fotos: te las pediremos." },
  { v: "retraso", t: "No ha llegado y ya pasó la fecha", ayuda: `Si pasan ${DIAS_RETRASO_CANCELACION} días de la fecha prometida sin entrega, puedes cancelar con reembolso.` },
  { v: "cancelar", t: "Quiero cancelar", ayuda: "Si el taller todavía no reporta avance de fabricación, recuperas el 100 % de lo que pagaste." },
  { v: "otro", t: "Otro problema", ayuda: "Cuéntanos qué pasa." },
]
const fecha = (s: string | null) =>
  s ? new Date(s).toLocaleDateString("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : ""
// Bajo cada paso de la línea sólo cabe el día; la hora va al pasar el dedo o el ratón
const dia = (s: string) => new Date(s).toLocaleDateString("es-MX", { day: "numeric", month: "short" })

const pesos = (n: number) => `$${n.toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export default function SeguimientoSolicitud({ token, s }: { token: string; s: VistaSolicitud }) {
  const router = useRouter()
  const [pendiente, iniciar] = useTransition()
  const [error, setError] = useState("")
  const [reportando, setReportando] = useState(false)
  const [tipo, setTipo] = useState<TipoProblema | "">("")
  const [detalle, setDetalle] = useState("")
  const [errorProblema, setErrorProblema] = useState("")
  const [queSigue, setQueSigue] = useState("")
  const linea = s.linea || []
  if (!linea.length) return null

  const confirmar = () =>
    iniciar(async () => {
      setError("")
      const r = await confirmarRecibido(token)
      if (!r.ok) setError(r.mensaje)
      else router.refresh()
    })

  const enviarProblema = () =>
    iniciar(async () => {
      setErrorProblema("")
      if (!tipo) return setErrorProblema("Elige qué pasó.")
      if (detalle.trim().length < 10) return setErrorProblema("Cuéntanos qué pasó (al menos una frase).")
      const r = await reportarProblema(token, tipo, detalle.trim())
      if (!r.ok) return setErrorProblema(r.mensaje)
      setQueSigue(r.body?.que_sigue || "")
      setReportando(false)
      router.refresh()
    })
  const ayuda = TIPOS.find((t) => t.v === tipo)?.ayuda

  return (
    <section className="mt-6 rounded-2xl border border-[#E7E4DC] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-extrabold text-[#142033]"><T>Seguimiento</T></h2>
        <span
          className={`rounded-full px-3 py-1 text-sm font-bold ${
            s.etapa === "cancelada" ? "bg-[#FDECEA] text-[#B3261E]" : "bg-[#FFF1E6] text-[#C2560A]"
          }`}
        >
          <T>{s.etapa_nombre}</T>
        </span>
      </div>
      {(s.etapa_explica || linea.find((p) => p.estado === "actual")?.explica) && (
        <p className="mt-1 text-sm text-[#6B675C]"><T>{s.etapa_explica || linea.find((p) => p.estado === "actual")?.explica || ""}</T></p>
      )}

      {/* Línea horizontal: los pasos de izquierda a derecha; la explicación del
          paso actual ya va arriba, junto al título */}
      <ol className="mt-5 grid" style={{ gridTemplateColumns: `repeat(${linea.length}, minmax(0, 1fr))` }}>
        {linea.map((p, i) => {
          const hecha = p.estado === "hecha"
          const actual = p.estado === "actual"
          return (
            <li key={p.etapa} className="relative flex flex-col items-center px-0.5 text-center" aria-current={actual ? "step" : undefined}>
              {i < linea.length - 1 && (
                <span
                  className={`absolute left-1/2 top-[13px] h-0.5 w-full ${hecha ? "bg-[#1E7B3A]" : "bg-[#E7E4DC]"}`}
                  aria-hidden
                />
              )}
              <span
                className={`relative z-[1] grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ${
                  hecha
                    ? "bg-[#1E7B3A] text-white"
                    : actual
                      ? "bg-[#C2560A] text-white ring-4 ring-[#FDEEE1]"
                      : "border-2 border-[#E7E4DC] bg-white text-[#9B978C]"
                }`}
              >
                <T>{hecha ? "✓" : p.estado === "omitida" ? "–" : i + 1}</T>
              </span>
              <span
                className={`mt-2 block text-[11px] font-bold leading-tight sm:text-sm ${
                  actual ? "text-[#C2560A]" : p.estado === "pendiente" || p.estado === "omitida" ? "text-[#9B978C]" : "text-[#142033]"
                }`}
              >
                <T>{p.nombre}</T>
              </span>
              {p.fecha && (
                <span className="mt-0.5 block text-[10px] leading-tight text-[#6B675C] sm:text-xs" title={fecha(p.fecha)}>
                  {dia(p.fecha)}
                </span>
              )}
            </li>
          )
        })}
      </ol>

      {s.envio && (
        <p className="mt-4 rounded-xl bg-[#FFFFFF] px-4 py-3 text-sm text-[#2B2A26]">
          <T>Envío:</T> <strong><T>{s.envio.paqueteria || "—"}</T></strong>
          {s.envio.guia && (
            <>
              <T>{" "}</T><T>· Guía</T> <strong className="select-all"><T>{s.envio.guia}</T></strong>
            </>
          )}
        </p>
      )}

      {s.puede_confirmar && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border-2 border-[#1E7B3A] bg-[#EEF6EE] p-4">
          <p className="min-w-0 flex-1 text-sm text-[#1F5A2B]">
            <T>¿Ya tienes tu pedido? Confírmalo para cerrar el proyecto. Si llegó con algún problema, repórtalo abajo antes de confirmar. Si no
            confirmas ni reportas nada, el proyecto se cierra solo a los</T> {DIAS_CIERRE_AUTOMATICO} <T>días de la entrega</T>
            <T>{s.cobro_directo ? "." : " y HETNA le libera el pago al taller."}</T>
          </p>
          {/* Fase B3: saldo contra entrega; el resto se paga arriba (PagoSolicitud) */}
          {s.cobro?.siguiente?.tipo === "resto" && (
            <p className="w-full rounded-lg bg-[#FFF1E6] px-3 py-2 text-sm font-semibold text-[#8A3B05]" data-testid="saldo-pendiente">
              <T>Te falta pagar el resto:</T> {pesos(s.cobro.siguiente.monto)} <T>MXN. Págalo abajo, en «Falta pagar el resto», cuando recibas tu pedido.</T>
            </p>
          )}
          <button
            type="button"
            onClick={confirmar}
            disabled={pendiente}
            className="rounded-xl bg-[#1E7B3A] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            <T>{pendiente ? "Confirmando…" : "Ya lo recibí"}</T>
          </button>
          {error && <p className="w-full text-sm text-[#B3261E]"><T>{error}</T></p>}
        </div>
      )}

      {s.disputa && (
        <div className="mt-4 rounded-xl border-2 border-[#C2560A] bg-[#FFF6EE] p-4 text-sm text-[#5A2E0A]">
          <p className="font-bold"><T>Reportaste un problema:</T> <T>{s.disputa.nombre}</T></p>
          <p className="mt-1">
            <T>{queSigue ||
              `${s.cobro_directo ? "" : "HETNA retiene el pago al taller mientras se resuelve. "}HETNA pide evidencia a los dos y busca resolver en ${DIAS_HABILES_DECISION_DISPUTA} días hábiles: dar por bueno el trabajo, reembolso parcial o reembolso total.`}</T><T>{" "}</T>
            <T>Te escribimos por correo; puedes responder con fotos o lo que quieras agregar.</T>
          </p>
        </div>
      )}

      {s.puede_reportar && !reportando && (
        <button type="button" onClick={() => setReportando(true)} className="mt-4 text-sm font-semibold text-[#B3261E] underline">
          <T>Reportar un problema o cancelar</T>
        </button>
      )}
      {s.puede_reportar && reportando && (
        <div className="mt-4 grid gap-3 rounded-xl border border-[#E7E4DC] bg-[#FAF9F5] p-4">
          <p className="text-sm font-bold text-[#142033]"><T>¿Qué pasó?</T></p>
          <div className="grid gap-2">
            {TIPOS.map((t) => (
              <label key={t.v} className="flex items-center gap-2 text-sm text-[#2B2A26]">
                <input type="radio" name="tipo-problema" checked={tipo === t.v} onChange={() => setTipo(t.v)} /> <T>{t.t}</T>
              </label>
            ))}
          </div>
          {ayuda && <p className="text-xs text-[#6B675C]"><T>{ayuda}</T></p>}
          <textarea
            value={detalle}
            onChange={(e) => setDetalle(e.target.value)}
            rows={4}
            maxLength={2000}
            placeholder="Cuéntanos qué pasó"
            className="w-full rounded-xl border border-[#E7E4DC] bg-white p-3 text-sm"
          />
          <p className="text-xs text-[#6B675C]">
            <T>{s.cobro_directo
              ? "Mientras lo revisamos el proyecto no se cierra solo. Como le pagaste directo al taller, si procede un reembolso lo hace él y HETNA se lo exige."
              : "Mientras lo revisamos, HETNA no le libera el pago al taller y el proyecto no se cierra solo."}</T><T>{" "}</T>
            <T>Buscamos resolver en</T> {DIAS_HABILES_DECISION_DISPUTA} <T>días hábiles. Esto no limita tu derecho de acudir a la PROFECO.</T>
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={enviarProblema} disabled={pendiente}
              className="rounded-xl bg-[#B3261E] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
              <T>{pendiente ? "Enviando…" : "Enviar a HETNA"}</T>
            </button>
            <button type="button" onClick={() => setReportando(false)} className="rounded-xl border border-[#E7E4DC] px-5 py-2.5 text-sm">
              <T>Cancelar</T>
            </button>
          </div>
          {errorProblema && <p className="text-sm text-[#B3261E]"><T>{errorProblema}</T></p>}
        </div>
      )}

      <PlanoAprobacion token={token} planos={s.planos || []} />
      <HitosProduccion hitos={s.hitos || []} />

      {(s.historial || []).length > 0 && (
        <div className="mt-5 border-t border-[#E7E4DC] pt-4">
          <p className="text-sm font-bold text-[#142033]"><T>Mensajes y avances</T></p>
          <ul className="mt-2 grid gap-2">
            {[...(s.historial || [])].reverse().map((h, i) => (
              <li key={i} className="text-sm text-[#40403A]">
                <span className="font-semibold text-[#142033]">{QUIEN[h.quien] || h.quien}</span><T>{" "}</T>
                <span className="text-xs text-[#6B675C]">{fecha(h.fecha)}</span>
                <span className="block"><T>{h.nota}</T></span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
