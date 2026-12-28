// /mx/trabajos-reales — galería de piezas terminadas, publicadas con permiso
// del cliente (lib/hetna/casos-reales.ts). Sin ninguna, la página lo dice, lleva
// noindex y no sale en el mapa del sitio.
import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"

import { TarjetaCaso } from "@/components/hetna/CasosReales"
import { JsonLd } from "@/components/hetna/JsonLd"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { casosReales, esDeServicio, fotosDe, ligaParecido, tiposDe } from "@/lib/hetna/casos-reales"
import { migas } from "@/lib/hetna/schema"

const SITIO = "https://hetnacnc.com"

const metadataEs: Metadata = {
  title: "Trabajos reales de corte láser, CNC e impresión 3D",
  description: "Piezas terminadas por talleres de HETNA CNC: foto, material y tiempo de entrega, publicadas con permiso del cliente. Pide algo parecido y compara precios.",
  alternates: { canonical: `${SITIO}/mx/trabajos-reales` },
}

export async function generateMetadata(): Promise<Metadata> {
  const meta = await metaEnIdioma(metadataEs)
  return (await casosReales()).length ? meta : { ...meta, robots: { index: false, follow: true } }
}

const CHIP = "inline-block rounded-full border px-3 py-1.5 text-sm"

export default async function TrabajosReales({ searchParams }: { searchParams: Promise<{ tipo?: string | string[] }> }) {
  const { tipo } = await searchParams
  const casos = await casosReales()
  const tipos = tiposDe(casos)
  const elegido = tipos.find((t) => t.tipo === tipo)?.tipo
  const lista = elegido ? casos.filter((c) => esDeServicio(c, [elegido])) : casos

  return (
    <main className="mx-auto w-full max-w-[1100px] px-4 pb-16 pt-6 lg:px-6">
      <JsonLd datos={[migas([{ nombre: "Inicio", ruta: `${SITIO}/mx` }, { nombre: "Trabajos reales" }])]} />
      <h1 className="text-3xl font-extrabold text-[#142033] sm:text-4xl"><TS>Trabajos reales</TS></h1>
      <p className="mt-2 max-w-2xl text-[#40403A]"><TS>Piezas fabricadas con talleres de HETNA, publicadas con permiso del cliente.</TS></p>

      {!casos.length ? (
        <section className="mt-6 rounded-2xl border border-[#E7E4DC] bg-white p-6" data-testid="sin-trabajos">
          <p className="font-bold text-[#142033]"><TS>Todavía no publicamos ninguno.</TS></p>
          <p className="mt-1 max-w-2xl text-[#40403A]"><TS>Aquí sólo van piezas que un cliente recibió y nos dejó mostrar; no ponemos ejemplos inventados. Mientras tanto, pide la tuya y compara precios de talleres.</TS></p>
          <LocalizedClientLink href="/cotizar" className="mt-4 inline-block rounded-xl bg-[#C2560A] px-5 py-3 font-semibold text-white hover:bg-[#A84A08]"><TS>Pedir cotización gratis</TS></LocalizedClientLink>
        </section>
      ) : (
        <>
          {tipos.length > 1 && (
            <nav aria-label="Tipo de trabajo" className="mt-5 flex flex-wrap gap-2">
              {[null, ...tipos].map((t) => {
                const activo = (t?.tipo || undefined) === elegido
                return (
                  <LocalizedClientLink
                    key={t?.tipo || "todos"}
                    href={t ? `/trabajos-reales?tipo=${encodeURIComponent(t.tipo)}` : "/trabajos-reales"}
                    aria-current={activo ? "true" : undefined}
                    className={`${CHIP} ${activo ? "border-[#142033] bg-[#142033] text-white" : "border-[#D9D5C9] bg-white text-[#142033] hover:border-[#C2560A]"}`}
                  >
                    <TS>{t?.tipo || "Todos"}</TS> ({t?.n ?? casos.length})
                  </LocalizedClientLink>
                )
              })}
            </nav>
          )}
          <ul className="m-0 mt-5 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3" data-testid="galeria">
            {lista.map((c) => {
              const fotos = fotosDe(c)
              const minis = fotosDe(c, true)
              return (
                <TarjetaCaso key={c.id} c={c}>
                  {c.taller && (
                    <p className="m-0 mt-1 text-[12.5px] text-[#6B675C]">
                      <TS>Lo hizo</TS>{" "}
                      <LocalizedClientLink href={`/talleres/${c.taller.handle}`} className="font-semibold text-[#142033] underline">{c.taller.nombre}</LocalizedClientLink>
                    </p>
                  )}
                  {fotos.length > 1 && (
                    <div className="mt-2 flex gap-2">
                      {fotos.slice(1).map((f, i) => (
                        <a key={f} href={f} target="_blank" rel="noopener nofollow" className="overflow-hidden rounded-lg border border-[#E7E4DC]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={minis[i + 1]} alt={`${c.titulo} (${i + 2})`} width={64} height={64} loading="lazy" decoding="async" className="h-16 w-16 object-cover" />
                        </a>
                      ))}
                    </div>
                  )}
                  <LocalizedClientLink href={ligaParecido(c)} className="mt-auto pt-3 text-[14px] font-semibold text-[#B34D07] hover:underline"><TS>Pedir algo parecido →</TS></LocalizedClientLink>
                </TarjetaCaso>
              )
            })}
          </ul>
        </>
      )}
    </main>
  )
}
