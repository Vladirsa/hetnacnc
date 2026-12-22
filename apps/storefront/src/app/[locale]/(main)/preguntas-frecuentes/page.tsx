import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import { DIAS_SOLICITUD_ABIERTA, MAX_ARCHIVOS, MAX_MB_ARCHIVO } from "@/lib/hetna/promesas"
import type { Metadata } from "next"

import PaginaInfo from "@/components/hetna/PaginaInfo"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { EMPRESA } from "@/lib/hetna/empresa"
import { comisiones, textoComision } from "@/components/hetna/taller/ComparativaComisiones"
import { LICENCIA_PERSONAL, RESPUESTA_ENVIO_EUA, RESPUESTA_FACTURA } from "@/lib/hetna/respuestas-confianza"
import { precioCreditosTexto } from "@/lib/hetna/precio-credito"

const metadataEs: Metadata = {
  alternates: { canonical: "https://hetnacnc.com/mx/preguntas-frecuentes" },
  title: "Preguntas frecuentes",
  description:
    "Respuestas sobre compras, envíos, pagos, cotizaciones de maquila CNC y cómo vender tu taller en HETNA CNC.",
}

type Pregunta = { p: string; r: string; id?: string; enlace?: { texto: string; href: string } }

const PREGUNTAS: Pregunta[] = [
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
    r: `El envío estándar se calcula con tu código postal y con el peso y las medidas del paquete: pagas lo que cotiza la paquetería y lo ves antes de pagar. Cada taller manda su propio paquete. Entrega en ${EMPRESA.entregaTotal} días hábiles en total.`,
    enlace: { texto: "Ver envíos HETNA", href: "/servicios/envios-hetna" },
  },
  {
    p: "¿Qué formas de pago aceptan?",
    r: "Las compras de la tienda se pagan con tarjeta, efectivo en OXXO, transferencia SPEI o saldo de Mercado Pago. Con OXXO y SPEI tu pedido se crea en cuanto se confirma el pago. Los créditos también se pueden pagar con PayPal. Para compras grandes o trabajos cotizados, escríbenos y te damos los datos de la cuenta.",
  },
  {
    p: "¿Cómo pido una cotización de maquila o corte?",
    r: `En Cotizar describes tu trabajo (material, cantidad, medidas y fecha) y subes hasta ${MAX_ARCHIVOS} archivos de hasta ${MAX_MB_ARCHIVO} MB (DXF, SVG, STL, STEP y más). HETNA revisa tu solicitud y la publica a los talleres de la red, que te mandan propuestas durante ${DIAS_SOLICITUD_ABIERTA} días; las comparas y eliges. Si no sabes de máquinas, contesta unas preguntas sencillas y nosotros armamos los datos para que los talleres te coticen.`,
  },
  {
    p: "¿Mis datos los ve el taller?",
    r: "No. Tus datos de contacto solo los ve HETNA. El taller recibe la descripción del trabajo y la cotización pasa por la plataforma, así tu compra queda protegida.",
  },
  {
    p: "¿Puedo devolver un producto?",
    r: `Sí, en productos físicos sin uso dentro de ${EMPRESA.diasDevolucion} días naturales después de recibirlos. Los trabajos fabricados a la medida y los diseños digitales descargados no tienen devolución, salvo defecto. Consulta la política completa de devoluciones.`,
    enlace: { texto: "Ver la política de devoluciones", href: "/devoluciones" },
  },
  {
    p: "¿Cómo rastreo mi pedido?",
    r: "Sin cuenta: en Rastrear mi pedido, con tu número de pedido y el correo con el que compraste. Con cuenta: en Mis pedidos.",
    enlace: { texto: "Rastrear mi pedido", href: "/rastrear" },
  },
  {
    id: "factura",
    p: "¿Me dan factura (CFDI)?",
    r: RESPUESTA_FACTURA,
  },
  {
    id: "envio-estados-unidos",
    p: "¿Envían a Estados Unidos?",
    r: RESPUESTA_ENVIO_EUA,
  },
  {
    id: "cuenta",
    p: "¿Necesito cuenta para comprar?",
    r: "Productos físicos: no, puedes comprar como invitado con tu correo, nombre y dirección de envío. Diseños y archivos digitales: necesitas una cuenta gratis para que tu descarga quede en Mi cuenta. Con cuenta también ves todos tus pedidos en Mis pedidos. Rastrear un pedido se puede sin cuenta, con tu número de pedido y tu correo.",
  },
  {
    id: "licencia",
    p: "¿Qué puedo hacer con un diseño que compro?",
    r: `${LICENCIA_PERSONAL}.`,
    enlace: { texto: "Ver licencias de diseños", href: "/licencias-disenos" },
  },
  {
    id: "creditos",
    p: "¿Cuánto cuesta un crédito de diseño?",
    r: `1 crédito = ${precioCreditosTexto(1)}. Los créditos pagan las herramientas de diseño (bajar archivos de muebles y cocinas, molduras, escaneo 3D). Diseñar y ver la vista previa es gratis; no caducan.`,
    enlace: { texto: "Ver paquetes de créditos", href: "/user/creditos" },
  },
  {
    id: "talleres",
    p: "Tengo un taller, ¿cómo vendo en HETNA?",
    r: "Registra tu taller gratis, verifica tu WhatsApp y tu correo, sube la información básica de tu taller y publica tus productos. Tu taller aparece en el directorio de talleres por estado. Publicar es gratis: sólo se cobra comisión cuando vendes.",
    enlace: { texto: "Registrar mi taller", href: "/talleres/unete" },
  },
  {
    p: "¿Cuál es el horario de atención?",
    r: `${EMPRESA.horario}. Por WhatsApp te respondemos en ese horario.`,
  },
]

export default async function PreguntasFrecuentes() {
  // La comisión real de la tienda, de la misma lista que los Términos para vendedores
  const c = await comisiones()
  const preguntas = PREGUNTAS.map((x) =>
    x.id === "talleres" && c ? { ...x, r: `${x.r} Comisión: ${textoComision(c)}.` } : x
  )
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: preguntas.map((x) => ({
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
        {preguntas.map((x) => (
          <details key={x.p} id={x.id} className="group scroll-mt-28 py-4 first:pt-0">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-bold text-[#142033]">
              <TS>{x.p}</TS>
              <span className="text-[#C2560A] transition group-open:rotate-45">+</span>
            </summary>
            <p className="mt-2 text-[#40403A]"><TS>{x.r}</TS></p>
            {x.enlace && (
              <LocalizedClientLink href={x.enlace.href} className="mt-1 inline-block font-semibold text-[#B34D07] underline">
                <TS>{x.enlace.texto}</TS> →
              </LocalizedClientLink>
            )}
          </details>
        ))}
      </div>
      {/* Un enlace a /preguntas-frecuentes#factura abre esa respuesta */}
      <script
        dangerouslySetInnerHTML={{
          __html:
            "(function(){var h=decodeURIComponent(location.hash.slice(1));if(!h)return;var d=document.getElementById(h);if(d&&d.tagName==='DETAILS')d.open=true})()",
        }}
      />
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
