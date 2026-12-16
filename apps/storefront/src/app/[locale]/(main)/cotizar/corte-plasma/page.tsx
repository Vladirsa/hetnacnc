import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"
import { JsonLd } from "@/components/hetna/JsonLd"
import { migas, servicioSchema } from "@/lib/hetna/schema"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { CalculadoraLead } from "@/components/hetna/cotizar/CalculadoraLead"
import { HeroCotizador } from "@/components/hetna/cotizar/HeroCotizador"
import { FranjaAyuda } from "@/components/hetna/ServicioPagina"

async function generateMetadataEs(): Promise<Metadata> {
  return {
    alternates: { canonical: "https://hetnacnc.com/mx/cotizar/corte-plasma" },
    title: "Costo de corte plasma CNC | Cotiza en línea",
    description:
      "Calcula al instante el precio de tu corte plasma en acero, inoxidable o aluminio. Pon medidas, calibre y cantidad, y recibe el estimado por correo.",
  }
}


export default async function CotizarCortePlasma() {
  return (
    <main className="w-full bg-[#FFFFFF]">
      <JsonLd
        datos={[
          servicioSchema({ nombre: "Corte plasma", descripcion: "Precio al instante de corte plasma en lámina y placa de acero, inoxidable y aluminio con talleres de México.", ruta: "/mx/cotizar/corte-plasma", tipo: "Corte plasma" }),
          migas([{ nombre: "Inicio", ruta: "https://hetnacnc.com/mx" }, { nombre: "Cotizar corte plasma" }]),
        ]}
      />
      <div className="px-4 lg:px-16 pt-5 text-[13px] text-[#6B6A63] flex flex-wrap gap-1.5">
        <LocalizedClientLink href="/" className="hover:text-[#B34D07]"><TS>Inicio</TS></LocalizedClientLink>
        <span>/</span>
        <span className="text-[#1B1B18] font-medium"><TS>Cotizar corte plasma</TS></span>
      </div>

      <section className="px-4 lg:px-16 pt-5 pb-8 grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <HeroCotizador
          platicaLarga
          etiqueta="Corte plasma"
          titulo="¿Cuánto cuesta cortar tu pieza en plasma?"
          texto="Pon material, calibre, medidas y cantidad. Te damos un estimado al instante, sin subir archivo ni crear cuenta."
          consejos={[
            { texto: "El plasma corta lámina y placa de acero al carbón, inoxidable y aluminio." },
            { texto: "Para lámina delgada con orilla más fina, compara con láser de fibra.", liga: { texto: "Cotizar láser de fibra →", href: "/cotizar/laser-fibra" } },
            { texto: "Sube tu DXF o SVG; si la lámina lleva dobleces, súbela en STEP y el precio toma en cuenta los dobleces." },
            { texto: "Muchos talleres tienen un cargo mínimo por trabajo: pedir varias piezas juntas baja el precio de cada una." },
          ]}
        />
        <CalculadoraLead
          servicio="plasma"
          tituloServicio="corte plasma"
          materiales={["Acero al carbón", "Acero inoxidable", "Aluminio"]}
          opcion={{
            campo: "calibre",
            etiqueta: "Grosor",
            valores: ["Lámina delgada (cal. 20 a 12)", "Placa (cal. 10 o más grueso)"],
          }}
          servicioSolicitud="Corte plasma"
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
