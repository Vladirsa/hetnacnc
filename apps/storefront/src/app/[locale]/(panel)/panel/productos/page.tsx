// HETNA Panel → Productos: los productos que mandan los talleres para
// publicarse. Desde el celular se aprueban, se rechazan o se piden cambios.
import { TS } from "@/i18n/TS"
import { AccionesProducto } from "@/components/hetna/panel/Acciones"
import { Etiqueta, Pestanas, Tarjeta, Vacio } from "@/components/hetna/panel/ui"
import { puedeActuar } from "@/lib/panel/roles"
import { adminFetch, exigirPagina, hace } from "@/lib/panel/sesion"

type Producto = { id: string; title: string; handle?: string; status: string; thumbnail?: string | null; created_at?: string; updated_at?: string; variants?: { id: string }[] | null }

const ESTADOS = [["proposed", "Por aprobar"], ["published", "Publicados"], ["rejected", "Rechazados"], ["draft", "Borradores"]] as const
const COLOR: Record<string, "ambar" | "verde" | "rojo" | "gris"> = { proposed: "ambar", published: "verde", rejected: "rojo", draft: "gris" }

export default async function PanelProductos({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ f?: string; q?: string }> }) {
  const { locale } = await params
  const u = await exigirPagina(locale, "productos")
  const { f, q } = await searchParams
  const estado = ESTADOS.some(([k]) => k === f) ? f! : "proposed"
  const busca = String(q || "").trim().slice(0, 80)
  let lista: Producto[] = [], total = 0, error = ""
  try {
    const r = await adminFetch<{ products: Producto[]; count: number }>(`/admin/products?status[]=${estado}&limit=40&order=-updated_at&fields=id,title,handle,status,thumbnail,created_at,updated_at,variants.id${busca ? `&q=${encodeURIComponent(busca)}` : ""}`)
    lista = r.products || []
    total = r.count || lista.length
  } catch (e) { error = (e as Error).message }
  const actua = puedeActuar(u.rol, "productos")
  const nombre = Object.fromEntries(ESTADOS)
  return (
    <div>
      <Pestanas base={`/${locale}/panel/productos`} actual={estado} opciones={ESTADOS.map(([k, n]) => ({ clave: k, nombre: n, n: k === estado ? total : undefined }))} />
      <form className="mb-3 flex gap-2" action={`/${locale}/panel/productos`}>
        <input type="hidden" name="f" value={estado} />
        <input name="q" defaultValue={busca} type="search" enterKeyHint="search" placeholder="Buscar producto…" className="h-11 min-w-0 flex-1 rounded-xl border border-[#E7E4DC] bg-white px-3 text-[14px]" />
        <button className="h-11 rounded-xl bg-[#142033] px-4 text-[13px] font-bold text-white"><TS>Buscar</TS></button>
      </form>
      <Tarjeta>
        {error && <Vacio><TS>No pude leer los productos:</TS> <TS>{error}</TS></Vacio>}
        {!error && lista.length === 0 && <Vacio><TS>{estado === "proposed" && !busca ? "No hay productos por aprobar. ¡Al día!" : "No encontré productos."}</TS></Vacio>}
        <ul className="divide-y divide-[#EFEDE6]">
          {lista.map((p) => (
            <li key={p.id} className="py-3">
              <div className="flex gap-3">
                {p.thumbnail ? <img src={p.thumbnail} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-lg bg-[#F8F7F2] object-cover" /> : <span className="h-16 w-16 shrink-0 rounded-lg bg-[#F8F7F2]" />}
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-bold leading-snug text-[#142033]"><TS>{p.title}</TS></p>
                  <p className="mt-0.5 text-[12px] text-[#6B675C]"><TS>{hace(p.updated_at || p.created_at)}</TS><TS>{p.variants?.length ? ` · ${p.variants.length} variante(s)` : ""}</TS></p>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <Etiqueta color={COLOR[p.status] || "gris"}><TS>{nombre[p.status] || p.status}</TS></Etiqueta>
                    {p.status === "published" && p.handle && <a href={`/${locale}/products/${p.handle}`} target="_blank" rel="noreferrer" className="text-[12px] font-semibold text-[#C2560A]"><TS>Ver en la tienda →</TS></a>}
                  </div>
                </div>
              </div>
              {actua && p.status === "proposed" && <AccionesProducto id={p.id} />}
            </li>
          ))}
        </ul>
      </Tarjeta>
    </div>
  )
}
