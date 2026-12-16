import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"
import { JsonLd } from "@/components/hetna/JsonLd"
import { migas, servicioSchema } from "@/lib/hetna/schema"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { CalculadoraLead } from "@/components/hetna/cotizar/CalculadoraLead"
import { HeroCotizador } from "@/components/hetna/cotizar/HeroCotizador"
import { FranjaAyuda } from "@/components/hetna/ServicioPagina"

const CONSEJOS = [
  { texto: "El láser de fibra corta lámina de acero al carbón, inoxidable y aluminio con orilla fina." },
  { texto: "Para placa gruesa (más de 1/8\") suele convenir el plasma.", liga: { texto: "Cotizar corte plasma →", href: "/cotizar/corte-plasma" } },
  { texto: "¿MDF, madera o acrílico? Eso va con láser CO2.", liga: { texto: "Cotizar láser CO2 →", href: "/cotizar/corte-laser" } },
  { texto: "Sube tu DXF o SVG; si la lámina lleva dobleces, súbela en STEP y el precio toma en cuenta los dobleces." },
]

async function generateMetadataEs(): Promise<Metadata> {
  return {
    alternates: { canonical: "https://hetnacnc.com/mx/cotizar/laser-fibra" },
    title: "Precio de corte con láser de fibra | Cotiza en línea",
    description:
      "Calcula al instante el precio de tu corte con láser de fibra en lámina de acero al carbón, inoxidable o aluminio. Pon medidas, grosor y cantidad, y recibe propuestas de talleres de México.",
  }
}


export default async function CotizarLaserFibra() {
  return (
    <main className="w-full bg-[#FFFFFF]">
      <JsonLd
        datos={[
          servicioSchema({ nombre: "Corte con láser de fibra", descripcion: "Precio al instante de corte con láser de fibra en lámina de acero, inoxidable y aluminio con talleres de México.", ruta: "/mx/cotizar/laser-fibra", tipo: "Corte láser" }),
          migas([{ nombre: "Inicio", ruta: "https://hetnacnc.com/mx" }, { nombre: "Cotizar láser de fibra" }]),
        ]}
      />
      <div className="px-4 lg:px-16 pt-5 text-[13px] text-[#6B6A63] flex flex-wrap gap-1.5">
        <LocalizedClientLink href="/" className="hover:text-[#B34D07]"><TS>Inicio</TS></LocalizedClientLink>
        <span>/</span>
        <span className="text-[#1B1B18] font-medium"><TS>Cotizar láser de fibra</TS></span>
      </div>

      <section className="px-4 lg:px-16 pt-5 pb-8 grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <HeroCotizador
          platicaLarga
          etiqueta="Láser de fibra"
          titulo="¿Cuánto cuesta cortar tu lámina con láser de fibra?"
          texto="Pon material, grosor, medidas y cantidad, o sube tu archivo. Te damos un estimado al instante, sin crear cuenta."
          consejos={CONSEJOS}
        />
        <CalculadoraLead
          servicio="laser_fibra"
          tituloServicio="láser de fibra"
          materiales={["Acero al carbón", "Acero inoxidable", "Aluminio"]}
          opcion={{
            campo: "calibre",
            etiqueta: "Grosor",
            valores: ["Lámina delgada (cal. 20 a 12)", 'Lámina gruesa (1/8", 3 mm)'],
          }}
          servicioSolicitud="Corte láser"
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
