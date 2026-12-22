// Ficha de un libro o manual en PDF (Academia): va debajo de la portada, en el
// lugar de "Fabrícalo con un taller" y "¿Lo quieres ya fabricado?", que no
// tienen sentido en un libro (pedido de Vlado, 21 dic 2026).
//   - "Hojéalo antes de comprar": los PDF de "Archivos para descargar" que
//     subió el vendedor en Ficha del producto. Sin muestra, no sale.
//   - "Practica lo que lees": herramientas de HETNA para usar lo aprendido.
import { TS } from "@/i18n/TS"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { archivos } from "@/lib/helpers/product-metadata"

type Producto = { title?: string | null; metadata?: Record<string, unknown> | null }

const PRACTICA = [
  { href: "/cam/lab", titulo: "Laboratorio CAM", texto: "Arma trayectorias y simúlalas en tu navegador." },
  { href: "/calculadora-cnc", titulo: "Calculadora CNC", texto: "Saca giro y avance para tu fresa y tu material." },
  { href: "/foro-cnc", titulo: "Foro CNC", texto: "Pregunta y comparte tus cortes con otros talleres." },
]

export function LibroLateral({ product }: { product: Producto }) {
  const m = (product.metadata || {}) as Record<string, unknown>
  const muestras = archivos(m)
  const autor = typeof m.libro_autor === "string" ? m.libro_autor.trim() : ""
  const paginas = Number(m.libro_paginas) > 0 ? Math.round(Number(m.libro_paginas)) : null
  const datos: [string, string][] = [
    ...(autor ? ([["Autor", autor]] as [string, string][]) : []),
    ...(paginas ? ([["Páginas", String(paginas)]] as [string, string][]) : []),
    ["Formato", "PDF"],
  ]

  return (
    <>
      <section className="rounded-xl border-2 border-[#E85D04] bg-white p-4" aria-labelledby="titulo-hojear" data-testid="libro-lateral">
        <h2 id="titulo-hojear" className="fuente-condensada m-0 text-[22px] font-bold uppercase leading-none text-[#1E2329]">
          <TS>{muestras.length ? "Hojéalo antes de comprar" : "Sobre este libro"}</TS>
        </h2>
        <dl className="m-0 mt-3 flex flex-wrap gap-x-6 gap-y-2 text-[14px]">
          {datos.map(([k, v]) => (
            <div key={k}>
              <dt className="text-[12.5px] text-[#5B6370]"><TS>{k}</TS></dt>
              <dd className="m-0 font-semibold text-[#1E2329]">{v}</dd>
            </div>
          ))}
        </dl>
        {muestras.length > 0 && (
          <ul className="m-0 mt-3 flex list-none flex-col gap-2 p-0">
            {muestras.map((a) => (
              <li key={a.url}>
                <a
                  href={a.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center rounded bg-[#1E2329] px-4 text-[14px] font-semibold text-white hover:bg-[#3A414B]"
                >
                  <TS>{a.nombre}</TS>
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-xl border border-[#D4D9DF] bg-white p-4" aria-labelledby="titulo-practica">
        <h2 id="titulo-practica" className="m-0 text-[14.5px] font-bold text-[#1E2329]">
          <TS>Practica lo que lees</TS>
        </h2>
        <ul className="m-0 mt-2 grid list-none gap-2 p-0 sm:grid-cols-3">
          {PRACTICA.map((x) => (
            <li key={x.href}>
              <LocalizedClientLink href={x.href} className="block h-full min-h-[44px] rounded border border-[#D4D9DF] p-3 hover:border-[#E85D04]">
                <span className="block text-[14px] font-semibold text-[#1E2329]"><TS>{x.titulo}</TS></span>
                <span className="mt-0.5 block text-[13px] leading-snug text-[#5B6370]"><TS>{x.texto}</TS></span>
              </LocalizedClientLink>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
