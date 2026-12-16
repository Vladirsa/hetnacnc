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
    alternates: { canonical: "https://hetnacnc.com/mx/cotizar/impresion-3d" },
    title: "Costo de impresión 3D | Cotiza en línea",
    description:
      "Calcula al instante el precio de tu pieza impresa en 3D en PLA, PETG, ABS o TPU. Pon medidas, material y calidad, y recibe el estimado por correo.",
  }
}


export default async function CotizarImpresion3d() {
  return (
    <main className="w-full bg-[#FFFFFF]">
      <JsonLd
        datos={[
          servicioSchema({ nombre: "Impresión 3D", descripcion: "Precio al instante de impresión 3D en PLA, PETG, ABS y resina con talleres de México.", ruta: "/mx/cotizar/impresion-3d", tipo: "Impresión 3D" }),
          migas([{ nombre: "Inicio", ruta: "https://hetnacnc.com/mx" }, { nombre: "Cotizar impresión 3D" }]),
        ]}
      />
      <div className="px-4 lg:px-16 pt-5 text-[13px] text-[#6B6A63] flex flex-wrap gap-1.5">
        <LocalizedClientLink href="/" className="hover:text-[#B34D07]"><TS>Inicio</TS></LocalizedClientLink>
        <span>/</span>
        <span className="text-[#1B1B18] font-medium"><TS>Cotizar impresión 3D</TS></span>
      </div>

      <section className="px-4 lg:px-16 pt-5 pb-8 grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <HeroCotizador
          platicaLarga
          etiqueta="Impresión 3D"
          titulo="¿Cuánto cuesta imprimir tu pieza en 3D?"
          texto="Pon las medidas de tu pieza (largo, ancho y alto), el material y la calidad. Te damos un estimado al instante, sin subir archivo ni crear cuenta."
          consejos={[
            { texto: "PLA para piezas de uso general, PETG si va a estar al sol o con humedad, ABS para más temperatura y TPU para piezas flexibles." },
            { texto: "Sube tu STL u OBJ: el precio se calcula con el volumen real de la pieza." },
            { texto: "«Prototipo rápido» imprime más rápido y barato; «Alta calidad» deja capas más finas." },
            { texto: "¿No tienes el modelo? Prueba los generadores gratis de HETNA.", liga: { texto: "Ver 3D Studio →", href: "/disenar" } },
          ]}
        />
        <CalculadoraLead
          servicio="impresion_3d"
          tituloServicio="impresión 3D"
          materiales={["PLA", "PETG", "ABS", "TPU (flexible)"]}
          pideAlto
          opcion={{
            campo: "calidad",
            etiqueta: "Calidad",
            valores: ["Prototipo rápido", "Pieza funcional", "Alta calidad"],
            inicial: "Pieza funcional",
          }}
          servicioSolicitud="Impresión 3D"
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
