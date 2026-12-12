"use client"

import { useEffect, useRef, useState, useTransition } from "react"

import { T, useIdioma, useT } from "@/components/hetna/i18n/Idioma"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { type PedidoRastreado, rastrearPedido } from "@/lib/data/rastreo"
import { ligaWhatsApp } from "@/lib/hetna/empresa"

// Formulario de /rastrear: número de pedido + correo de la compra, sin cuenta.
const PASOS: PedidoRastreado["estado"][] = ["recibido", "pagado", "preparacion", "enviado", "entregado"]
const NOMBRE_PASO: Record<string, string> = {
  recibido: "Recibido",
  pagado: "Pagado",
  preparacion: "En preparación",
  enviado: "Enviado",
  entregado: "Entregado",
}

const fecha = (iso: string | null, idioma: string) => {
  if (!iso) return null
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString(idioma === "en" ? "en-US" : "es-MX", { day: "numeric", month: "long", year: "numeric" })
}

export default function RastrearPedido() {
  const t = useT()
  const [pedido, setPedido] = useState("")
  const [correo, setCorreo] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [resultado, setResultado] = useState<PedidoRastreado | null>(null)
  const [pendiente, iniciar] = useTransition()
  const idioma = useIdioma()
  const avisoError = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    if (!error) return
    ;(document.activeElement as HTMLElement | null)?.blur?.()
    avisoError.current?.scrollIntoView({ block: "center", behavior: "smooth" })
    avisoError.current?.focus({ preventScroll: true })
  }, [error])

  const enviar = (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setResultado(null)
    iniciar(async () => {
      const r = await rastrearPedido(pedido, correo)
      if (r.ok) setResultado(r.pedido)
      else setError(r.mensaje)
    })
  }

  const paso = resultado ? PASOS.indexOf(resultado.estado) : -1

  return (
    <div className="not-prose flex flex-col gap-6">
      <form onSubmit={enviar} className="flex flex-col gap-4 rounded-lg border border-[#E3DFD3] bg-white p-4 sm:p-6">
        <label className="flex flex-col gap-1 text-sm font-semibold text-[#1B2340]">
          <T>Número de pedido</T>
          {/* Ronda 19 (Marisol): el ejemplo largo se cortaba en celular; la pista va aparte */}
          <span className="text-[12.5px] font-normal text-[#6B6A63]"><T>Viene en tu correo de confirmación.</T></span>
          <input
            name="pedido"
            inputMode="numeric"
            autoComplete="off"
            required
            placeholder={t("Ej. 1024")}
            value={pedido}
            onChange={(e) => setPedido(e.target.value)}
            className="h-12 rounded-md border border-[#CFCABD] px-3 text-base font-normal"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold text-[#1B2340]">
          <T>Correo con el que compraste</T>
          <input
            name="correo"
            type="email"
            autoComplete="email"
            required
            placeholder="tu@correo.com"
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            className="h-12 rounded-md border border-[#CFCABD] px-3 text-base font-normal"
          />
        </label>
        {/* Antes del botón, grande y con foco: debajo quedaba fuera de la
            pantalla con el teclado abierto y parecía que el botón no hacía
            nada (ronda 4, Marisol). */}
        {error && (
          <p
            ref={avisoError}
            role="alert"
            tabIndex={-1}
            className="m-0 rounded-md border border-[#F1B5AE] bg-[#FDECEA] px-3 py-3 text-base font-semibold text-[#9B1C12] outline-none"
          >
            <T>{error}</T>
          </p>
        )}
        <button
          type="submit"
          disabled={pendiente}
          className="h-12 rounded-md bg-[#B34D07] px-4 text-base font-semibold text-white disabled:opacity-60"
        >
          {pendiente ? <T>Buscando…</T> : <T>Ver estado del pedido</T>}
        </button>
        <p className="text-sm text-[#6B675C]">
          <T>¿Tienes cuenta?</T>{" "}
          <LocalizedClientLink href="/user/orders" className="font-semibold text-[#B34D07] underline">
            <T>Ver mis pedidos</T>
          </LocalizedClientLink>
        </p>
      </form>

      {resultado && (
        <section aria-live="polite" className="flex flex-col gap-4 rounded-lg border border-[#E3DFD3] bg-white p-4 sm:p-6">
          <div>
            <p className="text-sm text-[#6B675C]">
              <T>Pedido</T> #{resultado.numero}
              {resultado.taller && (
                <>
                  {" · "}
                  <T>Taller:</T> {resultado.taller}
                </>
              )}
            </p>
            <h2 className="mt-1 text-xl font-bold text-[#1B2340]">
              <T>{resultado.estado_texto}</T>
            </h2>
          </div>

          {resultado.estado !== "cancelado" && (
            <ol className="grid grid-cols-5 gap-1 text-center text-xs">
              {PASOS.map((p, i) => (
                <li key={p} className="flex flex-col items-center gap-1">
                  <span
                    aria-hidden
                    className={`h-2 w-full rounded-full ${i <= paso ? "bg-[#B34D07]" : "bg-[#E3DFD3]"}`}
                  />
                  <span className={i <= paso ? "font-semibold text-[#1B2340]" : "text-[#6B675C]"}>
                    <T>{NOMBRE_PASO[p]}</T>
                  </span>
                </li>
              ))}
            </ol>
          )}

          <dl className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-3">
            {fecha(resultado.creado, idioma) && (
              <div>
                <dt className="text-[#6B675C]"><T>Fecha del pedido</T></dt>
                <dd className="font-semibold">{fecha(resultado.creado, idioma)}</dd>
              </div>
            )}
            {fecha(resultado.enviado, idioma) && (
              <div>
                <dt className="text-[#6B675C]"><T>Enviado</T></dt>
                <dd className="font-semibold">{fecha(resultado.enviado, idioma)}</dd>
              </div>
            )}
            {fecha(resultado.entregado, idioma) && (
              <div>
                <dt className="text-[#6B675C]"><T>Entregado</T></dt>
                <dd className="font-semibold">{fecha(resultado.entregado, idioma)}</dd>
              </div>
            )}
          </dl>

          {resultado.envios.length > 0 && (
            <ul className="flex flex-col gap-2 text-sm">
              {resultado.envios.map((e) => (
                <li key={e.guia} className="rounded-md bg-[#FFFFFF] p-3">
                  {e.paqueteria && <span className="font-semibold">{e.paqueteria} · </span>}
                  <T>Guía</T> <span className="font-semibold">{e.guia}</span>
                  {e.url && (
                    <a href={e.url} target="_blank" rel="noopener noreferrer" className="ml-2 font-semibold text-[#B34D07] underline">
                      <T>Rastrear en la paquetería →</T>
                    </a>
                  )}
                </li>
              ))}
            </ul>
          )}

          {resultado.articulos.length > 0 && (
            <ul className="text-sm text-[#1B2340]">
              {resultado.articulos.map((a, i) => (
                <li key={i}>
                  {a.cantidad} × {a.titulo}
                </li>
              ))}
            </ul>
          )}

          <a
            href={ligaWhatsApp(`Hola HETNA CNC, tengo una duda sobre mi pedido #${resultado.numero}`)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 items-center justify-center rounded-md border border-[#1B2340] px-4 text-sm font-semibold text-[#1B2340]"
          >
            <T>¿Dudas? Escríbenos por WhatsApp</T>
          </a>
        </section>
      )}
    </div>
  )
}
