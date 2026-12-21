"use client"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"

import { responderPlano, type PlanoPedido } from "@/lib/cotizar/solicitud-taller"

// Plano del taller que el cliente aprueba antes de fabricar: ve el dibujo con medidas,
// lo aprueba con un clic o pide cambios. Las versiones anteriores quedan a la vista.

const cuando = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : ""

const ETIQUETA: Record<PlanoPedido["estado"], { texto: string; clase: string }> = {
  pendiente: { texto: "Espera tu respuesta", clase: "bg-[#FFF6E0] text-[#8A5A00]" },
  aprobado: { texto: "Aprobado por ti", clase: "bg-[#E6F4EA] text-[#1E7B3A]" },
  cambios: { texto: "Pediste cambios", clase: "bg-[#FDECEA] text-[#B3261E]" },
  reemplazado: { texto: "Reemplazado", clase: "bg-[#F3F1EA] text-[#6B675C]" },
}

function Archivo({ p, grande }: { p: PlanoPedido; grande?: boolean }) {
  if (!p.url) return <p className="text-xs text-[#6B675C]"><T>{p.nombre}</T></p>
  if (p.es_pdf || !grande) {
    return (
      <a href={p.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm font-semibold text-[#C2560A] underline">
        <T>{grande ? "Abrir el plano (PDF)" : "Ver archivo"}</T>
      </a>
    )
  }
  return (
    <a href={p.url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-lg border border-[#E7E4DC] bg-white">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={p.url} alt={p.nombre} className="max-h-[420px] w-full object-contain" loading="lazy" />
    </a>
  )
}

export default function PlanoAprobacion({ token, planos }: { token: string; planos: PlanoPedido[] }) {
  const router = useRouter()
  const t = useT()
  const [pendiente, iniciar] = useTransition()
  const [pidiendo, setPidiendo] = useState(false)
  const [comentario, setComentario] = useState("")
  const [error, setError] = useState("")
  const actual = planos.find((p) => p.vigente)
  if (!actual) return null
  const anteriores = planos.filter((p) => !p.vigente)

  const responder = (accion: "aprobar" | "cambios") =>
    iniciar(async () => {
      setError("")
      if (accion === "cambios" && comentario.trim().length < 5) return setError("Escribe qué hay que cambiar en el plano.")
      const r = await responderPlano(token, actual.id, accion, comentario.trim())
      if (!r.ok) return setError(r.mensaje)
      setPidiendo(false)
      setComentario("")
      router.refresh()
    })

  const e = ETIQUETA[actual.estado]
  return (
    <div className="mt-5 border-t border-[#E7E4DC] pt-4" data-testid="plano-aprobacion">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm font-bold text-[#142033]"><T>Plano con medidas</T> · <T>versión</T> {actual.version}</p>
        <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${e.clase}`}><T>{e.texto}</T></span>
        <span className="text-xs text-[#6B675C]">{cuando(actual.subido_en)}</span>
      </div>
      {actual.nota && <p className="mt-1 text-sm text-[#40403A]"><T>{actual.nota}</T></p>}
      <div className="mt-2"><Archivo p={actual} grande /></div>

      {actual.estado === "pendiente" && (
        <div className="mt-3 rounded-xl border border-[#F0D9A8] bg-[#FFFAEE] p-3">
          <p className="text-sm text-[#40403A]">
            <T>Revisa las medidas, el material y los detalles. Al aprobar, el taller fabrica tu pieza con este plano.</T>
          </p>
          {!pidiendo ? (
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" onClick={() => responder("aprobar")} disabled={pendiente}
                className="rounded-xl bg-[#1E7B3A] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
                <T>{pendiente ? "Enviando…" : "Apruebo este plano"}</T>
              </button>
              <button type="button" onClick={() => setPidiendo(true)} disabled={pendiente}
                className="rounded-xl border border-[#E7E4DC] bg-white px-5 py-2.5 text-sm font-semibold text-[#142033]">
                <T>Pedir cambios</T>
              </button>
            </div>
          ) : (
            <div className="mt-2 grid gap-2">
              <textarea value={comentario} onChange={(ev) => setComentario(ev.target.value)} maxLength={1000} rows={3}
                placeholder={t("Ej. el largo debe ser 120 cm, no 102; falta el barreno de la esquina")}
                aria-label={t("Qué hay que cambiar en el plano")}
                className="w-full rounded-lg border border-[#E7E4DC] bg-white p-2 text-sm" />
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => responder("cambios")} disabled={pendiente}
                  className="rounded-xl bg-[#142033] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
                  <T>{pendiente ? "Enviando…" : "Enviar cambios al taller"}</T>
                </button>
                <button type="button" onClick={() => setPidiendo(false)} className="rounded-xl border border-[#E7E4DC] px-5 py-2.5 text-sm">
                  <T>Cancelar</T>
                </button>
              </div>
            </div>
          )}
          {error && <p className="mt-2 text-sm text-[#B3261E]"><T>{error}</T></p>}
        </div>
      )}
      {actual.estado === "aprobado" && (
        <p className="mt-2 text-sm text-[#1E7B3A]"><T>Aprobaste este plano el</T> {cuando(actual.respondido_en)} · <T>El taller fabrica con estas medidas.</T></p>
      )}
      {actual.estado === "cambios" && (
        <p className="mt-2 text-sm text-[#40403A]"><T>Pediste:</T> “<T>{actual.comentario || ""}</T>”. <T>El taller sube la versión corregida y te avisamos.</T></p>
      )}

      {anteriores.length > 0 && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer text-[#6B675C]"><T>Versiones anteriores</T> ({anteriores.length})</summary>
          <ul className="mt-2 grid gap-1.5">
            {anteriores.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-2 text-xs text-[#40403A]">
                <span className="font-semibold"><T>Versión</T> {p.version}</span>
                <span className={`rounded-full px-2 py-0.5 font-bold ${ETIQUETA[p.estado].clase}`}><T>{ETIQUETA[p.estado].texto}</T></span>
                <span>{cuando(p.subido_en)}</span>
                <Archivo p={p} />
                {p.comentario && <span>“<T>{p.comentario}</T>”</span>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}
