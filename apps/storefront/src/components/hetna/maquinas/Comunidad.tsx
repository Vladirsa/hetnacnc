"use client"

import { useState } from "react"

import { T } from "@/components/hetna/i18n/Idioma"
import { preguntarMaquina } from "@/lib/maquinas/acciones"
import type { Comunidad as DatosComunidad } from "@/lib/maquinas/datos"

const Estrellas = ({ n }: { n: number }) => (
  <span className="text-[#E8A317]" aria-label={`${n} de 5 estrellas`}>{"★".repeat(Math.round(n))}<span className="text-[#D9D5CB]">{"★".repeat(5 - Math.round(n))}</span></span>
)

// Opiniones de talleres que la usan y preguntas y respuestas públicas con los vendedores.
export function Comunidad({ productId, datos }: { productId: string; datos: DatosComunidad | undefined }) {
  const d = datos || { preguntas: [], opiniones: [], calificacion: null }
  const [abierto, setAbierto] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [listo, setListo] = useState(false)
  const [error, setError] = useState("")
  const enviar = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setEnviando(true); setError("")
    const r = await preguntarMaquina({ product_id: productId, nombre: String(f.get("nombre") || ""), email: String(f.get("email") || ""), pregunta: String(f.get("pregunta") || "") })
    setEnviando(false)
    if (r.ok) setListo(true)
    else setError(r.error)
  }
  const campo = "w-full rounded-lg border border-[#D9D5CB] px-3 py-2 text-[14px] focus:border-[#C2560A] focus:outline-none"
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section>
        <h2 className="font-display m-0 text-[22px] font-bold text-[#142033]"><T>Opiniones de talleres</T></h2>
        {d.calificacion && (
          <p className="mt-1 text-[15px] text-[#40403A]"><Estrellas n={d.calificacion.promedio} /> <b>{d.calificacion.promedio}</b> · <T>{`${d.calificacion.total} ${d.calificacion.total === 1 ? "opinión" : "opiniones"}`}</T></p>
        )}
        {d.opiniones.length ? (
          <ul className="mt-3 flex list-none flex-col gap-3 p-0">
            {d.opiniones.map((o) => (
              <li key={o.id} className="rounded-2xl border border-[#E7E4DC] bg-white p-4">
                <p className="m-0 text-[14px] font-bold text-[#142033]">
                  {o.taller}{" "}
                  {o.verificado && <span className="ml-1 rounded-full bg-[#E9F6EF] px-2 py-0.5 text-[11px] font-bold text-[#1E7A52]">✔ <T>Taller verificado</T></span>}
                </p>
                <p className="m-0 mt-0.5"><Estrellas n={o.estrellas} /></p>
                <p className="m-0 mt-1.5 whitespace-pre-line text-[14px] text-[#40403A]">{o.texto}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-[14px] text-[#6B675C]"><T>Todavía no hay opiniones de talleres.</T></p>
        )}
        <p className="mt-3 text-[13px] text-[#6B675C]">
          <T>¿Tienes un taller y usas esta máquina?</T>{" "}
          <a href={`/seller/maquinas?opinar=${productId}`} className="font-semibold text-[#B34D07] hover:underline"><T>Deja tu opinión desde tu panel</T></a>
        </p>
      </section>

      <section>
        <h2 className="font-display m-0 text-[22px] font-bold text-[#142033]"><T>Preguntas y respuestas</T></h2>
        {d.preguntas.length ? (
          <ul className="mt-3 flex list-none flex-col gap-3 p-0">
            {d.preguntas.map((p) => (
              <li key={p.id} className="rounded-2xl border border-[#E7E4DC] bg-white p-4">
                <p className="m-0 text-[14px] font-semibold text-[#142033]">❓ {p.pregunta}</p>
                <p className="m-0 mt-1.5 whitespace-pre-line text-[14px] text-[#40403A]">↳ {p.respuesta}</p>
                <p className="m-0 mt-1 text-[12px] text-[#6B675C]">{p.respondio_nombre}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-[14px] text-[#6B675C]"><T>Todavía no hay preguntas. Haz la primera.</T></p>
        )}
        {listo ? (
          <p className="mt-3 rounded-xl bg-[#E9F6EF] p-3 text-[14px] text-[#1E7A52]"><T>Listo: le mandamos tu pregunta a los vendedores. Te avisamos por correo cuando la respondan.</T></p>
        ) : abierto ? (
          <form onSubmit={enviar} className="mt-3 flex flex-col gap-2 rounded-2xl border border-[#E7E4DC] bg-white p-4">
            <textarea name="pregunta" required minLength={8} rows={3} placeholder="¿Corta acero de 6 mm? ¿Incluye chiller? ¿Dónde tiene servicio?" className={campo} />
            <div className="flex gap-2">
              <input name="nombre" required minLength={2} placeholder="Tu nombre" className={campo} autoComplete="given-name" />
              <input name="email" type="email" required placeholder="Tu correo (no se publica)" className={campo} autoComplete="email" />
            </div>
            <p className="m-0 text-[11.5px] text-[#6B675C]"><T>La pregunta y la respuesta se publican aquí con tu nombre de pila. No pongas teléfonos ni correos.</T></p>
            {error && <p className="m-0 text-[13px] text-[#B42318]">{error}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAbierto(false)} className="rounded-lg px-4 py-2 text-[14px] text-[#6B675C]"><T>Cancelar</T></button>
              <button type="submit" disabled={enviando} className="rounded-lg bg-[#142033] px-4 py-2 text-[14px] font-bold text-white disabled:opacity-60"><T>{enviando ? "Mandando…" : "Preguntar"}</T></button>
            </div>
          </form>
        ) : (
          <button type="button" onClick={() => setAbierto(true)} className="mt-3 rounded-lg border border-[#142033] px-4 py-2 text-[14px] font-bold text-[#142033] hover:bg-[#142033] hover:text-white"><T>Hacer una pregunta</T></button>
        )}
      </section>
    </div>
  )
}
