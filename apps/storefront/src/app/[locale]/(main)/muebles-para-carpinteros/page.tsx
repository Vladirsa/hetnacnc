import type { Metadata } from "next"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { TS } from "@/i18n/TS"
import { metaEnIdioma } from "@/i18n/servidor"
import { PLANES_APP } from "@/lib/hetna/app-taller"

// Página de venta de Muebles para carpinteros y talleres. Todo lo que promete existe hoy: las
// capturas son del programa y las cuentas del ejemplo son las que él da. Lo que no hace se dice.

const SITIO = "https://hetnacnc.com"
const URL = `${SITIO}/mx/muebles-para-carpinteros`
const ESTUDIO = "/cam/muebles"
const PLANES = "/servicios/cotizador-cnc#planes"

const metadataEs: Metadata = {
  title: "Programa para carpinteros: diseña, cotiza y corta muebles",
  description: "Diseña la cocina o el clóset en 3D, saca la lista de corte y manda la cotización con tu ganancia. En el navegador, sin instalar nada.",
  alternates: { canonical: URL },
  openGraph: {
    title: "Diseña, cotiza y corta muebles sin hacer cuentas a mano",
    description: "Del 3D a la lista de corte y a la cotización para tu cliente. Diseñar es gratis.",
    url: URL,
    images: [{ url: `${SITIO}/capturas-muebles/cocina.webp`, width: 1366, height: 796 }],
  },
}

const PASOS = [
  { t: "Arma el mueble", d: "Escoge cocina, clóset, baño u oficina y ponle las medidas de tu cliente. Lo ves en 3D mientras lo cambias." },
  { t: "Pon tu ganancia", d: "Escribes tus precios, tu mano de obra y tu porcentaje una vez. El programa suma material, ganancia e IVA." },
  { t: "Entrega y corta", d: "Tu cliente recibe una liga con la cotización para aceptarla. Tú bajas el plan de corte para tu sierra o los archivos para la router." },
]

const INCLUYE = [
  "Lista de corte con medidas, canto y número de pieza",
  "Acomodo de las piezas en hojas, respetando la veta",
  "Barrenos para bisagras, minifix, taquetes y repisas",
  "Planos y etiquetas con QR para armar",
  "Plan de corte para sierra, corte por corte",
  "Archivos DXF para cortar en router CNC",
  "Excel para la maderería y Excel con tus costos",
  "Modelo 3D para abrir en SketchUp",
  "Cocinas propuestas según el ancho de tu pared",
  "Cobros de cubierta, instalación y flete",
  "Precios, mano de obra y ganancia guardados en tu cuenta",
  "Proyectos guardados en tu cuenta",
]

// El ejemplo es la cocina con la que abre Cuarto completo, en melamina roble. Para repetir las cifras y las
// capturas (30 dic 2026): los precios de inicio como vienen, cubierta postformada $1,000/m, mano de obra
// $6,000 fija y 30 % de ganancia.

const PREGUNTAS = [
  { p: "¿Necesito una router CNC?", r: "No. Con sierra, el programa te dice dónde poner el tope y qué corte sigue. Los barrenos y las ranuras los haces aparte, con las medidas de los planos. También puedes mandar el diseño a un taller de HETNA para que te lo corte." },
  { p: "¿Cuánto cuesta?", r: "Diseñar y ver el costo es gratis. Mandar la cotización usa tu Cotizador: el plan Gratis trae 5 al mes. Bajar los archivos cuesta $50 por diseño, o va incluido desde el plan Taller. Al abrir tu cuenta recibes créditos para el primero." },
  { p: "¿Mi cliente ve cuánto gano?", r: "No. En la cotización ve el precio de la fabricación y, si los cobras, la cubierta, la instalación y el flete. No ve lo que te cuesta el material ni tu ganancia." },
  { p: "¿De dónde salen los precios del material?", r: "Los tableros, el canto y los herrajes más usados empiezan con precios de referencia. Los cambias una vez por los de tu proveedor y sirven para todos tus muebles. Si algo no tiene precio, el programa te avisa y no deja mandar un precio corto." },
  { p: "¿Qué no hace?", r: "Es para muebles de tablero a escuadra: melamina, MDF y triplay. No hace piezas curvas ni torneadas en este módulo." },
  { p: "¿Puedo cortar directo la primera vez?", r: "Te recomendamos cortar primero un mueble chico: mide tu tablero, revisa la simulación y ajusta las holguras a tus herrajes." },
]

const BOTON = "inline-flex min-h-[48px] items-center justify-center rounded-[10px] px-5 py-3 text-[16px] font-semibold"
const PRIMARIO = `${BOTON} bg-[#C2560A] text-white hover:bg-[#A84A08]`
const SECUNDARIO = `${BOTON} border border-[#C9C4B8] bg-white text-[#1B1B18] hover:border-[#C2560A] hover:text-[#B34D07]`
const ANCHO = "mx-auto max-w-[1200px] px-4 lg:px-10"
const H2 = "m-0 text-[26px] font-bold leading-tight text-[#142033] lg:text-[32px]"

function Captura({ nombre, alt, w, h, primera = false }: { nombre: string; alt: string; w: number; h: number; primera?: boolean }) {
  // imagen chica ya comprimida: no pasa por el optimizador
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/capturas-muebles/${nombre}.webp`} alt={alt} width={w} height={h} loading={primera ? "eager" : "lazy"} fetchPriority={primera ? "high" : "auto"} className="h-auto w-full rounded-[14px] border border-[#E7E4DC]" />
}

const Fila = ({ t, v, fuerte }: { t: string; v: string; fuerte?: boolean }) => (
  <div className={`flex items-baseline justify-between gap-3 py-2 ${fuerte ? "text-[20px] font-bold text-[#142033]" : "border-b border-[#E7E4DC] text-[16px] text-[#40403A]"}`}>
    <dt><TS>{t}</TS></dt>
    <dd className="m-0 tabular-nums">{v}</dd>
  </div>
)

export default function MueblesParaCarpinteros() {
  const planes = PLANES_APP.filter((p) => p.clave === "gratis" || p.clave === "taller" || p.clave === "pro")
  const enMuebles: Record<string, string[]> = {
    gratis: ["Diseño en 3D sin límite", "5 cotizaciones al mes", "Archivos de corte: $50 por diseño"],
    taller: ["Cotizaciones sin límite con tu logo", "Archivos de corte incluidos", "Costo real y utilidad de cada pedido"],
    pro: ["Todo lo del plan Taller", "Inventario y reportes", "Utilidad por máquina y por cliente"],
  }
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebApplication", name: "Muebles de HETNA CNC", url: URL, applicationCategory: "DesignApplication", operatingSystem: "Navegador web", inLanguage: "es-MX", image: `${SITIO}/capturas-muebles/cocina.webp`, offers: { "@type": "Offer", price: "0", priceCurrency: "MXN" } },
      { "@type": "FAQPage", mainEntity: PREGUNTAS.map((q) => ({ "@type": "Question", name: q.p, acceptedAnswer: { "@type": "Answer", text: q.r } })) },
    ],
  }
  return (
    <main className="w-full bg-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <section className={`${ANCHO} grid items-center gap-8 pb-12 pt-8 lg:grid-cols-[1fr_1.25fr] lg:pt-12`}>
        <div>
          <h1 className="m-0 text-[34px] font-bold leading-[1.08] text-[#142033] lg:text-[46px]"><TS>Diseña, cotiza y corta muebles sin hacer cuentas a mano</TS></h1>
          <p className="mt-4 text-[18px] leading-relaxed text-[#40403A]"><TS>Pones las medidas y sale el mueble en 3D, la lista de corte y el precio para tu cliente con tu ganancia incluida.</TS></p>
          <div className="mt-6 flex flex-wrap gap-3">
            <LocalizedClientLink href={ESTUDIO} className={PRIMARIO}><TS>Diseñar un mueble gratis</TS></LocalizedClientLink>
            <a href="#planes" className={SECUNDARIO}><TS>Ver planes</TS></a>
          </div>
          <p className="mt-3 text-[14px] text-[#5E5C55]"><TS>Sin instalar nada. Para diseñar no necesitas cuenta.</TS></p>
        </div>
        <Captura nombre="cocina" alt="Cocina de 2.20 m en 3D con su costo de material y el precio al cliente" w={1366} h={796} primera />
      </section>

      <section className="bg-[#FAF6EF] py-12">
        <div className={ANCHO}>
          <h2 className={H2}><TS>De la medida al corte en tres pasos</TS></h2>
          <ol className="m-0 mt-6 grid list-none gap-6 p-0 md:grid-cols-3">
            {PASOS.map((x, i) => (
              <li key={x.t}>
                <p className="m-0 text-[19px] font-bold text-[#142033]">{i + 1}. <TS>{x.t}</TS></p>
                <p className="m-0 mt-1 text-[16px] leading-relaxed text-[#40403A]"><TS>{x.d}</TS></p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className={`${ANCHO} grid items-center gap-8 py-12 lg:grid-cols-[1.1fr_1fr]`}>
        <div>
          <h2 className={H2}><TS>Sabes cuánto cobrar antes de decirle un precio al cliente</TS></h2>
          <p className="mt-3 text-[17px] leading-relaxed text-[#40403A]"><TS>Ejemplo: cocina recta de 2.20 m en melamina roble, con cubierta postformada. Son 6 muebles y 76 piezas.</TS></p>
          <dl className="m-0 mt-4">
            <Fila t="Tableros, canto y herrajes" v="$6,522" />
            <Fila t="Cubierta postformada, 2.2 m" v="$2,200" />
            <Fila t="Tu mano de obra" v="$6,000" />
            <Fila t="Tu ganancia (30%)" v="$4,417" />
            <Fila t="IVA (16%)" v="$3,062" />
            <Fila t="Precio para tu cliente" v="$22,201" fuerte />
          </dl>
          <p className="mt-2 text-[14px] leading-relaxed text-[#5E5C55]"><TS>Los tableros, el canto y los herrajes llevan precio de referencia. La cubierta, la mano de obra y la ganancia son de ejemplo: ahí pones los tuyos.</TS></p>
        </div>
        <figure className="m-0">
          <Captura nombre="cotizacion" alt="Cotización que abre tu cliente, con el precio de la cocina, el anticipo y el saldo" w={1100} h={924} />
          <figcaption className="mt-2 text-[14px] text-[#5E5C55]"><TS>Así ve la cotización tu cliente: el precio final, sin tu costo ni tu ganancia. Ahí mismo la acepta con su nombre.</TS></figcaption>
        </figure>
      </section>

      <section className="border-t border-[#E7E4DC] py-12">
        <div className={ANCHO}>
          <h2 className={H2}><TS>Lo que te llevas al taller</TS></h2>
          <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.203fr]">
            <figure className="m-0">
              <Captura nombre="lista" alt="Lista de corte de un ropero con medidas, canto, barrenos y herrajes" w={1100} h={921} />
              <figcaption className="mt-2 text-[15px] text-[#40403A]"><TS>Lista de corte y herrajes de un ropero de 1 × 2 m.</TS></figcaption>
            </figure>
            <figure className="m-0">
              <Captura nombre="hojas" alt="Piezas del ropero acomodadas en hojas de melamina" w={1200} h={875} />
              <figcaption className="mt-2 text-[15px] text-[#40403A]"><TS>Las mismas piezas acomodadas en hojas; en verde, el retazo que te queda.</TS></figcaption>
            </figure>
          </div>
          <ul className="m-0 mt-6 grid list-none gap-x-8 gap-y-2 p-0 text-[16px] text-[#1B1B18] sm:grid-cols-2 lg:grid-cols-3">
            {INCLUYE.map((x) => (
              <li key={x} className="flex gap-2"><span aria-hidden className="font-bold text-[#1E7B3A]">✓</span><TS>{x}</TS></li>
            ))}
          </ul>
        </div>
      </section>

      <section className={`${ANCHO} grid items-center gap-8 pb-12 lg:grid-cols-[1fr_1.4fr]`}>
        <div>
          <h2 className={H2}><TS>¿Cortas con sierra? También te guía</TS></h2>
          <p className="mt-3 text-[17px] leading-relaxed text-[#40403A]"><TS>Te dice dónde poner el tope, cuántas veces cortar y qué piezas salen. Marcas «Listo» en el celular y pasas al siguiente corte.</TS></p>
          <p className="mt-3 text-[17px] leading-relaxed text-[#40403A]"><TS>Ya descuenta el grueso del disco. La primera hoja la ves gratis; las demás y el plano para imprimir van con los archivos de corte.</TS></p>
        </div>
        <Captura nombre="sierra" alt="Plan de corte para sierra: la hoja con sus piezas, el corte que sigue y dónde poner el tope" w={1300} h={761} />
      </section>

      <section id="planes" className="scroll-mt-32 bg-[#FAF6EF] py-12">
        <div className={ANCHO}>
          <h2 className={H2}><TS>Empieza gratis y paga cuando lo uses seguido</TS></h2>
          <p className="mt-2 text-[17px] text-[#40403A]"><TS>Con 6 diseños al mes, el plan Taller ya sale más barato que pagar cada uno.</TS></p>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {planes.map((p) => (
              <div key={p.clave} className={`flex flex-col rounded-[14px] bg-white p-5 ${p.destacado ? "border-2 border-[#C2560A]" : "border border-[#E7E4DC]"}`}>
                <h3 className="m-0 text-[19px] font-bold text-[#142033]"><TS>{p.nombre}</TS></h3>
                <p className="m-0 mt-1 text-[30px] font-bold text-[#142033]">{p.precio} <span className="text-[15px] font-normal text-[#5E5C55]"><TS>{p.nota}</TS></span></p>
                <ul className="m-0 mt-3 flex flex-1 list-none flex-col gap-1.5 p-0 text-[15.5px] text-[#40403A]">
                  {enMuebles[p.clave].map((x) => <li key={x} className="flex gap-2"><span aria-hidden className="font-bold text-[#1E7B3A]">✓</span><TS>{x}</TS></li>)}
                </ul>
                <LocalizedClientLink href={p.clave === "gratis" ? ESTUDIO : PLANES} className={`${p.destacado ? PRIMARIO : SECUNDARIO} mt-5 w-full`}><TS>{p.clave === "gratis" ? "Empezar gratis" : "Ver este plan"}</TS></LocalizedClientLink>
              </div>
            ))}
          </div>
          <p className="mt-4 text-[15px] text-[#40403A]">
            <TS>¿Tienes taller y máquinas?</TS>{" "}
            <LocalizedClientLink href="/talleres/fundadores" className="font-semibold text-[#B34D07] underline"><TS>Revisa los lugares de Taller fundador</TS></LocalizedClientLink>
          </p>
        </div>
      </section>

      <section className={`${ANCHO} py-12`}>
        <h2 className={H2}><TS>Preguntas de carpinteros</TS></h2>
        <dl className="m-0 mt-6 grid gap-x-10 gap-y-6 md:grid-cols-2">
          {PREGUNTAS.map((q) => (
            <div key={q.p}>
              <dt className="text-[17px] font-bold text-[#142033]"><TS>{q.p}</TS></dt>
              <dd className="m-0 mt-1 text-[16px] leading-relaxed text-[#40403A]"><TS>{q.r}</TS></dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="bg-[#142033] py-10 text-white">
        <div className={`${ANCHO} flex flex-col items-start gap-5 lg:flex-row lg:items-center lg:justify-between`}>
          <p className="m-0 text-[24px] font-bold leading-tight"><TS>Prueba con el próximo mueble que tengas que cotizar</TS></p>
          <LocalizedClientLink href={ESTUDIO} className={PRIMARIO}><TS>Diseñar un mueble gratis</TS></LocalizedClientLink>
        </div>
      </section>
    </main>
  )
}

export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}
