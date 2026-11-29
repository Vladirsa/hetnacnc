"use client"
// La plática de WhatsApp con HETNA, tal como quedó: lo que escribiste (o
// dijiste por audio, ya en texto), lo que te contestó el Agente o una persona
// del equipo y los avisos. Sólo del número verificado de tu cuenta.
import { T } from "@/components/hetna/i18n/Idioma"
import { useEffect, useRef, useState } from "react"

import { conversacionWhatsapp } from "@/lib/cuenta/whatsapp"

type Msg = { de: "tu" | "hetna"; texto: string; fecha: string; audio: boolean; persona: boolean }

const fechaCorta = (f: string) =>
  new Date(f).toLocaleString("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Mexico_City" })

// Ligas en el texto: se pueden tocar
function ConLigas({ texto }: { texto: string }) {
  const partes = texto.split(/(https?:\/\/[^\s]+)/g)
  return (
    <>
      {partes.map((p, i) =>
        /^https?:\/\//.test(p) ? (
          <a key={i} href={p} target="_blank" rel="noopener noreferrer" className="break-all text-[#1d5fd1] underline">
            {p}
          </a>
        ) : (
          <span key={i}>{p.replace(/\*([^*\n]+)\*/g, "$1")}</span>
        )
      )}
    </>
  )
}

export function ConversacionWhatsapp() {
  const [d, setD] = useState<{ verificado: boolean; mensajes: Msg[] } | null>(null)
  const fin = useRef<HTMLDivElement>(null)
  useEffect(() => {
    conversacionWhatsapp().then((r: any) => setD({ verificado: !!r?.verificado, mensajes: r?.mensajes || [] })).catch(() => setD({ verificado: false, mensajes: [] }))
  }, [])
  useEffect(() => {
    fin.current?.scrollIntoView({ block: "end" })
  }, [d])
  if (!d || !d.verificado) return null
  const caja = "rounded-[16px] bg-white/80 shadow-[0_8px_24px_-12px_rgba(20,32,51,0.18)] ring-1 ring-[#142033]/5 p-4 sm:p-6"
  return (
    <section className={caja}>
      <h2 className="m-0 text-[19px] font-bold text-[#142033]"><T>💬 Tu plática por WhatsApp</T></h2>
      <p className="m-0 mb-4 mt-1 text-[14px] text-[#6B6A63]">
        <T>Aquí queda todo lo que platicaste con HETNA por WhatsApp. Los audios aparecen ya escritos.</T>
      </p>
      {!d.mensajes.length ? (
        <p className="m-0 text-[14px] text-[#6B6A63]"><T>Todavía no hay mensajes. Escríbenos al WhatsApp de HETNA y aquí verás la plática.</T></p>
      ) : (
        <div className="max-h-[560px] space-y-2 overflow-y-auto rounded-xl bg-[#EFEAE2] p-3">
          {d.mensajes.map((m, i) => (
            <div key={i} className={`flex ${m.de === "tu" ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[85%] whitespace-pre-wrap rounded-lg px-3 py-2 text-[14px] leading-snug shadow-sm ${
                  m.de === "tu" ? "bg-[#D9FDD3] text-[#111B21]" : "bg-white text-[#111B21]"
                }`}
              >
                {m.de === "hetna" && (
                  <div className="mb-0.5 text-[11px] font-semibold text-[#1E7B3A]">{m.persona ? "HETNA (equipo)" : "HETNA"}</div>
                )}
                {m.audio && <div className="mb-0.5 text-[11px] text-[#6B6A63]">🎤 <T>Audio</T></div>}
                <ConLigas texto={m.texto} />
                <div className="mt-1 text-right text-[10px] text-[#667781]">{fechaCorta(m.fecha)}</div>
              </div>
            </div>
          ))}
          <div ref={fin} />
        </div>
      )}
    </section>
  )
}
