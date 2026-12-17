import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"
import { JsonLd } from "@/components/hetna/JsonLd"
import { migas, servicioSchema } from "@/lib/hetna/schema"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { CotizarMaquina } from "@/components/hetna/cotizar/HeroCotizador"
import { FranjaAyuda } from "@/components/hetna/ServicioPagina"

const CONSEJOS = [
  { texto: "El láser de fibra corta lámina de acero al carbón, inoxidable y aluminio con orilla fina." },
  { texto: "Para placa gruesa (más de 1/8\") suele convenir el plasma.", liga: { texto: "Cotizar corte plasma →", href: "/cotizar/corte-plasma" } },
  { texto: "¿MDF, madera o acrílico? Eso va con láser CO2.", liga: { texto: "Cotizar láser CO2 →", href: "/cotizar/corte-laser" } },
  { texto: "Sube tu DXF o SVG: medimos el corte y las perforaciones para el taller. Si la lámina lleva dobleces, súbela en STEP." },
]

async function generateMetadataEs(): Promise<Metadata> {
  return {
    alternates: { canonical: "https://hetnacnc.com/mx/cotizar/laser-fibra" },
    title: "Precio de corte con láser de fibra | Cotiza en línea",
    description:
      "Cotiza tu corte con láser de fibra en lámina de acero al carbón, inoxidable o aluminio. Contesta unas preguntas sencillas o sube tu DXF y recibe propuestas de talleres de México.",
  }
}


export default async function CotizarLaserFibra() {
  return (
    <main className="w-full bg-[#FFFFFF]">
      <JsonLd
        datos={[
          servicioSchema({ nombre: "Corte con láser de fibra", descripcion: "Cotiza el corte con láser de fibra en lámina de acero, inoxidable y aluminio con talleres de México.", ruta: "/mx/cotizar/laser-fibra", tipo: "Corte láser" }),
          migas([{ nombre: "Inicio", ruta: "https://hetnacnc.com/mx" }, { nombre: "Cotizar láser de fibra" }]),
        ]}
      />
      <div className="px-4 lg:px-16 pt-5 text-[13px] text-[#6B6A63] flex flex-wrap gap-1.5">
        <LocalizedClientLink href="/" className="hover:text-[#B34D07]"><TS>Inicio</TS></LocalizedClientLink>
        <span>/</span>
        <span className="text-[#1B1B18] font-medium"><TS>Cotizar láser de fibra</TS></span>
      </div>

      <section className="px-4 lg:px-16 pt-5 pb-8">
        <CotizarMaquina
          etiqueta="Láser de fibra"
          titulo="¿Cuánto cuesta cortar tu lámina con láser de fibra?"
          texto="Dinos qué quieres hacer con preguntas sencillas, o sube tu archivo DXF. Los talleres con láser de fibra te mandan su propuesta con precio."
          consejos={CONSEJOS}
          servicio="Corte láser"
        />
      </section>

      <div className="px-4 lg:px-16 pb-12">
        <FranjaAyuda />
      </div>
    </main>
  )
}

// Título y descripción en el idioma de la página (src/i18n/servidor.ts)
export async function generateMetadata(...args: Parameters<typeof generateMetadataEs>) {
  return metaEnIdioma(await generateMetadataEs(...args))
}
