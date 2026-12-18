"use client"
// Fase C3: «Comprar los herrajes en HETNA». Busca en la tienda lo de la lista
// de compra del diseño y lo agrega al carrito en un clic. La búsqueda se hace
// sólo cuando la piden (la lista cambia con cada ajuste del mueble).
import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"

import { useCartContext } from "@/components/providers"
import { agruparCompras, MAX_POR_RENGLON, type CompraDiseno } from "@/lib/generador/comprasTienda"
import { buscarComprasEnTienda, type CompraEnTienda } from "@/lib/muebles/compras-tienda"

const pesos = (n: number) => `$${n.toLocaleString("es-MX", { maximumFractionDigits: 2 })}`
const tope = (n: number) => Math.max(0, Math.min(MAX_POR_RENGLON, Math.floor(Number(n) || 0)))

export function ComprasEnTienda({ compras, locale }: { compras: CompraDiseno[]; locale: string }) {
  const { addToCart } = useCartContext()
  const vendibles = useMemo(() => agruparCompras(compras), [compras])
  const huella = vendibles.map((c) => `${c.nombre}:${c.cantidad}`).join("|")
  const huellaActual = useRef(huella)
  huellaActual.current = huella
  const [estado, setEstado] = useState<"" | "buscando" | "listo" | "agregando" | "agregado">("")
  const [hallados, setHallados] = useState<CompraEnTienda[]>([])
  const [faltan, setFaltan] = useState<string[]>([])
  const [elegidos, setElegidos] = useState<Record<string, number>>({})
  const [fallidos, setFallidos] = useState<string[]>([])
  const [aviso, setAviso] = useState("")

  // Si el mueble cambia, lo encontrado ya no corresponde
  useEffect(() => {
    setEstado("")
    setHallados([])
    setFaltan([])
    setElegidos({})
    setFallidos([])
    setAviso("")
  }, [huella])

  if (!vendibles.length) return null

  const buscar = async () => {
    const pedida = huella
    setEstado("buscando")
    setAviso("")
    try {
      const r = await buscarComprasEnTienda(vendibles, locale)
      if (huellaActual.current !== pedida) return // el mueble cambió mientras se buscaba
      const ok = r.map((x) => x.producto).filter((x): x is CompraEnTienda => !!x)
      setHallados(ok)
      setFaltan(r.filter((x) => !x.producto).map((x) => x.nombre))
      setElegidos(Object.fromEntries(ok.map((x) => [x.nombre, tope(x.cantidad)])))
      setFallidos([])
      setEstado("listo")
    } catch {
      if (huellaActual.current !== pedida) return
      setEstado("")
      setAviso("No se pudo buscar en la tienda. Intenta de nuevo.")
    }
  }

  const porAgregar = (fallidos.length ? hallados.filter((x) => fallidos.includes(x.nombre)) : hallados).filter((x) => tope(elegidos[x.nombre]) > 0)
  const total = porAgregar.reduce((t, x) => t + tope(elegidos[x.nombre]) * x.precio, 0)

  const agregar = async () => {
    if (estado === "agregando" || !porAgregar.length) return
    const pedida = huella
    setEstado("agregando")
    setAviso("")
    const fallaron: string[] = []
    let mensaje = ""
    for (const x of porAgregar) {
      try {
        await addToCart({ offerId: x.ofertaId, quantity: tope(elegidos[x.nombre]), countryCode: locale, metadata: { origen: "disenador-muebles" } })
      } catch (e) {
        fallaron.push(x.nombre)
        mensaje = e instanceof Error && e.message ? e.message : mensaje
      }
    }
    if (huellaActual.current !== pedida) return
    setFallidos(fallaron)
    if (!fallaron.length) {
      setEstado("agregado")
      return
    }
    setEstado("listo")
    const cuales = hallados.filter((x) => fallaron.includes(x.nombre)).map((x) => x.titulo)
    setAviso(`${fallaron.length === porAgregar.length ? "No se pudo agregar" : "No se pudieron agregar"}: ${cuales.join(", ")}. ${mensaje}`.trim())
  }

  const bloqueado = estado === "agregando" || estado === "agregado"

  return (
    <div className="flex flex-col gap-2 rounded-[9px] border border-[#3A2A1C] bg-[#1A1510] p-2.5" data-testid="compras-tienda">
      <span className="text-[12.5px] font-semibold text-white">
        Compra los herrajes en HETNA
        <span className="block text-[11px] font-normal text-[#8A97AB]">
          Buscamos en la tienda lo de tu lista y lo agregas al carrito en un clic. Son sugerencias: revisa que cada producto sea el que quieres y sus cantidades.
        </span>
      </span>
      {estado === "" || estado === "buscando" ? (
        <button
          type="button"
          onClick={buscar}
          disabled={estado === "buscando"}
          data-testid="buscar-compras"
          className="min-h-[40px] rounded-[8px] bg-[#C2560A] px-3 text-[13px] font-bold text-white hover:bg-[#A9480A] disabled:opacity-60"
        >
          {estado === "buscando" ? "Buscando en la tienda…" : `Buscar ${vendibles.length} ${vendibles.length === 1 ? "herraje" : "herrajes"} en la tienda`}
        </button>
      ) : (
        <div className="flex flex-col gap-2" role="status" aria-live="polite">
          {hallados.length > 0 ? (
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
              {hallados.map((x) => (
                <li key={x.nombre} className="flex items-center gap-2 rounded-[8px] bg-[#111821] p-1.5 text-[12px] text-[#C9D2E0]">
                  {x.foto ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={x.foto} alt="" width={40} height={40} loading="lazy" className="h-10 w-10 shrink-0 rounded-[6px] object-cover" />
                  ) : (
                    <span className="h-10 w-10 shrink-0 rounded-[6px] bg-[#1C2431]" />
                  )}
                  <span className="min-w-0 flex-1">
                    <Link href={`/${locale}/products/${x.handle}`} target="_blank" rel="noopener" className="line-clamp-2 font-semibold text-white underline-offset-2 hover:underline">
                      {x.titulo}
                      <span className="sr-only"> (abre en otra pestaña)</span>
                    </Link>
                    <span className="block text-[11px] text-[#8A97AB]">
                      Para: {x.cantidadDiseno} × {x.nombre} · {pesos(x.precio)} c/u{x.conFicha ? " · marcado por el taller" : ""}
                      {x.paquete > 1 ? ` · trae ${x.paquete}, pedimos ${x.cantidad}` : x.paquete === 0 && x.cantidad > 1 ? " · contado por pieza" : ""}
                    </span>
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={MAX_POR_RENGLON}
                    aria-label={`Cantidad de ${x.titulo}`}
                    value={elegidos[x.nombre] ?? 0}
                    disabled={bloqueado}
                    onChange={(e) => {
                      const n = tope(Number(e.target.value))
                      setElegidos((s) => ({ ...s, [x.nombre]: n }))
                    }}
                    className="h-9 w-16 rounded-[6px] border border-[#2A3546] bg-[#0B1017] px-1.5 text-center text-[13px] text-white"
                  />
                </li>
              ))}
            </ul>
          ) : (
            <span className="text-[12px] text-[#C9D2E0]">Por ahora la tienda no tiene estos herrajes. Cómpralos con tu proveedor de siempre.</span>
          )}
          {faltan.length > 0 && hallados.length > 0 && <span className="text-[11px] text-[#8A97AB]">Sin producto en la tienda: {faltan.join(", ")}.</span>}
          {hallados.length > 0 &&
            (estado === "agregado" ? (
              <Link href={`/${locale}/cart`} data-testid="ver-carrito" className="flex min-h-[40px] items-center justify-center rounded-[8px] bg-[#1F7A4D] px-3 text-[13px] font-bold text-white">
                ✓ En tu carrito · Ver carrito
              </Link>
            ) : (
              <button
                type="button"
                onClick={agregar}
                disabled={estado === "agregando" || !porAgregar.length}
                data-testid="agregar-compras"
                className="min-h-[40px] rounded-[8px] bg-[#C2560A] px-3 text-[13px] font-bold text-white hover:bg-[#A9480A] disabled:opacity-60"
              >
                {estado === "agregando"
                  ? "Agregando…"
                  : `${fallidos.length ? "Reintentar" : "Agregar"} ${porAgregar.length} al carrito · ${pesos(total)}`}
              </button>
            ))}
        </div>
      )}
      {aviso && (
        <span role="alert" className="text-[11.5px] text-[#F0B37E]">
          {aviso}
        </span>
      )}
    </div>
  )
}
