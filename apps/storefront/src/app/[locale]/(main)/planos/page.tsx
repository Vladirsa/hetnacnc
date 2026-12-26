import { idiomaServidor, metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { CtaHerramienta } from "@/components/hetna/CtaHerramienta"
import { pesos } from "@/lib/cotizador/estimador"
import { acomodoPorMaterial, hojasNecesarias, listaCorte, medidasGenerales } from "@/lib/planos/calculo"
import { configPrecios } from "@/lib/planos/config-precios"
import { cajasRuedas, svgArmado } from "@/lib/planos/dibujo"
import { todosLosPlanos } from "@/lib/planos/fuente"
import { CATEGORIAS_PLANO, type Plano } from "@/lib/planos/modelos"
import { cotizarPlano } from "@/lib/planos/precio"
import { enPulgadas } from "@/lib/planos/unidades"

// Biblioteca de planos HETNA: muebles de taller diseñados por HETNA, con
// lista de corte, acomodo en la hoja, pasos de armado y DXF para router CNC.
const metadataEs: Metadata = {
  alternates: { canonical: "https://hetnacnc.com/mx/planos" },
  title: "Planos de muebles gratis para taller y casa: lista de corte y DXF",
  description:
    "Planos gratis de muebles para taller y casa: banco de trabajo, cajonera, librero, buró, escritorio y más. Con lista de corte, acomodo en la hoja, pasos de armado y DXF para router CNC.",
}

// Calcular los 50 precios toma ~50 ms: se guardan mientras no cambien los ajustes del dueño
const precios = new WeakMap<Plano, { ajustes: string; precio: number | null }>()

/** Lo que cuesta mandarlo cortar; null si alguna pieza no cabe en la hoja. */
function desde(pl: Plano, cfg: Awaited<ReturnType<typeof configPrecios>>, ajustes: string) {
  const guardado = precios.get(pl)
  if (guardado?.ajustes === ajustes) return guardado.precio
  let precio: number | null = null
  try {
    precio = cotizarPlano(pl, cfg).min
  } catch {}
  precios.set(pl, { ajustes, precio })
  return precio
}

export default async function Planos() {
  const [PLANOS, cfg, idioma] = await Promise.all([todosLosPlanos(), configPrecios(), idiomaServidor()])
  const ingles = idioma === "en"
  const ajustes = JSON.stringify(cfg)
  return (
    <main className="w-full bg-[#FFFFFF]">
      <div className="mx-auto w-full max-w-[1180px] px-4 py-8 lg:px-6">
        <header className="rounded-3xl bg-[#142033] p-7 text-white sm:p-10">
          <p className="m-0 text-[13px] font-bold uppercase tracking-wider text-[#FF9F57]"><TS>Biblioteca de planos HETNA</TS></p>
          <h1 className="font-display mt-2 text-[30px] font-bold leading-tight sm:text-[40px]"><TS>Planos de muebles para tu taller y tu casa</TS></h1>
          <p className="mt-3 max-w-[720px] text-[16px] text-white/85">
            <TS>Diseños de HETNA con vista en 3D, vista explotada, lista de corte, acomodo en hojas de triplay y pasos de armado.
            Bájalos gratis en PDF y en DXF para cortarlos en router CNC, o pide que un taller te los fabrique.</TS>
          </p>
          <p className="m-0 mt-3 max-w-[720px] text-[15px] font-semibold text-white">
            <TS>Elige un plano, cambia las medidas y bájalo gratis. Si no tienes máquina, un taller en México te lo corta.</TS>
          </p>
        </header>

        {CATEGORIAS_PLANO.map((cat) => (
          <section key={cat} className="mt-8">
            <h2 className="font-display m-0 text-[22px] font-bold text-[#142033]"><TS>{cat === "Taller" ? "Para tu taller" : "Para tu casa"}</TS></h2>
          <div className="mt-3 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {PLANOS.filter((pl) => pl.categoria === cat).map((pl) => {
            const m = medidasGenerales(pl)
            const { filas } = listaCorte(pl)
            const hojas = hojasNecesarias(acomodoPorMaterial(filas)).reduce((s, h) => s + h.hojas, 0)
            const piezas = filas.reduce((s, f) => s + f.cantidad, 0)
            const precio = desde(pl, cfg, ajustes)
            return (
              <LocalizedClientLink key={pl.slug} href={`/planos/${pl.slug}`} data-evento="clic_plano" data-evento-detalle={pl.slug} className="group flex flex-col overflow-hidden rounded-2xl border border-[#E7E4DC] bg-white hover:border-[#FF6A1A]">
                <div className="flex h-[250px] items-center justify-center bg-[#F6F1E7] p-4 [&_svg]:max-h-full [&_svg]:w-auto" dangerouslySetInnerHTML={{ __html: svgArmado(pl.piezas, pl.nombre, cajasRuedas(pl.piezas, pl.ruedas)) }} />
                <div className="flex flex-1 flex-col gap-1.5 p-4">
                  <h3 className="m-0 text-[18px] font-bold text-[#142033] group-hover:text-[#B34D07]"><TS>{pl.nombre}</TS></h3>
                  <p className="m-0 text-[14px] text-[#40403A]"><TS>{pl.resumen}</TS></p>
                  <p className="m-0 mt-auto pt-2 text-[12.5px] text-[#6B6A63]">
                    {m.ancho} × {m.fondo} × {m.alto} <TS>mm ·</TS> {ingles ? `${enPulgadas(m.ancho, m.fondo, m.alto)} · ` : ""}{piezas} <TS>piezas ·</TS> {hojas} <TS>{hojas === 1 ? "hoja" : "hojas"}</TS> · <TS>{pl.nivel}</TS> · <TS>{pl.horas}</TS>
                  </p>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#EEECE6] pt-3">
                    <span className="inline-flex min-h-[40px] items-center rounded-[10px] bg-[#C2560A] px-4 text-[14px] font-bold text-white group-hover:bg-[#A84A08]"><TS>Ver plano gratis</TS></span>
                    {precio ? (
                      <span className="text-right text-[12.5px] leading-tight text-[#6B6A63]">
                        <TS>Kit cortado desde</TS>
                        <b className="block text-[15px] text-[#142033]">{pesos(precio)}{ingles ? " MXN" : ""}</b>
                      </span>
                    ) : null}
                  </div>
                </div>
              </LocalizedClientLink>
            )
          })}
          </div>
          </section>
        ))}

        {/* 26 dic 2026: iba arriba y empujaba los planos fuera de la primera pantalla */}
        <CtaHerramienta tipo="planos" />

        <p className="mt-8 text-[13px] text-[#6B6A63]">
          <TS>Medidas en milímetros. Revisa el grosor real de tu triplay antes de cortar: de ese dato dependen las uniones.</TS>{" "}
          <TS>Precios aproximados en pesos mexicanos, con IVA y sin envío.</TS>
        </p>
      </div>
    </main>
  )
}

// Título y descripción en el idioma de la página (src/i18n/servidor.ts)
export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}
