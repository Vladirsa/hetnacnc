// Lo de abajo de la columna lateral de /cotizar (pedido del dueño, dic 2026:
// «no hay que dejar espacios libres»). El formulario es largo; a su lado van
// productos de la tienda para el proyecto y talleres de la red, y al final el
// cuadro para que un taller se afilie.
import { TS } from "@/i18n/TS"
import { traductor } from "@/i18n/servidor"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { listProducts } from "@/lib/data/products"
import { precioMinimo } from "@/lib/helpers/filtrar-listado"
import type { Taller } from "@/lib/hetna/talleres"

const pesos = (n: number) => `$${n.toLocaleString("es-MX", { maximumFractionDigits: 0 })}`

async function productosTienda(locale: string) {
  try {
    const { response } = await listProducts({ countryCode: locale, queryParams: { limit: 24, order: "-created_at" } })
    return response.products.filter((p) => p.handle && precioMinimo(p) !== null).slice(0, 4)
  } catch {
    return []
  }
}

export async function LateralCotizar({ locale, talleres }: { locale: string; talleres: Taller[] }) {
  const [productos, t] = await Promise.all([productosTienda(locale), traductor()])
  // primero los verificados y fundadores, luego los mejor calificados
  const destacados = talleres
    .filter((t) => t.handle && t.nombre)
    .sort((a, b) => Number(b.verificado) - Number(a.verificado) || Number(b.fundador) - Number(a.fundador) || (b.perfil?.calificacion || 0) - (a.perfil?.calificacion || 0))
    .slice(0, 4)
  return (
    <>
      {productos.length > 0 && (
        <section className="rounded-2xl border border-[#E7E4DC] bg-white p-4" aria-label={t("De la tienda para tu proyecto")}>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[#6B6A63]"><TS>De la tienda para tu proyecto</TS></p>
            <LocalizedClientLink href="/tienda" className="text-[12px] font-semibold text-[#C2560A]"><TS>Ver todo →</TS></LocalizedClientLink>
          </div>
          <div className="grid gap-2">
            {productos.map((p) => {
              const precio = precioMinimo(p)
              return (
                <LocalizedClientLink key={p.id} href={`/products/${p.handle}`} className="flex items-center gap-3 rounded-xl p-1.5 hover:bg-[#F8F7F2]">
                  {p.thumbnail ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.thumbnail} alt="" width={56} height={56} loading="lazy" className="h-14 w-14 shrink-0 rounded-lg object-cover" />
                  ) : (
                    <span className="grid h-14 w-14 shrink-0 place-items-center rounded-lg bg-[#142033] text-[16px] font-bold text-[#FFC53D]">{(p.title || "?").slice(0, 1)}</span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-[13px] font-semibold leading-snug text-[#142033]">{p.title}</span>
                    {precio !== null && <span className="text-[12.5px] font-bold text-[#C2560A]">{precio > 0 ? pesos(precio) : <TS>Gratis</TS>}</span>}
                  </span>
                </LocalizedClientLink>
              )
            })}
          </div>
        </section>
      )}
      {destacados.length > 0 && (
        <section className="rounded-2xl border border-[#E7E4DC] bg-white p-4" aria-label={t("Talleres de la red")}>
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-[#6B6A63]"><TS>Talleres de la red</TS></p>
          <div className="grid gap-1.5">
            {destacados.map((t) => {
              const lugar = [t.perfil?.ciudad, t.perfil?.estado].filter(Boolean).join(", ")
              return (
                <LocalizedClientLink key={t.id} href={`/talleres/${t.handle}`} className="flex items-center gap-2.5 rounded-xl p-1.5 hover:bg-[#F8F7F2]">
                  <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-[#F4F1EA] text-[14px] font-bold text-[#142033]">
                    {t.logo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={t.logo} alt="" width={36} height={36} loading="lazy" className="h-full w-full object-cover" />
                    ) : (
                      t.nombre.slice(0, 1).toUpperCase()
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-[#142033]">{t.nombre}</span>
                    <span className="block truncate text-[11.5px] text-[#6B6A63]">
                      {lugar}
                      {t.perfil?.calificacion ? ` · ★ ${t.perfil.calificacion.toFixed(1)}` : ""}
                      {t.verificado ? " · ✓" : ""}
                    </span>
                  </span>
                </LocalizedClientLink>
              )
            })}
          </div>
        </section>
      )}
      <LocalizedClientLink href="/talleres/unete" className="rounded-2xl bg-[#FF6A1A] p-5 text-white transition hover:-translate-y-0.5">
        <p className="font-bold"><TS>¿Tienes taller CNC? →</TS></p>
        <p className="mt-1 text-sm text-white/90"><TS>Recibe trabajos de clientes de tu ciudad: cocinas, muebles y piezas listas para cortar.</TS></p>
      </LocalizedClientLink>
    </>
  )
}
