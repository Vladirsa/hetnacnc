// /mx/maquinas — Catálogo de maquinaria CNC: láser, router, plasma, impresoras 3D,
// refacciones y accesorios de distribuidores y fabricantes de México, con fichas técnicas
// iguales por tipo, filtros y comparador (packages/api/src/lib/maquinas).
import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"

import { JsonLd } from "@/components/hetna/JsonLd"
import { BarraComparar } from "@/components/hetna/maquinas/Comparar"
import { TarjetaMaquina } from "@/components/hetna/maquinas/TarjetaMaquina"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { migas } from "@/lib/hetna/schema"
import { inicioMaquinas, pesos } from "@/lib/maquinas/datos"

export const revalidate = 300
const URL = "https://hetnacnc.com/mx/maquinas"

const metadataEs: Metadata = {
  title: "Maquinaria CNC en México: láser, router, plasma e impresoras 3D",
  description: "Compara máquinas CNC de distribuidores y fabricantes mexicanos: ficha técnica completa, precio, entrega, garantía e instalación. Compra protegido o pide cotización.",
  alternates: { canonical: URL },
}
export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}

const ICONOS: Record<string, string> = {
  "laser-co2": "🔆", "laser-fibra": "✨", "laser-diodo": "💡", "router-cnc": "🪚", "plasma-cnc": "⚡", "impresoras-3d": "🧊",
  "otras-maquinas": "🏭", refacciones: "🔩", accesorios: "🧰", software: "💻",
}

export default async function Maquinas() {
  const d = await inicioMaquinas()
  const cats = d?.categorias || []
  return (
    <main className="w-full bg-[#FAF9F6] pb-24">
      <JsonLd datos={migas([{ nombre: "Inicio", ruta: "https://hetnacnc.com/mx" }, { nombre: "Maquinaria CNC" }])} />
      <div className="mx-auto w-full max-w-[1180px] px-4 py-8 lg:px-6">
        <header className="rounded-3xl bg-[#142033] p-7 text-white sm:p-10">
          <p className="m-0 text-[13px] font-bold uppercase tracking-wider text-[#FF9F57]"><TS>Catálogo de maquinaria CNC</TS></p>
          <h1 className="font-display mt-2 text-[30px] font-bold leading-tight sm:text-[40px]"><TS>Máquinas CNC de distribuidores y fabricantes de México</TS></h1>
          {d && d.total > 0 ? (
            <p className="mt-3 max-w-[760px] text-[16px] text-white/85">
              <TS>Cada máquina con su ficha técnica completa y los mismos datos que las de su tipo, para que compares lado a lado: potencia, área, controlador, precio, entrega, garantía e instalación. Compra protegido dentro de HETNA o pide cotización directo al vendedor.</TS>
            </p>
          ) : (
            // Ronda 15: con el catálogo vacío, la promesa de "compara lado a lado"
            // iba arriba y el aviso hasta abajo (Carmen: "me sentí engañada")
            <div className="mt-4 max-w-[760px] rounded-2xl bg-white/10 p-4">
              <p className="m-0 text-[16px] font-bold text-white"><TS>Por ahora no hay máquinas a la venta.</TS></p>
              <p className="mt-1 text-[14.5px] text-white/85"><TS>Estamos sumando a los primeros distribuidores y fabricantes. Si lo que necesitas es fabricar una pieza, un taller te la corta.</TS></p>
              <LocalizedClientLink href="/cotizar" className="mt-3 inline-flex min-h-[44px] items-center rounded-lg bg-[#C2560A] px-4 text-[14px] font-bold text-white"><TS>Cotizar mi pieza con un taller</TS></LocalizedClientLink>
            </div>
          )}
          {d && d.total > 0 && <p className="mt-4 text-[14px] text-white/70"><TS>{`${d.total} ${d.total === 1 ? "máquina publicada" : "máquinas publicadas"}`}</TS></p>}
        </header>

        <section className="mt-8">
          <h2 className="font-display m-0 text-[22px] font-bold text-[#142033]"><TS>Elige el tipo de máquina</TS></h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {cats.map((c) => (
              <LocalizedClientLink key={c.slug} href={`/maquinas/${c.slug}`} className="flex flex-col rounded-2xl border border-[#E7E4DC] bg-white p-4 hover:border-[#C2560A]">
                <span className="text-[26px]" aria-hidden="true">{ICONOS[c.slug] || "⚙️"}</span>
                <span className="mt-2 text-[15px] font-bold text-[#142033]"><TS>{c.nombre}</TS></span>
                <span className="mt-1 text-[12.5px] leading-snug text-[#6B675C]"><TS>{c.descripcion}</TS></span>
                <span className="mt-auto pt-2 text-[12.5px] font-semibold text-[#B34D07]">
                  {c.total ? <TS>{`${c.total} ${c.total === 1 ? "modelo" : "modelos"}${c.desde ? ` · desde ${pesos(c.desde)}` : ""}`}</TS> : <TS>Sin modelos todavía</TS>}
                </span>
              </LocalizedClientLink>
            ))}
          </div>
        </section>

        {d && d.recientes.length > 0 ? (
          <section className="mt-10">
            <h2 className="font-display m-0 text-[22px] font-bold text-[#142033]"><TS>Recién publicadas</TS></h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {d.recientes.map((m) => <TarjetaMaquina key={m.id} m={m} />)}
            </div>
          </section>
        ) : (
          <section className="mt-10 rounded-2xl border border-dashed border-[#D9D5CB] bg-white p-6 text-center">
            <p className="m-0 text-[17px] font-bold text-[#142033]"><TS>Estamos sumando a los primeros distribuidores y fabricantes</TS></p>
            <p className="mt-2 text-[14px] text-[#40403A]"><TS>Muy pronto vas a poder comparar routers, láseres y plasmas de distintas empresas en un solo lugar.</TS></p>
            <p className="mt-2 text-[14px] text-[#40403A]"><TS>Por ahora no hay máquinas a la venta. Si lo que necesitas es fabricar una pieza, un taller te la corta.</TS></p>
            <LocalizedClientLink href="/cotizar" className="mt-3 inline-flex min-h-[44px] items-center rounded-lg bg-[#C2560A] px-4 text-[14px] font-bold text-white"><TS>Cotizar mi pieza con un taller</TS></LocalizedClientLink>
          </section>
        )}

        <section className="mt-10 grid gap-4 rounded-2xl bg-[#FFF4EB] p-6 sm:grid-cols-[1fr_auto] sm:items-center">
          <div>
            <h2 className="font-display m-0 text-[20px] font-bold text-[#142033]"><TS>¿Vendes o fabricas máquinas CNC?</TS></h2>
            <p className="mt-1.5 text-[14.5px] text-[#40403A]">
              <TS>Publica tus máquinas frente a talleres de todo México. Distribuidores e importadores, y también talleres que fabrican sus propios routers, plasmas o láseres: los fabricados en México llevan la etiqueta «Fabricado en México» y compiten en la misma comparación. Publicar es gratis; sólo pagas comisión cuando vendes.</TS>
            </p>
          </div>
          <LocalizedClientLink href="/maquinas/vender" className="rounded-xl bg-[#C2560A] px-5 py-3 text-center text-[15px] font-bold text-white hover:bg-[#A44708]"><TS>Publicar mis máquinas</TS></LocalizedClientLink>
        </section>
      </div>
      <BarraComparar />
    </main>
  )
}
