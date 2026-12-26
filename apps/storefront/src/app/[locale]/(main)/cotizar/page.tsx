import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import { DIAS_SOLICITUD_ABIERTA, PLAZO_PRIMERA_RESPUESTA } from "@/lib/hetna/promesas"
import EjemploCotizacion from "@/components/hetna/cotizar/EjemploCotizacion"
import CasosReales from "@/components/hetna/CasosReales"
import { JsonLd } from "@/components/hetna/JsonLd"
import { migas, servicioSchema } from "@/lib/hetna/schema"
import type { Metadata } from "next"

import { vistaPreviaWhatsapp } from "@/lib/publicidad/vista-previa"

import FormSolicitudTaller from "@/components/hetna/taller/FormSolicitudTaller"
import { verSolicitud } from "@/lib/cotizar/solicitud-taller"
import { AsistenteCotizar } from "@/components/hetna/cotizador/AsistenteCotizar"
import { descripcionDiseno, disenoDeParams } from "@/lib/cotizador/rapido"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { BloquePublicidad } from "@/components/hetna/disenar/BloquePublicidad"
import { Suspense } from "react"
import { LateralCotizar } from "@/components/hetna/cotizar/LateralCotizar"
import { TalleresCerca } from "@/components/hetna/taller/TalleresCerca"
import { datos3d, estimadoDeParams, partesDeParams } from "@/lib/cotizador/datos-3d"
import { listarTalleres, tallerPorHandle } from "@/lib/hetna/talleres"

const METADATA: Metadata = {
  alternates: { canonical: "https://hetnacnc.com/mx/cotizar" },
  title: "Solicitar cotización CNC",
  description:
    "Cotiza corte láser, router CNC, grabado y maquinado con talleres de México. Describe tu trabajo y recibe propuestas de talleres para comparar y elegir.",
}

// ?wa=N: la liga viene del WhatsApp de HETNA y la tarjeta muestra un anuncio (lib/publicidad/vista-previa.ts)
async function generateMetadataEs({ searchParams }: { searchParams: Promise<{ wa?: string }> }): Promise<Metadata> {
  const { wa } = await searchParams
  return vistaPreviaWhatsapp(wa, METADATA)
}

export default async function CotizarPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>
  searchParams: Promise<{
    taller?: string
    servicio?: string
    necesidad?: string
    // Desde "Fabrícamelo" en Diseñar y escanear: la pieza ya viene lista
    desde?: string
    pieza?: string
    medidas?: string
    material?: string
    archivo?: string
    proceso?: string
    // Proyectos (Cotizador, Partir 3D): cantidad total y descripción ya escrita
    cantidad?: string
    nota?: string
    // Ronda 12 (Ana): texto que el cliente escribió en el generador (nombre, apellido…)
    texto?: string
    // Ronda 13 (Mariana, Paola): datos reales del generador 3D
    medidas_pieza?: string
    gramos?: string
    volumen_cm3?: string
    // Proyectos de muebles: estimado de referencia (sin IVA) ya calculado por hojas
    est_min?: string
    canto_m?: string
    muebles?: string
    herrajes?: string
    est_max?: string
    // Desde la tienda: lo que se buscó y no había
    descripcion?: string
    // Repetir un pedido anterior (liga que manda el agente de WhatsApp): token de la solicitud
    repite?: string
    modo?: string
    // «Mándalo a cortar» desde la tienda de diseños
    diseno?: string
    diseno_titulo?: string
  }>
}) {
  const sp = await searchParams
  const { locale } = await params
  const { taller, servicio, necesidad, desde, pieza, medidas, material, archivo, proceso, descripcion, cantidad, nota, repite } = sp
  const textoPersonal = typeof sp.texto === "string" && sp.texto.trim() ? sp.texto.trim().slice(0, 120) : undefined
  const descripcionInicial = typeof descripcion === "string" && descripcion.trim() ? descripcion.trim() : undefined
  const [t, talleres] = await Promise.all([taller ? tallerPorHandle(taller) : null, listarTalleres().catch(() => [])])
  // Lo que no es el taller elegido, para que "Cotizar con este taller" conserve la pieza
  const query = new URLSearchParams(Object.entries(sp).filter(([k, v]) => k !== "taller" && typeof v === "string") as [string, string][]).toString()
  const texto = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined)
  // Repetir pedido (estrategia 3.5): la solicitud anterior ya llena, sin archivos
  // (sin cuenta no se reusan: el cliente los vuelve a subir si hacen falta)
  const anterior = typeof repite === "string" && /^[\w-]{8,80}$/.test(repite) ? await verSolicitud(repite).catch(() => null) : null
  const t0 = anterior?.trabajo || null
  const prellenado = t0
    ? {
        pieza: String(t0.descripcion || "Pieza").split(/[.\n]/)[0].slice(0, 80),
        medidas: t0.medidas || undefined,
        material: t0.material || undefined,
        proceso: t0.servicio || undefined,
        cantidad: t0.cantidad || undefined,
        descripcion: String(t0.descripcion || "").slice(0, 1500) || undefined,
        repiteFolio: anterior!.folio,
      }
    : desde && pieza ? { desde, pieza, medidas: texto(sp.medidas_pieza, 80) || medidas, material, archivo: archivo?.startsWith("/") ? archivo : undefined, proceso, cantidad: texto(cantidad, 60), descripcion: texto(nota, 1500), texto: textoPersonal, ...datos3d(sp), ...estimadoDeParams(sp), ...partesDeParams(sp) } : undefined

  // Un solo cotizador para clientes (dic 2026): el asistente paso a paso, también
  // con su archivo (?modo=archivo) o con un diseño de la tienda. Sin precio: el
  // precio lo ponen los talleres. El formulario completo queda para un taller
  // elegido, una pieza que ya viene armada y la producción por volumen.
  // viene del diseñador de muebles (trae las partes del proyecto): talleres que hacen muebles primero
  const esMuebles = !!prellenado && "partes" in prellenado && !!prellenado.partes
  const modoAsistente = !t && !prellenado && necesidad !== "Producción por volumen"
  const diseno = disenoDeParams(sp.diseno, sp.diseno_titulo)
  const ideaInicial = diseno ? descripcionDiseno(diseno) : descripcionInicial

  return (
    <main className="w-full overflow-x-clip bg-[#FFFFFF]">
      <JsonLd
        datos={[
          servicioSchema({ nombre: "Cotización de trabajos CNC", descripcion: "Describe tu trabajo de corte, grabado, maquinado o impresión 3D y recibe propuestas de talleres CNC de México.", ruta: "/mx/cotizar", tipo: "Fabricación CNC" }),
          migas([{ nombre: "Inicio", ruta: "https://hetnacnc.com/mx" }, { nombre: "Solicitar cotización" }]),
        ]}
      />
      <div className="mx-auto w-full max-w-[1100px] px-4 py-8 lg:px-6">
        <header className="mb-6">
          <p className="text-xs font-bold uppercase tracking-[.2em] text-[#C2560A]"><TS>Publica tu trabajo</TS></p>
          <h1 className="mt-1 text-3xl font-extrabold text-[#142033] sm:text-4xl">
            <TS>{modoAsistente ? "Cotiza tu idea paso a paso" : t ? `Cotiza con ${t.nombre}` : (prellenado && "desde" in prellenado ? prellenado.desde : undefined) === "producto" ? "Fabrica este diseño con un taller" : prellenado?.proceso === "Impresión 3D" ? "Fabrícamelo: elige quién la imprime" : prellenado ? "Fabrícamelo: elige quién la corta" : "Publica tu trabajo CNC"}</TS>
          </h1>
          <p className="mt-2 max-w-2xl text-[#6B675C]">
            <TS>{modoAsistente
              ? "Contesta unas preguntas sencillas con dibujos. No necesitas saber de máquinas, materiales ni medidas: nosotros armamos los datos para que los talleres te coticen."
              : t
              ? `Describe tu trabajo y ${t.nombre} te manda su propuesta. Te llega una liga por correo para verla, elegir y pagar dentro de HETNA.`
              : prellenado
                ? `Cuéntanos qué necesitas, sube tu archivo (o descríbelo si no tienes) y los talleres de la red te mandan propuestas durante ${DIAS_SOLICITUD_ABIERTA} días. Te llega una liga por correo para compararlas, elegir y pagar dentro de HETNA.`
                : `Cuéntanos qué necesitas y sube tu plano o fotos: los talleres de la red te mandan propuestas durante ${DIAS_SOLICITUD_ABIERTA} días. Te llega una liga por correo para compararlas, elegir y pagar dentro de HETNA.`}</TS>
          </p>
          {/* Tarea 6 de la auditoría de mejoras: el plazo, visible antes del formulario */}
          <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-[#EEF7F0] px-3 py-1.5 text-[14px] font-semibold text-[#17633A]" data-testid="plazo-respuesta">
            <TS>⏱ Primeras propuestas en</TS> <TS>{PLAZO_PRIMERA_RESPUESTA}</TS><TS>; tu solicitud queda abierta</TS> {DIAS_SOLICITUD_ABIERTA} <TS>días. Sin registro: sólo tu nombre, tu ciudad y tu correo.</TS>
          </p>
        </header>

        {/* [&>*]:min-w-0: en el celular la tarjeta del archivo traído del generador ensanchaba la página (ronda 5, Ana) */}
        <div className="grid gap-6 [&>*]:min-w-0 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          {modoAsistente ? (
            <AsistenteCotizar servicio={servicio} necesidad={texto(necesidad, 80)} ideaInicial={ideaInicial} />
          ) : (
            <div className="grid content-start gap-6">
            <FormSolicitudTaller taller={t?.handle} nombreTaller={t?.nombre} servicioInicial={servicio} necesidadInicial={necesidad} descripcionInicial={descripcionInicial} prellenado={prellenado} />
              {/* Ronda 13: en el celular la lista (plegada) va después del formulario; elegir taller es opcional */}
              <div className="lg:hidden">
                <TalleresCerca talleres={talleres.filter((x) => x.handle !== t?.handle)} proceso={proceso || servicio} query={query} ocultarSinUbicacion muebles={esMuebles} />
              </div>
            </div>
          )}

          <aside className="grid content-start gap-4">
            <EjemploCotizacion />
            {/* Ronda 10: en el celular la lista salía dos veces (aquí y antes del botón
                final). En el celular va sólo antes del botón final. */}
            <div className="hidden lg:block">
              <TalleresCerca talleres={talleres.filter((x) => x.handle !== t?.handle)} proceso={proceso || servicio} query={query} muebles={esMuebles} />
            </div>
            <LocalizedClientLink
              href="/cotizar/suministro"
              className="rounded-2xl border border-[#1E7B3A]/30 bg-[#EEF6F0] p-5 transition hover:-translate-y-0.5 hover:shadow-lg"
            >
              <p className="font-bold text-[#142033]"><TS>📦 ¿Necesitas material o insumos? →</TS></p>
              <p className="mt-1 text-sm text-[#40403A]"><TS>Lámina, MDF, acrílico, fresas o consumibles: los proveedores te cotizan.</TS></p>
            </LocalizedClientLink>
            <LocalizedClientLink
              href="/talleres"
              className="rounded-2xl bg-[#142033] p-5 text-white transition hover:-translate-y-0.5"
            >
              <p className="font-bold"><TS>Ver directorio de talleres →</TS></p>
              <p className="mt-1 text-sm text-white/70"><TS>Elige un taller por servicio, material o estado.</TS></p>
            </LocalizedClientLink>
            {/* lo de abajo acompaña al formulario (que es largo) mientras se baja: sin huecos vacíos */}
            <div className="grid content-start gap-4 lg:sticky lg:top-[96px]">
              <BloquePublicidad />
              <Suspense fallback={null}><LateralCotizar locale={locale} talleres={talleres.filter((x) => x.handle !== t?.handle)} /></Suspense>
            </div>
          </aside>
        </div>
        <CasosReales compacto />
      </div>
    </main>
  )
}

// Título y descripción en el idioma de la página (src/i18n/servidor.ts)
export async function generateMetadata(...args: Parameters<typeof generateMetadataEs>) {
  return metaEnIdioma(await generateMetadataEs(...args))
}
