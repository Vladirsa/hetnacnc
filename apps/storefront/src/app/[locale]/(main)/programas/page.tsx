import type { Metadata } from "next"
import { TS } from "@/i18n/TS"
import { metaEnIdioma } from "@/i18n/servidor"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { JsonLd } from "@/components/hetna/JsonLd"
import { migas } from "@/lib/hetna/schema"
import { PROGRAMAS } from "@/lib/seo/programas"

// /mx/programas — índice de las herramientas de diseño y CAM (antes daba 404:
// sólo existían las páginas de cada programa).
//
// 27 dic 2026 (Search Console): Google la enseña para «software para cnc»,
// «programa para cnc» y «programa para torno cnc», pero en la posición 60-70 y
// sin un solo clic: el título no decía «software», casi no tenía texto y no
// contestaba qué programa hace falta. Ahora lo dice y lo contesta.
export const dynamic = "force-dynamic"

const URL = "https://hetnacnc.com/mx/programas"

// Otras herramientas gratis que no son «programas» de esta lista pero contestan
// lo que la gente busca aquí (simulador para torno y fresadora, diseño, cálculo)
const MAS = [
  { nombre: "Simulador de G-code", texto: "Corre tu programa de fresadora, router o torno en 3D y encuentra choques y errores antes de usar tu máquina.", href: "/cam/simulador" },
  { nombre: "Herramientas de diseño 2D y 3D", texto: "Letreros, cajas, vectorizador, letras 3D, moldes y modelos a tu medida para láser, router e impresión 3D.", href: "/disenar" },
  { nombre: "Calculadora CNC", texto: "Calcula el avance y las revoluciones (RPM) para tu material y tu herramienta.", href: "/calculadora-cnc" },
]

const PREGUNTAS = [
  {
    p: "¿Qué software necesito para trabajar con un router CNC?",
    r: "Tres cosas: un programa para dibujar la pieza (CAD), uno que convierta el dibujo en trayectorias y G-code (CAM) y el control de la máquina, que lee ese G-code. Aquí tienes el dibujo y el CAM en el navegador; el control es el de tu máquina.",
  },
  {
    p: "¿Para qué controles sale el G-code?",
    r: "CAM Studio 2D saca el G-code de tu DXF para NcStudio (Weihong), Richauto DSP, Syntec, Mach3, GRBL y LinuxCNC.",
  },
  {
    p: "¿Hay programa para torno CNC?",
    r: "El simulador de G-code corre programas de torno, fresadora y router en 3D, para revisarlos antes de cortar. Los programas de diseño y CAM de esta página son para router CNC.",
  },
  {
    p: "¿Tengo que instalar algo o pagar?",
    r: "No hay que instalar nada: todos abren en el navegador. La mayoría son gratis; Mueble desde imagen usa inteligencia artificial y consume créditos.",
  },
]

export async function generateMetadata(): Promise<Metadata> {
  return metaEnIdioma({
    title: "Software y programas para CNC gratis en línea",
    description: "Software para CNC gratis en el navegador: G-code para router desde tu DXF, diseñador de vectores, simulador, cocinas y muebles de melamina. Sin instalar nada.",
    alternates: { canonical: URL },
  })
}

const datos = [
  {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "@id": `${URL}#programas`,
    name: "Software y programas para CNC gratis en línea",
    itemListElement: PROGRAMAS.map((p, i) => ({ "@type": "ListItem", position: i + 1, name: p.herramienta.nombre, url: `${URL}/${p.slug}` })),
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": `${URL}#preguntas`,
    inLanguage: "es-MX",
    mainEntity: PREGUNTAS.map((q) => ({ "@type": "Question", name: q.p, acceptedAnswer: { "@type": "Answer", text: q.r } })),
  },
  migas([{ nombre: "Inicio", ruta: "https://hetnacnc.com/mx" }, { nombre: "Programas para CNC" }]),
]

export default function ProgramasPage() {
  return (
    <main className="bg-white">
      <JsonLd datos={datos} />
      <section className="container py-10 md:py-14">
        <h1 className="text-[30px] font-bold leading-tight text-[#0E2A5C] md:text-[42px]"><TS>Software y programas para CNC gratis, en tu navegador</TS></h1>
        <p className="mt-3 max-w-[760px] text-[17px] text-[#40403A]"><TS>Programas para router CNC que abren en el navegador, sin instalar nada: dibuja tus vectores, saca el G-code de tu DXF, diseña cocinas y muebles de melamina con su despiece y revisa tu programa en el simulador.</TS></p>
        <ul className="mt-8 grid gap-4 p-0 md:grid-cols-2">
          {PROGRAMAS.map((p) => (
            <li key={p.slug} className="list-none rounded-[14px] border border-[#E7E4DC] bg-[#FAF8F4] p-5">
              <h2 className="text-[19px] font-bold text-[#1B1B18]"><TS>{p.herramienta.nombre}</TS></h2>
              <p className="mt-1 text-[15px] text-[#4A4943]"><TS>{p.meta}</TS></p>
              <div className="mt-3 flex flex-wrap gap-4">
                <LocalizedClientLink href={p.herramienta.href} className="inline-flex min-h-[44px] items-center rounded-[10px] bg-[#C2560A] px-4 font-bold text-white"><TS>{p.herramienta.boton}</TS></LocalizedClientLink>
                <LocalizedClientLink href={`/programas/${p.slug}`} className="inline-flex min-h-[44px] items-center font-semibold text-[#B34D07] underline"><TS>Cómo funciona</TS></LocalizedClientLink>
              </div>
            </li>
          ))}
        </ul>

        <h2 className="mt-12 text-[24px] font-bold text-[#0E2A5C]"><TS>Más herramientas gratis para tu CNC</TS></h2>
        <ul className="mt-4 grid gap-4 p-0 md:grid-cols-3">
          {MAS.map((m) => (
            <li key={m.href} className="list-none rounded-[14px] border border-[#E7E4DC] bg-white p-5">
              <h3 className="m-0 text-[17px] font-bold text-[#1B1B18]">
                <LocalizedClientLink href={m.href} className="inline-flex min-h-[44px] items-center text-[#B34D07] underline"><TS>{m.nombre}</TS></LocalizedClientLink>
              </h3>
              <p className="m-0 text-[15px] text-[#4A4943]"><TS>{m.texto}</TS></p>
            </li>
          ))}
        </ul>

        <h2 className="mt-12 text-[24px] font-bold text-[#0E2A5C]"><TS>Preguntas frecuentes</TS></h2>
        <dl className="mt-4 grid max-w-[820px] gap-5">
          {PREGUNTAS.map((q) => (
            <div key={q.p}>
              <dt className="text-[17px] font-bold text-[#1B1B18]"><TS>{q.p}</TS></dt>
              <dd className="m-0 mt-1 text-[16px] leading-relaxed text-[#40403A]"><TS>{q.r}</TS></dd>
            </div>
          ))}
        </dl>

        <p className="mt-8"><LocalizedClientLink href="/muebles-para-carpinteros" className="inline-flex min-h-[44px] items-center font-semibold text-[#B34D07] underline"><TS>Muebles para carpinteros: del 3D al presupuesto y al corte</TS></LocalizedClientLink></p>
        <p className="mt-1"><LocalizedClientLink href="/herramientas-cnc" className="inline-flex min-h-[44px] items-center font-semibold text-[#B34D07] underline"><TS>Ver todas las herramientas CNC</TS></LocalizedClientLink></p>
      </section>
    </main>
  )
}
