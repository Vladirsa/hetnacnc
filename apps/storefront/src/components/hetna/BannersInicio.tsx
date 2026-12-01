// Los 2 banners del inicio, debajo de la portada (pedido de Vlado, 30 nov 2026).
// Fijos (sin carrusel que gire solo): la portada se sigue entendiendo en 5
// segundos y los dos se ven. Cambian solos cada mes:
//   1. Si en Publicidad (/dashboard/publicidad) hay banners vigentes en el
//      espacio «inicio_banners» (los que genera el módulo cada mes o los que
//      suba el dueño), salen ésos, por su orden.
//   2. Si no, los del calendario del mes (lib/hetna/banners-mes.ts) con la foto
//      de un producto real de la tienda.
import { TS } from "@/i18n/TS"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { bannersDelMes, type BannerMes } from "@/lib/hetna/banners-mes"
import { listProducts } from "@/lib/data/products"
import { piezasDe } from "@/lib/publicidad/consultas"
import type { Pieza } from "@/lib/publicidad/tipos"

import { EnlacePub, EtiquetaPublicidad, ImagenPieza } from "./publicidad/PiezasBase"
import PubVista from "./publicidad/PubVista"

const TONOS: Record<BannerMes["tono"], string> = {
  naranja: "from-[#C2560A] to-[#E07A2C]",
  azul: "from-[#142033] to-[#24406b]",
  verde: "from-[#1E6B3A] to-[#2E8B57]",
  rojo: "from-[#A3162B] to-[#D2384F]",
  morado: "from-[#4B2A7B] to-[#6E45A8]",
}

async function fotoDe(locale: string, q?: string): Promise<string | null> {
  if (!q) return null
  try {
    const { response } = await listProducts({ countryCode: locale, queryParams: { q, limit: 6 } as never })
    const p = response.products.find((x) => x.thumbnail)
    return p?.thumbnail || null
  } catch {
    return null
  }
}

function BannerPropio({ b, foto, primero }: { b: BannerMes; foto: string | null; primero: boolean }) {
  return (
    <LocalizedClientLink
      href={b.liga}
      className={`group relative flex min-h-[200px] overflow-hidden rounded-[18px] bg-gradient-to-br ${TONOS[b.tono]} text-white no-underline shadow-[0_10px_30px_-14px_rgba(20,32,51,0.5)] sm:min-h-[230px]`}
    >
      <div className="relative z-10 flex w-[62%] flex-col justify-center gap-1.5 p-5 sm:p-7">
        <span className="text-[11.5px] font-bold uppercase tracking-[0.12em] text-white/85"><TS>{b.etiqueta}</TS></span>
        <span className="font-display text-[22px] font-extrabold leading-[1.1] sm:text-[28px]"><TS>{b.titulo}</TS></span>
        <span className="text-[13.5px] leading-snug text-white/90 sm:text-[14.5px]"><TS>{b.texto}</TS></span>
        {b.cupon && (
          <span className="mt-1 text-[12px] leading-snug text-white/90">
            <span className="mr-1 inline-block rounded-md border border-dashed border-white/80 px-1.5 py-0.5 font-mono font-bold tracking-wider text-white">{b.cupon.codigo}</span>
            <TS>{b.cupon.condiciones}</TS>
          </span>
        )}
        <span className="mt-2 inline-flex w-fit items-center rounded-full bg-white px-4 py-2 text-[13.5px] font-bold text-[#142033] transition group-hover:translate-x-0.5">
          <TS>{b.boton}</TS> →
        </span>
      </div>
      <div className="absolute inset-y-0 right-0 w-[45%]">
        {foto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={foto}
            alt=""
            width={360}
            height={360}
            loading={primero ? "eager" : "lazy"}
            fetchPriority={primero ? "high" : "auto"}
            className="absolute inset-0 h-full w-full object-cover opacity-95 [mask-image:linear-gradient(to_right,transparent,black_35%)]"
          />
        ) : (
          <svg aria-hidden="true" viewBox="0 0 200 200" className="absolute -right-10 top-1/2 h-[260px] w-[260px] -translate-y-1/2 opacity-15">
            <circle cx="100" cy="100" r="80" fill="none" stroke="white" strokeWidth="18" strokeDasharray="22 16" />
            <circle cx="100" cy="100" r="28" fill="white" />
          </svg>
        )}
      </div>
    </LocalizedClientLink>
  )
}

// Texto escrito por la página encima de la foto (opción «Escribir el texto
// encima de la imagen» en Publicidad, 30 nov 2026): así se cambia la promoción
// desde el panel sin editar la imagen. Va a la izquierda, sobre un degradado
// oscuro para que se lea con cualquier foto.
function TextoEncima({ p }: { p: Pieza }) {
  return (
    <div className="absolute inset-0 z-10 flex items-center bg-[linear-gradient(90deg,rgba(20,32,51,0.92)_0%,rgba(20,32,51,0.75)_45%,rgba(20,32,51,0)_80%)] text-white">
      <div className="flex w-[70%] flex-col gap-1.5 p-5 sm:w-[62%] sm:p-7">
        {p.titulo && <span className="font-display text-[20px] font-extrabold leading-[1.1] sm:text-[28px]"><TS>{p.titulo}</TS></span>}
        {p.subtitulo && <span className="text-[13px] leading-snug text-white/90 sm:text-[14.5px]"><TS>{p.subtitulo}</TS></span>}
        {p.boton && (
          <span className="mt-2 inline-flex w-fit items-center rounded-full bg-white px-4 py-2 text-[13px] font-bold text-[#142033] sm:text-[13.5px]">
            <TS>{p.boton}</TS> →
          </span>
        )}
      </div>
    </div>
  )
}

export default async function BannersInicio({ locale }: { locale: string }) {
  const piezas = (await piezasDe("inicio_banners").catch(() => [])).slice(0, 2)
  if (piezas.length) {
    return (
      <section className="px-4 pt-4 lg:px-16" aria-label="Promociones del mes">
        <div className={`grid gap-4 ${piezas.length > 1 ? "md:grid-cols-2" : ""}`}>
          {piezas.map((p, i) => (
            <EnlacePub key={p.id} id={p.id} publicidad={p.es_publicidad} className="relative block aspect-[1200/520] overflow-hidden rounded-[18px] bg-[#F4F1EA]">
              <ImagenPieza p={p} prioridad={i === 0} sizes="(min-width: 768px) 50vw, 100vw" />
              {p.texto_encima && (p.titulo || p.subtitulo || p.boton) && <TextoEncima p={p} />}
              {p.es_publicidad && <EtiquetaPublicidad />}
            </EnlacePub>
          ))}
        </div>
        <PubVista ids={piezas.map((p) => p.id)} />
      </section>
    )
  }
  const [b1, b2] = bannersDelMes()
  const [f1, f2] = await Promise.all([fotoDe(locale, b1.busqueda), fotoDe(locale, b2.busqueda)])
  return (
    <section className="px-4 pt-4 lg:px-16" aria-label="Promociones del mes">
      <div className="grid gap-4 md:grid-cols-2">
        <BannerPropio b={b1} foto={f1} primero />
        <BannerPropio b={b2} foto={f2} primero={false} />
      </div>
    </section>
  )
}
