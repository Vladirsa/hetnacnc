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
    alternates: { canonical: "https://hetnacnc.com/mx/cotizar/router-cnc" },
    title: "Precio de corte en Router CNC | Cotiza en línea",
    description:
      "Cotiza tu corte en router CNC: MDF, triplay, melamina, PVC, acrílico, maderas y más. Contesta unas preguntas sencillas o sube tu archivo y recibe propuestas de talleres de México.",
  }
}


export default async function CotizarRouterCnc() {
  return (
    <main className="w-full bg-[#FFFFFF]">
      <JsonLd
        datos={[
          servicioSchema({ nombre: "Corte en router CNC", descripcion: "Cotiza el corte en router CNC en MDF, acrílico, madera y aluminio con talleres de México.", ruta: "/mx/cotizar/router-cnc", tipo: "Corte CNC" }),
          migas([{ nombre: "Inicio", ruta: "https://hetnacnc.com/mx" }, { nombre: "Cotizar router CNC" }]),
        ]}
      />
      <div className="px-4 lg:px-16 pt-5 text-[13px] text-[#6B6A63] flex flex-wrap gap-1.5">
        <LocalizedClientLink href="/" className="hover:text-[#B34D07]"><TS>Inicio</TS></LocalizedClientLink>
        <span>/</span>
        <span className="text-[#1B1B18] font-medium"><TS>Cotizar router CNC</TS></span>
      </div>

      <section className="px-4 lg:px-16 pt-5 pb-8">
        <CotizarMaquina
          etiqueta="Router CNC"
          titulo="¿Cuánto cuesta tu corte en router CNC?"
          texto="Dinos qué quieres hacer con preguntas sencillas, o sube tu archivo. Los talleres de router CNC te mandan su propuesta con precio."
          consejos={[
            { texto: "El router corta y desbasta MDF, triplay, melamina, PVC espumado, acrílico, maderas sólidas y aluminio." },
            { texto: "La madera sólida cambia de precio según el aserradero: el taller confirma el costo del material." },
            { texto: "Si tienes tu DXF o SVG, súbelo: medimos tu pieza para el taller. Si no lo tienes, describe la pieza y el taller te ayuda." },
            { texto: "¿Piezas delgadas con mucho detalle en MDF o acrílico? Compara con láser CO2.", liga: { texto: "Cotizar láser CO2 →", href: "/cotizar/corte-laser" } },
          ]}
          servicio="Corte CNC"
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
