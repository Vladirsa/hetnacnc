import { TS } from "@/i18n/TS"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import {
  PAGINAS_SERVICIO,
  estadosParaEnlaces,
  rutaServicioEstado,
  serviciosEstadoIndexables,
  type ClaveServicio,
} from "@/lib/seo/estados"

// SEO 14 dic 2026 (Search Console): las páginas "Corte láser en Monterrey",
// "Router CNC en Puebla"… ya existen e indexan, pero casi nada del sitio las
// enlaza, y los artículos con más impresiones (G96/G97: 359, "cuánto cobrar":
// 136) no mandaban a ninguna. Este bloque pone ligas a las ciudades con más
// talleres de ese servicio (sólo las páginas que se indexan, con su número
// real de talleres). Sin servicio, liga a las páginas por estado.
const SECCION_SERVICIO: Record<string, ClaveServicio> = {
  "router-cnc": "router",
  "corte-laser": "laser",
  plasma: "plasma",
  "torno-fresadora": "maquinado",
  "impresion-3d": "impresion3d",
}

export function servicioDeSeccion(seccion?: string | null): ClaveServicio | undefined {
  return seccion ? SECCION_SERVICIO[seccion] : undefined
}

export async function TalleresPorCiudad({ servicio, max = 12, className = "" }: { servicio?: ClaveServicio; max?: number; className?: string }) {
  let ligas: { href: string; texto: string; total: number }[] = []
  try {
    if (servicio) {
      const pag = PAGINAS_SERVICIO[servicio]
      ligas = (await serviciosEstadoIndexables())
        .filter((x) => x.clave === servicio)
        .sort((a, b) => b.total - a.total)
        .slice(0, max)
        .map((x) => ({ href: rutaServicioEstado(x.ciudad, servicio), texto: `${pag.nombre} en ${x.ciudad.nombre}`, total: x.total }))
    } else {
      ligas = (await estadosParaEnlaces()).slice(0, max).map((x) => ({ href: x.ruta, texto: `Talleres CNC en ${x.nombre}`, total: x.total }))
    }
  } catch {
    return null
  }
  if (!ligas.length) return null
  return (
    <section aria-labelledby="talleres-ciudad" className={`rounded-[14px] border border-[#E7E4DC] bg-white p-4 ${className}`}>
      <h2 id="talleres-ciudad" className="text-[12px] font-bold uppercase tracking-wide text-[#B34D07]">
        <TS>{servicio ? `${PAGINAS_SERVICIO[servicio].nombre} por ciudad` : "Talleres CNC por ciudad"}</TS>
      </h2>
      <ul className="mt-2 flex flex-col gap-1">
        {ligas.map((l) => (
          <li key={l.href}>
            <LocalizedClientLink href={l.href} className="flex min-h-[32px] items-center justify-between gap-2 text-[14px] text-[#1B1B18] hover:text-[#B34D07]">
              <TS>{l.texto}</TS>
              <span className="text-[12px] text-[#9A978C]">{l.total}</span>
            </LocalizedClientLink>
          </li>
        ))}
      </ul>
    </section>
  )
}
