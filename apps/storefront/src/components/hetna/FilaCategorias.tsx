// Fila de categorías con foto, justo debajo de la portada (diseño parte 2,
// 1 dic 2026): en la primera pantalla el cliente ve por dónde entrar, como en
// las grandes tiendas en línea. La foto es la de un producto real de esa
// categoría (las categorías no tienen imagen propia), así nunca es de adorno.
// En celular se desliza de lado; en computadora va en una sola línea centrada.
import Image from "next/image"

import { TS } from "@/i18n/TS"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"

export type CategoriaConFoto = { handle: string; nombre: string; foto: string | null }

export function FilaCategorias({ categorias }: { categorias: CategoriaConFoto[] }) {
  if (categorias.length < 3) return null
  return (
    <nav aria-label="Categorías" className="px-4 pt-4 lg:px-16">
      <ul className="m-0 flex list-none snap-x gap-3 overflow-x-auto p-0 pb-1 [scrollbar-width:none] lg:justify-center lg:gap-5 [&::-webkit-scrollbar]:hidden">
        {categorias.map((c) => (
          <li key={c.handle} className="shrink-0 snap-start">
            <LocalizedClientLink href={`/categories/${c.handle}`} className="group flex w-[76px] flex-col items-center gap-1.5 text-center lg:w-[92px]">
              <span className="relative block h-[64px] w-[64px] overflow-hidden rounded-full bg-white ring-1 ring-[#E7E4DC] transition group-hover:ring-2 group-hover:ring-[#C2560A] lg:h-[76px] lg:w-[76px]">
                {c.foto && <Image src={c.foto} alt="" fill sizes="76px" className="object-contain p-1.5" />}
              </span>
              <span className="line-clamp-2 text-[12px] font-semibold leading-tight text-[#142033] lg:text-[12.5px]">
                <TS>{c.nombre}</TS>
              </span>
            </LocalizedClientLink>
          </li>
        ))}
        <li className="shrink-0 snap-start">
          <LocalizedClientLink href="/categories" className="group flex w-[76px] flex-col items-center gap-1.5 text-center lg:w-[92px]">
            <span className="flex h-[64px] w-[64px] items-center justify-center rounded-full bg-[#142033] text-[22px] text-white lg:h-[76px] lg:w-[76px]" aria-hidden>
              →
            </span>
            <span className="text-[12px] font-semibold leading-tight text-[#142033]">
              <TS>Ver todo</TS>
            </span>
          </LocalizedClientLink>
        </li>
      </ul>
    </nav>
  )
}
