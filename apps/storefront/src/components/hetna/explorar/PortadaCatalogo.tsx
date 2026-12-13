// Portada de /categories (opción C que eligió Vlado, 29 nov 2026):
//   - Banner publicitario grande: el anuncio pagado del espacio "listado_productos"
//     si hay uno vigente; si no, la promo propia de Taller Fundador con una liga
//     para anunciarse.
//   - Dos tarjetas al lado: la biblioteca de planos gratis y "Pide que te lo fabriquen".
//   - Buscador grande (GET normal: funciona sin JavaScript) con selector de tipo.
//   - Atajos por tipo con su conteo real.
// Las filas por sección (FilasCatalogo) y el catálogo completo van debajo.
import { TS } from "@/i18n/TS"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import AnunciosEspacio from "@/components/hetna/publicidad/AnunciosEspacio"
import { piezasDe } from "@/lib/publicidad/consultas"
import { PESTANAS, type ResultadoExplorar } from "@/lib/hetna/explorar"
import { cajasRuedas, svgArmado } from "@/lib/planos/dibujo"
import type { Plano } from "@/lib/planos/modelos"

const ESPACIO = "listado_productos"

function BannerPropio() {
  return (
    <div className="relative flex min-h-[200px] sm:min-h-[260px] items-center overflow-hidden rounded-[18px] bg-[linear-gradient(115deg,#142033_0%,#1E2E48_55%,#B34D07_140%)] p-7 text-white sm:p-10 lg:min-h-[300px]">
      {/* Franjas como el corte de una hoja en diagonal */}
      <svg aria-hidden className="pointer-events-none absolute right-0 top-0 h-full w-[60%] opacity-[0.18]" viewBox="0 0 600 300" preserveAspectRatio="none">
        {Array.from({ length: 14 }, (_, i) => (
          <path key={i} d={`M${i * 48} 300 l180 -300`} stroke="#E8792B" strokeWidth="18" />
        ))}
      </svg>
      <div className="relative max-w-[600px]">
        <p className="m-0 font-mono text-[11.5px] uppercase tracking-[0.14em] text-[#F2A65A]"><TS>Taller Fundador · lugares limitados</TS></p>
        <p className="font-display m-0 mt-3 text-[34px] font-bold uppercase leading-[0.95] sm:text-[46px]">
          <TS>Tu taller en HETNA:</TS>
          <br />
          <TS>3 meses de Pro gratis</TS>
        </p>
        <p className="m-0 mt-3 text-[15.5px] text-[#D8DDE5]"><TS>Después, plan Taller a $299 al mes congelado de por vida.</TS></p>
        <div className="mt-5 flex flex-wrap gap-3">
          <LocalizedClientLink href="/talleres/fundadores" className="inline-flex h-11 items-center rounded-[10px] bg-[#B34D07] px-5 text-[15px] font-bold text-white hover:bg-[#9A4206]">
            <TS>Quiero mi lugar</TS>
          </LocalizedClientLink>
          <LocalizedClientLink href="/talleres/unete" className="inline-flex h-11 items-center rounded-[10px] border-[1.5px] border-white px-5 text-[15px] font-bold text-white hover:bg-white/10">
            <TS>Ver planes</TS>
          </LocalizedClientLink>
        </div>
      </div>
      <LocalizedClientLink
        href={`/anunciate?espacio=${ESPACIO}#comprar`}
        className="absolute right-4 top-3 font-mono text-[10.5px] uppercase tracking-[0.12em] text-white/60 hover:text-white"
      >
        <TS>Anuncia tu negocio aquí</TS>
      </LocalizedClientLink>
    </div>
  )
}

export default async function PortadaCatalogo({
  r,
  locale,
  query,
  planos,
}: {
  r: ResultadoExplorar
  locale: string
  query: string
  planos: Plano[]
}) {
  const hayAnuncio = (await piezasDe(ESPACIO).catch(() => [])).length > 0
  const muestra = planos[0]
  const chips = [
    { nombre: "Planos de muebles", n: planos.length, href: "/planos" },
    ...PESTANAS.filter((p) => p.id !== "todo" && r.totales[p.id] > 0).map((p) => ({
      nombre: p.nombre,
      n: r.totales[p.id],
      href: `/categories?tipo=${p.id}`,
    })),
  ]
  return (
    <section aria-label="Portada del catálogo" data-testid="portada-catalogo">
      <div className="grid gap-5 lg:grid-cols-[2fr_1fr]">
        {/* Ronda 21 (hector): en el celular el banner para talleres ocupaba toda la pantalla
            antes de las categorías; ahí va al final, después de las categorías */}
        <div className="hidden lg:block">{hayAnuncio ? <AnunciosEspacio espacio={ESPACIO} /> : <BannerPropio />}</div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-1">
          {planos.length > 0 && (
            <LocalizedClientLink href="/planos" className="group flex items-center gap-4 rounded-[18px] border border-[#E7E4DC] bg-white p-5 hover:border-[#B34D07]">
              {muestra && (
                <span
                  aria-hidden
                  className="flex h-[96px] w-[110px] shrink-0 items-center justify-center rounded-xl bg-[#F6F1E7] p-2 [&_svg]:max-h-full [&_svg]:w-auto"
                  dangerouslySetInnerHTML={{ __html: svgArmado(muestra.piezas, muestra.nombre, cajasRuedas(muestra.piezas, muestra.ruedas)) }}
                />
              )}
              <span>
                <span className="block font-mono text-[11px] uppercase tracking-[0.14em] text-[#6B6A63]"><TS>Biblioteca gratis</TS></span>
                <span className="font-display mt-1 block text-[26px] font-bold uppercase leading-none text-[#142033]">
                  <TS>{planos.length}</TS> <TS>planos de muebles</TS>
                </span>
                <span className="mt-2 block text-[14px] font-bold text-[#B34D07] group-hover:underline"><TS>Descargar →</TS></span>
              </span>
            </LocalizedClientLink>
          )}
          <LocalizedClientLink href="/cotizar" className="group flex flex-col justify-center rounded-[18px] bg-[#B34D07] p-5 text-white hover:bg-[#9A4206]">
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#FFE0C8]"><TS>¿No encuentras lo que buscas?</TS></span>
            <span className="font-display mt-1 text-[26px] font-bold uppercase leading-none"><TS>Pide que te lo fabriquen</TS></span>
            <span className="mt-2 text-[14.5px] font-bold group-hover:underline"><TS>Cotizar un trabajo →</TS></span>
          </LocalizedClientLink>
        </div>
      </div>

      {/* Buscador grande: formulario GET normal */}
      <form method="get" action={`/${locale}/categories`} role="search" className="mt-6 flex h-[58px] max-w-[820px] items-center rounded-[14px] border-2 border-[#142033] bg-white pl-4 pr-1.5 shadow-[0_10px_30px_rgba(20,32,51,0.10)]">
        <span aria-hidden className="text-[20px] text-[#142033]">⌕</span>
        <input
          name="query"
          defaultValue={query}
          placeholder='¿Qué buscas? Ej. "librero", "corte láser acrílico", "fresa 6 mm"'
          aria-label="Buscar en el catálogo"
          className="h-full min-w-0 flex-1 bg-transparent px-3 text-[16px] outline-none placeholder:text-[#8A887F]"
        />
        <select name="tipo" aria-label="Dónde buscar" defaultValue="" className="hidden h-[44px] border-l border-[#E7E4DC] bg-transparent px-3 text-[14px] text-[#40403A] sm:block">
          <option value="">Todo</option>
          {PESTANAS.filter((p) => p.id !== "todo").map((p) => (
            <option key={p.id} value={p.id}>
              {p.nombre}
            </option>
          ))}
        </select>
        <button type="submit" className="h-[44px] shrink-0 rounded-[10px] bg-[#B34D07] px-5 text-[15px] font-bold text-white hover:bg-[#9A4206]">
          <TS>Buscar</TS>
        </button>
      </form>

      <ul className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        {chips.map((c, i) => (
          <li key={c.href} className="shrink-0">
            <LocalizedClientLink
              href={c.href}
              className={`inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-[13px] font-bold ${
                i === 0 ? "border-[#142033] bg-[#142033] text-white" : "border-[#D4D9DF] bg-white text-[#1E2329] hover:border-[#142033]"
              }`}
            >
              <TS>{c.nombre}</TS>
              <span className={`font-mono text-[12px] font-normal ${i === 0 ? "text-white/70" : "text-[#8A8F96]"}`}><TS>{c.n}</TS></span>
            </LocalizedClientLink>
          </li>
        ))}
      </ul>
      <div className="mt-6 lg:hidden">{hayAnuncio ? <AnunciosEspacio espacio={ESPACIO} /> : <BannerPropio />}</div>
    </section>
  )
}
