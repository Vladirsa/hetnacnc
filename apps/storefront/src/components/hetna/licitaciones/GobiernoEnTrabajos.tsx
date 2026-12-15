import { TS } from "@/i18n/TS"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { licitacionesDeGobierno } from "@/lib/licitaciones-gobierno/licitaciones-gobierno"
import { oportunidadesParaMapa } from "@/lib/licitaciones-gobierno/oportunidades"
import { MapaOportunidades } from "./MapaOportunidades"

// 14 dic 2026 (Vlado): "¿por qué en /trabajos no aparecen las licitaciones del
// gobierno?". El tablero de HETNA muestra abajo una probadita de las de
// gobierno (las más próximas a cerrar en México) y cuántas hay por país, con
// liga a /licitaciones-gobierno, donde están completas con sus filtros.
const MOSTRAR = 6

function cierraEn(iso?: string | null) {
  if (!iso) return null
  const ms = new Date(iso).getTime() - Date.now()
  if (Number.isNaN(ms)) return null
  return Math.max(0, Math.ceil(ms / 86_400_000))
}

export async function GobiernoEnTrabajos() {
  const [{ licitaciones, categorias, paises }, oportunidades] = await Promise.all([
    licitacionesDeGobierno(undefined, undefined, "MX"),
    oportunidadesParaMapa().catch(() => undefined),
  ])
  const total = paises.reduce((n, p) => n + (p.abiertas || 0), 0)
  if (!total) return null
  const icono = new Map(categorias.map((c) => [c.clave, c.icono]))
  const lista = licitaciones.slice(0, MOSTRAR)

  return (
    <section aria-labelledby="gob-titulo" className="mt-10 rounded-3xl border border-[#E7E4DC] bg-[#FAF6EF] p-5 sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.2em] text-[#B34D07]"><TS>De gobierno</TS></p>
          <h2 id="gob-titulo" className="mt-1 text-2xl font-extrabold text-[#142033]">
            {total} <TS>licitaciones de gobierno abiertas para talleres</TS>
          </h2>
        </div>
        <LocalizedClientLink
          href="/licitaciones-gobierno"
          className="inline-flex min-h-[44px] items-center rounded-xl bg-[#142033] px-5 font-semibold text-white"
        >
          <TS>Ver todas</TS>
        </LocalizedClientLink>
      </div>

      {/* Buscador rápido: lleva a la página completa con la búsqueda hecha.
          La acción es relativa: desde /mx/trabajos va a /mx/licitaciones-gobierno */}
      <form method="get" action="licitaciones-gobierno" className="mt-4 flex gap-2">
        <input
          type="search"
          name="q"
          placeholder="Buscar: mobiliario, letreros, acero, Jalisco…"
          className="min-h-[44px] flex-1 rounded-lg border border-[#D9D5C9] bg-white px-3 text-sm text-[#142033]"
        />
        <button type="submit" className="min-h-[44px] rounded-lg bg-[#C2560A] px-5 text-sm font-semibold text-white">
          <TS>Buscar</TS>
        </button>
      </form>

      <div className="mt-4 flex flex-wrap gap-2">
        {paises
          .filter((p) => p.abiertas > 0)
          .map((p) => (
            <LocalizedClientLink
              key={p.clave}
              href={p.clave === "MX" ? "/licitaciones-gobierno" : `/licitaciones-gobierno?pais=${p.clave}`}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#E7E4DC] bg-white px-3 text-sm font-semibold text-[#142033] hover:border-[#C2560A]"
            >
              <span aria-hidden>{p.bandera}</span>
              <TS>{p.nombre}</TS>
              <span className="rounded-full bg-[#FFF1E6] px-2 text-xs text-[#B34D07]">{p.abiertas}</span>
            </LocalizedClientLink>
          ))}
      </div>

      {/* Mapa: dónde hay licitaciones y trabajos (por estado y por país) */}
      {oportunidades && (
        <div className="mt-5">
          <MapaOportunidades oportunidades={oportunidades} altura={380} />
        </div>
      )}

      {lista.length > 0 && (
        <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {lista.map((l) => {
            const dias = cierraEn(l.fecha_limite)
            return (
              <li key={l.id} className="flex flex-col rounded-2xl border border-[#E7E4DC] bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <span aria-hidden className="text-2xl leading-none">{icono.get(l.categoria || "") || "📋"}</span>
                  {dias !== null && (
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${dias <= 3 ? "bg-[#B3261E] text-white" : "bg-[#F4F2EC] text-[#142033]"}`}
                    >
                      {dias === 0 ? <TS>Cierra hoy</TS> : <>{dias} <TS>{dias === 1 ? "día" : "días"}</TS></>}
                    </span>
                  )}
                </div>
                <p className="mt-2 line-clamp-3 text-sm font-semibold leading-snug text-[#142033]">{l.titulo}</p>
                {l.dependencia && <p className="mt-1 line-clamp-1 text-xs text-[#6B675C]">🏛️ {l.dependencia}</p>}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
