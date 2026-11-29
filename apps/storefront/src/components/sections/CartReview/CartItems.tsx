"use client"

import { HttpTypes } from "@medusajs/types"

import { T } from "@/components/hetna/i18n/Idioma"
import { filterValidCartItems } from "@/lib/helpers/filter-valid-cart-items"

// Lo que se está comprando, agrupado por taller, dentro de la pasarela.
//
// Sin casillas, sin borrar y sin cambiar cantidades: a esta altura ya hay una
// sesión de pago abierta contra un monto, y mover el carrito aquí la invalida.
// Para cambiar algo se regresa al carrito, que es el botón de arriba.
export const CartItems = ({ cart }: { cart: HttpTypes.StoreCart | null }) => {
  if (!cart) return null

  const grupos = agruparPorTaller(cart)
  if (!grupos.length) return null

  const precio = (n: number) => new Intl.NumberFormat("es-MX", { style: "currency", currency: (cart.currency_code || "mxn").toUpperCase() }).format(n || 0)
  // Compacto, como en el resumen de Amazon o Mercado Libre: foto, nombre,
  // presentación y cantidad × precio, agrupado por quién lo envía.
  return (
    <section className="rounded-[16px] border border-[#E7E4DC] bg-white p-4" aria-label="Productos">
      <div className="flex flex-col gap-4">
        {grupos.map((grupo) => (
          <div key={grupo.seller.id}>
            <p className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-[#6B6A63]">
              <T>Envía</T> {grupo.seller.name}
            </p>
            <ul className="flex flex-col gap-3">
              {grupo.items.map((it) => (
                <li key={it.id} className="flex items-center gap-3">
                  <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-[10px] border border-[#EDEAE2] bg-white">
                    {it.thumbnail ? <img src={(() => { try { return decodeURIComponent(it.thumbnail) } catch { return it.thumbnail } })()} alt="" className="h-full w-full object-contain" loading="lazy" /> : null}
                    <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-[#142033] px-1 text-center text-[11px] font-bold leading-5 text-white">{it.quantity}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-[13.5px] font-semibold leading-snug text-[#111]">{it.product_title || it.title}</span>
                    {it.variant_title && it.variant_title !== "Única" && it.variant_title !== "Default" ? (
                      <span className="block truncate text-[12px] text-[#6B6A63]">{it.variant_title}</span>
                    ) : null}
                  </span>
                  <span className="shrink-0 text-[13.5px] font-bold text-[#111]">{precio((it.unit_price || 0) * it.quantity)}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}

function agruparPorTaller(cart: HttpTypes.StoreCart) {
  const porTaller = new Map<string, { seller: any; items: HttpTypes.StoreCartLineItem[] }>()

  filterValidCartItems(cart.items).forEach((item) => {
    const vendedor = (item as any).offer?.seller
    // "fleek" es el id centinela que el encabezado reconoce como "lo vende HETNA".
    const clave = vendedor?.id ?? "fleek"
    const seller = vendedor
      ? { ...vendedor, photo: vendedor.photo ?? vendedor.logo }
      : {
          name: "HETNA CNC",
          id: "fleek",
          handle: "",
          photo: "/logo-hetna.webp",
          created_at: new Date(),
        }

    if (!porTaller.has(clave)) porTaller.set(clave, { seller, items: [] })
    porTaller.get(clave)!.items.push(item)
  })

  return [...porTaller.values()]
}
