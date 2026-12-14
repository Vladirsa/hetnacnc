// HETNA Panel → detalle de un pedido, pensado para el celular: qué compró,
// a dónde va y botones para escribirle o llamarle al cliente.
import { TS } from "@/i18n/TS"
import { Etiqueta, Tarjeta, Titulo, Vacio } from "@/components/hetna/panel/ui"
import { etiquetaEnvio, etiquetaPago, telefonoWhatsApp } from "@/lib/panel/pedidos"
import { adminFetch, exigirPagina, fechaCorta, pesos } from "@/lib/panel/sesion"

type Direccion = { first_name?: string; last_name?: string; company?: string; address_1?: string; address_2?: string; city?: string; province?: string; postal_code?: string; country_code?: string; phone?: string } | null
type Orden = {
  id: string; display_id: number; status: string; payment_status: string; fulfillment_status: string; created_at: string; email?: string; currency_code: string
  total: number; subtotal?: number; shipping_total?: number; discount_total?: number; tax_total?: number
  customer?: { first_name?: string; last_name?: string; phone?: string } | null
  shipping_address?: Direccion
  shipping_methods?: { name?: string; amount?: number }[]
  items?: { id: string; title: string; variant_title?: string | null; quantity: number; unit_price: number; thumbnail?: string | null }[]
}

const ID = /^[\w-]+$/

export default async function PanelPedido({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params
  await exigirPagina(locale, "pedidos")
  let o: Orden | null = null, error = ""
  if (!ID.test(id)) error = "Pedido no válido."
  else {
    try {
      o = (await adminFetch<{ order: Orden }>(`/admin/orders/${id}?fields=id,display_id,status,payment_status,fulfillment_status,created_at,email,currency_code,total,subtotal,shipping_total,discount_total,tax_total,*customer,*shipping_address,*shipping_methods,*items`)).order
    } catch (e) { error = (e as Error).message }
  }
  const volver = <a href={`/${locale}/panel/pedidos`} className="mb-3 inline-block text-[13px] font-semibold text-[#C2560A]">‹ <TS>Pedidos</TS></a>
  if (!o) return <div>{volver}<Vacio><TS>No pude abrir el pedido:</TS> <TS>{error}</TS></Vacio></div>

  const moneda = (o.currency_code || "mxn").toUpperCase()
  const d = o.shipping_address
  const nombre = [d?.first_name || o.customer?.first_name, d?.last_name || o.customer?.last_name].filter(Boolean).join(" ") || o.email || "Cliente"
  const tel = d?.phone || o.customer?.phone || ""
  const wa = telefonoWhatsApp(tel)
  const msg = encodeURIComponent(`Hola ${nombre.split(" ")[0]}, te escribimos de HETNA CNC por tu pedido #${o.display_id}.`)
  const p = etiquetaPago(o.payment_status)
  const e = etiquetaEnvio(o.fulfillment_status)
  const SITIO = (process.env.NEXT_PUBLIC_BASE_URL || "https://hetnacnc.com").replace(/\/$/, "")
  const BTN = "flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-xl text-[13px] font-bold"

  return (
    <div className="grid gap-3">
      <div>{volver}</div>
      <Tarjeta>
        <div className="flex items-baseline justify-between">
          <p className="text-[18px] font-black text-[#142033]">#<TS>{o.display_id}</TS></p>
          <p className="text-[18px] font-black">{pesos(o.total, moneda)}</p>
        </div>
        <p className="text-[12px] text-[#6B675C]">{fechaCorta(o.created_at)}</p>
        <div className="mt-2 flex gap-1.5"><Etiqueta color={p[1]}><TS>{p[0]}</TS></Etiqueta><Etiqueta color={e[1]}><TS>{e[0]}</TS></Etiqueta>{o.status === "canceled" && <Etiqueta color="rojo"><TS>Pedido cancelado</TS></Etiqueta>}</div>
      </Tarjeta>

      <Tarjeta>
        <Titulo><TS>Cliente</TS></Titulo>
        <p className="text-[15px] font-bold text-[#142033]"><TS>{nombre}</TS></p>
        <p className="text-[12.5px] text-[#6B675C]"><TS>{[o.email, tel].filter(Boolean).join(" · ")}</TS></p>
        <div className="mt-3 flex gap-2">
          {wa && <a href={`https://wa.me/${wa}?text=${msg}`} target="_blank" rel="noreferrer" className={`${BTN} bg-[#25D366] text-white`}><TS>WhatsApp</TS></a>}
          {tel && <a href={`tel:${tel.replace(/[^\d+]/g, "")}`} className={`${BTN} bg-[#142033] text-white`}><TS>Llamar</TS></a>}
          {o.email && <a href={`mailto:${o.email}?subject=${encodeURIComponent(`Tu pedido #${o.display_id} en HETNA CNC`)}`} className={`${BTN} bg-[#F3F2EE] text-[#142033]`}><TS>Correo</TS></a>}
        </div>
      </Tarjeta>

      <Tarjeta>
        <Titulo><TS>Artículos</TS></Titulo>
        <ul className="divide-y divide-[#EFEDE6]">
          {(o.items || []).map((i) => (
            <li key={i.id} className="flex items-center gap-3 py-2.5">
              {i.thumbnail ? <img src={i.thumbnail} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-lg bg-[#F8F7F2] object-cover" /> : <span className="h-12 w-12 shrink-0 rounded-lg bg-[#F8F7F2]" />}
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] font-bold leading-snug text-[#142033]"><TS>{i.title}</TS></p>
                <p className="text-[12px] text-[#6B675C]"><TS>{i.variant_title ? `${i.variant_title} · ` : ""}</TS><TS>{`${i.quantity} × ${pesos(i.unit_price, moneda)}`}</TS></p>
              </div>
              <p className="shrink-0 text-[13.5px] font-bold">{pesos(i.unit_price * i.quantity, moneda)}</p>
            </li>
          ))}
        </ul>
        <dl className="mt-2 grid grid-cols-2 gap-y-1 border-t border-[#EFEDE6] pt-2 text-[12.5px]">
          {typeof o.subtotal === "number" && <><dt className="text-[#6B675C]"><TS>Subtotal</TS></dt><dd className="text-right">{pesos(o.subtotal, moneda)}</dd></>}
          {typeof o.shipping_total === "number" && <><dt className="text-[#6B675C]"><TS>Envío</TS></dt><dd className="text-right">{pesos(o.shipping_total, moneda)}</dd></>}
          {!!o.discount_total && <><dt className="text-[#6B675C]"><TS>Descuento</TS></dt><dd className="text-right">−{pesos(o.discount_total, moneda)}</dd></>}
          <dt className="font-bold"><TS>Total</TS></dt><dd className="text-right font-black">{pesos(o.total, moneda)}</dd>
        </dl>
      </Tarjeta>

      <Tarjeta>
        <Titulo><TS>Envío</TS></Titulo>
        {d ? (
          <p className="text-[13px] leading-relaxed text-[#40403A]">
            <TS>{[d.company, d.address_1, d.address_2].filter(Boolean).join(", ")}</TS><br />
            <TS>{[d.postal_code, d.city, d.province, (d.country_code || "").toUpperCase()].filter(Boolean).join(", ")}</TS>
          </p>
        ) : <p className="text-[13px] text-[#6B675C]"><TS>Sin dirección de envío.</TS></p>}
        {!!o.shipping_methods?.length && <p className="mt-1 text-[12px] text-[#6B675C]"><TS>{o.shipping_methods.map((m) => m.name).filter(Boolean).join(", ")}</TS></p>}
        {d?.address_1 && (
          <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([d.address_1, d.postal_code, d.city, d.province].filter(Boolean).join(", "))}`} target="_blank" rel="noreferrer" className="mt-2 inline-block text-[12.5px] font-semibold text-[#C2560A]"><TS>Ver en el mapa →</TS></a>
        )}
      </Tarjeta>

      <a href={`${SITIO}/dashboard/orders/${o.id}`} target="_blank" rel="noreferrer" className="text-center text-[12px] font-semibold text-[#C2560A]"><TS>Abrir en el dashboard completo →</TS></a>
    </div>
  )
}
