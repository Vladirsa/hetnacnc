import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"
import { JsonLd } from "@/components/hetna/JsonLd"
import { migas, servicioSchema } from "@/lib/hetna/schema"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { CalculadoraLead } from "@/components/hetna/cotizar/CalculadoraLead"
import { FranjaAyuda } from "@/components/hetna/ServicioPagina"

async function generateMetadataEs(): Promise<Metadata> {
  return {
    alternates: { canonical: "https://hetnacnc.com/mx/cotizar/router-cnc" },
    title: "Precio de corte en Router CNC | Cotiza en línea",
    description:
      "Calcula al instante el precio de tu corte en router CNC: MDF, triplay, melamina, PVC, acrílico, maderas y más. Pon tus medidas y cantidad, y recibe el estimado por correo.",
  }
}

// Los mismos que el estimador de /cotizar (lib/cotizador/estimador.ts y, en el
// backend, estimador-referencia.ts), con su precio de referencia por hoja
const MATERIALES = [
  "MDF 3 mm", "MDF 6 mm", "MDF 9 mm", "MDF 12 mm", "MDF 15 mm", "MDF 18 mm",
  "Triplay 6 mm", "Triplay 12 mm", "Triplay 15 mm", "Triplay 18 mm", "Melamina 16 mm",
  "PVC espumado 3 mm", "PVC espumado 6 mm", "Acrílico 6 mm",
  "Pino", "Cedro", "Parota", "Encino", "Aluminio 3 mm",
]

export default async function CotizarRouterCnc() {
  return (
    <main className="w-full bg-[#FAF9F6]">
      <JsonLd
        datos={[
          servicioSchema({ nombre: "Corte en router CNC", descripcion: "Precio al instante de corte en router CNC en MDF, acrílico, madera y aluminio con talleres de México.", ruta: "/mx/cotizar/router-cnc", tipo: "Corte CNC" }),
          migas([{ nombre: "Inicio", ruta: "https://hetnacnc.com/mx" }, { nombre: "Cotizar router CNC" }]),
        ]}
      />
      <div className="px-4 lg:px-16 pt-5 text-[13px] text-[#6B6A63] flex flex-wrap gap-1.5">
        <LocalizedClientLink href="/" className="hover:text-[#B34D07]"><TS>Inicio</TS></LocalizedClientLink>
        <span>/</span>
        <span className="text-[#1B1B18] font-medium"><TS>Cotizar router CNC</TS></span>
      </div>

      <section className="px-4 lg:px-16 pt-5 pb-8 grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <div className="bg-[#142033] text-white rounded-[18px] p-6 lg:p-10 flex flex-col gap-4">
          <span className="self-start text-[12px] font-bold tracking-wide uppercase bg-[#C2560A] px-3 py-1 rounded-full">
            <TS>Router CNC</TS>
          </span>
          <h1 className="font-display text-[28px] lg:text-[38px] leading-[1.1] font-bold m-0 max-w-[560px]">
            <TS>¿Cuánto cuesta tu corte en router CNC?</TS>
          </h1>
          <p className="m-0 text-[15px] lg:text-[16px] text-[#C9D2E0] max-w-[520px] leading-relaxed">
            <TS>Pon material, medidas (en mm) y cantidad. Te damos un estimado al instante, sin subir archivo ni crear cuenta.</TS>
          </p>
        </div>
        <CalculadoraLead servicio="router" tituloServicio="router CNC" materiales={MATERIALES} servicioSolicitud="Corte CNC" />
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
