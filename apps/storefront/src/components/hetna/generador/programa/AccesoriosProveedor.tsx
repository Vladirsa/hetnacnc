"use client"
// Accesorios de proveedores de HETNA en la biblioteca del Cuarto completo: productos
// con ficha de accesorio (forma, medidas, color, marca), con filtros de marca y precio,
// y el botón de compra del que está elegido en el diseño.
import Link from "next/link"
import { useEffect, useMemo, useState } from "react"

import { useCartContext } from "@/components/providers"
import { filtrarProveedores, type AccesorioProveedor, type FiltroAcc, type OfertaItem } from "@/lib/generador/accesorios"
import { accesoriosDeProveedores } from "@/lib/muebles/accesorios-tienda"

const pesos = (n: number) => `$${n.toLocaleString("es-MX", { maximumFractionDigits: 2 })}`
const CAMPO = "w-full rounded-[8px] border border-[#2A3546] bg-[#0D1015] px-2 py-1.5 text-[12px] text-white placeholder:text-[#6B7788]"

export function AccesoriosProveedor({ locale, filtro, onElegir }: { locale: string; filtro: FiltroAcc; onElegir: (a: AccesorioProveedor) => void }) {
  const [lista, setLista] = useState<AccesorioProveedor[] | null>(null)
  const [marca, setMarca] = useState("")
  const [tope, setTope] = useState("")

  useEffect(() => {
    let vivo = true
    accesoriosDeProveedores(locale)
      .then((r) => vivo && setLista(r))
      .catch(() => vivo && setLista([]))
    return () => {
      vivo = false
    }
  }, [locale])

  const marcas = useMemo(() => [...new Set((lista || []).flatMap((a) => (a.marca ? [a.marca] : [])))].sort(), [lista])
  const precioMax = tope.trim() !== "" && Number(tope) >= 0 ? Number(tope) : null
  const visibles = useMemo(() => filtrarProveedores(lista || [], filtro, { marca, precioMax }), [lista, filtro, marca, precioMax])

  if (lista === null) return <p className="mb-3 text-[11px] text-[#8A97AB]">Buscando productos de proveedores…</p>
  if (!lista.length) return null
  return (
    <section className="mb-3" data-testid="accesorios-proveedor">
      <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[#8A97AB]">De proveedores en HETNA (se compran)</h3>
      <div className="mb-2 grid grid-cols-2 gap-1.5">
        <select aria-label="Marca" value={marca} onChange={(e) => setMarca(e.target.value)} className={CAMPO}>
          <option value="">Todas las marcas</option>
          {marcas.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
        <input type="number" min={0} inputMode="numeric" aria-label="Precio máximo" placeholder="Precio máx. $" value={tope} onChange={(e) => setTope(e.target.value)} className={CAMPO} />
      </div>
      {visibles.length === 0 ? (
        <p className="text-[11px] text-[#8A97AB]">Ninguno cumple esos filtros.</p>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-1.5">
          {visibles.map((a) => (
            <button key={a.ofertaId} type="button" onClick={() => onElegir(a)} className="flex flex-col items-center gap-1 rounded-[10px] border border-[#1F2937] bg-[#121923] p-2 text-center hover:border-[#FF6A1A]" title={`${a.titulo}: ${a.ancho} × ${a.alto} × ${a.fondo} mm`}>
              {a.foto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={a.foto} alt="" width={48} height={48} loading="lazy" className="h-12 w-12 rounded-[6px] object-cover" />
              ) : (
                <span className="h-12 w-12 rounded-[6px] bg-[#1C2431]" aria-hidden />
              )}
              <span className="line-clamp-2 text-[11px] font-semibold leading-tight text-white">{a.titulo}</span>
              {a.marca && <span className="text-[10px] text-[#FF8A3D]">{a.marca}</span>}
              <span className="text-[10px] text-[#8A97AB]">{a.ancho / 10} × {a.fondo / 10} cm · {pesos(a.precio)}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  )
}

/** El producto de proveedor del accesorio elegido: marca, enlace y compra en un clic. */
export function CompraAccesorio({ oferta, locale }: { oferta: OfertaItem; locale: string }) {
  const { addToCart } = useCartContext()
  const [estado, setEstado] = useState<"" | "agregando" | "agregado">("")
  const [error, setError] = useState("")
  useEffect(() => {
    setEstado("")
    setError("")
  }, [oferta.id])
  const agregar = async () => {
    if (estado === "agregando") return
    setEstado("agregando")
    setError("")
    try {
      await addToCart({ offerId: oferta.id, quantity: 1, countryCode: locale, metadata: { origen: "disenador-muebles" } })
      setEstado("agregado")
    } catch (e) {
      setEstado("")
      setError(e instanceof Error && e.message ? e.message : "No se pudo agregar.")
    }
  }
  return (
    <div className="rounded-[9px] border border-[#3A2A1C] bg-[#1A1510] p-2.5" data-testid="compra-accesorio">
      <p className="text-[12px] font-semibold text-white">
        {oferta.titulo}
        {oferta.marca && <span className="block text-[11px] font-normal text-[#FF8A3D]">{oferta.marca}</span>}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {estado === "agregado" ? (
          <Link href={`/${locale}/cart`} className="rounded-[8px] bg-[#1F7A4D] px-3 py-1.5 text-[12px] font-bold text-white">Agregado: ver carrito</Link>
        ) : (
          <button type="button" onClick={agregar} disabled={estado === "agregando"} className="rounded-[8px] bg-[#FF6A1A] px-3 py-1.5 text-[12px] font-bold text-white disabled:opacity-60">
            {estado === "agregando" ? "Agregando…" : "Comprar en HETNA"}
          </button>
        )}
        <Link href={`/${locale}/products/${oferta.handle}`} target="_blank" rel="noopener" className="text-[11px] text-[#C9D2E0] underline">Ver producto</Link>
      </div>
      {error && <p className="mt-1 text-[11px] text-[#FF8A8A]">{error}</p>}
    </div>
  )
}
