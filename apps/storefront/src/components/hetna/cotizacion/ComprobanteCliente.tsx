"use client"

// En la liga del cliente (hetnacnc.com/c/<token>), con anticipo pendiente:
// «¿Pagaste por transferencia o depósito? Sube tu comprobante». Le avisa al
// taller al instante y él lo confirma (packages/api/src/lib/cotizacion-comprobante.ts).
// HETNA no ve el banco del taller: hasta que él confirma, el pago sale «en revisión».
import { useState } from "react"

import { T } from "@/components/hetna/i18n/Idioma"

type Comprobante = { monto: number; estado: "en_revision" | "confirmado" | "no_recibido"; fecha: string }

const ESTADOS: Record<Comprobante["estado"], [string, string]> = {
  en_revision: ["⏳ El taller lo está revisando", "bg-[#FFF7EF] text-[#B34D07]"],
  confirmado: ["✅ El taller confirmó tu pago", "bg-[#EAF7EF] text-[#17603A]"],
  no_recibido: ["El taller no encontró este depósito: escríbele", "bg-[#FBF0EE] text-[#9B3225]"],
}
const MAX_MB = 10
const campo = "w-full rounded-[10px] border border-[#E7E4DC] bg-white px-3 py-2.5 text-[15px] text-[#1B1B18] focus:border-[#C2560A] focus:outline-none"

export function ComprobanteCliente({
  token,
  resta,
  comprobantes,
  dinero,
  datos,
  alSubir,
}: {
  token: string
  resta: number
  comprobantes: Comprobante[]
  dinero: (n: number) => string
  /** A dónde depositar, si no se ve ya arriba */
  datos?: React.ReactNode
  alSubir: () => void
}) {
  const [abierto, setAbierto] = useState(false)
  const [archivo, setArchivo] = useState<File | null>(null)
  const [monto, setMonto] = useState(String(resta || ""))
  const [nombre, setNombre] = useState("")
  const [nota, setNota] = useState("")
  const [trampa, setTrampa] = useState("")
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState("")
  const [listo, setListo] = useState(false)

  const enviar = async () => {
    setError("")
    if (!archivo) return setError("Elige la foto o el PDF de tu comprobante.")
    if (archivo.size > MAX_MB * 1024 * 1024) return setError(`El comprobante puede pesar hasta ${MAX_MB} MB.`)
    setEnviando(true)
    try {
      const fd = new FormData()
      fd.append("archivo", archivo)
      fd.append("monto", monto)
      fd.append("nombre", nombre)
      fd.append("nota", nota)
      fd.append("sitio_web", trampa)
      const r = await fetch(`/api/cotizacion-liga/${token}/comprobante`, { method: "POST", body: fd })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error((d as { error?: string }).error || "No se pudo subir. Intenta de nuevo.")
      setListo(true)
      setAbierto(false)
      alSubir()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="mt-4 border-t border-[#E7E4DC] pt-3">
      {comprobantes.length > 0 && (
        <ul className="m-0 mb-3 flex list-none flex-col gap-1.5 p-0">
          {comprobantes.map((x, i) => (
            <li key={i} className={`rounded-[10px] px-3 py-2 text-[13.5px] font-semibold ${ESTADOS[x.estado][1]}`}>
              <T>Comprobante de</T> {dinero(x.monto)} · <T>{ESTADOS[x.estado][0]}</T>
            </li>
          ))}
        </ul>
      )}
      {listo && (
        <p className="m-0 mb-2 rounded-[10px] bg-[#EAF7EF] px-3 py-2 text-[13.5px] text-[#17603A]">
          <T>Listo: le avisamos al taller. En cuanto confirme tu depósito, aquí verás tu anticipo pagado.</T>
        </p>
      )}
      {!abierto ? (
        <button type="button" onClick={() => setAbierto(true)} className="text-[14px] font-semibold text-[#B34D07] underline">
          <T>¿Pagaste por transferencia o depósito? Sube tu comprobante</T>
        </button>
      ) : (
        <div className="flex flex-col gap-2.5">
          {datos}
          <p className="m-0 text-[13.5px] text-[#40403A]">
            <T>Sube la foto o el PDF de tu transferencia o depósito. El taller revisa su cuenta y lo confirma; mientras, tu pago queda en revisión.</T>
          </p>
          <label className="text-[13px] font-semibold text-[#1B1B18]">
            <T>Comprobante (foto o PDF)</T>
            <input
              type="file"
              accept="image/*,application/pdf"
              className="mt-1 block w-full text-[14px]"
              onChange={(e) => setArchivo(e.target.files?.[0] || null)}
            />
          </label>
          <label className="text-[13px] font-semibold text-[#1B1B18]">
            <T>¿Cuánto depositaste?</T>
            <input className={`${campo} mt-1`} inputMode="decimal" value={monto} onChange={(e) => setMonto(e.target.value)} />
          </label>
          <label className="text-[13px] font-semibold text-[#1B1B18]">
            <T>Tu nombre</T>
            <input className={`${campo} mt-1`} value={nombre} maxLength={120} onChange={(e) => setNombre(e.target.value)} />
          </label>
          <label className="text-[13px] font-semibold text-[#1B1B18]">
            <T>Nota para el taller (opcional)</T>
            <input className={`${campo} mt-1`} value={nota} maxLength={300} onChange={(e) => setNota(e.target.value)} placeholder="Ej. Transferí desde BBVA a las 3 pm" />
          </label>
          {/* Trampa para robots: oculta y vacía */}
          <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={trampa} onChange={(e) => setTrampa(e.target.value)} />
          {error && <p className="m-0 text-[13.5px] text-[#B42318]"><T>{error}</T></p>}
          <div className="flex gap-2">
            <button
              type="button"
              disabled={enviando}
              onClick={enviar}
              className="inline-flex items-center justify-center rounded-[10px] bg-[#C2560A] px-5 py-3 text-[15px] font-semibold text-white hover:bg-[#A84A08] disabled:opacity-60"
            >
              {enviando ? <T>Subiendo…</T> : <T>Enviar comprobante</T>}
            </button>
            <button type="button" onClick={() => setAbierto(false)} className="px-3 text-[14px] text-[#6B6A63]">
              <T>Cancelar</T>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
