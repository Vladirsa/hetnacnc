import { TS } from "@/i18n/TS"
import { metaEnIdioma } from "@/i18n/servidor"
import { PestanasLicitaciones } from "@/components/hetna/licitaciones/PestanasLicitaciones"
import { estadosConLicitaciones, licitacionesDeGobierno } from "@/lib/licitaciones-gobierno/licitaciones-gobierno"
import { ESTADOS_LICITACION } from "@/lib/licitaciones-gobierno/estados"
import { oportunidadesParaMapa } from "@/lib/licitaciones-gobierno/oportunidades"
import { MapaOportunidades } from "@/components/hetna/licitaciones/MapaOportunidades"
import { EMPRESA, ligaWhatsApp } from "@/lib/hetna/empresa"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"

const VENDOR_URL = (process.env.NEXT_PUBLIC_VENDOR_PANEL_URL || "https://hetnacnc.com/seller").replace(/\/$/, "")

const metadataEs = {
  alternates: { canonical: "https://hetnacnc.com/mx/licitaciones-gobierno" },
  title: "Licitaciones de gobierno para talleres CNC",
  description:
    "Licitaciones de gobierno abiertas para talleres en México, Estados Unidos, Colombia, Chile, Brasil y República Dominicana: corte CNC, láser y plasma, maquinado, herrería, señalética, mobiliario y acrílico. Lista gratis, actualizada todos los días.",
}

export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}

function formatoMonto(monto: string | number | null, moneda: string | null) {
  const n = monto != null ? Number(monto) : null
  if (!n || Number.isNaN(n)) return null
  try {
    return new Intl.NumberFormat("es-MX", { style: "currency", currency: moneda || "MXN", maximumFractionDigits: 0 }).format(n)
  } catch {
    return `${n.toLocaleString("es-MX")} ${moneda || ""}`
  }
}

function formatoFecha(iso: string | null | undefined) {
  if (!iso) return null
  try {
    return new Intl.DateTimeFormat("es-MX", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "America/Mexico_City",
    }).format(new Date(iso))
  } catch {
    return null
  }
}

// Color de cada categoría (franja y fondo del ícono). Las categorías y sus
// íconos vienen del backend (lib/licitaciones-gobierno.ts, CATEGORIAS_GOB).
const COLOR_CATEGORIA: Record<string, { fondo: string; tinta: string }> = {
  corte: { fondo: "#FDEBDD", tinta: "#B34D07" },
  maquinado: { fondo: "#E6ECF5", tinta: "#142033" },
  metal: { fondo: "#ECEAE4", tinta: "#40403A" },
  senaletica: { fondo: "#FFF3D6", tinta: "#8A5A00" },
  mobiliario: { fondo: "#EFE6DA", tinta: "#6B4A22" },
  plasticos: { fondo: "#E3F2F4", tinta: "#1F6670" },
  industrial: { fondo: "#E9E6F2", tinta: "#45407A" },
}
const colorDe = (c?: string | null) => COLOR_CATEGORIA[c || ""] || COLOR_CATEGORIA.corte

// Qué se necesita normalmente para participar en cada país (orientativo:
// siempre manda lo que digan las bases de cada licitación).
const NOTA_PAIS: Record<string, string> = {
  US: "Licitaciones del gobierno federal de EE.UU. (SAM.gov), en inglés. Para participar hay que registrarse en SAM.gov; muchas están reservadas para pequeñas empresas de EE.UU. y el T-MEC sólo abre algunas compras federales a proveedores mexicanos arriba de ciertos montos. También sirven para ofrecerte como subcontratista de la empresa que gane.",
  CO: "Licitaciones de Colombia (SECOP II). Para participar hay que registrarse como proveedor en SECOP II; las empresas extranjeras normalmente presentan sus documentos apostillados.",
  CL: "Licitaciones de Chile (Mercado Público). Para participar hay que inscribirse como proveedor en Mercado Público, que también acepta empresas extranjeras.",
  BR: "Licitaciones de Brasil (PNCP), en portugués. Para participar hay que registrarse en el sistema de compras del órgano que la publica; los documentos suelen pedirse en portugués.",
  DO: "Licitaciones de República Dominicana (DGCP). Para participar hay que inscribirse en el Registro de Proveedores del Estado.",
}

/** Días que faltan para la entrega de propuestas (null = sin fecha). */
function diasRestantes(iso: string | null | undefined) {
  if (!iso) return null
  const ms = new Date(iso).getTime() - Date.now()
  if (Number.isNaN(ms)) return null
  return Math.max(0, Math.ceil(ms / 86_400_000))
}

export default async function LicitacionesGobiernoPage({
  searchParams,
}: {
  searchParams: Promise<{ categoria?: string; q?: string; pais?: string; entidad?: string; orden?: string; cierra?: string }>
}) {
  const sp = await searchParams
  const categoriaActual = sp?.categoria || ""
  const paisActual = (sp?.pais || "MX").toUpperCase()
  const qActual = String(sp?.q || "").trim().slice(0, 80)
  const entidadActual = String(sp?.entidad || "").trim().slice(0, 80)
  const ordenActual = ["nuevas", "monto"].includes(String(sp?.orden)) ? String(sp?.orden) : ""
  const cierraActual = ["3", "7", "15", "30"].includes(String(sp?.cierra)) ? String(sp?.cierra) : ""
  const { licitaciones, categorias, paises, entidades } = await licitacionesDeGobierno(qActual, categoriaActual, paisActual, {
    entidad: entidadActual,
    orden: ordenActual,
    cierra: cierraActual,
  })
  const [estadosMx, oportunidades] =
    paisActual === "MX" ? await Promise.all([estadosConLicitaciones(), oportunidadesParaMapa().catch(() => undefined)]) : [[], undefined]
  const hayFiltros = Boolean(qActual || entidadActual || ordenActual || cierraActual || categoriaActual)
  // Al cambiar de país se borran estado y categoría (son de ese país); al
  // cambiar de categoría se conservan la búsqueda y los demás filtros.
  const liga = (o: { pais?: string; categoria?: string }) => {
    const p = new URLSearchParams()
    const cambiaPais = o.pais !== undefined && o.pais !== paisActual
    const pais = o.pais ?? paisActual
    if (pais && pais !== "MX") p.set("pais", pais)
    if (o.categoria) p.set("categoria", o.categoria)
    if (!cambiaPais) {
      if (qActual) p.set("q", qActual)
      if (entidadActual) p.set("entidad", entidadActual)
      if (ordenActual) p.set("orden", ordenActual)
      if (cierraActual) p.set("cierra", cierraActual)
    }
    const qs = p.toString()
    return qs ? `?${qs}` : "?"
  }
  const campo = "min-h-[44px] w-full rounded-lg border border-[#D9D5C9] bg-white px-3 text-sm text-[#142033]"
  const catPorClave = new Map(categorias.map((c) => [c.clave, c]))

  return (
    <div className="min-h-screen bg-[#FFFFFF]">
      <div className="mx-auto max-w-6xl px-4 pt-4 sm:px-6">
        <PestanasLicitaciones actual="gobierno" />
      </div>
      <header className="bg-[#142033] text-white">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <p className="text-sm font-medium uppercase tracking-wide text-[#E8792B]">
            <TS>Oportunidades de negocio</TS>
          </p>
          <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">
            <TS>Licitaciones de gobierno para tu taller</TS>
          </h1>
          <p className="mt-4 max-w-2xl text-[#C9CCD6]">
            <TS>
              Cada día revisamos los portales de compras de gobierno de México, Estados Unidos, Colombia, Chile, Brasil y
              República Dominicana, y juntamos las licitaciones que le sirven a un taller: corte CNC, láser y plasma,
              maquinado, herrería, señalética, mobiliario, acrílico e impresión 3D. Verlas es gratis.
            </TS>
          </p>
          {paises.length > 1 && (
            <nav className="mt-8 flex flex-wrap gap-2" aria-label="Países">
              {paises.map((p) => (
                <a
                  key={p.clave}
                  href={liga({ pais: p.clave, categoria: "" })}
                  className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg border px-3 text-sm font-semibold ${
                    paisActual === p.clave ? "border-[#E8792B] bg-[#E8792B] text-white" : "border-white/25 text-white hover:bg-white/10"
                  }`}
                >
                  <span aria-hidden>{p.bandera}</span>
                  <TS>{p.nombre}</TS>
                  <span className="rounded-full bg-black/20 px-2 text-xs">{p.abiertas}</span>
                </a>
              ))}
            </nav>
          )}
          {categorias.length > 0 && (
            <nav className="mt-4 flex flex-wrap gap-2" aria-label="Categorías">
              <a
                href={liga({ categoria: "" })}
                className={`inline-flex min-h-[40px] items-center rounded-full px-4 text-sm font-medium ${
                  !categoriaActual ? "bg-white text-[#142033]" : "bg-white/10 text-white hover:bg-white/20"
                }`}
              >
                <TS>Todas</TS>
              </a>
              {categorias.map((c) => (
                <a
                  key={c.clave}
                  href={liga({ categoria: c.clave })}
                  className={`inline-flex min-h-[40px] items-center gap-2 rounded-full px-4 text-sm font-medium ${
                    categoriaActual === c.clave ? "bg-white text-[#142033]" : "bg-white/10 text-white hover:bg-white/20"
                  }`}
                >
                  <span aria-hidden>{c.icono}</span>
                  <TS>{c.nombre}</TS>
                </a>
              ))}
            </nav>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        {NOTA_PAIS[paisActual] && (
          <p className="mb-6 rounded-xl border border-[#F2C98F] bg-[#FFF8EE] p-4 text-sm leading-relaxed text-[#40403A]">
            <TS>{NOTA_PAIS[paisActual]}</TS>
          </p>
        )}
        {/* Buscador: un <form method="get"> normal; cada búsqueda es una liga que se puede compartir */}
        <form method="get" className="mb-6 grid gap-3 rounded-2xl border border-[#E7E4DC] bg-[#FAF6EF] p-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto]">
          {paisActual !== "MX" && <input type="hidden" name="pais" value={paisActual} />}
          {categoriaActual && <input type="hidden" name="categoria" value={categoriaActual} />}
          <label className="text-xs font-semibold text-[#6B675C]">
            <TS>Buscar</TS>
            <input
              type="search"
              name="q"
              defaultValue={qActual}
              placeholder="mobiliario, letreros, acero, Jalisco…"
              className={`${campo} mt-1`}
            />
          </label>
          <label className="text-xs font-semibold text-[#6B675C]">
            <TS>Estado / región</TS>
            <select name="entidad" defaultValue={entidadActual} className={`${campo} mt-1`}>
              <option value="">{"Todos"}</option>
              {entidades.map((e) => (
                <option key={e.entidad} value={e.entidad}>
                  {e.entidad} ({e.abiertas})
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold text-[#6B675C]">
            <TS>Cierra en</TS>
            <select name="cierra" defaultValue={cierraActual} className={`${campo} mt-1`}>
              <option value="">{"Cualquier fecha"}</option>
              <option value="3">{"3 días o menos"}</option>
              <option value="7">{"7 días o menos"}</option>
              <option value="15">{"15 días o menos"}</option>
              <option value="30">{"30 días o menos"}</option>
            </select>
          </label>
          <label className="text-xs font-semibold text-[#6B675C]">
            <TS>Ordenar</TS>
            <select name="orden" defaultValue={ordenActual} className={`${campo} mt-1`}>
              <option value="">{"Las que cierran primero"}</option>
              <option value="nuevas">{"Las más nuevas"}</option>
              <option value="monto">{"Mayor monto"}</option>
            </select>
          </label>
          <div className="flex items-end gap-2">
            <button type="submit" className="min-h-[44px] flex-1 rounded-lg bg-[#C2560A] px-5 text-sm font-semibold text-white lg:flex-none">
              <TS>Buscar</TS>
            </button>
            {hayFiltros && (
              <a href={paisActual === "MX" ? "?" : `?pais=${paisActual}`} className="inline-flex min-h-[44px] items-center px-2 text-sm font-medium text-[#142033] underline">
                <TS>Limpiar</TS>
              </a>
            )}
          </div>
        </form>

        {licitaciones.length === 0 && hayFiltros ? (
          <div className="rounded-xl border border-[#E7E4DC] bg-white p-10 text-center">
            <p className="text-[#40403A]"><TS>No hay licitaciones abiertas con esos filtros. Prueba con otra palabra o quita algún filtro.</TS></p>
          </div>
        ) : licitaciones.length === 0 && paisActual === "US" ? (
          <div className="rounded-xl border border-[#E7E4DC] bg-white p-10 text-center">
            <p className="text-[#40403A]"><TS>Estamos terminando de conectar el portal del gobierno de Estados Unidos (SAM.gov). Muy pronto verás aquí sus licitaciones.</TS></p>
          </div>
        ) : licitaciones.length === 0 ? (
          <div className="rounded-xl border border-[#E7E4DC] bg-white p-10 text-center">
            <p className="text-[#40403A]">
              {categoriaActual ? (
                <TS>Por el momento no hay licitaciones abiertas en esta categoría. Revisa las demás o vuelve pronto: la lista se actualiza todos los días.</TS>
              ) : (
                <TS>Por el momento no hay licitaciones abiertas del giro. Vuelve a revisar pronto — la lista se actualiza todos los días.</TS>
              )}
            </p>
            {/* Ronda 14: la lista vacía no tenía salida, y nada para quien compra */}
            <p className="mt-4 text-[#40403A]"><TS>¿Compras para una dependencia o empresa y necesitas piezas por volumen? Pide propuestas a los talleres con tu plano y factura (CFDI).</TS></p>
            <LocalizedClientLink href="/cotizar?necesidad=Producci%C3%B3n%20por%20volumen" className="mt-3 inline-flex min-h-[44px] items-center rounded-lg bg-[#C2560A] px-5 font-bold text-white"><TS>Cotizar piezas por volumen</TS></LocalizedClientLink>
            {/* Ronda 15: contacto B2B para compradores, con los datos de EMPRESA */}
            <div className="mt-6 border-t border-[#E7E4DC] pt-5 text-[14px] text-[#40403A]">
              <p className="font-semibold"><TS>Compras de empresa o gobierno: habla con nosotros</TS></p>
              <p className="contacto-toque mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1">
                <a href={ligaWhatsApp("Hola, compro piezas CNC para una empresa/dependencia")} className="text-[#B34D07] underline">WhatsApp {EMPRESA.whatsappVisible}</a>
                <a href={`mailto:${EMPRESA.correo}`} className="text-[#B34D07] underline">{EMPRESA.correo}</a>
                <a href={`tel:+${EMPRESA.telefono}`} className="text-[#B34D07] underline">{EMPRESA.telefonoVisible}</a>
              </p>
            </div>
          </div>
        ) : (
          <>
            <p className="mb-5 text-sm text-[#6B675C]">
              {licitaciones.length} <TS>{licitaciones.length === 1 ? "licitación abierta" : "licitaciones abiertas"}</TS>
            </p>
            <div className="grid gap-5 md:grid-cols-2">
              {licitaciones.map((lic) => {
                const monto = formatoMonto(lic.monto, lic.moneda)
                const entrega = formatoFecha(lic.fecha_limite)
                const aclaraciones = formatoFecha(lic.fecha_aclaraciones)
                const dias = diasRestantes(lic.fecha_limite)
                const cat = catPorClave.get(lic.categoria || "")
                const color = colorDe(lic.categoria)
                const urgente = dias !== null && dias <= 3
                return (
                  <article
                    key={lic.id}
                    className="flex flex-col overflow-hidden rounded-2xl border border-[#E7E4DC] bg-white shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-3 px-5 py-3" style={{ background: color.fondo }}>
                      <span className="inline-flex items-center gap-2 text-sm font-semibold" style={{ color: color.tinta }}>
                        <span aria-hidden className="text-2xl leading-none">{cat?.icono || "📋"}</span>
                        <TS>{cat?.nombre || "Licitación"}</TS>
                      </span>
                      {dias !== null && (
                        <span
                          className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${
                            urgente ? "bg-[#B3261E] text-white" : "bg-white text-[#142033]"
                          }`}
                        >
                          {dias === 0 ? <TS>Cierra hoy</TS> : <>{dias} <TS>{dias === 1 ? "día" : "días"}</TS></>}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-1 flex-col p-5">
                      <h2 className="text-base font-semibold leading-snug text-[#142033]">{lic.titulo}</h2>
                      <div className="mt-3 flex flex-wrap gap-2 text-xs">
                        {lic.dependencia && (
                          <span className="rounded-md bg-[#F4F2EC] px-2 py-1 text-[#40403A]">🏛️ {lic.dependencia}</span>
                        )}
                        {lic.entidad && <span className="rounded-md bg-[#F4F2EC] px-2 py-1 text-[#40403A]">📍 {lic.entidad}</span>}
                        {lic.tipo_procedimiento && (
                          <span className="rounded-md bg-[#F4F2EC] px-2 py-1 text-[#40403A]">{lic.tipo_procedimiento}</span>
                        )}
                        {monto && <span className="rounded-md bg-[#FAF2EC] px-2 py-1 font-semibold text-[#B34D07]">{monto}</span>}
                      </div>
                      <dl className="mb-5 mt-4 grid grid-cols-2 gap-3 text-xs text-[#6B675C]">
                        <div>
                          <dt><TS>Junta de aclaraciones</TS></dt>
                          <dd className="mt-0.5 font-semibold text-[#142033]">{aclaraciones || <TS>Sin fecha publicada</TS>}</dd>
                        </div>
                        <div>
                          <dt><TS>Entrega de propuestas</TS></dt>
                          <dd className="mt-0.5 font-semibold text-[#142033]">{entrega || <TS>Sin fecha publicada</TS>}</dd>
                        </div>
                      </dl>
                      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-[#E7E4DC] pt-4">
                        {lic.url_fuente ? (
                          <a
                            href={lic.url_fuente}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[44px] items-center text-sm font-medium text-[#142033] underline underline-offset-2"
                          >
                            <TS>Ver ficha oficial</TS>
                          </a>
                        ) : (
                          <span />
                        )}
                        <a
                          href={`${VENDOR_URL}/licitaciones-gobierno`}
                          className="inline-flex min-h-[44px] items-center rounded-lg bg-[#C2560A] px-4 text-sm font-semibold text-white"
                        >
                          <TS>Quiero participar</TS>
                        </a>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          </>
        )}

        {/* Mapa: dónde hay licitaciones (por estado y por país) y trabajos de clientes */}
        {paisActual === "MX" && oportunidades && (
          <section aria-labelledby="mapa-lic" className="mt-12">
            <h2 id="mapa-lic" className="mb-3 text-xl font-bold text-[#142033]">
              <TS>Mapa de licitaciones y trabajos</TS>
            </h2>
            <MapaOportunidades oportunidades={oportunidades} />
          </section>
        )}

        {/* Por estado: cada estado tiene su página (licitaciones-gobierno/<estado>) */}
        {paisActual === "MX" && (
          <section aria-labelledby="por-estado" className="mt-12">
            <h2 id="por-estado" className="text-xl font-bold text-[#142033]">
              <TS>Licitaciones por estado</TS>
            </h2>
            <p className="mt-1 text-sm text-[#6B675C]">
              <TS>Todas las licitaciones federales abiertas de cada estado, con las de tu giro destacadas.</TS>
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {(estadosMx.length ? estadosMx : ESTADOS_LICITACION.map((e) => ({ ...e, del_giro: 0, total: 0 }))).map((e) => (
                <LocalizedClientLink
                  key={e.slug}
                  href={`/licitaciones-gobierno/${e.slug}`}
                  className="flex min-h-[44px] items-center justify-between gap-2 rounded-lg border border-[#E7E4DC] px-3 text-sm text-[#142033] hover:border-[#C2560A]"
                >
                  <span>{e.nombre}</span>
                  {e.total > 0 && (
                    <span className="text-xs text-[#6B675C]">
                      {e.total}
                      {e.del_giro > 0 && <span className="ml-1 font-bold text-[#B34D07]">· {e.del_giro}</span>}
                    </span>
                  )}
                </LocalizedClientLink>
              ))}
            </div>
          </section>
        )}

        <div className="mt-10 rounded-xl border border-[#E7E4DC] bg-white p-6 text-sm text-[#6B675C]">
          <p>
            <TS>
              Ver esta lista es gratis para cualquiera. Con el plan Taller o superior te anotas en las que te interesan:
              te avisamos de las nuevas, te recordamos la junta de aclaraciones y la entrega, y te damos la lista de
              documentos para armar tu propuesta. La propuesta la firmas y la envías tú en ComprasMX con tu e.firma.
            </TS>
          </p>
        </div>
      </main>
    </div>
  )
}
