"use client"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import { useState, useTransition } from "react"

import { recuperarSolicitudes } from "@/lib/cotizar/acciones"

// Formulario de "¿Perdiste tu liga?": el cliente escribe el correo con el que
// mandó su solicitud y le llegan otra vez las ligas. Siempre dice lo mismo,
// exista o no el correo, para no revelar quién usa HETNA.
export default function RecuperarLiga() {
  const t = useT()
  const [email, setEmail] = useState("")
  const [trampa, setTrampa] = useState("")
  const [listo, setListo] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pendiente, iniciar] = useTransition()

  const enviar = (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    iniciar(async () => {
      const r = await recuperarSolicitudes({ email, sitio_web: trampa })
      if (r.ok) setListo(true)
      else setError(r.mensaje)
    })
  }

  if (listo) {
    return (
      <div className="rounded-xl border border-[#E7E4DC] bg-[#EEF6F0] p-5 text-[#1F1F1B]">
        <p className="text-base font-semibold">
          <T>Revisa tu correo.</T>
        </p>
        <p className="mt-2 text-sm text-[#40403A]">
          <T>Si hay solicitudes con ese correo, en unos minutos te llega un mensaje con la liga de cada una. Revisa también la carpeta de spam o promociones.</T>
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-4">
      <label className="flex flex-col gap-2 text-sm font-semibold text-[#1F1F1B]">
        <T>Correo con el que mandaste tu solicitud</T>
        <input
          type="email"
          required
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={t("tucorreo@ejemplo.com")}
          className="h-12 rounded-lg border border-[#D9D5C9] px-4 text-base font-normal"
        />
      </label>
      {/* Trampa para bots: las personas no la ven */}
      <input type="text" name="sitio_web" tabIndex={-1} autoComplete="off" value={trampa} onChange={(e) => setTrampa(e.target.value)} className="hidden" aria-hidden="true" />
      {error && <p className="text-sm text-[#B42318]">{error}</p>}
      <button type="submit" disabled={pendiente} className="h-12 rounded-lg bg-[#C2560A] px-6 text-base font-semibold text-white disabled:opacity-60">
        {pendiente ? <T>Enviando…</T> : <T>Mandarme mis ligas</T>}
      </button>
    </form>
  )
}
