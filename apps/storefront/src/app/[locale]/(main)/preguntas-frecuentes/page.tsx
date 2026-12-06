import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import { DIAS_SOLICITUD_ABIERTA, MAX_ARCHIVOS, MAX_MB_ARCHIVO } from "@/lib/hetna/promesas"
import type { Metadata } from "next"

import PaginaInfo from "@/components/hetna/PaginaInfo"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { EMPRESA } from "@/lib/hetna/empresa"

const metadataEs: Metadata = {
  alternates: { canonical: "https://hetnacnc.com/mx/preguntas-frecuentes" },
  title: "Preguntas frecuentes",
  description:
    "Respuestas sobre compras, envíos, pagos, cotizaciones de maquila CNC y cómo vender tu taller en HETNA CNC.",
}

const PREGUNTAS: { p: string; r: string }[] = [
  {
    p: "¿Qué es HETNA CNC?",
    r: "Un marketplace mexicano especializado en CNC: servicios de fabricación (corte láser, router, plasma, maquinado e impresión 3D) con talleres de todo México y diseños digitales listos para cortar. Las máquinas, herramientas y materiales se cotizan con proveedores mientras se suma inventario publicado.",
  },
  {
    p: "¿Cómo compro un producto?",
    r: "Agrégalo al carrito, escribe tu dirección de entrega y elige Envíos HETNA. Verás el costo del envío antes de pagar.",
  },
  {
    p: "¿Cuánto cuesta el envío y cuánto tarda?",
    r: "Envíos HETNA calcula el costo con tu código postal en el checkout, junto con los días estimados de entrega. El costo depende del peso, medidas y destino.",
  },
  {
    p: "¿Qué formas de pago aceptan?",
    r: "Pagos con Mercado Pago. Para compras grandes o trabajos cotizados también puedes pagar por transferencia SPEI; escríbenos para darte los datos.",
  },
  {
    p: "¿Cómo pido una cotización de maquila o corte?",
    r: `En Cotizar describes tu trabajo (material, cantidad, medidas y fecha) y subes hasta ${MAX_ARCHIVOS} archivos de hasta ${MAX_MB_ARCHIVO} MB (DXF, SVG, STL, STEP y más). HETNA revisa tu solicitud y la publica a los talleres de la red, que te mandan propuestas durante ${DIAS_SOLICITUD_ABIERTA} días; las comparas y eliges. Para corte láser, router, plasma e impresión 3D tienes además un precio estimado al instante.`,
  },
  {
    p: "¿Mis datos los ve el taller?",
    r: "No. Tus datos de contacto solo los ve HETNA. El taller recibe la descripción del trabajo y la cotización pasa por la plataforma, así tu compra queda protegida.",
  },
  {
    p: "¿Puedo devolver un producto?",
    r: `Sí, en productos físicos sin uso dentro de ${EMPRESA.diasDevolucion} días naturales después de recibirlos. Los trabajos fabricados a la medida y los diseños digitales descargados no tienen devolución, salvo defecto. Consulta la política completa de devoluciones.`,
  },
  {
    p: "¿Cómo rastreo mi pedido?",
    r: "Sin cuenta: en Rastrear mi pedido, con tu número de pedido y el correo con el que compraste. Con cuenta: en Mis pedidos.",
  },
  {
    p: "Tengo un taller, ¿cómo vendo en HETNA?",
    r: "Regístrate como vendedor, completa tu Perfil público (servicios, máquinas, materiales y tiempos de entrega) y publica tus productos. Tu taller aparece en el directorio de talleres por estado.",
  },
  {
    p: "¿Cuál es el horario de atención?",
    r: `${EMPRESA.horario}. Por WhatsApp te respondemos en ese horario.`,
  },
]

export default function PreguntasFrecuentes() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: PREGUNTAS.map((x) => ({
      "@type": "Question",
      name: x.p,
      acceptedAnswer: { "@type": "Answer", text: x.r },
    })),
  }

  return (
    <PaginaInfo
      etiqueta="Ayuda"
      titulo="Preguntas frecuentes"
      resumen="Lo que más nos preguntan sobre compras, envíos, pagos y cotizaciones."
      jsonLd={jsonLd}
    >
      <div className="divide-y divide-[#E7E4DC]">
        {PREGUNTAS.map((x) => (
          <details key={x.p} className="group py-4 first:pt-0">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-bold text-[#142033]">
              <TS>{x.p}</TS>
              <span className="text-[#C2560A] transition group-open:rotate-45">+</span>
            </summary>
            <p className="mt-2 text-[#40403A]"><TS>{x.r}</TS></p>
          </details>
        ))}
      </div>
      <p className="mt-6">
        <TS>Más información en</TS> <LocalizedClientLink href="/rastrear"><TS>Rastrear mi pedido</TS></LocalizedClientLink>,<TS>{" "}</TS>
        <LocalizedClientLink href="/devoluciones"><TS>Devoluciones</TS></LocalizedClientLink>,<TS>{" "}</TS>
        <LocalizedClientLink href="/formas-de-pago"><TS>Formas de pago</TS></LocalizedClientLink> y<TS>{" "}</TS>
        <LocalizedClientLink href="/servicios/envios-hetna"><TS>Envíos HETNA</TS></LocalizedClientLink>.
      </p>
    </PaginaInfo>
  )
}

// Título y descripción en el idioma de la página (src/i18n/servidor.ts)
export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}
