"use client"
// Fase C3: «Comprar los herrajes en HETNA». Busca en la tienda lo de la lista
// de compra del diseño y lo agrega al carrito en un clic. La búsqueda se hace
// sólo cuando la piden (la lista cambia con cada ajuste del mueble).
import Link from "next/link"
import { useEffect, useMemo, useState } from "react"

import { useCartContext } from "@/components/providers"
import { buscarComprasEnTienda, type CompraEnTienda } from "@/lib/muebles/compras-tienda"
import { busquedaDeCompra, type CompraDiseno } from "@/lib/generador/comprasTienda"

const pesos = (n: number) => `$${n.toLocaleString("es-MX", { maximumFractionDigits: 2 })}`

export function ComprasEnTienda({ compras, locale }: { compras: CompraDiseno[]; locale: string }) {
  const { addToCart } = useCartContext()
  const vendibles = useMemo(() => compras.filter((c) => c.cantidad > 0 && busquedaDeCompra(c.nombre)), [compras])
  const huella = vendibles.map((c) => `${c.nombre}:${c.cantidad}`).join("|")
  const [estado, setEstado] = useState<"" | "buscando" | "listo" | "agregando" | "agregado">("")
  const [hallados, setHallados] = useState<CompraEnTienda[]>([])
  const [faltan, setFaltan] = useState<string[]>([])
  const [elegidos, setElegidos] = useState<Record<string, number>>({})
  const [aviso, setAviso] = useState("")

  // Si el mueble cambia, lo encontrado ya no corresponde
  useEffect(() => {
    setEstado("")
    setHallados([])
    setFaltan([])
    setElegidos({})
    setAviso("")
  }, [huella])

  if (!vendibles.length) return null

  const buscar = async () => {
    setEstado("buscando")
    setAviso("")
    try {
      const r = await buscarComprasEnTienda(vendibles, locale)
      const ok = r.filter((x): x is CompraEnTienda => !!x)
      setHallados(ok)
      setFaltan(vendibles.filter((_, i) => !r[i]).map((c) => c.nombre))
      setElegidos(Object.fromEntries(ok.map((x) => [x.nombre, x.cantidad])))
      setEstado("listo")
    } catch {
      setEstado("")
      setAviso("No se pudo buscar en la tienda. Intenta de nuevo.")
    }
  }

  const total = hallados.reduce((t, x) => t + (elegidos[x.nombre] || 0) * x.precio, 0)
  const cuantos = hallados.filter((x) => (elegidos[x.nombre] || 0) > 0).length

  const agregar = async () => {
    if (estado === "agregando" || !cuantos) return
    setEstado("agregando")
    setAviso("")
    let fallos = 0
    for (const x of hallados) {
      const n = elegidos[x.nombre] || 0
      if (!n) continue
      try {
        await addToCart({ offerId: x.ofertaId, quantity: n, countryCode: locale, metadata: { origen: "disenador-muebles" } })
      } catch {
        fallos++
      }
    }
    if (fallos === cuantos) {
      setEstado("listo")
      setAviso("No se pudieron agregar. Intenta de nuevo.")
      return
    }
    setEstado("agregado")
    if (fallos) setAviso(`${fallos} ${fallos === 1 ? "producto no se pudo agregar" : "productos no se pudieron agregar"} (sin existencia).`)
  }

  return (
    <div className="flex flex-col gap-2 rounded-[9px] border border-[#3A2A1C] bg-[#1A1510] p-2.5" data-testid="compras-tienda">
      <span className="text-[12.5px] font-semibold text-white">
        Compra los herrajes en HETNA
        <span className="block text-[11px] font-normal text-[#8A97AB]">Buscamos en la tienda lo de tu lista y lo agregas al carrito en un clic. Revisa las cantidades: algunos vienen en paquete.</span>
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
        <>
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
                    <Link href={`/${locale}/products/${x.handle}`} target="_blank" className="line-clamp-2 font-semibold text-white underline-offset-2 hover:underline">
                      {x.titulo}
                    </Link>
                    <span className="block text-[11px] text-[#8A97AB]">
                      Para: {x.cantidadDiseno} × {x.nombre} · {pesos(x.precio)} c/u
                    </span>
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={999}
                    aria-label={`Cantidad de ${x.titulo}`}
                    value={elegidos[x.nombre] ?? 0}
                    disabled={estado === "agregando" || estado === "agregado"}
                    onChange={(e) => {
                      const n = Math.max(0, Math.min(999, Math.floor(Number(e.target.value) || 0)))
                      setElegidos((s) => ({ ...s, [x.nombre]: n }))
                    }}
                    className="h-9 w-14 rounded-[6px] border border-[#2A3546] bg-[#0B1017] px-1.5 text-center text-[13px] text-white"
                  />
                </li>
              ))}
            </ul>
          ) : (
            <span className="text-[12px] text-[#C9D2E0]">Por ahora la tienda no tiene estos herrajes. Cómpralos con tu proveedor de siempre.</span>
          )}
          {faltan.length > 0 && hallados.length > 0 && (
            <span className="text-[11px] text-[#8A97AB]">Sin producto en la tienda: {faltan.join(", ")}.</span>
          )}
          {hallados.length > 0 &&
            (estado === "agregado" ? (
              <Link href={`/${locale}/cart`} data-testid="ver-carrito" className="flex min-h-[40px] items-center justify-center rounded-[8px] bg-[#1F7A4D] px-3 text-[13px] font-bold text-white">
                ✓ En tu carrito · Ver carrito
              </Link>
            ) : (
              <button
                type="button"
                onClick={agregar}
                disabled={estado === "agregando" || !cuantos}
                data-testid="agregar-compras"
                className="min-h-[40px] rounded-[8px] bg-[#C2560A] px-3 text-[13px] font-bold text-white hover:bg-[#A9480A] disabled:opacity-60"
              >
                {estado === "agregando" ? "Agregando…" : `Agregar ${cuantos} al carrito · ${pesos(total)}`}
              </button>
            ))}
        </>
      )}
      {aviso && <span className="text-[11.5px] text-[#F0B37E]">{aviso}</span>}
    </div>
  )
}
