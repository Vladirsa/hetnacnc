// HETNA Panel → Pedidos: lo que hay que surtir primero; cada pedido abre su
// detalle aquí mismo (artículos, dirección y botones para contactar al cliente).
import { TS } from "@/i18n/TS"
import { Etiqueta, Pestanas, Tarjeta, Titulo, Vacio } from "@/components/hetna/panel/ui"
import { etiquetaEnvio, etiquetaPago, porSurtir } from "@/lib/panel/pedidos"
import { adminFetch, exigirPagina, fechaCorta, hace, pesos } from "@/lib/panel/sesion"

type Orden = { id: string; display_id: number; status: string; payment_status: string; fulfillment_status: string; total: number; currency_code: string; created_at: string; email?: string; customer?: { first_name?: string; last_name?: string } | null; items?: { title: string; quantity: number }[] }

export default async function PanelPedidos({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ f?: string }> }) {
  const { locale } = await params
  await exigirPagina(locale, "pedidos")
  const { f } = await searchParams
  let ordenes: Orden[] = [], error = ""
  try {
    const r = await adminFetch<{ orders: Orden[] }>("/admin/orders?limit=100&order=-created_at&fields=id,display_id,status,payment_status,fulfillment_status,total,currency_code,created_at,email,*customer,*items")
    ordenes = r.orders || []
  } catch (e) { error = (e as Error).message }
  const pendientes = ordenes.filter(porSurtir)
  // Por omisión, "Por surtir" si hay; si no, todos
  const filtro = f === "surtir" || f === "todos" ? f : pendientes.length ? "surtir" : "todos"
  const lista = filtro === "surtir" ? pendientes : ordenes.slice(0, 40)
  return (
    <div>
      <Pestanas base={`/${locale}/panel/pedidos`} actual={filtro} opciones={[{ clave: "surtir", nombre: "Por surtir", n: pendientes.length }, { clave: "todos", nombre: "Recientes" }]} />
      <Tarjeta>
        <Titulo><TS>{filtro === "surtir" ? "Pagados y sin enviar" : "Últimos pedidos"}</TS></Titulo>
        {error && <Vacio><TS>No pude leer los pedidos:</TS> <TS>{error}</TS></Vacio>}
        {!error && lista.length === 0 && <Vacio><TS>{filtro === "surtir" ? "Nada por surtir. ¡Al día!" : "Todavía no hay pedidos."}</TS></Vacio>}
        <ul className="divide-y divide-[#EFEDE6]">
          {lista.map((o) => {
            const p = etiquetaPago(o.payment_status)
            const e = etiquetaEnvio(o.fulfillment_status)
            const cliente = [o.customer?.first_name, o.customer?.last_name].filter(Boolean).join(" ") || o.email || ""
            return (
              <li key={o.id}>
                <a href={`/${locale}/panel/pedidos/${o.id}`} className="block py-3 active:bg-[#F8F7F2]">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="min-w-0 truncate text-[14px] font-extrabold text-[#142033]">#<TS>{o.display_id}</TS> <span className="font-semibold text-[#6B675C]">· <TS>{cliente}</TS></span></p>
                    <p className="shrink-0 text-[14px] font-black">{pesos(o.total, (o.currency_code || "mxn").toUpperCase())}</p>
                  </div>
                  <p className="mt-0.5 truncate text-[12px] text-[#6B675C]">{filtro === "surtir" ? hace(o.created_at) : fechaCorta(o.created_at)}<TS>{o.items?.length ? ` · ${o.items.slice(0, 2).map((i) => `${i.quantity}× ${i.title}`).join(", ")}${o.items.length > 2 ? "…" : ""}` : ""}</TS></p>
                  <div className="mt-1.5 flex items-center gap-1.5"><Etiqueta color={p[1]}><TS>{p[0]}</TS></Etiqueta><Etiqueta color={e[1]}><TS>{e[0]}</TS></Etiqueta><span className="ml-auto text-[#9A968B]">›</span></div>
                </a>
              </li>
            )
          })}
        </ul>
      </Tarjeta>
    </div>
  )
}
