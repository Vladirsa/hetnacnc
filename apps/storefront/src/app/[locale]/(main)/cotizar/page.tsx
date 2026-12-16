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
import { CotizadorCliente } from "@/components/hetna/cotizador/CotizadorCliente"
import { CotizarRapido } from "@/components/hetna/cotizador/CotizarRapido"
import { AsistenteCotizar } from "@/components/hetna/cotizador/AsistenteCotizar"
import { disenoDeParams } from "@/lib/cotizador/rapido"
import type { TallerRapido } from "@/lib/cotizador/rapido"
import { tipoDeServicio } from "@/lib/cotizador/estimador"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { BloquePublicidad } from "@/components/hetna/disenar/BloquePublicidad"
import { TalleresCerca } from "@/components/hetna/taller/TalleresCerca"
import { datos3d } from "@/lib/cotizador/datos-3d"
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

const CALCULADORAS = [
  {
    href: "/cotizar/corte-laser",
    titulo: "Láser CO2",
    texto: "Precio estimado al instante para MDF, madera y acrílico.",
  },
  {
    href: "/cotizar/laser-fibra",
    titulo: "Láser de fibra",
    texto: "Precio estimado al instante para lámina de acero, inoxidable y aluminio.",
  },
  {
    href: "/cotizar/router-cnc",
    titulo: "Router CNC",
    texto: "Precio estimado al instante para corte en router.",
  },
  {
    href: "/cotizar/corte-plasma",
    titulo: "Corte plasma",
    texto: "Precio estimado al instante para lámina y placa de acero o aluminio.",
  },
  {
    href: "/cotizar/impresion-3d",
    titulo: "Impresión 3D",
    texto: "Precio estimado al instante en PLA, PETG, ABS y TPU.",
  },
]

export default async function CotizarPage({
  searchParams,
}: {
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
    : desde && pieza ? { desde, pieza, medidas: texto(sp.medidas_pieza, 80) || medidas, material, archivo: archivo?.startsWith("/") ? archivo : undefined, proceso, cantidad: texto(cantidad, 60), descripcion: texto(nota, 1500), texto: textoPersonal, ...datos3d(sp) } : undefined

  // Con un servicio que sí tiene precio al instante, la calculadora abre en él;
  // con uno que no (Maquinado, Grabado, Diseño…) o pedido por volumen, va
  // directo la solicitud a talleres (antes ?servicio=Maquinado abría en
  // Router + MDF: prueba 2 con 20 celulares, dic 2026).
  const tipo = tipoDeServicio(servicio)
  // Cotización rápida (dic 2026): lo que cada taller declara para el precio automático
  const rapidos: TallerRapido[] = talleres.map((x) => ({
    handle: x.handle,
    nombre: x.nombre,
    ciudad: x.perfil.ciudad,
    logo: x.logo ?? null,
    verificado: x.verificado,
    tarifas: x.perfil.tarifas,
    procesos: x.perfil.servicios,
    calificacion: x.perfil.calificacion,
    resenas: x.perfil.resenas,
    respuesta_horas: x.perfil.medido?.respuesta_horas ?? null,
  }))
  // Modo rápido por defecto: sin taller elegido, sin pieza traída de otra página.
  // ?modo=calculadora conserva la calculadora de antes.
  const modoRapido = !t && !prellenado && sp.modo !== "calculadora"
  // Asistente paso a paso (dic 2026): lo primero que ve quien no sabe de CNC.
  // ?modo=archivo abre la cotización rápida con archivo y precios de talleres.
  const modoAsistente = modoRapido && sp.modo !== "archivo" && !sp.diseno && !necesidad
  const soloSolicitud = Boolean((servicio && !tipo) || necesidad === "Producción por volumen")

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
            <TS>{modoAsistente ? "Cotiza tu idea paso a paso" : t ? `Cotiza con ${t.nombre}` : prellenado?.desde === "producto" ? "Fabrica este diseño con un taller" : prellenado?.proceso === "Impresión 3D" ? "Fabrícamelo: elige quién la imprime" : prellenado ? "Fabrícamelo: elige quién la corta" : "Publica tu trabajo CNC"}</TS>
          </h1>
          <p className="mt-2 max-w-2xl text-[#6B675C]">
            <TS>{modoAsistente
              ? "Contesta unas preguntas sencillas con dibujos. No necesitas saber de máquinas, materiales ni medidas: nosotros armamos los datos para que los talleres te coticen."
              : modoRapido
              ? "Sube una foto o tu archivo, di cuántas necesitas y ve talleres con precio estimado. Sin cuenta y sin tecnicismos."
              : t
              ? `Describe tu trabajo y ${t.nombre} te manda su propuesta. Te llega una liga por correo para verla, elegir y pagar dentro de HETNA.`
              : prellenado
                ? `Cuéntanos qué necesitas, sube tu archivo (o descríbelo si no tienes) y los talleres de la red te mandan propuestas durante ${DIAS_SOLICITUD_ABIERTA} días. Te llega una liga por correo para compararlas, elegir y pagar dentro de HETNA.`
                : soloSolicitud
                  // Sin calculadora no se promete precio al instante (ronda 4, Carmen: maquila por volumen)
                  ? `Cuéntanos qué necesitas y sube tu plano o fotos: los talleres de la red te mandan propuestas durante ${DIAS_SOLICITUD_ABIERTA} días. Te llega una liga por correo para compararlas, elegir y pagar dentro de HETNA.`
                  : `Sube tu archivo o escribe las medidas y ve un precio aproximado al instante (corte y grabado; para maquinado de metal, un rango de referencia). Si te conviene, pide propuestas: los talleres de la red te cotizan durante ${DIAS_SOLICITUD_ABIERTA} días y tú eliges y pagas dentro de HETNA.`}</TS>
          </p>
          {soloSolicitud && /maquinad|fresado de metal/i.test(servicio || "") && (
            <p className="mt-3 rounded-xl border border-[#F2C9A5] bg-[#FFF8F1] px-4 py-3 text-[14px] text-[#5A3A1E]">
              <TS>El maquinado (fresado de metal) muestra un rango de referencia con las medidas del bloque y el metal; el taller da el precio final. Manda tu plano en PDF, DWG o STEP con material y tolerancia.</TS>
            </p>
          )}
          {modoRapido && !modoAsistente && (
            <p className="mt-2 text-[13.5px] text-[#6B675C]">
              <LocalizedClientLink href={`/cotizar?modo=calculadora${servicio ? `&servicio=${encodeURIComponent(servicio)}` : ""}`} className="font-semibold text-[#C2560A] underline underline-offset-2">
                <TS>Prefiero la calculadora con medidas y material →</TS>
              </LocalizedClientLink>
            </p>
          )}
          {/* Tarea 6 de la auditoría de mejoras: el plazo, visible antes del formulario */}
          <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-[#EEF7F0] px-3 py-1.5 text-[14px] font-semibold text-[#17633A]" data-testid="plazo-respuesta">
            <TS>⏱ Primeras propuestas en</TS> {PLAZO_PRIMERA_RESPUESTA}<TS>; tu solicitud queda abierta</TS> {DIAS_SOLICITUD_ABIERTA} <TS>{modoRapido && !modoAsistente ? "días. Sin registro: sólo tu correo." : "días. Sin registro: sólo tu nombre, tu ciudad y tu correo."}</TS>
          </p>
        </header>

        {/* [&>*]:min-w-0: en el celular la tarjeta del archivo traído del generador ensanchaba la página (ronda 5, Ana) */}
        <div className="grid gap-6 [&>*]:min-w-0 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          {modoAsistente ? (
            <AsistenteCotizar servicio={servicio} />
          ) : modoRapido ? (
            <CotizarRapido talleres={rapidos} necesidad={necesidad} servicio={servicio} diseno={disenoDeParams(sp.diseno, sp.diseno_titulo)} />
          ) : t || prellenado || soloSolicitud ? (
            <div className="grid content-start gap-6">
            <FormSolicitudTaller taller={t?.handle} nombreTaller={t?.nombre} servicioInicial={servicio} necesidadInicial={necesidad} descripcionInicial={descripcionInicial} prellenado={prellenado} />
              {/* Ronda 13: en el celular la lista (plegada) va después del formulario; elegir taller es opcional */}
              <div className="lg:hidden">
                <TalleresCerca talleres={talleres.filter((x) => x.handle !== t?.handle)} proceso={proceso || servicio} query={query} ocultarSinUbicacion />
              </div>
            </div>
          ) : (
            // Sin taller ni datos prellenados: primero el estimado al instante (lo que
            // prometen los anuncios y los correos a compradores) y, para diseño,
            // grabado, volumen o trabajos sin medidas, la solicitud completa.
            <div className="grid content-start gap-6">
              <CotizadorCliente servicioInicial={tipo} antesDeEnviar={<TalleresCerca talleres={talleres.filter((x) => x.handle !== t?.handle)} proceso={proceso || servicio} query={query} />} />
              {/* Ronda 17: con sólo el servicio salía abierto bajo el botón final, como un segundo formulario */}
              <details className="rounded-[18px] border border-[#E7E4DC] bg-white p-5" open={Boolean(necesidad || descripcionInicial)}>
                <summary className="cursor-pointer text-[16px] font-bold text-[#142033]">
                  <TS>¿Necesitas diseño, grabado, producción por volumen o no tienes medidas? Llena la solicitud completa</TS>
                </summary>
                <div className="mt-4">
                  <FormSolicitudTaller servicioInicial={servicio} necesidadInicial={necesidad} descripcionInicial={descripcionInicial} />
                </div>
              </details>
            </div>
          )}

          <aside className="grid content-start gap-4">
            <EjemploCotizacion />
            {/* Ronda 10: en el celular la lista salía dos veces (aquí y antes del botón
                final). En el celular va sólo antes del botón final. */}
            <div className="hidden lg:block">
              <TalleresCerca talleres={talleres.filter((x) => x.handle !== t?.handle)} proceso={proceso || servicio} query={query} />
            </div>
            <LocalizedClientLink
              href="/cotizar/suministro"
              className="rounded-2xl border border-[#1E7B3A]/30 bg-[#EEF6F0] p-5 transition hover:-translate-y-0.5 hover:shadow-lg"
            >
              <p className="font-bold text-[#142033]"><TS>📦 ¿Necesitas material o insumos? →</TS></p>
              <p className="mt-1 text-sm text-[#40403A]"><TS>Lámina, MDF, acrílico, fresas o consumibles: los proveedores te cotizan.</TS></p>
            </LocalizedClientLink>
            <p id="precio-al-instante" className="scroll-mt-[140px] text-sm font-semibold text-[#142033]"><TS>¿Quieres un precio al instante? Elige el proceso:</TS></p>
            {CALCULADORAS.map((c) => (
              <LocalizedClientLink
                key={c.href}
                href={c.href}
                className="rounded-2xl border border-[#E7E4DC] bg-white p-5 transition hover:-translate-y-0.5 hover:shadow-lg"
              >
                <p className="font-bold text-[#142033]"><TS>{c.titulo}</TS> →</p>
                <p className="mt-1 text-sm text-[#6B675C]"><TS>{c.texto}</TS></p>
              </LocalizedClientLink>
            ))}
            <LocalizedClientLink
              href="/talleres"
              className="rounded-2xl bg-[#142033] p-5 text-white transition hover:-translate-y-0.5"
            >
              <p className="font-bold"><TS>Ver directorio de talleres →</TS></p>
              <p className="mt-1 text-sm text-white/70"><TS>Elige un taller por servicio, material o estado.</TS></p>
            </LocalizedClientLink>
            <BloquePublicidad />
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
