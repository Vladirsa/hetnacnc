import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"
import { JsonLd } from "@/components/hetna/JsonLd"
import { migas, servicioSchema } from "@/lib/hetna/schema"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { CotizarMaquina } from "@/components/hetna/cotizar/HeroCotizador"
import { FranjaAyuda } from "@/components/hetna/ServicioPagina"

async function generateMetadataEs(): Promise<Metadata> {
  return {
    alternates: { canonical: "https://hetnacnc.com/mx/cotizar/corte-plasma" },
    title: "Costo de corte plasma CNC | Cotiza en línea",
    description:
      "Cotiza tu corte plasma en acero, inoxidable o aluminio. Contesta unas preguntas sencillas o sube tu DXF y recibe propuestas de talleres de México.",
  }
}


export default async function CotizarCortePlasma() {
  return (
    <main className="w-full bg-[#FFFFFF]">
      <JsonLd
        datos={[
          servicioSchema({ nombre: "Corte plasma", descripcion: "Cotiza el corte plasma en lámina y placa de acero, inoxidable y aluminio con talleres de México.", ruta: "/mx/cotizar/corte-plasma", tipo: "Corte plasma" }),
          migas([{ nombre: "Inicio", ruta: "https://hetnacnc.com/mx" }, { nombre: "Cotizar corte plasma" }]),
        ]}
      />
      <div className="px-4 lg:px-16 pt-5 text-[13px] text-[#6B6A63] flex flex-wrap gap-1.5">
        <LocalizedClientLink href="/" className="hover:text-[#B34D07]"><TS>Inicio</TS></LocalizedClientLink>
        <span>/</span>
        <span className="text-[#1B1B18] font-medium"><TS>Cotizar corte plasma</TS></span>
      </div>

      <section className="px-4 lg:px-16 pt-5 pb-8">
        <CotizarMaquina
          etiqueta="Corte plasma"
          titulo="¿Cuánto cuesta cortar tu pieza en plasma?"
          texto="Dinos qué quieres hacer con preguntas sencillas, o sube tu archivo DXF. Los talleres de corte plasma te mandan su propuesta con precio."
          consejos={[
            { texto: "El plasma corta lámina y placa de acero al carbón, inoxidable y aluminio." },
            { texto: "Para lámina delgada con orilla más fina, compara con láser de fibra.", liga: { texto: "Cotizar láser de fibra →", href: "/cotizar/laser-fibra" } },
            { texto: "Sube tu DXF o SVG: medimos el corte y las perforaciones para el taller. Si la lámina lleva dobleces, súbela en STEP." },
            { texto: "Muchos talleres tienen un cargo mínimo por trabajo: pedir varias piezas juntas baja el precio de cada una." },
          ]}
          servicio="Corte plasma"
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
