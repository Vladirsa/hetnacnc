import { TS } from "@/i18n/TS"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { ESTADOS_LICITACION } from "@/lib/licitaciones-gobierno/estados"
import { licitacionesDeEstado } from "@/lib/licitaciones-gobierno/licitaciones-gobierno"

// SEO dic 2026: las páginas "Talleres CNC en <estado>" y "<servicio> en
// <estado>" muestran las licitaciones de gobierno abiertas de ese estado. Es
// contenido propio de cada página que cambia todos los días, y liga a
// /licitaciones-gobierno/<estado>.
const sinAcentos = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim()

export async function LicitacionesDelEstado({ estado, className = "" }: { estado: string; className?: string }) {
  const est = ESTADOS_LICITACION.find((e) => sinAcentos(e.nombre) === sinAcentos(estado))
  if (!est) return null
  const datos = await licitacionesDeEstado(est.slug).catch(() => null)
  if (!datos) return null
  const total = datos.del_giro.length + datos.total_otras
  if (!total) return null
  const muestra = (datos.del_giro.length ? datos.del_giro : datos.otras).slice(0, 3)
  return (
    <section aria-labelledby="lic-estado" className={`rounded-2xl border border-[#E7E4DC] bg-[#FAF6EF] p-5 ${className}`}>
      <h2 id="lic-estado" className="text-lg font-bold text-[#142033]">
        <TS>Licitaciones de gobierno en</TS> {est.nombre}
      </h2>
      <p className="mt-1 text-sm text-[#40403A]">
        {total} <TS>licitaciones federales abiertas hoy</TS>
        {datos.del_giro.length > 0 && (
          <>
            {", "}
            <strong>{datos.del_giro.length}</strong> <TS>para talleres (mobiliario, herrería, corte, señalética)</TS>
          </>
        )}
        .
      </p>
      <ul className="mt-3 flex flex-col gap-1.5">
        {muestra.map((l) => (
          <li key={l.id} className="text-sm text-[#142033]">
            · {l.titulo}
          </li>
        ))}
      </ul>
      <LocalizedClientLink
        href={`/licitaciones-gobierno/${est.slug}`}
        className="mt-3 inline-flex min-h-[40px] items-center text-sm font-semibold text-[#B34D07] underline"
      >
        <TS>Ver las licitaciones de</TS> {est.nombre} →
      </LocalizedClientLink>
    </section>
  )
}
