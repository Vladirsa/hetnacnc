"use client"

// «Arma tu paquete»: el cliente escoge productos y ve, mientras escoge, cuánto
// descuento lleva y cuántos le faltan para el siguiente escalón. El precio final
// lo pone el carrito (el servidor); aquí el ahorro es una cuenta aproximada con
// el precio de hoy, y se dice así.
import { useMemo, useState, useTransition } from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"

import { T } from "@/components/hetna/i18n/Idioma"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { convertToLocale } from "@/lib/helpers/money"
import { agregarPaquete } from "@/lib/paquetes/acciones"
import { type Escalon, escalonPara, siguienteEscalon } from "@/lib/paquetes/condiciones"

export type ProductoPaquete = {
  id: string
  handle: string
  titulo: string
  foto: string | null
  ofertaId: string
  precio: number
  moneda: string
  rebajado: boolean
  digital: boolean
  /** null = tienda de HETNA (todo el escalón); número = tope del taller */
  tope?: number | null
  taller?: string | null
}

const MAX = 24
const dinero = (n: number, moneda: string) => convertToLocale({ amount: n, currency_code: moneda, maximumFractionDigits: 0 })

export function ArmaPaquete({
  locale,
  productos,
  escalones,
  enCarrito,
  condiciones,
}: {
  locale: string
  productos: ProductoPaquete[]
  escalones: Escalon[]
  /** Productos que ya están en el carrito y cuentan (los cuenta el servidor) */
  enCarrito: string[]
  condiciones: string
}) {
  const router = useRouter()
  const [elegidos, setElegidos] = useState<string[]>([])
  const [meta, setMeta] = useState<number>(escalones[0]?.min ?? 3)
  const [filtro, setFiltro] = useState<"todos" | "digital" | "fisico">("todos")
  const [pendiente, empezar] = useTransition()
  const [error, setError] = useState("")

  const porId = useMemo(() => new Map(productos.map((p) => [p.id, p])), [productos])
  const visibles = productos.filter((p) => filtro === "todos" || (filtro === "digital" ? p.digital : !p.digital))
  const yaEnCarrito = useMemo(() => new Set(enCarrito), [enCarrito])
  const total = elegidos.length + yaEnCarrito.size
  const pct = escalonPara(total, escalones)
  const prox = siguienteEscalon(total, escalones)
  const moneda = productos[0]?.moneda || "mxn"
  const ahorro = elegidos.reduce((s, id) => {
    const p = porId.get(id)
    const pctP = p ? (typeof p.tope === "number" ? Math.min(pct, p.tope) : pct) : 0
    return p && !p.rebajado ? s + p.precio * (pctP / 100) : s
  }, 0)
  const faltanMeta = Math.max(0, meta - total)

  const alternar = (id: string) =>
    !yaEnCarrito.has(id) &&
    setElegidos((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : xs.length >= MAX ? xs : [...xs, id]))

  const agregar = () => {
    setError("")
    const ofertas = elegidos.map((id) => porId.get(id)?.ofertaId).filter((x): x is string => !!x)
    empezar(async () => {
      const r = await agregarPaquete(ofertas, locale)
      if (!r.ok) {
        setError("No se pudo agregar. Intenta de nuevo.")
        return
      }
      router.push(`/${locale}/cart`)
    })
  }

  return (
    <div>
      <header className="max-w-[760px]">
        <p className="m-0 text-[13px] font-semibold uppercase tracking-wide text-[#C2560A]">
          <T>Tienda HETNA CNC</T>
        </p>
        <h1 className="font-display m-0 mt-1 text-[30px] font-bold leading-tight sm:text-[36px]">
          <T>Arma tu paquete</T>
        </h1>
        <p className="m-0 mt-2 text-[15px] text-[#4A4A44]">
          <T>Escoge productos distintos de la tienda: mientras más lleves, más ahorras. El descuento se aplica solo en tu carrito.</T>
        </p>
      </header>

      {/* Escalones: todos a la vista para que el cliente planee */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4" role="radiogroup" aria-label="Tamaño del paquete">
        {escalones.map((e) => {
          const alcanzado = total >= e.min
          const activo = meta === e.min
          return (
            <button
              key={e.min}
              type="button"
              role="radio"
              aria-checked={activo}
              onClick={() => setMeta(e.min)}
              className={`rounded-[14px] border p-4 text-left transition ${
                activo ? "border-[#C2560A] bg-white shadow-md" : "border-[#E7E4DC] bg-white/70 hover:border-[#C2560A]"
              }`}
            >
              <span className="block text-[13px] text-[#6B6A63]">
                {e.min} <T>productos</T>
              </span>
              <span className="font-display block text-[28px] font-bold text-[#142033]">−{e.pct}%</span>
              <span className={`block text-[12.5px] font-semibold ${alcanzado ? "text-[#1B7F3B]" : "text-[#8A877E]"}`}>
                {alcanzado ? <T>✓ Alcanzado</T> : <>
                  <T>Te faltan</T> {e.min - total}
                </>}
              </span>
            </button>
          )
        })}
      </div>

      {yaEnCarrito.size > 0 && (
        <p className="m-0 mt-3 text-[13.5px] text-[#4A4A44]">
          <T>Ya tienes en tu carrito</T> {yaEnCarrito.size} <T>productos que cuentan para el paquete.</T>
        </p>
      )}

      <div className="mt-6 flex flex-wrap gap-2">
        {(["todos", "digital", "fisico"] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFiltro(f)}
            className={`rounded-full border px-3.5 py-1.5 text-[13px] font-semibold ${
              filtro === f ? "border-[#142033] bg-[#142033] text-white" : "border-[#D9D5CB] bg-white text-[#142033]"
            }`}
          >
            <T>{f === "todos" ? "Todos" : f === "digital" ? "Archivos" : "Piezas físicas"}</T>
          </button>
        ))}
      </div>

      {visibles.length === 0 ? (
        <p className="mt-6 text-[14px] text-[#6B6A63]">
          <T>Por ahora no hay productos de este tipo para el paquete.</T>
        </p>
      ) : (
        <ul className="m-0 mt-4 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {visibles.map((p) => {
            const enCarro = yaEnCarrito.has(p.id)
            const sel = enCarro || elegidos.includes(p.id)
            return (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => alternar(p.id)}
                  aria-pressed={sel}
                  disabled={enCarro}
                  className={`relative flex w-full flex-col overflow-hidden rounded-[14px] border bg-white text-left transition ${
                    sel ? "border-[#C2560A] ring-2 ring-[#C2560A]" : "border-[#E7E4DC] hover:border-[#C2560A]"
                  }`}
                >
                  <span className="relative block aspect-square w-full bg-[#F1EFE9]">
                    {p.foto && <Image src={p.foto} alt="" fill sizes="190px" className="object-cover" />}
                    <span
                      className={`absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full border text-[14px] font-bold ${
                        sel ? "border-[#C2560A] bg-[#C2560A] text-white" : "border-[#D9D5CB] bg-white text-transparent"
                      }`}
                      aria-hidden
                    >
                      ✓
                    </span>
                  </span>
                  <span className="block p-2.5">
                    <span className="line-clamp-2 block text-[13px] font-semibold leading-snug text-[#142033]">{p.titulo}</span>
                    <span className="mt-1 block text-[14px] font-bold">{dinero(p.precio, p.moneda)}</span>
                    {enCarro && (
                      <span className="block text-[11.5px] font-semibold text-[#1B7F3B]">
                        <T>Ya está en tu carrito</T>
                      </span>
                    )}
                    {p.taller && (
                      <span className="block truncate text-[11.5px] text-[#6B6A63]">
                        <T>Taller</T> · {p.taller} · <T>hasta</T> −{p.tope}%
                      </span>
                    )}
                    {p.rebajado && (
                      <span className="block text-[11.5px] text-[#8A877E]">
                        <T>Ya rebajado: cuenta, sin descuento extra</T>
                      </span>
                    )}
                  </span>
                </button>
                <LocalizedClientLink href={`/products/${p.handle}`} className="mt-1 block text-[12px] text-[#B34D07] hover:underline">
                  <T>Ver producto</T>
                </LocalizedClientLink>
              </li>
            )
          })}
        </ul>
      )}

      <p className="mt-8 max-w-[860px] text-[12px] leading-relaxed text-[#6B6A63]">
        <T>{condiciones}</T>
      </p>

      {/* Barra fija: avance y motivo para llevar uno más */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E7E4DC] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="min-w-[200px] flex-1">
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#EFECE4]">
              <div
                className="h-full rounded-full bg-[#C2560A] transition-all"
                style={{ width: `${Math.min(100, (total / (escalones[escalones.length - 1]?.min || 12)) * 100)}%` }}
              />
            </div>
            <p className="m-0 mt-1.5 text-[13.5px] text-[#142033]">
              <b>{elegidos.length}</b> <T>escogidos</T>
              {pct > 0 ? (
                <>
                  {" · "}
                  <b>−{pct}%</b>
                  {ahorro > 0 && (
                    <>
                      {" · "}
                      <T>ahorras aprox.</T> <b>{dinero(ahorro, moneda)}</b>
                    </>
                  )}
                </>
              ) : null}
              {prox && (
                <span className="text-[#6B6A63]">
                  {" · "}
                  <T>Agrega</T> {prox.faltan} <T>más para</T> −{prox.pct}%
                </span>
              )}
              {!prox && pct > 0 && (
                <span className="text-[#1B7F3B]">
                  {" · "}
                  <T>¡Descuento máximo!</T>
                </span>
              )}
            </p>
            {faltanMeta > 0 && meta !== (prox ? total + prox.faltan : -1) && (
              <p className="m-0 text-[12px] text-[#8A877E]">
                <T>Para tu paquete de</T> {meta} <T>te faltan</T> {faltanMeta}
              </p>
            )}
          </div>
          {error && <p className="m-0 text-[13px] text-[#B42318]"><T>{error}</T></p>}
          <button
            type="button"
            disabled={!elegidos.length || pendiente}
            onClick={agregar}
            className="rounded-[12px] bg-[#C2560A] px-5 py-3 text-[14.5px] font-bold text-white disabled:opacity-50"
          >
            {pendiente ? <T>Agregando…</T> : <T>Agregar al carrito</T>}
          </button>
        </div>
      </div>
    </div>
  )
}
