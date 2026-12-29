import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"
import { noExiste } from "@/lib/helpers/no-existe"

import AccesosSolicitud from "@/components/hetna/taller/AccesosSolicitud"
import AcuerdoSafeDeal from "@/components/hetna/taller/AcuerdoSafeDeal"
import ArchivosProtegidos from "@/components/hetna/taller/ArchivosProtegidos"
import CompartirTrabajo from "@/components/hetna/taller/CompartirTrabajo"
import ComparadorPropuestas from "@/components/hetna/taller/ComparadorPropuestas"
import PreguntasSolicitud from "@/components/hetna/taller/PreguntasSolicitud"
import ResenaTaller from "@/components/hetna/taller/ResenaTaller"
import SeguimientoSolicitud from "@/components/hetna/taller/SeguimientoSolicitud"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { verSolicitud } from "@/lib/cotizar/solicitud-taller"
import { fichaCliente } from "@/lib/trabajos/descripcion"

export const dynamic = "force-dynamic"

const metadataEs: Metadata = {
  title: "Mis propuestas",
  robots: { index: false, follow: false },
}

const ETIQUETAS: [string, string][] = [
  ["necesidad", "Necesitas"],
  ["servicio", "Servicio"],
  ["material", "Material"],
  ["cantidad", "Cantidad"],
  ["medidas", "Medidas"],
  ["personalizacion", "Grabado o personalización"],
  ["acabado", "Acabado"],
  ["tolerancia", "Tolerancia"],
  ["fecha", "Fecha requerida"],
  ["frecuencia", "Frecuencia"],
  ["presupuesto", "Presupuesto"],
]

export default async function PropuestasPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>
  searchParams: Promise<{ pago?: string; elegir?: string }>
}) {
  const { token } = await params
  const { pago, elegir } = await searchParams
  const s = await verSolicitud(token)
  if (!s) noExiste()

  const t = s.trabajo || {}
  const entrega = [t.ciudad, t.estado_mx].filter(Boolean).join(", ")
  const { idea, ficha } = fichaCliente(t.descripcion, [
    ...ETIQUETAS.map(([k, etiqueta]) => ({ etiqueta, valor: String(t[k] || "") })),
    { etiqueta: "Entrega en", valor: entrega },
  ])
  const cierra = s.cierra_en ? new Date(s.cierra_en).toLocaleDateString("es-MX", { day: "numeric", month: "long" }) : ""

  return (
    <main className="mx-auto w-full max-w-[1000px] px-4 pb-16 pt-8 lg:px-6">
      <p className="text-sm font-semibold uppercase tracking-wider text-[#C2560A]"><TS>Folio</TS> <TS>{s.folio}</TS></p>
      <h1 className="mt-1 text-3xl font-extrabold text-[#142033]"><TS>Tu solicitud de fabricación</TS></h1>
      <p className="mt-2 text-[#6B675C]">
        <TS>{s.estado === "revision"
          ? "Estamos revisando tu solicitud. En cuanto la aprobemos la enviamos a los talleres y te avisamos por correo."
          : s.estado === "cerrada"
            ? s.etapa_explica || "Esta solicitud está cerrada."
            : s.estado === "abierta"
          ? `Compara precio, tiempo y condiciones. ${s.modo === "abierta" && cierra ? `Los talleres pueden enviar propuestas hasta el ${cierra}.` : ""}`
          : s.pago_estado === "pagado"
            ? s.etapa_explica || "Pago recibido. El taller está fabricando tu pedido."
            : "Ya elegiste una propuesta. Completa tu pago para que el taller empiece."}</TS>
      </p>

      {pago === "ok" && (
        <p className="mt-4 rounded-xl bg-[#E6F4EA] p-3 text-sm font-semibold text-[#1E7B3A]">
          <TS>¡Gracias! Recibimos tu pago. En unos minutos se refleja aquí.</TS>
        </p>
      )}
      {pago === "stripe" && (
        <p className="mt-4 rounded-xl bg-[#E6F4EA] p-3 text-sm font-semibold text-[#1E7B3A]">
          <TS>¡Gracias! Si pagaste con tarjeta, se refleja aquí en unos minutos. Si elegiste OXXO o transferencia SPEI, paga con la ficha que te dio Stripe: te avisamos por correo cuando llegue.</TS>
        </p>
      )}
      {pago === "pendiente" && (
        <p className="mt-4 rounded-xl bg-[#FFF1E6] p-3 text-sm font-semibold text-[#C2560A]">
          <TS>Tu pago está en proceso. Te avisamos por correo en cuanto se confirme.</TS>
        </p>
      )}
      {pago === "error" && (
        <p className="mt-4 rounded-xl bg-[#FDECEA] p-3 text-sm font-semibold text-[#B3261E]">
          <TS>El pago no se completó. Puedes intentarlo de nuevo abajo.</TS>
        </p>
      )}

      <ResenaTaller token={token} s={s} />

      <CompartirTrabajo token={token} s={s} />

      <SeguimientoSolicitud token={token} s={s} />

      {s.propuesta_elegida && (
        <LocalizedClientLink
          href={`/expediente/${token}`}
          className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-[#E7E4DC] bg-white p-4 hover:border-[#C2560A]"
        >
          <span>
            <span className="block font-bold text-[#142033]"><TS>Expediente del proyecto</TS></span>
            <span className="block text-sm text-[#6B675C]"><TS>Archivos, propuesta, pagos, avances y entrega en un solo historial. Se puede imprimir o guardar en PDF.</TS></span>
          </span>
          <span className="shrink-0 text-sm font-semibold text-[#C2560A]"><TS>Ver →</TS></span>
        </LocalizedClientLink>
      )}

      {s.propuesta_elegida && <AcuerdoSafeDeal token={token} />}

      <section className="mt-6 rounded-2xl border border-[#E7E4DC] bg-white p-5 sm:p-6" data-testid="tu-solicitud">
        <h2 className="text-lg font-extrabold text-[#142033]"><TS>Tu solicitud</TS></h2>
        {idea && (
          <blockquote className="mt-3 whitespace-pre-line border-l-4 border-[#C2560A] pl-4 leading-relaxed text-[#142033]"><TS>{idea}</TS></blockquote>
        )}
        {/* Se estiran para llenar el renglón: sin huecos al final */}
        <dl className="mt-4 flex flex-wrap gap-2.5">
          {ficha.map((f) => (
            <div key={f.etiqueta} className="min-w-0 flex-1 basis-[140px] rounded-xl border border-[#EFEDE6] bg-[#FBFAF6] px-3.5 py-3 sm:basis-[180px]">
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#6B675C]"><TS>{f.etiqueta}</TS></dt>
              <dd className="mt-0.5 font-bold leading-snug text-[#142033]">
                <TS>{f.valor}</TS>
                {f.nota && <span className="mt-0.5 block text-xs font-normal text-[#6B675C]"><TS>{f.nota}</TS></span>}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <ArchivosProtegidos token={token} s={s} />

      <AccesosSolicitud token={token} s={s} />

      <PreguntasSolicitud token={token} preguntas={s.preguntas || []} abierta={s.estado === "abierta"} />

      {s.estado !== "revision" && <ComparadorPropuestas token={token} solicitud={s} elegir={typeof elegir === "string" ? elegir : undefined} />}

      <p className="mt-8 text-center text-sm text-[#6B675C]">
        <TS>¿Dudas? Escríbenos desde</TS> <LocalizedClientLink href="/contacto" className="text-[#C2560A] underline"><TS>Contacto</TS></LocalizedClientLink> <TS>con tu folio</TS> <TS>{s.folio}</TS>.
      </p>
    </main>
  )
}

// Título y descripción en el idioma de la página (src/i18n/servidor.ts)
export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}
