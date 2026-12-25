import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"

import PaginaInfo from "@/components/hetna/PaginaInfo"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import Image from "next/image"

import { EMPRESA, schemaEmpresa, ubicacionEmpresa } from "@/lib/hetna/empresa"

const metadataEs: Metadata = {
  alternates: { canonical: "https://hetnacnc.com/mx/quienes-somos" },
  title: "Quiénes somos",
  description:
    "HETNA CNC es un marketplace mexicano de CNC: tienda, diseños, servicios de fabricación y una red de talleres en todo México.",
}

const CADENA = [
  ["¿Solo quieres el diseño?", "Te lo vendemos listo para cortar."],
  ["¿No quieres diseñar?", "Te lo diseñamos."],
  ["¿No tienes máquina?", "Te lo maquilamos con talleres de la red."],
]

export default function QuienesSomos() {
  return (
    <PaginaInfo
      etiqueta="HETNA CNC"
      titulo="Quiénes somos"
      resumen="Un marketplace hecho por y para quienes trabajan con CNC en México."
      jsonLd={{
        "@context": "https://schema.org",
        "@type": "AboutPage",
        url: "https://hetnacnc.com/mx/quienes-somos",
        name: "Quiénes somos | HETNA CNC",
        inLanguage: "es-MX",
        mainEntity: schemaEmpresa(),
      }}
    >
      <p className="text-lg font-semibold text-[#142033]">
        <TS>“No quieres hacer nada, yo te vendo el diseño. No quieres diseñar, yo te lo diseño. Quieres maquilarlo y no tienes
        cómo, yo te lo maquilo.”</TS>
      </p>

      <h2><TS>Qué hacemos</TS></h2>
      <p>
        <TS>HETNA CNC nace en</TS> {ubicacionEmpresa()} <TS>para resolver toda la cadena de la fabricación digital en un solo lugar:
        máquinas, herramientas, materiales, diseños listos para cortar y servicios de fabricación con talleres de todo
        México.</TS>
      </p>

      <div className="my-5 grid gap-3 sm:grid-cols-3">
        {CADENA.map(([t, d]) => (
          <div key={t} className="rounded-2xl bg-[#FFFFFF] p-4">
            <p className="font-bold text-[#142033]"><TS>{t}</TS></p>
            <p className="mt-1 text-sm"><TS>{d}</TS></p>
          </div>
        ))}
      </div>

      <h2><TS>Quién está detrás</TS></h2>
      <p>
        <TS>HETNA CNC fue fundada por Roberto Rivera Sánchez en Apizaco, Tlaxcala. Desde 2018 opera un taller propio de router
        CNC, láser CO2 y plasma, y hoy conecta a clientes de todo México con talleres CNC.</TS>
      </p>
      <p><TS>Cuando pagas dentro de hetnacnc.com, el pago queda registrado y protegido.</TS></p>
      <ul>
        <li><TS>Si pagas a HETNA, HETNA lo guarda y lo libera al taller cuando confirmas que te llegó bien.</TS></li>
        <li><TS>Si pagas directo a la cuenta del taller conectada a HETNA, el dinero llega al taller en el momento y aplican las reglas de la cláusula 6 de los Términos.</TS></li>
        <li><TS>Los talleres aliados fabrican, envían y resuelven las devoluciones; HETNA intermedia, revisa la evidencia y, si no se ponen de acuerdo, decide.</TS></li>
        <li><TS>La factura (CFDI) no la emite HETNA: la emite el taller que te vende o fabrica.</TS></li>
      </ul>
      <p>
        <LocalizedClientLink href="/terminos-y-condiciones#c6"><TS>Pagos y protección</TS></LocalizedClientLink> ·{" "}
        <LocalizedClientLink href="/devoluciones"><TS>Política de devoluciones</TS></LocalizedClientLink>
      </p>
      <a
        href={EMPRESA.googleMaps}
        target="_blank"
        rel="noopener noreferrer"
        className="my-3 inline-flex items-center gap-2 rounded-full border border-[#E7E4DC] bg-white px-4 py-2 text-sm font-semibold text-[#142033] no-underline hover:bg-[#F3F2EE]"
      >
        <span className="text-[#E8A317]" aria-hidden="true">★</span>
        {EMPRESA.googleCalificacion} ★ <TS>en Google</TS> ({EMPRESA.googleOpiniones} <TS>opiniones</TS>)
      </a>
      {EMPRESA.fotosTaller.length > 0 && (
        <div className="my-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {EMPRESA.fotosTaller.map((f) => (
            <Image
              key={f.src}
              src={f.src}
              alt={f.alt}
              width={600}
              height={450}
              sizes="(min-width: 640px) 30vw, 50vw"
              className="aspect-[4/3] w-full rounded-2xl object-cover"
            />
          ))}
        </div>
      )}

      <h2><TS>Para talleres</TS></h2>
      <p>
        <TS>Los talleres de la red ofrecen sus servicios en el</TS> <LocalizedClientLink href="/talleres"><TS>directorio de talleres</TS></LocalizedClientLink><TS>,
        reciben solicitudes de cotización y venden con Envíos HETNA, sin contratar paqueterías por su cuenta. Además tienen
        herramientas para cotizar desde el celular.</TS>
      </p>

      <h2><TS>Comunidad</TS></h2>
      <p>
        <TS>Somos parte de la comunidad CNC de México: administramos el grupo de Facebook “Router CNC México” y compartimos
        contenido en</TS> <LocalizedClientLink href="/servicios/aprendizaje-cnc"><TS>Aprendizaje CNC</TS></LocalizedClientLink>.
      </p>

      <h2><TS>Nuestro compromiso</TS></h2>
      <ul>
        <li><TS>Precios claros en pesos y envío calculado antes de pagar.</TS></li>
        <li><TS>Información clara de cada taller: servicios, máquinas, materiales y tiempos de entrega.</TS></li>
        <li><TS>Las compras de la tienda se pagan dentro de HETNA y quedan respaldadas. En trabajos a la medida, cliente y taller pueden acordar pagar fuera; la protección sólo aplica a lo que se paga dentro.</TS></li>
        <li><TS>Atención en español:</TS> <TS>{EMPRESA.horario}</TS>.</li>
      </ul>
    </PaginaInfo>
  )
}

// Título y descripción en el idioma de la página (src/i18n/servidor.ts)
export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}
