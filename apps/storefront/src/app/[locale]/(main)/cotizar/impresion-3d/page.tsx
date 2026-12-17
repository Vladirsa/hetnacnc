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
    alternates: { canonical: "https://hetnacnc.com/mx/cotizar/impresion-3d" },
    title: "Costo de impresión 3D | Cotiza en línea",
    description:
      "Cotiza tu pieza impresa en 3D en PLA, PETG, ABS o TPU. Contesta unas preguntas sencillas o sube tu STL y recibe propuestas de talleres de México.",
  }
}


export default async function CotizarImpresion3d() {
  return (
    <main className="w-full bg-[#FFFFFF]">
      <JsonLd
        datos={[
          servicioSchema({ nombre: "Impresión 3D", descripcion: "Cotiza la impresión 3D en PLA, PETG, ABS y resina con talleres de México.", ruta: "/mx/cotizar/impresion-3d", tipo: "Impresión 3D" }),
          migas([{ nombre: "Inicio", ruta: "https://hetnacnc.com/mx" }, { nombre: "Cotizar impresión 3D" }]),
        ]}
      />
      <div className="px-4 lg:px-16 pt-5 text-[13px] text-[#6B6A63] flex flex-wrap gap-1.5">
        <LocalizedClientLink href="/" className="hover:text-[#B34D07]"><TS>Inicio</TS></LocalizedClientLink>
        <span>/</span>
        <span className="text-[#1B1B18] font-medium"><TS>Cotizar impresión 3D</TS></span>
      </div>

      <section className="px-4 lg:px-16 pt-5 pb-8">
        <CotizarMaquina
          etiqueta="Impresión 3D"
          titulo="¿Cuánto cuesta imprimir tu pieza en 3D?"
          texto="Dinos qué quieres imprimir con preguntas sencillas, o sube tu STL. Los talleres de impresión 3D te mandan su propuesta con precio."
          consejos={[
            { texto: "PLA para piezas de uso general, PETG si va a estar al sol o con humedad, ABS para más temperatura y TPU para piezas flexibles." },
            { texto: "Sube tu STL u OBJ: medimos la pieza y su volumen para el taller." },
            { texto: "Si es un prototipo, dilo en tu idea: imprime más rápido y barato; para piezas finas pide alta calidad." },
            { texto: "¿No tienes el modelo? Prueba los generadores gratis de HETNA.", liga: { texto: "Ver 3D Studio →", href: "/disenar" } },
          ]}
          servicio="Impresión 3D"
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
