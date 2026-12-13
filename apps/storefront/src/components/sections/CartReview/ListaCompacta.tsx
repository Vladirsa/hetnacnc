"use client"

// Lo que se compra, en renglones compactos (foto, nombre, presentación y
// cantidad × precio), como en el checkout de AliExpress. Sin cambiar cantidades:
// a esta altura ya puede haber una sesión de pago abierta contra un monto.
import { HttpTypes } from "@medusajs/types"

const foto = (u?: string | null) => {
  if (!u) return ""
  try { return decodeURIComponent(u) } catch { return u }
}

export const ListaCompacta = ({ items, moneda }: { items: HttpTypes.StoreCartLineItem[]; moneda?: string }) => {
  const precio = (n: number) =>
    new Intl.NumberFormat("es-MX", { style: "currency", currency: (moneda || "mxn").toUpperCase() }).format(n || 0)
  if (!items.length) return null
  return (
    <ul className="flex flex-col gap-3">
      {items.map((it) => {
        // Ronda 20 (Beto): la miniatura salía vacía cuando el renglón no traía
        // thumbnail; se usa la de la variante o la del producto.
        const img = it.thumbnail || (it.variant as any)?.thumbnail || (it.variant as any)?.images?.[0]?.url || (it as any).product?.thumbnail
        return (
        <li key={it.id} className="flex items-center gap-3">
          <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-[12px] border border-[#EDEAE2] bg-white">
            {img ? <img src={foto(img)} alt="" className="h-full w-full object-contain" loading="lazy" /> : <img src="/images/placeholder.svg" alt="" className="m-auto h-8 w-8 opacity-30" />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="line-clamp-3 break-words text-[14.5px] font-semibold leading-snug text-[#111]">{it.product_title || it.title}</span>
            <span className="block text-[12.5px] text-[#6B6A63]">
              {it.variant_title && !["Única", "Default", "Default variant"].includes(it.variant_title) ? `${it.variant_title} · ` : ""}
              Cantidad {it.quantity}
            </span>
          </span>
          <span className="shrink-0 text-[15px] font-bold text-[#111]">{precio((it.unit_price || 0) * it.quantity)}</span>
        </li>
        )
      })}
    </ul>
  )
}
