import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"

import PaginaInfo from "@/components/hetna/PaginaInfo"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { EMPRESA, ligaWhatsApp, schemaEmpresa, ubicacionEmpresa } from "@/lib/hetna/empresa"
import { RESPUESTA_ENVIO_EUA, RESPUESTA_FACTURA } from "@/lib/hetna/respuestas-confianza"

const metadataEs: Metadata = {
  alternates: { canonical: "https://hetnacnc.com/mx/contacto" },
  title: "Contacto",
  description: "Contacta a HETNA CNC por WhatsApp, teléfono o correo. Atención de lunes a viernes de 9:00 a 18:00 h.",
}

const TARJETA = "rounded-2xl border border-[#E7E4DC] p-5"

// Los atajos de ayuda de la búsqueda llegan con ?tema=: primero la respuesta,
// después los medios de contacto. Antes "Factura (CFDI)" abría la página de
// contacto de siempre sin decir nada de facturas (ronda 4 de pruebas).
const RESPUESTAS: Record<string, { titulo: string; texto: string }> = {
  factura: { titulo: "¿Me dan factura (CFDI)?", texto: RESPUESTA_FACTURA },
  envio: { titulo: "¿Envían a Estados Unidos?", texto: RESPUESTA_ENVIO_EUA },
}

export default async function Contacto({ searchParams }: { searchParams: Promise<{ tema?: string | string[] }> }) {
  const jsonLd = schemaEmpresa()
  const { tema } = await searchParams
  const respuesta = RESPUESTAS[String(Array.isArray(tema) ? tema[0] : tema || "")]

  return (
    <PaginaInfo etiqueta="HETNA CNC" titulo="Contacto" resumen="Estamos para ayudarte con compras, cotizaciones y envíos." jsonLd={jsonLd}>
      {respuesta && (
        <div className="mb-5 rounded-2xl border border-[#F2DCC8] bg-[#FFF8F1] p-5" data-testid="respuesta-tema">
          <p className="m-0 text-lg font-bold text-[#142033]"><TS>{respuesta.titulo}</TS></p>
          <p className="m-0 mt-1 text-[#40403A]"><TS>{respuesta.texto}</TS></p>
          <p className="m-0 mt-2 text-sm text-[#6B675C]"><TS>¿Te queda otra duda? Escríbenos por cualquiera de estos medios.</TS></p>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {/* Ronda 17 (marisol): «Llamar →» medía 68x19 px; ahora toda la tarjeta se toca */}
        <a href={ligaWhatsApp("Hola HETNA CNC")} target="_blank" rel="noopener noreferrer" className={`${TARJETA} block no-underline`}>
          <p className="text-xs font-bold uppercase tracking-wider text-[#6B675C]"><TS>WhatsApp</TS></p>
          <p className="mt-1 text-lg font-bold text-[#142033]"><TS>{EMPRESA.whatsappVisible}</TS></p>
          <span className="font-bold text-[#B34D07]"><TS>Abrir WhatsApp →</TS></span>
        </a>
        <a href={`tel:+${EMPRESA.telefono}`} className={`${TARJETA} block no-underline`}>
          <p className="text-xs font-bold uppercase tracking-wider text-[#6B675C]"><TS>Teléfono</TS></p>
          <p className="mt-1 text-lg font-bold text-[#142033]"><TS>{EMPRESA.telefonoVisible}</TS></p>
          <span className="font-bold text-[#B34D07]"><TS>Llamar →</TS></span>
        </a>
        {EMPRESA.correo && (
          <a href={`mailto:${EMPRESA.correo}`} className={`${TARJETA} block no-underline`}>
            <p className="text-xs font-bold uppercase tracking-wider text-[#6B675C]"><TS>Correo</TS></p>
            <p className="mt-1 break-all text-lg font-bold text-[#142033]"><TS>{EMPRESA.correo}</TS></p>
            <span className="font-bold text-[#B34D07]"><TS>Escribir correo →</TS></span>
          </a>
        )}
        <div className={TARJETA}>
          <p className="text-[13px] font-bold uppercase tracking-wider text-[#4A4943]"><TS>Horario</TS></p>
          <p className="mt-1 font-semibold text-[#142033]"><TS>{EMPRESA.horario}</TS></p>
        </div>
        <div className={TARJETA}>
          <p className="text-xs font-bold uppercase tracking-wider text-[#6B675C]"><TS>Ubicación</TS></p>
          <p className="mt-1 font-semibold text-[#142033]">{EMPRESA.domicilioCompleto || ubicacionEmpresa()}</p>
          <p className="text-sm text-[#6B675C]"><TS>Envíos a toda la República Mexicana</TS></p>
          {EMPRESA.razonSocial && (
            <p className="mt-2 text-[15px] text-[#40403A]">
              <TS>Razón social:</TS> {EMPRESA.razonSocial}
              {EMPRESA.rfc ? <> — RFC {EMPRESA.rfc}</> : null}
            </p>
          )}
          <a href={EMPRESA.googleMaps} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block">
            <TS>Ver reseñas en Google</TS> ({EMPRESA.googleCalificacion} ★) →
          </a>
        </div>
      </div>

      <h2><TS>¿Necesitas una cotización?</TS></h2>
      <p>
        <TS>Para trabajos de corte, grabado o maquinado usa</TS> <LocalizedClientLink href="/cotizar"><TS>Solicitar cotización</TS></LocalizedClientLink><TS>:
        así tu solicitud queda registrada y te respondemos por correo.</TS>
      </p>

      <h2><TS>Síguenos</TS></h2>
      <ul>
        {EMPRESA.redes.map((r) => (
          <li key={r.nombre}>
            <a href={r.url} target="_blank" rel="noopener noreferrer">
              <TS>{r.nombre}</TS>
            </a>
          </li>
        ))}
      </ul>
    </PaginaInfo>
  )
}

// Título y descripción en el idioma de la página (src/i18n/servidor.ts)
export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}
