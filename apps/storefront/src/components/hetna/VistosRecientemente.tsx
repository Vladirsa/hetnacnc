"use client"
// «Vistos recientemente» (pedido de Vlado, 30 nov 2026). La ficha de producto
// anota lo que ves (en este navegador, sin cuenta ni servidor) y el inicio te lo
// enseña para retomarlo. Hasta 12; con menos de 2 no sale nada.
import { T } from "@/components/hetna/i18n/Idioma"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { useEffect, useState } from "react"

import CarruselFila from "./CarruselFila"

export type Visto = { id: string; handle: string; titulo: string; foto: string | null; precio: string }
const CLAVE = "hetna_vistos"
const MAX = 12

const leer = (): Visto[] => {
  try {
    const v = JSON.parse(localStorage.getItem(CLAVE) || "[]")
    return Array.isArray(v) ? v.filter((x) => x && x.id && x.handle) : []
  } catch {
    return []
  }
}

/** Se pone en la ficha: anota el producto al principio de la lista. */
export function RegistrarVisto({ p }: { p: Visto }) {
  useEffect(() => {
    try {
      const lista = [p, ...leer().filter((x) => x.id !== p.id)].slice(0, MAX)
      localStorage.setItem(CLAVE, JSON.stringify(lista))
    } catch {}
  }, [p.id])
  return null
}

export default function VistosRecientemente({ excluir, titulo = "Vistos recientemente", sinMargen = false }: { excluir?: string; titulo?: string; sinMargen?: boolean } = {}) {
  const [lista, setLista] = useState<Visto[]>([])
  useEffect(() => setLista(leer().filter((v) => v.id !== excluir)), [excluir])
  if (lista.length < (excluir ? 1 : 2)) return null
  return (
    <section className={sinMargen ? "mt-6 py-2" : "px-4 py-4 lg:px-16"} aria-label="Vistos recientemente">
      <div className="mb-3 flex items-end justify-between gap-3">
        <h2 className="font-display m-0 text-[20px] font-bold text-[#142033]"><T>{titulo}</T></h2>
        <button
          type="button"
          onClick={() => {
            try {
              localStorage.removeItem(CLAVE)
            } catch {}
            setLista([])
          }}
          className="text-[13px] font-semibold text-[#6B6A63] hover:text-[#142033]"
        >
          <T>Borrar</T>
        </button>
      </div>
      <CarruselFila>
        {lista.map((v) => (
          <LocalizedClientLink
            key={v.id}
            href={`/products/${v.handle}`}
            className="flex w-[150px] shrink-0 snap-start flex-col overflow-hidden rounded-[12px] border border-[#E7E4DC] bg-white no-underline hover:border-[#C2560A]"
          >
            <div className="h-[110px] bg-[#F4F1EA]">
              {v.foto && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={v.foto} alt="" width={150} height={110} loading="lazy" className="h-full w-full object-cover" />
              )}
            </div>
            <div className="flex flex-col gap-0.5 p-2">
              <span className="line-clamp-2 text-[12.5px] font-semibold leading-snug text-[#142033]">{v.titulo}</span>
              {v.precio && <span className="text-[13px] font-bold text-[#142033]">{v.precio}</span>}
            </div>
          </LocalizedClientLink>
        ))}
      </CarruselFila>
    </section>
  )
}
