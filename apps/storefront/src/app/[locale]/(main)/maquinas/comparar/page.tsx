// /mx/maquinas/comparar?handles=a,b,c,d — hasta 4 máquinas del mismo tipo lado a lado,
// con los mismos datos en la misma fila. Se marca la mejor de cada fila (más potencia,
// más área, más barata, entrega más rápida, más garantía).
import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"
import Image from "next/image"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { compararMaquinas, mostrarValor, pesos, rutaModelo, type Campo, type Maquina } from "@/lib/maquinas/datos"

export const dynamic = "force-dynamic"

export async function generateMetadata(): Promise<Metadata> {
  return metaEnIdioma({ title: "Comparar máquinas CNC", robots: { index: false, follow: true } })
}

type Props = { searchParams: Promise<{ handles?: string }> }

/** Índices de la(s) mejor(es) de la fila. */
function mejores(vals: (number | null)[], mejor?: "mayor" | "menor"): Set<number> {
  const nums = vals.map((v, i) => [v, i] as const).filter(([v]) => v != null && Number.isFinite(v)) as [number, number][]
  if (!mejor || nums.length < 2) return new Set()
  const objetivo = mejor === "mayor" ? Math.max(...nums.map(([v]) => v)) : Math.min(...nums.map(([v]) => v))
  if (nums.every(([v]) => v === objetivo)) return new Set()
  return new Set(nums.filter(([v]) => v === objetivo).map(([, i]) => i))
}

export default async function Comparar({ searchParams }: Props) {
  const { handles = "" } = await searchParams
  const lista = handles.split(",").map((s) => s.trim()).filter(Boolean)
  const d = lista.length ? await compararMaquinas(lista) : null
  const ms = d?.maquinas || []
  if (ms.length < 2) {
    return (
      <main className="mx-auto w-full max-w-[900px] px-4 py-12 text-center">
        <h1 className="font-display text-[26px] font-bold text-[#142033]"><TS>Compara máquinas lado a lado</TS></h1>
        <p className="mt-2 text-[15px] text-[#40403A]"><TS>Marca «Comparar» en dos a cuatro máquinas del mismo tipo y vuelve aquí.</TS></p>
        <LocalizedClientLink href="/maquinas" className="mt-4 inline-block rounded-lg bg-[#C2560A] px-5 py-2.5 text-[14px] font-bold text-white"><TS>Ver el catálogo</TS></LocalizedClientLink>
      </main>
    )
  }
  const mejorPrecio = (m: Maquina) => m.precio
  const mejorEntrega = (m: Maquina) => { const x = Math.min(...m.ofertas.map((o) => o.dias_entrega ?? Infinity)); return Number.isFinite(x) ? x : null }
  const mejorGarantia = (m: Maquina) => { const x = Math.max(...m.ofertas.map((o) => Number(o.datos.garantia_meses) || 0)); return x > 0 ? x : null }
  const filasExtra: { nombre: string; vals: (number | null)[]; texto: (v: number | null) => string; mejor: "mayor" | "menor" }[] = [
    { nombre: "Precio más bajo", vals: ms.map(mejorPrecio), texto: (v) => (v == null ? "—" : `${pesos(v)} MXN`), mejor: "menor" },
    { nombre: "Entrega más rápida", vals: ms.map(mejorEntrega), texto: (v) => (v == null ? "—" : `${v} días`), mejor: "menor" },
    { nombre: "Garantía", vals: ms.map(mejorGarantia), texto: (v) => (v == null ? "—" : `${v} meses`), mejor: "mayor" },
    { nombre: "Vendedores", vals: ms.map((m) => m.ofertas.length), texto: (v) => String(v ?? 0), mejor: "mayor" },
  ]
  const campos = (d?.campos || []).filter((c: Campo) => !["video", "manual_pdf", "modelo"].includes(c.clave) && ms.some((m) => m.ficha[c.clave] != null && m.ficha[c.clave] !== ""))
  const celdaMejor = "bg-[#E9F6EF] font-bold text-[#1E7A52]"

  return (
    <main className="w-full bg-[#FAF9F6]">
      <div className="mx-auto w-full max-w-[1180px] px-4 py-6 lg:px-6">
        <nav className="text-[13px] text-[#6B675C]">
          <LocalizedClientLink href="/maquinas" className="hover:text-[#B34D07]"><TS>Maquinaria CNC</TS></LocalizedClientLink> ›{" "}
          {d?.categoria && <LocalizedClientLink href={`/maquinas/${d.categoria.slug}`} className="hover:text-[#B34D07]"><TS>{d.categoria.nombre}</TS></LocalizedClientLink>}
        </nav>
        <h1 className="font-display mt-2 text-[26px] font-bold text-[#142033]"><TS>Comparar</TS> {ms.length} <TS>máquinas</TS></h1>
        {d?.descartadas ? <p className="text-[13px] text-[#9A5B00]"><TS>Se quitaron máquinas de otro tipo: sólo se comparan las del mismo tipo.</TS></p> : null}
        <div className="mt-4 overflow-x-auto rounded-2xl border border-[#E7E4DC] bg-white">
          <table className="w-full min-w-[640px] text-[13.5px]">
            <thead>
              <tr className="border-b border-[#E7E4DC]">
                <th className="w-[180px]" />
                {ms.map((m) => (
                  <th key={m.id} className="p-3 text-left align-top font-normal">
                    <LocalizedClientLink href={rutaModelo(m)} className="block">
                      <div className="relative mb-2 aspect-[4/3] w-full">
                        {(m.thumbnail || m.imagenes[0]) && <Image src={(m.thumbnail || m.imagenes[0])!} alt={m.titulo} fill sizes="200px" className="object-contain" />}
                      </div>
                      <span className="text-[14.5px] font-bold text-[#142033] hover:text-[#B34D07]">{m.titulo}</span>
                    </LocalizedClientLink>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filasExtra.map((f) => {
                const best = mejores(f.vals, f.mejor)
                return (
                  <tr key={f.nombre} className="border-b border-[#EFECE4]">
                    <th scope="row" className="px-3 py-2 text-left font-normal text-[#6B675C]"><TS>{f.nombre}</TS></th>
                    {f.vals.map((v, i) => <td key={i} className={`px-3 py-2 ${best.has(i) ? celdaMejor : "text-[#142033]"}`}><TS>{f.texto(v)}</TS></td>)}
                  </tr>
                )
              })}
              {campos.map((c) => {
                const best = c.tipo === "numero" ? mejores(ms.map((m) => (m.ficha[c.clave] == null ? null : Number(m.ficha[c.clave]))), c.mejor) : new Set<number>()
                return (
                  <tr key={c.clave} className="border-b border-[#EFECE4] last:border-0">
                    <th scope="row" className="px-3 py-2 text-left font-normal text-[#6B675C]"><TS>{c.nombre}</TS></th>
                    {ms.map((m, i) => <td key={m.id} className={`px-3 py-2 ${best.has(i) ? celdaMejor : "text-[#142033]"}`}><TS>{mostrarValor(c, m.ficha[c.clave])}</TS></td>)}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-[12.5px] text-[#6B675C]"><TS>En verde, la mejor de cada fila.</TS></p>
      </div>
    </main>
  )
}
