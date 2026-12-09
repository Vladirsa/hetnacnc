import { metaEnIdioma, traductor } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"
import { Suspense } from "react"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { buscarModelos } from "@/lib/modelos3d/buscar"
import { ligasExternas, limpiarConsulta } from "@/lib/modelos3d/fuentes"

// Modelos 3D gratis: busca en Sketchfab y Poly Haven (búsqueda pública, sin llave) y liga a la
// búsqueda de los sitios de impresión 3D que no la tienen. Cada modelo se abre en su sitio, con su
// autor y su licencia; HETNA no guarda ni vuelve a publicar los archivos. Lógica en lib/modelos3d.

const URL_BASE = "https://hetnacnc.com/mx/modelos-3d-gratis"
const SUGERENCIAS = ["engrane", "maceta", "llavero", "soporte celular", "calavera", "silla", "dragón", "organizador"]

type Props = { searchParams: Promise<{ q?: string | string[] }> }

async function metadataEs({ searchParams }: Props): Promise<Metadata> {
  const limpia = limpiarConsulta((await searchParams).q)
  const q = limpia.length >= 2 ? limpia : ""
  return {
    title: q ? `Modelos 3D gratis de "${q}"` : "Buscador de modelos 3D gratis: Sketchfab, Poly Haven, Printables y más",
    description:
      "Busca modelos 3D gratis en español: resultados de Sketchfab y Poly Haven con su licencia y autor, y ligas a Printables, Thingiverse, Cults3D y MyMiniFactory para imprimir en 3D. Si no tienes impresora, un taller de HETNA te lo imprime.",
    alternates: { canonical: URL_BASE },
    // cada búsqueda es una página distinta: que los buscadores indexen sólo la principal (y no gasten las
    // consultas de las fuentes desde el servidor)
    ...(q ? { robots: { index: false, follow: true } } : {}),
  }
}

export async function generateMetadata(props: Props) {
  return metaEnIdioma(await metadataEs(props))
}

export default async function Modelos3DGratis({ searchParams }: Props) {
  const limpia = limpiarConsulta((await searchParams).q)
  const q = limpia.length >= 2 ? limpia : ""
  const t = await traductor()
  return (
    <main className="w-full bg-[#FAF9F6]">
      <div className="mx-auto w-full max-w-[1180px] px-4 py-8 lg:px-6">
        <header className="rounded-3xl bg-[#142033] p-7 text-white sm:p-10">
          <p className="m-0 text-[13px] font-bold uppercase tracking-wider text-[#FF9F57]"><TS>Biblioteca HETNA · Recursos gratis</TS></p>
          <h1 className="font-display mt-2 text-[30px] font-bold leading-tight sm:text-[40px]"><TS>Buscador de modelos 3D gratis</TS></h1>
          <p className="mt-3 max-w-[760px] text-[16px] text-white/85">
            <TS>Escribe lo que buscas en español. Te mostramos modelos gratis de Sketchfab y Poly Haven con su autor y su licencia, y ligas para buscar lo mismo en los sitios de impresión 3D.</TS>
          </p>
          <p className="mt-3 max-w-[760px] text-[15px] text-white/85">
            <TS>¿Buscas planos para router o láser?</TS>{" "}
            <LocalizedClientLink href="/categories?tipo=disenos" className="font-semibold text-[#FF9F57] underline">
              <TS>Ver los diseños gratis de HETNA (DXF y SVG)</TS>
            </LocalizedClientLink>{" "}
            <TS>— se descargan con tu cuenta gratis.</TS>
          </p>
          <form method="get" action="#resultados" className="mt-5 flex max-w-[640px] gap-2" role="search">
            <input
              type="search"
              name="q"
              defaultValue={q}
              maxLength={60}
              placeholder={t("Ej.: engrane, maceta, llavero…")}
              aria-label={t("Qué modelo buscas")}
              className="min-w-0 flex-1 rounded-[12px] border-0 bg-white px-4 py-3 text-[16px] text-[#1B1B18] outline-none focus:ring-2 focus:ring-[#FF6A1A]"
            />
            <button type="submit" className="rounded-[12px] bg-[#FF6A1A] px-5 py-3 text-[15px] font-bold text-white hover:bg-[#E65C12]">
              <TS>Buscar</TS>
            </button>
          </form>
          <div className="mt-3 flex flex-wrap gap-2">
            {SUGERENCIAS.map((s) => (
              <a key={s} href={`?q=${encodeURIComponent(t(s))}#resultados`} className="rounded-full bg-white/10 px-3 py-1 text-[13px] text-white/85 hover:bg-white/20">
                {t(s)}
              </a>
            ))}
          </div>
        </header>

        <LocalizedClientLink href="/cotizar/impresion-3d" className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F2C9A5] bg-[#FFF8F1] p-4 hover:border-[#FF6A1A]">
          <span className="text-[14.5px] text-[#1B1B18]">
            <b><TS>¿Encontraste tu modelo y no tienes impresora 3D?</TS></b> <TS>Súbelo y un taller de HETNA te lo imprime y te lo manda.</TS>
          </span>
          <span className="rounded-[10px] bg-[#C2560A] px-4 py-2 text-[14px] font-bold text-white"><TS>Cotizar impresión</TS></span>
        </LocalizedClientLink>

        {/* Ronda 16 (kevin): al tocar un chip los resultados quedaban fuera de la pantalla */}
        <div id="resultados" className="scroll-mt-24" />
        {q ? (
          <Suspense key={q} fallback={<p className="mt-8 text-[15px] text-[#6B6A63]"><TS>Buscando modelos…</TS></p>}>
            <Resultados q={q} />
          </Suspense>
        ) : (
          <p className="mt-8 text-[15px] text-[#6B6A63]"><TS>Escribe arriba qué modelo buscas o toca una sugerencia.</TS></p>
        )}

        {q && <OtrosSitios q={q} />}

        <section className="mt-10 rounded-2xl border border-[#E7E4DC] bg-white p-5 text-[13.5px] leading-relaxed text-[#40403A]">
          <h2 className="m-0 text-[16px] font-bold text-[#142033]"><TS>Antes de usar un modelo</TS></h2>
          <ul className="mt-2 list-disc pl-5">
            <li><TS>Cada modelo es de su autor y se baja en su sitio original. Revisa ahí la licencia: algunas no permiten vender lo que imprimas (las que dicen NonCommercial o NC).</TS></li>
            <li><TS>Sketchfab y Poly Haven son modelos para render y animación (glTF, FBX). Para imprimir en 3D suelen servir mejor Printables y Thingiverse (STL, 3MF).</TS></li>
            <li><TS>HETNA no guarda ni vuelve a publicar estos archivos: sólo te ayuda a encontrarlos.</TS></li>
          </ul>
          <p className="m-0 mt-3 text-[12.5px] text-[#6B6A63]">
            <TS>Resultados de Sketchfab y Powered by Poly Haven (modelos CC0).</TS>
          </p>
        </section>
      </div>
    </main>
  )
}

async function Resultados({ q }: { q: string }) {
  const r = await buscarModelos(q)
  return (
    <section className="mt-8">
      <h2 className="font-display m-0 text-[22px] font-bold text-[#142033]">
        <TS>{r.modelos.length ? `${r.modelos.length} modelos gratis para "${r.consulta}"` : `Sin resultados para "${r.consulta}" en Sketchfab y Poly Haven`}</TS>
      </h2>
      {r.enIngles && (
        <p className="m-0 mt-1 text-[13px] text-[#6B6A63]">
          <TS>{`También buscamos "${r.enIngles}" (casi todo está en inglés).`}</TS>
        </p>
      )}
      {r.fallaron.map((f) => (
        <p key={f} className="m-0 mt-1 text-[13px] text-[#8A1C1C]">
          <TS>{`${f} no respondió esta vez; prueba de nuevo en un momento.`}</TS>
        </p>
      ))}
      <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {r.modelos.map((m) => (
          <article key={m.id} className="flex flex-col overflow-hidden rounded-2xl border border-[#E7E4DC] bg-white">
            <a href={m.url} target="_blank" rel="noopener noreferrer nofollow" className="group block">
              <div className="aspect-[4/3] w-full overflow-hidden bg-[#F4F2EC]">
                {m.miniatura ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={m.miniatura} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover transition group-hover:scale-[1.03]" />
                ) : (
                  // portada de HETNA si no hay miniatura (hoy, Sketchfab: no permite usar las suyas en un sitio comercial sin permiso)
                  <div className="flex h-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#142033] to-[#2F4A70] text-white/90">
                    <svg viewBox="0 0 24 24" className="h-10 w-10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true">
                      <path d="M12 2.8 20 7.2v9.6L12 21.2 4 16.8V7.2L12 2.8Z" />
                      <path d="M4 7.2 12 11.6l8-4.4M12 11.6v9.6" />
                    </svg>
                    <span className="text-[12.5px] font-semibold"><TS>{`Ver en ${m.fuente}`}</TS> <span aria-hidden="true">↗</span></span>
                  </div>
                )}
              </div>
              <div className="p-3 pb-1">
                <h3 className="m-0 line-clamp-2 text-[14.5px] font-bold leading-snug text-[#142033] group-hover:text-[#B34D07]">{m.titulo}</h3>
              </div>
            </a>
            <div className="flex flex-1 flex-col gap-1 px-3 pb-3 text-[12.5px] text-[#6B6A63]">
              {m.autor && <span className="line-clamp-1">{m.autor}</span>}
              <span>
                {m.fuente} · <span className={m.comercial ? "font-semibold text-[#16794F]" : ""}>{m.licencia}</span>
              </span>
              {m.comercial ? (
                <LocalizedClientLink href="/cotizar/impresion-3d" className="mt-auto pt-2 text-[13px] font-semibold text-[#B34D07] hover:underline">
                  <TS>Que un taller te lo fabrique →</TS>
                </LocalizedClientLink>
              ) : (
                <span className="mt-auto pt-2 text-[12px]"><TS>Revisa la licencia en el sitio antes de venderlo</TS></span>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

function OtrosSitios({ q }: { q: string }) {
  return (
    <section className="mt-10">
      <h2 className="font-display m-0 text-[20px] font-bold text-[#142033]"><TS>Busca lo mismo en sitios de impresión 3D</TS></h2>
      <p className="m-0 mt-1 text-[13.5px] text-[#6B6A63]"><TS>Estos sitios no permiten mostrar sus resultados aquí: se abren en su página, ya con tu búsqueda.</TS></p>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {ligasExternas(q).map((s) => (
          <a key={s.nombre} href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="rounded-2xl border border-[#E7E4DC] bg-white p-4 hover:border-[#FF6A1A]">
            <span className="block text-[15px] font-bold text-[#142033]">{s.nombre} ↗</span>
            <span className="block text-[13px] text-[#6B6A63]"><TS>{s.para}</TS></span>
          </a>
        ))}
      </div>
    </section>
  )
}
