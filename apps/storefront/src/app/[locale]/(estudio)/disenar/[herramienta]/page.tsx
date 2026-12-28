import { idiomaServidor, metaEnIdioma, traductor } from "@/i18n/servidor"
import { aIngles, alternativas, datosEnIdioma, herramientaEnIngles, traducido } from "@/lib/seo/paginas-en-ingles"
import { AvisoBeta, HERRAMIENTAS_BETA } from "@/components/hetna/comun/InsigniaBeta"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"
import { descripcionCorta } from "@/lib/helpers/seo"
import { notFound } from "next/navigation"

import { EscanearPieza } from "@/components/hetna/disenar/EscanearPieza"
import { LandingImagen3D } from "@/components/hetna/escaneos/LandingImagen3D"
import { DetalleEscaneo } from "@/components/hetna/escaneos/DetalleEscaneo"
import { Herramienta } from "@/components/hetna/estudio/Herramienta"
import { EjemplosGuia, IntroGuia } from "@/components/hetna/estudio/GuiaHerramienta"
import { guiaDe } from "@/lib/hetna/guia-herramientas"
import { MUESTRAS_3D } from "@/lib/hetna/guia-herramientas-3d"
import { faqDeHerramienta, preguntasDe } from "@/lib/hetna/preguntas-herramientas"
import { JsonLd } from "@/components/hetna/JsonLd"
import { ContarUsoHerramienta } from "@/components/hetna/estudio/ContarUsoHerramienta"
import { CorreoTrasDescarga } from "@/components/hetna/estudio/CorreoTrasDescarga"
import { PuertaCuenta } from "@/components/hetna/estudio/PuertaCuenta"
import { PruebaIaSinCuenta } from "@/components/hetna/estudio/PruebaIaSinCuenta"
import { textoCostoDescargaDesde, textoCostoModeloIa, textoCostoMuebleImagen } from "@/lib/hetna/precio-credito"
import { VistaPreviaSinCuenta } from "@/components/hetna/estudio/VistaPreviaSinCuenta"
import { retrieveCustomer } from "@/lib/data/customer"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"

import { ESCANEAR, ESTUDIOS, SLUGS_GENERADORES, buscarHerramientaDiseno, estudioDe, pestanaDe, type HerramientaDiseno } from "@/lib/hetna/disenar"
import { migas } from "@/lib/hetna/schema"
import { CATEGORIAS, MODELOS } from "@/lib/generador/modelos3d"


// Una herramienta abierta dentro del estudio 3D o 2D (pantalla completa). La
// barra con las herramientas la pone el layout de (estudio).
const SITIO = "https://hetnacnc.com"

type Props = { params: Promise<{ locale: string; herramienta: string }>; searchParams?: Promise<{ modelo?: string }> }

// las herramientas que se abren aquí: todas las del registro menos el escaneo (que tiene su propia página)
const SLUGS = new Set(SLUGS_GENERADORES)

// "letreros" se pinta oscuro dentro de Letreros y placas (los tres modos)
// las herramientas que juntan varias (Imagen, Archivos) ponen su propio tema
// las pocas que tienen su propia pantalla clara; todas las demás van con el tema oscuro del estudio
const CLARAS = new Set(["plantillas-empaque", "partir-3d", "stl-a-bloques", "moldes-3d", "modelos-3d", "piezas-dron", "armazones-lentes", "utensilios-cocina", "mascotas-3d", "trofeos-3d", "escritorio-3d", "religiosos-3d", "llaveros-3d", "juegos-3d", "auto-3d", "hogar-3d", "regalos-nombre-3d"])

// Herramientas que no ponen su propio <h1> (revisión del HTML del 16 dic 2026):
// se agrega uno con el título, oculto a la vista, para Google y lectores de pantalla.
const SIN_H1 = new Set([
  "letras-3d", "llaveros", "texturizador", "patrones-3d", "cortadores-galletas", "ferulas-3d", "fundas-celular",
  "caja-con-juntas", "organizador-cajon", "etiquetas-braille", "etiquetas-cajas",
])
const TituloOculto = ({ h }: { h?: HerramientaDiseno }) =>
  h && SIN_H1.has(h.slug) ? <h1 className="sr-only"><TS>{h.titulo}</TS></h1> : null

async function generateMetadataEs({ params }: Props): Promise<Metadata> {
  const { herramienta, locale } = await params
  const h = buscarHerramientaDiseno(herramienta)
  if (!h) return {}
  const corta = h.meta || descripcionCorta(h.descripcion)
  // En inglés, si la descripción va recortada: se traduce el texto completo y luego se
  // recorta (el recorte en español no está en el diccionario y salía sin traducir)
  const descripcion = (await idiomaServidor()) === "en" && !traducido(corta) && traducido(h.descripcion) ? descripcionCorta(aIngles(h.descripcion)) : corta
  // /mx y /us son cada una su página principal cuando la herramienta está en inglés (lib/seo/paginas-en-ingles.ts)
  const alternates = alternativas(`/disenar/${h.slug}`, locale, herramientaEnIngles(h))
  const url = alternates.canonical
  // Al compartir en WhatsApp/Facebook: el título y la descripción de la herramienta
  // (sin esto salían los genéricos de HETNA del layout)
  const imagen = h.imagen ? { url: h.imagen, alt: h.nombre } : { url: "/og-hetna.png", width: 1200, height: 630, alt: "HETNA CNC" }
  return {
    title: h.titulo,
    description: descripcion,
    alternates,
    openGraph: { type: "website", locale: "es_MX", siteName: "HETNA CNC", title: `${h.titulo} | HETNA CNC`, description: descripcion, url, images: [imagen] },
    twitter: { card: "summary_large_image", title: `${h.titulo} | HETNA CNC`, description: descripcion, images: [imagen.url] },
  }
}

// Datos estructurados: qué es la herramienta (aplicación web gratis de HETNA) y
// dónde está (migas). Sólo datos reales: nada de calificaciones ni reseñas.
const datosHerramienta = (h: HerramientaDiseno, locale: string) => {
  const url = `${SITIO}/mx/disenar/${h.slug}`
  // en /us, si la herramienta está en inglés: los mismos datos traducidos y con ligas a /us
  return datosEnIdioma([
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      "@id": `${url}#app`,
      name: h.nombre,
      alternateName: h.titulo,
      description: h.descripcion,
      url,
      applicationCategory: "DesignApplication",
      operatingSystem: "Navegador web",
      browserRequirements: "Requiere JavaScript",
      inLanguage: "es-MX",
      ...(h.imagen ? { image: `${SITIO}${h.imagen}` } : {}),
      ...(h.acceso === "gratis"
        ? { isAccessibleForFree: true, offers: { "@type": "Offer", price: "0", priceCurrency: "MXN" } }
        : {}),
      provider: { "@type": "Organization", "@id": `${SITIO}/#organization`, name: "HETNA CNC", url: SITIO },
    },
    migas([
      { nombre: "Inicio", ruta: `${SITIO}/mx` },
      { nombre: "Diseñar", ruta: `${SITIO}/mx/disenar` },
      { nombre: h.nombre },
    ]),
    // Las preguntas que se ven abajo de la herramienta (lib/hetna/preguntas-herramientas.ts)
    ...[faqDeHerramienta(h.slug, url)].filter((x) => x !== null),
  ], locale, herramientaEnIngles(h))
}

// Guía con precio y talleres para mandar a fabricar lo que sale de la herramienta (lib/seo/guias.ts)
const GUIA_DE_HERRAMIENTA: Record<string, [string, string]> = {
  celosias: ["celosias-mdf-a-medida", "¿No tienes máquina? Celosías de MDF a medida: pide precio a los talleres"],
  "celosia-desde-imagen": ["celosias-mdf-a-medida", "¿No tienes máquina? Celosías de MDF a medida: pide precio a los talleres"],
  "letras-3d": ["letras-3d-acrilico", "¿No tienes máquina? Letras 3D de acrílico y MDF: pide precio a los talleres"],
  "moldes-3d": ["moldes-3d-resina", "¿No tienes impresora? Moldes impresos en 3D: pide precio a los talleres"],
  "partir-3d": ["impresion-3d", "¿No tienes impresora? Impresión 3D: pide precio a los talleres"],
  "stl-a-bloques": ["impresion-3d", "¿No tienes impresora? Impresión 3D: pide precio a los talleres"],
  "fundas-celular": ["impresion-3d", "¿No tienes impresora? Impresión 3D: pide precio a los talleres"],
  "piezas-dron": ["impresion-3d", "¿No tienes impresora? Impresión 3D: pide precio a los talleres"],
  "armazones-lentes": ["impresion-3d", "¿No tienes impresora? Impresión 3D: pide precio a los talleres"],
  "utensilios-cocina": ["impresion-3d", "¿No tienes impresora? Impresión 3D: pide precio a los talleres"],
  "mascotas-3d": ["impresion-3d", "¿No tienes impresora? Impresión 3D: pide precio a los talleres"],
  "trofeos-3d": ["impresion-3d", "¿No tienes impresora? Impresión 3D: pide precio a los talleres"],
  "escritorio-3d": ["impresion-3d", "¿No tienes impresora? Impresión 3D: pide precio a los talleres"],
  "religiosos-3d": ["impresion-3d", "¿No tienes impresora? Impresión 3D: pide precio a los talleres"],
  "llaveros-3d": ["impresion-3d", "¿No tienes impresora? Impresión 3D: pide precio a los talleres"],
  "juegos-3d": ["impresion-3d", "¿No tienes impresora? Impresión 3D: pide precio a los talleres"],
  "auto-3d": ["impresion-3d", "¿No tienes impresora? Impresión 3D: pide precio a los talleres"],
  "hogar-3d": ["impresion-3d", "¿No tienes impresora? Impresión 3D: pide precio a los talleres"],
  "regalos-nombre-3d": ["impresion-3d", "¿No tienes impresora? Impresión 3D: pide precio a los talleres"],
  "modelos-3d": ["impresion-3d", "¿No tienes impresora? Impresión 3D: pide precio a los talleres"],
  "grabado-foto": ["grabado-laser", "¿No tienes láser? Grabado láser: pide precio a los talleres"],
  "codigo-qr": ["grabado-laser", "¿No tienes láser? Grabado láser: pide precio a los talleres"],
}

// Texto visible debajo de la herramienta (sale en el HTML del servidor): qué hace
// y las demás herramientas del mismo estudio. Para quien llega desde el buscador
// y para los buscadores e IA, que no ven lo que dibuja el navegador.
async function AcercaDe({ h }: { h: HerramientaDiseno }) {
  const tr = await traductor()
  const otras = ESTUDIOS[estudioDe(h.slug)].herramientas.filter((o) => o.slug !== h.slug)
  const preguntas = preguntasDe(h.slug)
  return (
    <section aria-labelledby="acerca-herramienta" className="border-t border-[#2B3648] bg-[#0D1015] px-4 py-6 text-[#C9CED6] lg:px-8">
      <div className="mx-auto max-w-[920px]">
        <h2 id="acerca-herramienta" className="m-0 text-[16px] font-semibold text-white"><TS>{h.titulo}</TS></h2>
        <p className="m-0 mt-1.5 text-[14px] leading-relaxed"><TS>{h.descripcion}</TS></p>
        {GUIA_DE_HERRAMIENTA[h.slug] && (
          <p className="m-0 mt-1.5 text-[14px]">
            <LocalizedClientLink href={`/cnc/${GUIA_DE_HERRAMIENTA[h.slug][0]}`} className="font-semibold text-[#FF8A47] hover:text-white">
              <TS>{GUIA_DE_HERRAMIENTA[h.slug][1]}</TS> →
            </LocalizedClientLink>
          </p>
        )}
        {h.slug === "modelos-3d" && (
          // Cada modelo tiene su página (disenar/modelos-3d/[modelo]): ligas en el HTML para los buscadores
          <div className="mt-3">
            {CATEGORIAS.map((c) => (
              <nav key={c.id} aria-label={c.nombre} className="mt-2 flex flex-wrap items-center gap-2 text-[13px]">
                <span className="w-[120px] shrink-0 font-semibold text-white"><TS>{c.nombre}</TS></span>
                {MODELOS.filter((m) => m.categoria === c.id).map((m) => (
                  <LocalizedClientLink key={m.id} href={`/disenar/modelos-3d/${m.id}`} className="rounded-full border border-[#2B3648] px-3 py-1 hover:border-[#FF6A1A] hover:text-white">
                    <TS>{m.nombre}</TS>
                  </LocalizedClientLink>
                ))}
              </nav>
            ))}
          </div>
        )}
        {preguntas.length > 0 && (
          // Lo que la gente pregunta en el buscador, contestado a la vista (27 dic 2026)
          <div className="mt-5">
            <h2 className="m-0 text-[16px] font-semibold text-white"><TS>Preguntas frecuentes</TS></h2>
            <dl className="m-0 mt-2 grid gap-3">
              {preguntas.map((q) => (
                <div key={q.p}>
                  <dt className="text-[14px] font-semibold text-white"><TS>{q.p}</TS></dt>
                  <dd className="m-0 mt-0.5 text-[14px] leading-relaxed"><TS>{q.r}</TS></dd>
                </div>
              ))}
            </dl>
          </div>
        )}
        <p className="m-0 mt-3 text-[13px] text-[#8D96A3]">
          <TS>Herramienta</TS> <TS>{h.acceso === "gratis" ? "gratis" : "con créditos"}</TS> <TS>de HETNA CNC, el marketplace mexicano de CNC. Funciona en el navegador, sin instalar nada.</TS>
        </p>
        {otras.length > 0 && (
          <nav aria-label={tr("Más herramientas")} className="mt-3 flex flex-wrap gap-2 text-[13px]">
            {otras.map((o) => (
              <LocalizedClientLink key={o.slug} href={`/disenar/${o.slug}`} className="rounded-full border border-[#2B3648] px-3 py-1 hover:border-[#FF6A1A] hover:text-white">
                <TS>{o.corto}</TS>
              </LocalizedClientLink>
            ))}
            <LocalizedClientLink href="/disenar" className="rounded-full border border-[#2B3648] px-3 py-1 hover:border-[#FF6A1A] hover:text-white">
              <TS>Todas las herramientas</TS>
            </LocalizedClientLink>
          </nav>
        )}
      </div>
    </section>
  )
}

export default async function HerramientaDiseno({ params, searchParams }: Props) {
  const { herramienta, locale } = await params
  if (herramienta === ESCANEAR) {
    // Ronda 9 (Irene): Imagen a 3D salía directo con «Iniciar sesión / Crear
    // cuenta». Sin sesión, la misma prueba que Mueble desde imagen: elegir la
    // foto y ver el ejemplo; la cuenta se pide hasta procesar con IA.
    // Dic 2026 (Vlado): la página tiene que vender el servicio: qué hace, con
    // ejemplos reales, precio y preguntas (LandingImagen3D, fondo blanco).
    const conSesion = await retrieveCustomer().catch(() => null)
    const hi = buscarHerramientaDiseno(herramienta)
    // Un modelo del cliente se abre aquí mismo, dentro del estudio (antes mandaba a
    // /user/escaneos/<id>, otra parte del sitio; Vlado, 16 dic 2026)
    const modelo = (await searchParams)?.modelo
    if (conSesion && modelo && /^esc3d_[A-Za-z0-9]+$/.test(modelo)) {
      return (
        <div className="flex-1 bg-white px-4 pb-10 lg:px-8">
          <div className="mx-auto max-w-[1100px]">
            <DetalleEscaneo id={modelo} volver={{ href: `/disenar/${herramienta}`, texto: "← Imagen a 3D" }} />
          </div>
        </div>
      )
    }
    return (
      <>
        {hi && <JsonLd datos={datosHerramienta(hi, locale)} />}
        {conSesion && <div className="border-b border-[#2B3648] bg-[#0F1520] px-4 py-2"><AvisoBeta className="mx-auto max-w-6xl text-[#C9B8F0]" /></div>}
        <LandingImagen3D
          conSesion={!!conSesion}
          herramienta={
            conSesion ? (
              <EscanearPieza locale={locale} sinPromo />
            ) : (
              <PruebaIaSinCuenta incrustado locale={locale} ruta={`/disenar/${herramienta}`} herramienta={herramienta} nombre={hi?.nombre || "Imagen a 3D con IA"} costo={textoCostoModeloIa()} />
            )
          }
        />
        {hi && <AcercaDe h={hi} />}
      </>
    )
  }
  // Muebles y cocinas (despiece, desde foto, ensamble) y molduras/costillas ya no viven aquí:
  // están en el Laboratorio CAM (/cam/muebles y /cam/accesorios) y sus ligas viejas redirigen (next.config).
  if (!SLUGS.has(herramienta)) notFound()
  const h = buscarHerramientaDiseno(herramienta)
  // qué hace, 3 pasos y ejemplos (sólo las que ya tienen guía)
  const guia = guiaDe(herramienta)
  // Las herramientas se usan con cuenta (gratis): sin sesión, la puerta en lugar
  // de la herramienta; el JSON-LD y el texto de abajo se quedan para Google.
  const cliente = await retrieveCustomer().catch(() => null)
  // Las gratis se pueden probar sin cuenta (ronda 4, dic 2026): sólo bajar el
  // archivo pide cuenta. Las de créditos (usan IA de pago) siguen con la puerta.
  if (!cliente && h?.acceso === "gratis") {
    return (
      <>
        <JsonLd datos={datosHerramienta(h, locale)} />
        {/* también se cuenta a quien la prueba sin cuenta (embudo de Resultados) */}
        <ContarUsoHerramienta herramienta={herramienta} />
        <CorreoTrasDescarga herramienta={herramienta} />
        <VistaPreviaSinCuenta locale={locale} ruta={`/disenar/${herramienta}`} />
        <TituloOculto h={h} />
        {guia && <IntroGuia guia={guia} nombre={h.nombre} acceso={h.acceso} muestra={MUESTRAS_3D[pestanaDe(herramienta)]} />}
        {!CLARAS.has(herramienta) ? (
          <Herramienta slug={herramienta} />
        ) : (
          <div className="tema-estudio flex-1">
            <Herramienta slug={herramienta} />
          </div>
        )}
        {guia && <EjemplosGuia guia={guia} locale={locale} />}
        <AcercaDe h={h} />
      </>
    )
  }
  if (!cliente) {
    return (
      <>
        {h && <JsonLd datos={datosHerramienta(h, locale)} />}
        {herramienta === "imagen-a-3d" || herramienta === "muebles-desde-imagen" ? (
          <PruebaIaSinCuenta
            locale={locale}
            ruta={`/disenar/${herramienta}`}
            herramienta={herramienta}
            nombre={h?.nombre || "Herramienta de IA"}
            costo={herramienta === "imagen-a-3d" ? textoCostoModeloIa() : textoCostoMuebleImagen()}
          />
        ) : (
        <PuertaCuenta
          locale={locale}
          ruta={`/disenar/${herramienta}`}
          nombre={h?.nombre || "esta herramienta"}
          descripcion={h ? h.meta || descripcionCorta(h.descripcion) : undefined}
          costo={h?.acceso === "creditos" ? (herramienta === "imagen-a-3d" ? textoCostoModeloIa() : herramienta === "muebles-desde-imagen" ? textoCostoMuebleImagen() : textoCostoDescargaDesde()) : undefined}
        />
        )}
        {h && <AcercaDe h={h} />}
      </>
    )
  }
  // Las herramientas que ya tienen su propio estudio oscuro van tal cual; las
  // demás se pintan con el tema oscuro común (.tema-estudio, globals.css).
  return (
    <>
      {h && <JsonLd datos={datosHerramienta(h, locale)} />}
      <ContarUsoHerramienta herramienta={herramienta} />
      {h?.acceso === "gratis" && <CorreoTrasDescarga herramienta={herramienta} />}
      <TituloOculto h={h ?? undefined} />
      {HERRAMIENTAS_BETA.has(herramienta) && <div className="border-b border-[#2B3648] bg-[#0F1520] px-4 py-2"><AvisoBeta className="mx-auto max-w-6xl text-[#C9B8F0]" /></div>}
      {guia && h && <IntroGuia guia={guia} nombre={h.nombre} acceso={h.acceso} muestra={MUESTRAS_3D[pestanaDe(herramienta)]} />}
      {!CLARAS.has(herramienta) ? (
        <Herramienta slug={herramienta} />
      ) : (
        <div className="tema-estudio flex-1">
          <Herramienta slug={herramienta} />
        </div>
      )}
      {guia && <EjemplosGuia guia={guia} locale={locale} />}
      {h && <AcercaDe h={h} />}
    </>
  )
}

// Título y descripción en el idioma de la página (src/i18n/servidor.ts)
export async function generateMetadata(...args: Parameters<typeof generateMetadataEs>) {
  return metaEnIdioma(await generateMetadataEs(...args))
}
