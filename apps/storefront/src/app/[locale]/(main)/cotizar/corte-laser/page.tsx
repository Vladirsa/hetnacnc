import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"
import { JsonLd } from "@/components/hetna/JsonLd"
import { migas, servicioSchema } from "@/lib/hetna/schema"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { CotizarMaquina } from "@/components/hetna/cotizar/HeroCotizador"
import { FranjaAyuda } from "@/components/hetna/ServicioPagina"
import { ServicioNacional } from "@/components/hetna/seo/ServicioNacional"

// SEO 5 dic 2026: «servicio de corte láser» y sus variantes salían en 63-67 con 0
// clics: la página sólo tenía la calculadora. Título y encabezado con esas
// palabras, y texto, estados y preguntas frecuentes debajo (ServicioNacional).
const PREGUNTAS = [
  {
    p: "¿Cuánto cuesta el servicio de corte láser?",
    r: "Depende de los metros de corte (el tiempo de máquina), el material y su grosor, la cantidad y si hay que preparar el archivo; muchos talleres tienen un cargo mínimo por trabajo. Arriba contestas unas preguntas sencillas o subes tu archivo y los talleres de HETNA te mandan su precio para que compares.",
  },
  {
    p: "¿Qué materiales se pueden cortar con láser?",
    r: "Con láser CO2: MDF, madera, triplay, acrílico, cartón, piel y tela. La lámina de acero, inoxidable o aluminio se corta con láser de fibra. El PVC no se corta con láser porque suelta gases tóxicos y daña la máquina.",
  },
  {
    p: "¿Qué archivo necesito para pedir corte láser?",
    r: "Un archivo vectorial: DXF, SVG, AI o PDF. Si no lo tienes, manda una imagen o un dibujo con medidas y el taller te hace el archivo, o arma tu diseño en los generadores gratis de HETNA (letreros, letras, cajas).",
  },
  {
    p: "¿Puedo pedir corte láser de una sola pieza?",
    r: "Sí. En HETNA puedes publicar tu trabajo desde una pieza; los talleres que aceptan pedidos chicos te mandan su propuesta y tú eliges.",
  },
  {
    p: "¿Cómo encuentro un servicio de corte láser cerca de mí?",
    r: "Abajo están los estados con talleres de corte láser en HETNA. También puedes publicar tu trabajo con tu ciudad: te contestan talleres cercanos y pagas protegido en la plataforma.",
  },
]

async function generateMetadataEs(): Promise<Metadata> {
  return {
    alternates: { canonical: "https://hetnacnc.com/mx/cotizar/corte-laser" },
    title: "Servicio de corte láser en México: cotiza con talleres",
    description:
      "Servicio de corte y grabado láser en MDF, madera, acrílico, piel y tela con talleres de todo México. Contesta unas preguntas sencillas o sube tu archivo y recibe propuestas desde 1 pieza.",
  }
}


export default async function CotizarCorteLaser() {
  return (
    <main className="w-full bg-[#FFFFFF]">
      <JsonLd
        datos={[
          servicioSchema({ nombre: "Corte láser", descripcion: "Cotiza el corte y grabado láser en MDF, acrílico y otros materiales con talleres de México.", ruta: "/mx/cotizar/corte-laser", tipo: "Corte láser" }),
          migas([{ nombre: "Inicio", ruta: "https://hetnacnc.com/mx" }, { nombre: "Cotizar corte láser CO2" }]),
        ]}
      />
      <div className="px-4 lg:px-16 pt-5 text-[13px] text-[#6B6A63] flex flex-wrap gap-1.5">
        <LocalizedClientLink href="/" className="hover:text-[#B34D07]"><TS>Inicio</TS></LocalizedClientLink>
        <span>/</span>
        <span className="text-[#1B1B18] font-medium"><TS>Cotizar corte láser CO2</TS></span>
      </div>

      <section className="px-4 lg:px-16 pt-5 pb-8">
        <CotizarMaquina
          etiqueta="Láser CO2"
          titulo="Servicio de corte láser CO2: ¿cuánto cuesta tu pieza?"
          texto="Dinos qué quieres hacer con preguntas sencillas, o sube tu archivo. Los talleres de corte láser te mandan su propuesta con precio."
          consejos={[
            { texto: "El láser CO2 corta y graba MDF, madera, triplay, acrílico, cartón, piel y tela." },
            { texto: "¿Lámina de acero, inoxidable o aluminio? Eso va con láser de fibra.", liga: { texto: "Cotizar láser de fibra →", href: "/cotizar/laser-fibra" } },
            { texto: "Si tienes un archivo vectorial (DXF, SVG, AI o PDF), súbelo. Si no lo tienes, describe la pieza y el taller te ayuda." },
            { texto: "El PVC no se corta con láser: suelta gases tóxicos y daña la máquina." },
          ]}
          servicio="Corte láser"
        />
      </section>

      <div className="px-4 lg:px-16">
        <ServicioNacional
          clave="laser"
          titulo="Servicio de corte láser en México"
          intro="En HETNA publicas tu trabajo de corte o grabado láser una vez y varios talleres de la red te mandan precio y tiempo de entrega. Comparas, eliges y das seguimiento a tu pedido dentro de HETNA."
          preguntas={PREGUNTAS}
        />
      </div>

      <div className="px-4 lg:px-16 pb-12 pt-10">
        <FranjaAyuda />
      </div>
    </main>
  )
}

// Título y descripción en el idioma de la página (src/i18n/servidor.ts)
export async function generateMetadata(...args: Parameters<typeof generateMetadataEs>) {
  return metaEnIdioma(await generateMetadataEs(...args))
}
