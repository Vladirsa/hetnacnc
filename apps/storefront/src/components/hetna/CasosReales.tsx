// "Trabajos reales" (auditoría de mejoras del 14 nov 2026, tarea 5): piezas
// terminadas, con permiso del cliente. Las carga HETNA desde el admin o las
// manda el propio cliente al recibir su pedido (28 dic 2026). Si no hay ninguna
// publicada, la sección no se dibuja: nunca ejemplos presentados como reales.
import { TS } from "@/i18n/TS"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { casosReales, esDeServicio, fotosDe, type Caso } from "@/lib/hetna/casos-reales"

export function TarjetaCaso({ c, children }: { c: Caso; children?: React.ReactNode }) {
  return (
    <li className="flex flex-col overflow-hidden rounded-[14px] border border-[#E7E4DC] bg-white">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={fotosDe(c, true)[0]} alt={c.titulo} width={400} height={300} loading="lazy" decoding="async" className="aspect-[4/3] w-full object-cover" />
      <div className="flex flex-1 flex-col p-3">
        <p className="m-0 text-[14px] font-bold text-[#142033]"><TS>{c.titulo}</TS></p>
        <p className="m-0 mt-1 text-[12.5px] leading-snug text-[#6B675C]">
          <TS>{[c.tipo_trabajo, c.material, c.ciudad].filter(Boolean).join(" · ")}</TS>
          {c.tiempo_entrega ? <><br /><TS>Entregado en</TS> <TS>{c.tiempo_entrega}</TS></> : null}
        </p>
        {children}
      </div>
    </li>
  )
}

/** `servicios` y `taller` (handle): sólo los de ese servicio o de ese taller. */
export default async function CasosReales({
  titulo = "Trabajos reales",
  compacto = false,
  servicios,
  taller,
}: {
  titulo?: string
  compacto?: boolean
  servicios?: string[]
  taller?: string
}) {
  const lista = (await casosReales()).filter((c) => (!servicios || esDeServicio(c, servicios)) && (!taller || c.taller?.handle === taller))
  if (!lista.length) return null
  return (
    <section className={compacto ? "my-8" : "px-4 py-10 lg:px-16"} data-testid="casos-reales">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display m-0 text-[22px] font-bold text-[#142033]"><TS>{titulo}</TS></h2>
        <LocalizedClientLink href="/trabajos-reales" className="text-[14px] font-semibold text-[#B34D07] hover:underline"><TS>Ver todos los trabajos</TS></LocalizedClientLink>
      </div>
      <p className="m-0 mt-1 text-[14px] text-[#6B675C]"><TS>Piezas fabricadas con talleres de HETNA, publicadas con permiso del cliente.</TS></p>
      <ul className="m-0 mt-4 grid list-none grid-cols-2 gap-4 p-0 md:grid-cols-3 lg:grid-cols-4">
        {lista.slice(0, compacto ? 4 : 8).map((c) => <TarjetaCaso key={c.id} c={c} />)}
      </ul>
    </section>
  )
}
