// Página de una guía CNC (lib/seo/guias.ts): contenido propio para una
// búsqueda concreta más datos vivos de la red (talleres de ese servicio y
// trabajos abiertos) y enlaces internos a cotizadores, herramientas y tienda.
// Con `ciudad`, la misma guía enfocada en esa ciudad: primero sus talleres.
import CasosReales from "@/components/hetna/CasosReales"
import { TS } from "@/i18n/TS"
import { ImagenSegura as Image } from "@/components/hetna/ImagenSegura"
import { JsonLd } from "@/components/hetna/JsonLd"
import { TarjetaTrabajo } from "@/components/hetna/trabajos/TarjetaTrabajo"
import { AsistenteCotizar } from "@/components/hetna/cotizador/AsistenteCotizar"
import { ComoFunciona, PagasProtegido } from "@/components/hetna/cotizar/HeroCotizador"
import { ColumnasCotizar } from "@/components/hetna/cotizar/ColumnasCotizar"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { listarTalleres, ubicacion, type Taller } from "@/lib/hetna/talleres"
import { migas, servicioSchema } from "@/lib/hetna/schema"
import { CIUDADES, GUIAS, enCiudad, h1EnCiudad, h1SinPais, tallerDeGuia, type Ciudad, type Guia } from "@/lib/seo/guias"
import { trabajosAbiertos } from "@/lib/trabajos/datos"
import { limpiarServicios, rutaEstado, rutaServicioEstado, serviciosEstadoIndexables } from "@/lib/seo/estados"
import { directorioDeGuia, directorioNacional } from "@/lib/seo/directorio-guia"

const SITIO = "https://hetnacnc.com"

/** Talleres de la guía, los verificados y los que trabajan sus materiales primero. */
export async function talleresDeGuia(g: Guia): Promise<Taller[]> {
  const todos = await listarTalleres().catch(() => [] as Taller[])
  const mats = (g.materiales || []).map((m) => m.toLowerCase())
  const pesa = (t: Taller) =>
    Number(t.verificado) * 2 + Number(t.perfil.materiales.some((m) => mats.some((x) => m.toLowerCase().includes(x))))
  return todos.filter((t) => tallerDeGuia(g, t)).sort((a, b) => pesa(b) - pesa(a))
}

export async function GuiaCnc({ guia: g, ciudad }: { guia: Guia; ciudad?: Ciudad }) {
  const [talleres, trabajos, directorio, enMexico, porEstado] = await Promise.all([
    talleresDeGuia(g),
    trabajosAbiertos({ servicio: g.servicio, limit: 4 }).catch(() => ({ trabajos: [] as never[] })),
    ciudad ? directorioDeGuia(g, ciudad) : Promise.resolve([]),
    ciudad ? Promise.resolve([]) : directorioNacional(g),
    !ciudad && g.enMexico === "estados" ? serviciosEstadoIndexables().catch(() => []) : Promise.resolve([]),
  ])
  const estados = porEstado.filter((x) => x.clave === "maquinado").sort((a, b) => b.total - a.total)
  const locales = ciudad ? talleres.filter((t) => enCiudad(ciudad, t.perfil.estado, t.perfil.ciudad)) : []
  const mostrar = (ciudad ? [...locales, ...talleres.filter((t) => !locales.includes(t))] : talleres).slice(0, 6)
  const ruta = `/mx/cnc/${g.slug}${ciudad ? `/${ciudad.slug}` : ""}`
  // Dic 2026: la guía cotiza con el mismo asistente que /cotizar (sin precio);
  // todas las secciones de la guía van abajo, a todo lo ancho.
  const abajo = g.secciones
  const h1 = ciudad ? h1EnCiudad(g, ciudad) : g.h1

  const faqs = ciudad
    ? [
        {
          p: `¿Hay talleres de ${h1SinPais(g).toLowerCase()} en ${ciudad.nombre}?`,
          r: locales.length
            ? `Sí: ${locales.length === 1 ? "hay un taller" : `hay ${locales.length} talleres`} de la red en ${ciudad.estado} (${locales
                .slice(0, 3)
                .map((t) => t.nombre)
                .join(", ")}). También puedes recibir propuestas de talleres de otros estados con envío.`
            : directorio.length
              ? `Hay ${directorio.length === 1 ? "una empresa" : `${directorio.length} empresas`} de ${h1SinPais(g).toLowerCase()} en ${ciudad.estado} en el directorio de HETNA (${directorio
                  .slice(0, 3)
                  .map((e) => e.empresa)
                  .join(", ")}). Desde su perfil les pides cotización, y los talleres de la red de otros estados también envían a ${ciudad.nombre}.`
              : `Todavía no hay talleres de la red en ${ciudad.estado}, pero los de otros estados envían a ${ciudad.nombre}. Publica tu trabajo y cada propuesta dirá si incluye el envío.`,
        },
        ...g.faqs,
      ]
    : g.faqs

  const otras = GUIAS.filter((x) => x.slug !== g.slug)

  return (
    <main className="mx-auto w-full max-w-[1100px] overflow-x-clip break-words px-4 pb-16 pt-6 [overflow-wrap:anywhere] lg:px-6">
      <JsonLd
        datos={[
          servicioSchema({ nombre: h1, descripcion: g.descripcion, ruta, tipo: g.tipo }),
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.p, acceptedAnswer: { "@type": "Answer", text: f.r } })),
          },
          migas([
            { nombre: "Inicio", ruta: `${SITIO}/mx` },
            { nombre: "Guías CNC", ruta: `${SITIO}/mx/cnc` },
            ...(ciudad ? [{ nombre: g.h1, ruta: `${SITIO}/mx/cnc/${g.slug}` }, { nombre: ciudad.nombre }] : [{ nombre: g.h1 }]),
          ]),
        ]}
      />

      <nav aria-label="Migas de pan" className="flex flex-wrap gap-1.5 text-[13px] text-[#6B675C]">
        <LocalizedClientLink href="/" className="hover:text-[#B34D07]"><TS>Inicio</TS></LocalizedClientLink>
        <span>/</span>
        <LocalizedClientLink href="/cnc" className="hover:text-[#B34D07]"><TS>Guías CNC</TS></LocalizedClientLink>
        <span>/</span>
        {ciudad ? (
          <>
            <LocalizedClientLink href={`/cnc/${g.slug}`} className="hover:text-[#B34D07]"><TS>{g.h1}</TS></LocalizedClientLink>
            <span>/</span>
            <span className="font-medium text-[#1B1B18]"><TS>{ciudad.nombre}</TS></span>
          </>
        ) : (
          <span className="font-medium text-[#1B1B18]"><TS>{g.h1}</TS></span>
        )}
      </nav>

      <section className="mt-4 rounded-3xl bg-[#142033] p-6 text-white sm:p-10">
        <h1 className="text-3xl font-extrabold leading-tight sm:text-4xl"><TS>{h1}</TS></h1>
        {ciudad && (
          <p className="mt-3 max-w-2xl text-[#F2C9A5]">
            <TS>{directorio.length
              ? `${locales.length + directorio.length} talleres y empresas en ${ciudad.estado}, y más con envío a ${ciudad.nombre}.`
              : locales.length
              ? `${locales.length === 1 ? "Un taller" : `${locales.length} talleres`} de la red en ${ciudad.estado}, y más con envío a ${ciudad.nombre}.`
              : `Talleres de la red con envío a ${ciudad.nombre}.`}</TS>
          </p>
        )}
        {g.intro.map((p, i) => (
          <p key={i} className="mt-3 max-w-2xl text-white/80"><TS>{p}</TS></p>
        ))}
        <div className="mt-6 flex flex-wrap gap-3">
          <LocalizedClientLink href={g.cta.href} className="rounded-xl bg-[#C2560A] px-5 py-3 font-semibold text-white hover:bg-[#A84A08]">
            <TS>{g.cta.texto}</TS>
          </LocalizedClientLink>
          {/* Si el botón principal ya lleva a la solicitud, el segundo hacía lo mismo
              con otro nombre (ronda 3: Raúl vio "Pedir propuestas" y "Publicar mi
              trabajo gratis" y no supo cuál) */}
          {!g.cta.href.startsWith("/cotizar?") && (
            <LocalizedClientLink
              href={`/cotizar?servicio=${encodeURIComponent(g.servicio)}`}
              className="rounded-xl border border-white/30 px-5 py-3 font-semibold text-white hover:bg-white/10"
            >
              <TS>Publicar mi trabajo gratis</TS>
            </LocalizedClientLink>
          )}
        </div>
      </section>

      {/* 26 dic 2026: quién hay en la ciudad va arriba (en el celular quedaba hasta el final) */}
      {ciudad && directorio.length > 0 && (
        <section className="mt-6 rounded-2xl border border-[#E7E4DC] bg-white p-4 sm:p-5">
          <h2 className="m-0 text-xl font-extrabold text-[#142033]"><TS>Talleres y empresas en</TS> <TS>{ciudad.estado}</TS></h2>
          <p className="m-0 mt-1 text-sm text-[#6B675C]"><TS>Entra a su perfil para ver qué hacen y pedirles cotización.</TS></p>
          <ul className="m-0 mt-3 grid list-none gap-2 p-0 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ...locales.map((t) => ({ ruta: `/talleres/${t.handle}`, nombre: t.nombre, lugar: ubicacion(t.perfil) || ciudad.estado, red: true })),
              ...directorio.map((e) => ({ ruta: `/talleres/directorio/${e.slug}`, nombre: e.empresa, lugar: [e.ciudad, e.estado].filter(Boolean).join(", "), red: false })),
            ].slice(0, 12).map((x) => (
              <li key={x.ruta} className="min-w-0">
                <LocalizedClientLink href={x.ruta} className="block h-full rounded-xl border border-[#EEECE6] px-3 py-2 hover:border-[#C2560A]">
                  <span className="block truncate text-sm font-bold text-[#142033]">{x.nombre}</span>
                  {x.lugar && <span className="block truncate text-xs text-[#6B675C]"><TS>{x.lugar}</TS></span>}
                  {x.red && <span className="mt-1 inline-block rounded-full bg-[#FDEEE1] px-2 py-0.5 text-[11px] font-semibold text-[#B34D07]"><TS>Cotiza y vende en HETNA</TS></span>}
                </LocalizedClientLink>
              </li>
            ))}
          </ul>
          <LocalizedClientLink href={rutaEstado(ciudad)} className="mt-3 inline-flex min-h-[32px] items-center text-sm font-semibold text-[#B34D07]">
            <TS>{`Todas las empresas CNC en ${ciudad.estado} →`}</TS>
          </LocalizedClientLink>
        </section>
      )}

      {g.calculadora && (
        <section id="precio" className="mt-8 scroll-mt-[120px]">
          <h2 className="text-xl font-extrabold text-[#142033]">
            <TS>Cotiza tu pieza con talleres</TS><TS>{ciudad ? ` en ${ciudad.nombre}` : ""}</TS>
          </h2>
          <p className="mt-2 max-w-[820px] text-[#40403A]">
            <TS>Contesta unas preguntas sencillas o sube tu archivo (DXF, SVG o STL): medimos tu pieza para el taller. Los talleres te mandan su propuesta con precio</TS><TS>{ciudad ? `, incluido el envío a ${ciudad.nombre} si no recoges` : ""}</TS>.
          </p>
          <div className="mt-4 flex flex-col gap-6" data-testid="guia-precio">
            <ColumnasCotizar principal={<AsistenteCotizar servicio={g.calculadora.servicioSolicitud} />} lado={[<ComoFunciona key="como" />, <PagasProtegido key="pagas" estirar={false} />]} />
          </div>
        </section>
      )}

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <article className="grid min-w-0 grid-cols-1 gap-6">
          {abajo.map((s) => (
            <section key={s.titulo}>
              <h2 className="text-xl font-extrabold text-[#142033]"><TS>{s.titulo}</TS></h2>
              {s.parrafos?.map((p, i) => (
                <p key={i} className="mt-2 text-[#40403A]"><TS>{p}</TS></p>
              ))}
              {s.lista && (
                <ul className="mt-2 grid list-disc gap-1 pl-5 text-[#40403A]">
                  {s.lista.map((x) => <li key={x}><TS>{x}</TS></li>)}
                </ul>
              )}
            </section>
          ))}

          {estados.length > 0 && (
            <section data-testid="guia-estados">
              <h2 className="text-xl font-extrabold text-[#142033]"><TS>{g.tipo}</TS> <TS>por estado</TS></h2>
              <ul className="m-0 mt-3 flex list-none flex-wrap gap-2 p-0">
                {estados.map((x) => (
                  <li key={x.ciudad.slug}>
                    <LocalizedClientLink href={rutaServicioEstado(x.ciudad, x.clave)} className="inline-block rounded-full border border-[#E7E4DC] bg-white px-3 py-1.5 text-sm text-[#142033] hover:border-[#C2560A]">
                      <TS>{`${g.tipo} en ${x.ciudad.nombre}`}</TS> <span className="text-[#6B675C]">({x.total})</span>
                    </LocalizedClientLink>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {enMexico.length > 0 && (
            <section data-testid="guia-empresas">
              <h2 className="text-xl font-extrabold text-[#142033]"><TS>Empresas que lo hacen en México</TS></h2>
              <p className="mt-1 text-sm text-[#6B675C]">
                <TS>Empresas que todavía no forman parte de HETNA, con datos públicos de su sitio web. Si pides cotización desde su perfil, tu solicitud llega a la red de talleres y además invitamos a esa empresa a responderte.</TS>
              </p>
              <ul className="m-0 mt-3 grid list-none gap-3 p-0 sm:grid-cols-2">
                {enMexico.slice(0, 16).map((e) => (
                  <li key={e.slug} className="min-w-0 rounded-2xl border border-[#E7E4DC] bg-white p-4">
                    <LocalizedClientLink href={`/talleres/directorio/${e.slug}`} className="font-bold text-[#142033] hover:text-[#C2560A]">{e.empresa}</LocalizedClientLink>
                    {(e.ciudad || e.estado) && <p className="mt-0.5 text-[13px] text-[#6B675C]">{[...new Set([e.ciudad, e.estado].filter(Boolean))].join(", ")}</p>}
                    {e.servicios && <p className="mt-2 line-clamp-2 text-sm text-[#40403A]"><TS>{limpiarServicios(e.servicios)}</TS></p>}
                    <span className="mt-2 inline-block text-[11px] font-semibold text-[#6B675C]"><TS>Perfil no reclamado</TS></span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {trabajos.trabajos.length > 0 && (
            <section>
              <h2 className="text-xl font-extrabold text-[#142033]"><TS>Trabajos que se están cotizando ahora</TS></h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {trabajos.trabajos.map((t) => <TarjetaTrabajo key={t.folio} trabajo={t} />)}
              </div>
            </section>
          )}

          <CasosReales compacto servicios={g.coincide} />

          <section>
            <h2 className="text-xl font-extrabold text-[#142033]"><TS>Preguntas frecuentes</TS></h2>
            {faqs.map((f) => (
              <details key={f.p} className="border-t border-[#E7E4DC] py-3 first:border-t-0">
                <summary className="cursor-pointer font-semibold text-[#142033]"><TS>{f.p}</TS></summary>
                <p className="mt-2 text-[#40403A]"><TS>{f.r}</TS></p>
              </details>
            ))}
          </section>
        </article>

        <aside className="grid min-w-0 grid-cols-1 content-start gap-6">
          {mostrar.length > 0 && (
            <section className="rounded-2xl border border-[#E7E4DC] bg-white p-4">
              <h2 className="text-base font-extrabold text-[#142033]"><TS>{ciudad && locales.length ? `Talleres en ${ciudad.estado} y con envío` : "Talleres de la red"}</TS></h2>
              <div className="mt-3 grid gap-2">
                {mostrar.map((t) => (
                  <LocalizedClientLink key={t.id} href={`/talleres/${t.handle}`} className="flex items-center gap-3 rounded-xl p-2 hover:bg-[#F3F2EE]">
                    <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-[#142033] text-sm font-extrabold text-white">
                      {t.logo ? <Image src={t.logo} alt={`Logo de ${t.nombre}`} className="h-full w-full object-cover" width={80} height={80} /> : t.nombre.slice(0, 2).toUpperCase()}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-bold text-[#142033]"><TS>{t.nombre}</TS><TS>{t.verificado ? " ✓" : ""}</TS></span>
                      <span className="block truncate text-xs text-[#6B675C]"><TS>{ubicacion(t.perfil) || "México"}</TS></span>
                    </span>
                  </LocalizedClientLink>
                ))}
              </div>
              <LocalizedClientLink href={ciudad ? rutaEstado(ciudad) : "/talleres"} className="mt-3 inline-block text-sm font-semibold text-[#C2560A]">
                <TS>{ciudad ? `Todas las empresas CNC en ${ciudad.estado} →` : "Ver todos los talleres →"}</TS>
              </LocalizedClientLink>
            </section>
          )}

          <section className="rounded-2xl border border-[#E7E4DC] bg-white p-4">
            <h2 className="text-base font-extrabold text-[#142033]"><TS>Te puede servir</TS></h2>
            <ul className="mt-2 grid gap-2">
              {g.enlaces.map((e) => (
                <li key={e.href}>
                  <LocalizedClientLink href={e.href} className="font-semibold text-[#C2560A] hover:underline"><TS>{e.texto}</TS></LocalizedClientLink>
                  {e.detalle && <span className="block text-xs text-[#6B675C]"><TS>{e.detalle}</TS></span>}
                </li>
              ))}
            </ul>
          </section>

          {g.ciudades && (
            <section className="rounded-2xl border border-[#E7E4DC] bg-white p-4">
              <h2 className="text-base font-extrabold text-[#142033]"><TS>{g.h1}</TS> <TS>por ciudad</TS></h2>
              <ul className="mt-2 flex flex-wrap gap-2">
                {CIUDADES.filter((c) => c.slug !== ciudad?.slug).map((c) => (
                  <li key={c.slug}>
                    <LocalizedClientLink href={`/cnc/${g.slug}/${c.slug}`} className="inline-block rounded-full border border-[#E7E4DC] px-3 py-1 text-sm text-[#142033] hover:border-[#C2560A]">
                      <TS>{c.nombre}</TS>
                    </LocalizedClientLink>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="rounded-2xl border border-[#E7E4DC] bg-white p-4">
            <h2 className="text-base font-extrabold text-[#142033]"><TS>Otras guías</TS></h2>
            <ul className="mt-2 grid gap-1.5">
              {otras.map((o) => (
                <li key={o.slug}>
                  <LocalizedClientLink href={`/cnc/${o.slug}`} className="text-sm text-[#142033] hover:text-[#C2560A]"><TS>{o.h1}</TS></LocalizedClientLink>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </main>
  )
}
