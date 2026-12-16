// Página de una guía CNC (lib/seo/guias.ts): contenido propio para una
// búsqueda concreta más datos vivos de la red (talleres de ese servicio y
// trabajos abiertos) y enlaces internos a cotizadores, herramientas y tienda.
// Con `ciudad`, la misma guía enfocada en esa ciudad: primero sus talleres.
import { TS } from "@/i18n/TS"
import { ImagenSegura as Image } from "@/components/hetna/ImagenSegura"
import { JsonLd } from "@/components/hetna/JsonLd"
import { TarjetaTrabajo } from "@/components/hetna/trabajos/TarjetaTrabajo"
import { CalculadoraLead } from "@/components/hetna/cotizar/CalculadoraLead"
import { ComoFunciona, PagasProtegido } from "@/components/hetna/cotizar/HeroCotizador"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { listarTalleres, ubicacion, type Taller } from "@/lib/hetna/talleres"
import { migas, servicioSchema } from "@/lib/hetna/schema"
import { CIUDADES, GUIAS, enCiudad, h1EnCiudad, h1SinPais, seccionesJuntoACalculadora, tallerDeGuia, type Ciudad, type Guia } from "@/lib/seo/guias"
import { trabajosAbiertos } from "@/lib/trabajos/datos"
import { rutaEstado } from "@/lib/seo/estados"
import { directorioDeGuia } from "@/lib/seo/directorio-guia"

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
  const [talleres, trabajos, directorio] = await Promise.all([
    talleresDeGuia(g),
    trabajosAbiertos({ servicio: g.servicio, limit: 4 }).catch(() => ({ trabajos: [] as never[] })),
    ciudad ? directorioDeGuia(g, ciudad) : Promise.resolve([]),
  ])
  const locales = ciudad ? talleres.filter((t) => enCiudad(ciudad, t.perfil.estado, t.perfil.ciudad)) : []
  const mostrar = (ciudad ? [...locales, ...talleres.filter((t) => !locales.includes(t))] : talleres).slice(0, 6)
  const ruta = `/mx/cnc/${g.slug}${ciudad ? `/${ciudad.slug}` : ""}`
  // Con calculadora, las primeras secciones van en la columna de junto, las que
  // la dejan a la altura de la calculadora (sin hueco); las demás, abajo.
  const nArriba = seccionesJuntoACalculadora(g)
  const arriba = g.secciones.slice(0, nArriba)
  const abajo = g.secciones.slice(nArriba)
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
            <TS>{locales.length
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

      {g.calculadora && (
        <section id="precio" className="mt-8 grid grid-cols-1 items-stretch gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,480px)]">
          {/* En computadora la columna se estira a la altura de la calculadora: sin hueco en blanco */}
          {/* En celular: texto, calculadora y luego las tarjetas (contents + order) */}
          <div className="contents lg:flex lg:h-full lg:flex-col lg:gap-4" data-testid="guia-precio-izq">
            <div>
            <h2 className="text-xl font-extrabold text-[#142033]">
              <TS>Precio al instante</TS><TS>{ciudad ? ` en ${ciudad.nombre}` : ""}</TS>
            </h2>
            <p className="mt-2 text-[#40403A]">
              <TS>Sube tu archivo (DXF, SVG, STL u OBJ) o escribe las medidas. Lo revisamos al momento —contornos abiertos, líneas duplicadas, textos sin
              convertir, agujeros muy chicos— y te damos un rango de precio sin crear cuenta.</TS>
            </p>
            <p className="mt-2 text-sm text-[#6B675C]">
              <TS>El estimado sirve para decidir; el precio final lo dan los talleres en sus propuestas</TS><TS>{ciudad ? `, incluido el envío a ${ciudad.nombre} si no recoges` : ""}</TS>.
            </p>
            </div>
            <div className="order-2 flex flex-col gap-4 lg:order-none lg:flex-1">
            <ComoFunciona />
            {arriba.map((x) => (
              <div key={x.titulo} className="rounded-[18px] border border-[#E7E4DC] bg-[#F7F6F2] p-6">
                <h2 className="m-0 text-[17px] font-bold text-[#142033]"><TS>{x.titulo}</TS></h2>
                {x.parrafos?.map((t, i) => (
                  <p key={i} className="m-0 mt-2 text-[14.5px] leading-relaxed text-[#40403A]"><TS>{t}</TS></p>
                ))}
                {x.lista && (
                  <ul className="m-0 mt-2 grid list-disc gap-1.5 pl-5 text-[14.5px] leading-relaxed text-[#40403A]">
                    {x.lista.map((t) => <li key={t}><TS>{t}</TS></li>)}
                  </ul>
                )}
              </div>
            ))}
            <PagasProtegido />
            </div>
          </div>
          {/* Acompaña al bajar mientras se lee la columna de junto */}
          <div className="order-1 lg:order-none lg:sticky lg:top-4 lg:self-start">
          <CalculadoraLead
            servicio={g.calculadora.servicio}
            tituloServicio={g.calculadora.titulo}
            materiales={g.calculadora.materiales}
            opcion={g.calculadora.opcion}
            pideAlto={g.calculadora.pideAlto}
            servicioSolicitud={g.calculadora.servicioSolicitud}
          />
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

          {trabajos.trabajos.length > 0 && (
            <section>
              <h2 className="text-xl font-extrabold text-[#142033]"><TS>Trabajos que se están cotizando ahora</TS></h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {trabajos.trabajos.map((t) => <TarjetaTrabajo key={t.folio} trabajo={t} />)}
              </div>
            </section>
          )}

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
          {ciudad && directorio.length > 0 && (
            <section className="rounded-2xl border border-[#E7E4DC] bg-white p-4">
              <h2 className="text-base font-extrabold text-[#142033]"><TS>Empresas en</TS> <TS>{ciudad.estado}</TS></h2>
              <p className="mt-1 text-xs text-[#6B675C]"><TS>Del directorio de HETNA: en su perfil ves qué hacen y les pides cotización.</TS></p>
              <ul className="mt-3 grid gap-1">
                {directorio.slice(0, 12).map((e) => (
                  <li key={e.slug}>
                    <LocalizedClientLink href={`/talleres/directorio/${e.slug}`} className="block rounded-lg px-2 py-1.5 hover:bg-[#F3F2EE]">
                      <span className="block truncate text-sm font-bold text-[#142033]"><TS>{e.empresa}</TS></span>
                      {(e.ciudad || e.estado) && <span className="block truncate text-xs text-[#6B675C]"><TS>{[e.ciudad, e.estado].filter(Boolean).join(", ")}</TS></span>}
                    </LocalizedClientLink>
                  </li>
                ))}
              </ul>
              {directorio.length > 12 && (
                <LocalizedClientLink href={rutaEstado(ciudad)} className="mt-2 inline-block text-sm font-semibold text-[#C2560A]">
                  <TS>Ver las</TS> <TS>{directorio.length}</TS> <TS>empresas →</TS>
                </LocalizedClientLink>
              )}
            </section>
          )}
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
