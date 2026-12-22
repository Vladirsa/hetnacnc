// Qué hace la herramienta, cómo se usa y ejemplos listos (src/lib/hetna/guia-herramientas.ts).
// Componentes de servidor: el texto sale en el HTML (también para Google).
import { TS } from "@/i18n/TS"
import { traductor } from "@/i18n/servidor"
import type { GuiaHerramienta } from "@/lib/hetna/guia-herramientas"
import { EmpaqueArmado } from "@/components/hetna/generador/EmpaqueArmado"
import { DibujoEjemplo } from "./DibujoEjemplo"

// Franja corta arriba de la herramienta: una frase y los 3 pasos, sin empujar la herramienta.
// Con imagen de ejemplo (3D Studio) y etiqueta de precio: el usuario sabe qué hace y
// si es gratis antes de empezar (Vlado, 16 dic 2026).
export async function IntroGuia({
  guia,
  nombre,
  acceso,
  muestra,
}: {
  guia: GuiaHerramienta
  nombre: string
  acceso?: "gratis" | "creditos"
  muestra?: { imagen: string; alt: string }
}) {
  const tr = await traductor()
  return (
    <section aria-label={tr(`Qué hace: ${nombre}`)} className="border-b border-[#1F2937] bg-[#0F151E] px-4 py-2.5 text-[#C9D2E0] lg:px-6">
      <div className="mx-auto flex max-w-[1400px] flex-col gap-2 xl:flex-row xl:items-center xl:gap-6">
        <div className="flex items-center gap-3 xl:max-w-[640px]">
          {muestra && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={muestra.imagen} alt={tr(muestra.alt)} width={88} height={66} className="h-[66px] w-[88px] shrink-0 rounded-[10px] bg-white object-contain p-1" />
          )}
          <div className="min-w-0">
            {acceso && (
              <span
                className={`mb-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  acceso === "gratis" ? "bg-[#16A34A]/20 text-[#4ADE80]" : "bg-[#F59E0B]/20 text-[#FBBF24]"
                }`}
              >
                <TS>{acceso === "gratis" ? "Gratis" : "Usa créditos"}</TS>
              </span>
            )}
            <p className="m-0 text-[13px] leading-snug">
              <TS>{guia.que}</TS>
            </p>
          </div>
        </div>
        <ol className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-[12.5px]">
          {guia.pasos.map((p, i) => (
            <li key={p} className="flex items-center gap-1.5">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#C2560A]/25 text-[11px] font-bold text-[#F28A3C]">{i + 1}</span>
              <TS>{p}</TS>
            </li>
          ))}
        </ol>
        {guia.ejemplos.length > 0 && (
          <a href="#ejemplos-herramienta" className="shrink-0 text-[12.5px] font-semibold text-[#F28A3C] hover:text-white xl:ml-auto">
            <TS>Ver ejemplos</TS> ↓
          </a>
        )}
      </div>
    </section>
  )
}

// Tarjetas debajo de la herramienta: cada una abre la herramienta con ese ejemplo.
// Ligas normales (<a>): la herramienta lee de la URL las medidas (?x=, ?modelo=)
// o el archivo de ejemplo (?ejemplo=, ver ProbarEjemplo) al cargar.
export function EjemplosGuia({ guia, locale }: { guia: GuiaHerramienta; locale: string }) {
  if (guia.ejemplos.length === 0) return null
  return (
    <section id="ejemplos-herramienta" aria-labelledby="ejemplos-titulo" className="scroll-mt-20 border-t border-[#2B3648] bg-[#0B1017] px-4 py-8 text-[#C9D2E0] lg:px-8">
      <div className="mx-auto max-w-[1100px]">
        <h2 id="ejemplos-titulo" className="m-0 text-[20px] font-bold text-white">
          <TS>Ideas para empezar</TS>
        </h2>
        <p className="m-0 mt-1 text-[14px] text-[#8A97AB]">
          <TS>Toca un ejemplo: se abre listo en la herramienta y lo ajustas a lo tuyo.</TS>
        </p>
        <ul className="m-0 mt-5 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {guia.ejemplos.map((e) => (
            <li key={e.titulo}>
              <a
                href={`/${locale}${e.href}`}
                className="group flex h-full gap-3 rounded-[14px] border border-[#1F2937] bg-[#121923] p-3 transition hover:border-[#F28A3C]"
              >
                {(e.imagen || e.figura || e.empaque) && (
                  <span className="flex h-20 w-24 shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-[#F5F1EA] text-[#3A2A1A]">
                    {e.imagen ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={e.imagen} alt="" loading="lazy" width={96} height={80} className={`h-full w-full ${/\.(png|svg)$/.test(e.imagen) ? "bg-white object-contain p-1.5" : "object-cover"}`} />
                    ) : e.figura ? (
                      <DibujoEjemplo figura={e.figura} className="h-[68px] w-[84px]" />
                    ) : (
                      <EmpaqueArmado gen={e.empaque!.gen} lados={e.empaque!.lados} className="h-[68px] w-[84px]" />
                    )}
                  </span>
                )}
                <span className="flex min-w-0 flex-col">
                  <span className="text-[14.5px] font-semibold text-white group-hover:text-[#F28A3C]">
                    <TS>{e.titulo}</TS>
                  </span>
                  <span className="mt-0.5 text-[13px] leading-snug text-[#9AA6B8]">
                    <TS>{e.texto}</TS>
                  </span>
                  <span className="mt-auto pt-1.5 text-[12.5px] font-semibold text-[#F28A3C]">
                    <TS>Abrir este ejemplo</TS> →
                  </span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
