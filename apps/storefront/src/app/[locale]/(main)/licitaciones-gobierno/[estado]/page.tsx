import { notFound } from "next/navigation"
import { TS } from "@/i18n/TS"
import { metaEnIdioma } from "@/i18n/servidor"
import { PestanasLicitaciones } from "@/components/hetna/licitaciones/PestanasLicitaciones"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { ESTADOS_LICITACION } from "@/lib/licitaciones-gobierno/estados"
import { textoJsonLd } from "@/lib/hetna/schema"
import { licitacionesDeEstado } from "@/lib/licitaciones-gobierno/licitaciones-gobierno"

// Páginas por estado (14 dic 2026). Semrush: la gente busca "licitaciones
// puebla" (1,300 al mes), "licitaciones hidalgo", "licitaciones oaxaca" (590)…
// con dificultad baja. Cada página muestra arriba las licitaciones que le
// sirven a un taller y abajo TODAS las de ComprasMX en ese estado, para que
// quien llegó buscando "licitaciones <estado>" encuentre lo que buscaba.
//
// Honestidad: son licitaciones FEDERALES (ComprasMX) que se contratan en ese
// estado; los portales de compras de cada gobierno estatal no están aquí.
export const revalidate = 1800

const VENDOR_URL = (process.env.NEXT_PUBLIC_VENDOR_PANEL_URL || "https://hetnacnc.com/seller").replace(/\/$/, "")

const COLOR: Record<string, { fondo: string; tinta: string }> = {
  corte: { fondo: "#FDEBDD", tinta: "#B34D07" },
  maquinado: { fondo: "#E6ECF5", tinta: "#142033" },
  metal: { fondo: "#ECEAE4", tinta: "#40403A" },
  senaletica: { fondo: "#FFF3D6", tinta: "#8A5A00" },
  mobiliario: { fondo: "#EFE6DA", tinta: "#6B4A22" },
  plasticos: { fondo: "#E3F2F4", tinta: "#1F6670" },
  industrial: { fondo: "#E9E6F2", tinta: "#45407A" },
}

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]
function mesActual() {
  const d = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Mexico_City" }))
  return `${MESES[d.getMonth()]} ${d.getFullYear()}`
}

function fecha(iso: string | null | undefined) {
  if (!iso) return null
  try {
    return new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", timeZone: "America/Mexico_City" }).format(new Date(iso))
  } catch {
    return null
  }
}
function dias(iso: string | null | undefined) {
  if (!iso) return null
  const ms = new Date(iso).getTime() - Date.now()
  return Number.isNaN(ms) ? null : Math.max(0, Math.ceil(ms / 86_400_000))
}

export async function generateMetadata({ params }: { params: Promise<{ estado: string }> }) {
  const { estado: slug } = await params
  const est = ESTADOS_LICITACION.find((e) => e.slug === slug)
  if (!est) return {}
  const datos = await licitacionesDeEstado(slug)
  const total = (datos?.del_giro.length || 0) + (datos?.total_otras || 0)
  const giro = datos?.del_giro.length || 0
  return metaEnIdioma({
    title: `Licitaciones en ${est.nombre} abiertas (${mesActual()}) — gobierno federal`,
    description: `${total ? `${total} licitaciones de gobierno abiertas en ${est.nombre}` : `Licitaciones de gobierno en ${est.nombre}`}${
      giro ? `, ${giro} para talleres (mobiliario, herrería, corte, señalética)` : ""
    }. Fechas de cierre, dependencia y liga a la ficha oficial de ComprasMX. Actualizado todos los días.`,
    alternates: { canonical: `https://hetnacnc.com/mx/licitaciones-gobierno/${est.slug}` },
  })
}

export default async function LicitacionesEstadoPage({ params }: { params: Promise<{ estado: string }> }) {
  const { estado: slug } = await params
  const est = ESTADOS_LICITACION.find((e) => e.slug === slug)
  if (!est) notFound()
  const datos = await licitacionesDeEstado(slug)
  const delGiro = datos?.del_giro || []
  const otras = datos?.otras || []
  const totalOtras = datos?.total_otras || 0
  const total = delGiro.length + totalOtras
  const icono = new Map((datos?.categorias || []).map((c) => [c.clave, c]))
  const vecinos = (datos?.estados || []).filter((e) => e.slug !== slug && e.total > 0).sort((a, b) => b.total - a.total)

  const preguntas = [
    {
      q: `¿Dónde se publican las licitaciones de gobierno en ${est.nombre}?`,
      a: `Las licitaciones federales que se contratan en ${est.nombre} se publican en ComprasMX, la plataforma de compras del gobierno federal (antes CompraNet). Aquí juntamos las que siguen abiertas y las actualizamos todos los días. El gobierno de ${est.nombre} y sus municipios publican además sus propias licitaciones en sus portales estatales.`,
    },
    {
      q: `¿Qué necesito para participar en una licitación en ${est.nombre}?`,
      a: "Estar registrado como proveedor en ComprasMX y tener tu e.firma vigente del SAT. Normalmente piden constancia de situación fiscal, opinión de cumplimiento del SAT, IMSS e INFONAVIT, identificación o acta constitutiva, y la propuesta técnica y económica con los formatos de las bases.",
    },
    {
      q: "¿Cuánto cuesta ver estas licitaciones en HETNA?",
      a: "Verlas es gratis. Con el plan Taller de HETNA te avisamos el mismo día de las nuevas de tu giro, te recordamos la junta de aclaraciones y la entrega, y te damos la lista de documentos.",
    },
  ]
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: preguntas.map((p) => ({ "@type": "Question", name: p.q, acceptedAnswer: { "@type": "Answer", text: p.a } })),
  }

  return (
    <div className="min-h-screen bg-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: textoJsonLd(jsonLd) }} />
      <div className="mx-auto max-w-6xl px-4 pt-4 sm:px-6">
        <PestanasLicitaciones actual="gobierno" />
      </div>
      <header className="bg-[#142033] text-white">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <nav className="text-sm text-[#C9CCD6]" aria-label="Ruta">
            <LocalizedClientLink href="/licitaciones-gobierno" className="underline">
              <TS>Licitaciones de gobierno</TS>
            </LocalizedClientLink>{" "}
            › {est.nombre}
          </nav>
          <h1 className="mt-3 text-3xl font-semibold sm:text-4xl">
            <TS>Licitaciones de gobierno en</TS> {est.nombre}
          </h1>
          <p className="mt-3 max-w-2xl text-[#C9CCD6]">
            {total > 0 ? (
              <>
                <strong className="text-white">{total}</strong> <TS>licitaciones federales abiertas en</TS> {est.nombre}
                {delGiro.length > 0 && (
                  <>
                    {" "}· <strong className="text-white">{delGiro.length}</strong> <TS>para talleres</TS>
                  </>
                )}
                . <TS>Actualizado todos los días con datos de ComprasMX.</TS>
              </>
            ) : (
              <TS>Hoy no hay licitaciones federales abiertas en este estado. La lista se actualiza todos los días con datos de ComprasMX.</TS>
            )}
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        {/* 1. Las que le sirven a un taller */}
        <section aria-labelledby="giro">
          <h2 id="giro" className="text-xl font-bold text-[#142033]">
            <TS>Para talleres: corte, maquinado, herrería, mobiliario y señalética</TS>
          </h2>
          {delGiro.length ? (
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {delGiro.map((l) => {
                const cat = icono.get(l.categoria || "")
                const color = COLOR[l.categoria || ""] || COLOR.corte
                const d = dias(l.fecha_limite)
                return (
                  <article key={l.id} className="overflow-hidden rounded-2xl border border-[#E7E4DC] bg-white">
                    <div className="flex items-center justify-between px-4 py-2" style={{ background: color.fondo, color: color.tinta }}>
                      <span className="text-sm font-semibold">
                        <span aria-hidden className="mr-1 text-xl">{cat?.icono || "📋"}</span>
                        <TS>{cat?.nombre || "Licitación"}</TS>
                      </span>
                      {d !== null && (
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${d <= 3 ? "bg-[#B3261E] text-white" : "bg-white text-[#142033]"}`}>
                          {d === 0 ? <TS>Cierra hoy</TS> : <>{d} <TS>{d === 1 ? "día" : "días"}</TS></>}
                        </span>
                      )}
                    </div>
                    <div className="p-4">
                      <h3 className="font-semibold leading-snug text-[#142033]">{l.titulo}</h3>
                      {l.dependencia && <p className="mt-1 text-xs text-[#6B675C]">🏛️ {l.dependencia}</p>}
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        {l.url_fuente ? (
                          <a href={l.url_fuente} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-[#142033] underline">
                            <TS>Ver ficha oficial</TS>
                          </a>
                        ) : (
                          <span />
                        )}
                        <a href={`${VENDOR_URL}/licitaciones-gobierno`} className="inline-flex min-h-[40px] items-center rounded-lg bg-[#C2560A] px-4 text-sm font-semibold text-white">
                          <TS>Quiero participar</TS>
                        </a>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          ) : (
            <p className="mt-3 rounded-xl border border-[#E7E4DC] bg-[#FAF6EF] p-4 text-sm text-[#40403A]">
              <TS>Hoy no hay licitaciones de este giro en</TS> {est.nombre}.{" "}
              <LocalizedClientLink href="/licitaciones-gobierno" className="font-semibold text-[#B34D07] underline">
                <TS>Ver las de todo México</TS>
              </LocalizedClientLink>
            </p>
          )}
        </section>

        {/* 2. Todas las demás del estado */}
        {otras.length > 0 && (
          <section aria-labelledby="todas" className="mt-12">
            <h2 id="todas" className="text-xl font-bold text-[#142033]">
              <TS>Todas las licitaciones abiertas en</TS> {est.nombre}
            </h2>
            <p className="mt-1 text-sm text-[#6B675C]">
              {totalOtras} <TS>licitaciones de otros giros (medicinas, servicios, obra, equipo…), de la que cierra primero a la última.</TS>
            </p>
            <ul className="mt-4 divide-y divide-[#E7E4DC] rounded-2xl border border-[#E7E4DC]">
              {otras.map((l) => {
                const d = dias(l.fecha_limite)
                return (
                  <li key={l.id} className="flex flex-col gap-1 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#142033]">{l.titulo}</p>
                      <p className="mt-0.5 text-xs text-[#6B675C]">
                        {[l.dependencia, l.tipo_procedimiento].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3 text-xs">
                      {fecha(l.fecha_limite) && (
                        <span className={d !== null && d <= 3 ? "font-bold text-[#B3261E]" : "text-[#40403A]"}>
                          <TS>Cierra</TS> {fecha(l.fecha_limite)}
                        </span>
                      )}
                      {l.url_fuente && (
                        <a href={l.url_fuente} target="_blank" rel="noopener noreferrer nofollow" className="font-medium text-[#142033] underline">
                          <TS>Ficha oficial</TS>
                        </a>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
            {totalOtras > otras.length && (
              <p className="mt-2 text-xs text-[#6B675C]">
                <TS>Se muestran las</TS> {otras.length} <TS>que cierran primero.</TS>
              </p>
            )}
          </section>
        )}

        {/* 3. Preguntas frecuentes (texto propio de la página) */}
        <section aria-labelledby="faq" className="mt-12 rounded-2xl bg-[#FAF6EF] p-6">
          <h2 id="faq" className="text-xl font-bold text-[#142033]">
            <TS>Preguntas frecuentes</TS>
          </h2>
          <dl className="mt-4 space-y-4">
            {preguntas.map((p) => (
              <div key={p.q}>
                <dt className="font-semibold text-[#142033]">
                  <TS>{p.q}</TS>
                </dt>
                <dd className="mt-1 text-sm leading-relaxed text-[#40403A]">
                  <TS>{p.a}</TS>
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {/* 4. Otros estados */}
        <section aria-labelledby="otros" className="mt-12">
          <h2 id="otros" className="text-lg font-bold text-[#142033]">
            <TS>Licitaciones en otros estados</TS>
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {(vecinos.length ? vecinos : ESTADOS_LICITACION.filter((e) => e.slug !== slug).map((e) => ({ ...e, total: 0 }))).map((e) => (
              <LocalizedClientLink
                key={e.slug}
                href={`/licitaciones-gobierno/${e.slug}`}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#E7E4DC] px-3 text-sm text-[#142033] hover:border-[#C2560A]"
              >
                {e.nombre}
                {e.total > 0 && <span className="rounded-full bg-[#F4F2EC] px-2 text-xs">{e.total}</span>}
              </LocalizedClientLink>
            ))}
          </div>
        </section>
      </main>
    </div>
  )
}
