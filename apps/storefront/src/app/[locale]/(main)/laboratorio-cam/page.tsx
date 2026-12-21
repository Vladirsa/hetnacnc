import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"
import Image from "@/lib/imagenes/Imagen"

import { VistaColumnaTorno, VistaContornoMdf, VistaPlacaAluminio } from "@/components/hetna/cam/VistasConceptuales"
import { ServicioIcono } from "@/components/hetna/ServicioIcono"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { CtaHerramienta } from "@/components/hetna/CtaHerramienta"

// Página del Laboratorio CAM: qué es, para quién, qué se puede hacer hoy y cómo
// se usa. Las herramientas viven en /cam/lab (3 y 4 ejes), /cam/subir
// (DXF a G-code) y /cam/torno; esta página las explica y lleva a ellas.
//
// Todo lo que promete aquí existe hoy. Lo que todavía no se dice tal cual en
// "Hoy y lo que sigue": es más fácil confiar en una herramienta técnica que te
// dice qué NO hace.
// Las imágenes son capturas reales del laboratorio con sus piezas de muestra.

const SITIO = "https://hetnacnc.com"
const URL = `${SITIO}/mx/laboratorio-cam`

const metadataEs: Metadata = {
  title: "Laboratorio CAM gratis: simula y genera G-code",
  description:
    "Simula trayectorias CNC de 3 ejes y de 4.º eje simultáneo, revisa colisiones y tiempo, y descarga G-code para Mach3, GRBL, LinuxCNC o Fanuc. Gratis y en el navegador.",
  alternates: { canonical: URL },
  openGraph: {
    title: "Laboratorio CAM: aprende, prueba y prepara tus procesos CNC",
    description: "Simula trayectorias, revisa estrategias de corte y valida tu pieza antes de fabricarla. Simular es gratis y sin cuenta.",
    url: URL,
    images: [{ url: `${SITIO}/laboratorio-cam/laboratorio-columna-4-ejes.webp`, width: 1440, height: 800 }],
  },
}

const CONTROLADORES = ["Mach3", "Mach4", "LinuxCNC", "GRBL", "Fanuc", "Haas", "Siemens", "Heidenhain"]

const PUEDES = [
  { t: "Simular la trayectoria en 3D", d: "Ves por dónde pasa la fresa y cómo se va quitando el material, con reproducción de 5× a 600×." },
  { t: "Detectar colisiones y límites", d: "Marca en rojo donde la herramienta o el portaherramientas chocan, y te dice en qué línea del programa pasa." },
  { t: "Estimar el tiempo de maquinado", d: "Tiempo, metros de corte y líneas de G-code antes de prender la máquina: sirve para cotizar." },
  { t: "Probar estrategias de corte", d: "Paralela en 3 ejes, rotativa en 4, normal a la superficie y envolvente en 5, con desbaste previo." },
  { t: "Elegir material, herramienta y máquina", d: "9 materiales, fresas plana, de bola, toroidal, en V y broca, y la cinemática de tu máquina." },
  { t: "Preparar el archivo para tu máquina", d: "G-code para 8 controladores y posprocesadores para Fusion 360 y Vectric." },
]

const PARA_QUIEN = [
  { t: "Talleres CNC", d: "Valida el programa y calcula el tiempo antes de cotizar o cortar." },
  { t: "Operadores", d: "Revisa recorridos y colisiones antes de correrlo en la máquina." },
  { t: "Diseñadores", d: "Comprueba que tu pieza se puede maquinar y con qué herramienta." },
  { t: "Estudiantes y quien aprende CAM", d: "Practica con piezas de muestra sin instalar software caro." },
  { t: "Makers", d: "Pasa tu DXF a G-code para tu router en un minuto." },
  { t: "Quien manda a fabricar", d: "Valida la pieza antes de pedir cotización a los talleres." },
]

const PASOS = [
  { t: "Sube tu archivo o elige una pieza", d: "STL, OBJ, STEP o IGES en el CAM 3D; DXF en el de 2.5D. O abre una pieza de muestra." },
  { t: "Configura material y herramienta", d: "Elige el material, la fresa y tu máquina. Los avances y las revoluciones se calculan solos." },
  { t: "Simula el proceso", d: "Calcula la trayectoria y mira la simulación: tiempo, recorridos y colisiones." },
  { t: "Revisa, ajusta y descarga", d: "Cambia la estrategia si algo no convence y descarga el G-code para tu controlador." },
]

const MODOS = [
  {
    t: "Aprender",
    icono: "aprender" as const,
    puntos: ["Piezas de muestra listas: columna salomónica y relieve", "Cada aviso te dice la causa y cómo corregirlo", "Guías CNC y el foro para tus dudas"],
    cta: "Abrir una pieza de muestra",
    href: "/cam/lab",
  },
  {
    t: "Probar",
    icono: "ejes" as const,
    puntos: ["Simulación con remoción de material", "Colisiones, límites de la máquina y saltos de eje", "Tiempo estimado: compara estrategias y herramientas"],
    cta: "Simular una pieza",
    href: "/cam/lab",
  },
  {
    t: "Preparar",
    icono: "gcode" as const,
    puntos: ["G-code para tu controlador, con o sin refrigerante y números de línea", "DXF a G-code con compensación de fresa y pestañas", "Torno con eje rotativo para balaustres y columnas"],
    cta: "Subir mi archivo",
    href: "/cam/subir",
  },
]

const HERRAMIENTAS = [
  {
    t: "CAM en 3 y 4 ejes",
    acepta: "STL, OBJ, STEP e IGES",
    hace: "Trayectoria 3D con simulación, revisión de choques, desbaste y acabado",
    entrega: "G-code para 8 controladores, posprocesador Fusion 360 y Vectric",
    cta: "Entrar al laboratorio",
    href: "/cam/lab",
  },
  {
    t: "CAM 2D: router y láser",
    acepta: "DXF o SVG, con una capa por operación",
    hace: "Corte con pestañas, cajeado, grabado en V, barrenado y láser, en el orden que tú elijas",
    entrega: "G-code para Mach3, GRBL o LinuxCNC, tiempo y costo de máquina; el archivo no se guarda",
    cta: "Abrir el CAM 2D",
    href: "/cam/subir",
  },
  {
    t: "Torno con eje rotativo",
    acepta: "Se diseña ahí mismo, por tramos (cilindro, cono, bola)",
    hace: "Escuadrado, desbaste, acabado en espiral, estrías y espiral salomónica",
    entrega: "G-code para Mach3 y Mach4 y tu diseño en .json",
    cta: "Diseñar en el torno",
    href: "/cam/torno",
  },
]

const PREGUNTAS = [
  {
    p: "¿Es gratis?",
    r: "Subir tu pieza, calcular y simular es gratis y sin cuenta. Para descargar el programa necesitas tu cuenta: con el plan Gratis bajas 5 programas al mes de 2D y 3D de 3 ejes. El plan Taller quita ese límite y agrega el torno; el Pro agrega el grabado en el torno; el Industrial, los programas de 4 ejes. Aparte, puedes pedir que un especialista te haga el programa.",
  },
  {
    p: "¿Necesito experiencia previa?",
    r: "No. Puedes empezar con las piezas de muestra y ver qué hace cada ajuste. Cuando algo no está bien, el laboratorio te dice la causa y cómo corregirlo. Para cortar en tu máquina sí necesitas saber ponerla en cero y operarla con seguridad.",
  },
  {
    p: "¿Qué archivos acepta?",
    r: "El CAM 3D acepta STL, OBJ, STEP e IGES (hasta 80 MB). El CAM 2D acepta DXF o SVG de hasta 4 MB. El torno no necesita archivo: la pieza se arma ahí mismo.",
  },
  {
    p: "¿Puedo usarlo para producción real?",
    r: "Sí, el G-code es real y está hecho para tu controlador. La simulación es de referencia: antes de cortar, revisa el cero de pieza, las longitudes de herramienta y la sujeción, y corre el programa primero en vacío con avance reducido.",
  },
  {
    p: "¿Se guardan mis archivos?",
    r: "No. El DXF o SVG se procesa y no se guarda (tus máquinas y fresas sí, si las guardas en tu cuenta). En el CAM 3D la pieza se procesa en tu navegador. Solo cuando pides un servicio con un especialista se guarda tu trabajo en tu cuenta.",
  },
  {
    p: "¿Qué funciones vienen después?",
    r: "Ya están el cajeado, el grabado en V, el barrenado, el láser y los archivos SVG en el CAM 2D. Lo siguiente: rampas de entrada, acabado de paredes y anidar varias piezas en la hoja antes de cortar.",
  },
]

const Chip = ({ children }: { children: React.ReactNode }) => (
  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E7E4DC] bg-white px-3 py-1 text-[13px] font-semibold text-[#1B1B18]">
    <span className="text-[#1E7B3A]">✓</span>
    {children}
  </span>
)

const Titulo = ({ eyebrow, children, id }: { eyebrow: string; children: React.ReactNode; id?: string }) => (
  <div id={id} className="scroll-mt-36">
    <p className="text-[12px] font-semibold uppercase tracking-wide text-[#B34D07]"><TS>{eyebrow}</TS></p>
    <h2 className="mt-1 text-[24px] lg:text-[30px] font-bold leading-tight text-[#1B1B18]">{children}</h2>
  </div>
)

const BOTON = "inline-flex items-center justify-center rounded-[10px] px-5 py-3 text-[15px] font-semibold"
const PRIMARIO = `${BOTON} bg-[#C2560A] text-white hover:bg-[#A84A08]`
const SECUNDARIO = `${BOTON} border border-[#C9C4B8] bg-white text-[#1B1B18] hover:border-[#C2560A] hover:text-[#B34D07]`

export default function LaboratorioCam() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebApplication",
        name: "Laboratorio CAM de HETNA CNC",
        url: URL,
        applicationCategory: "DesignApplication",
        operatingSystem: "Navegador web",
        inLanguage: "es-MX",
        description: "Simulador CAM en línea para 3 y 4 ejes y convertidor de DXF a G-code.",
        image: `${SITIO}/laboratorio-cam/laboratorio-columna-4-ejes.webp`,
        offers: { "@type": "Offer", price: "0", priceCurrency: "MXN" },
      },
      {
        "@type": "FAQPage",
        mainEntity: PREGUNTAS.map((q) => ({ "@type": "Question", name: q.p, acceptedAnswer: { "@type": "Answer", text: q.r } })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Inicio", item: `${SITIO}/mx` },
          { "@type": "ListItem", position: 2, name: "Herramientas CNC", item: `${SITIO}/mx/herramientas-cnc` },
          { "@type": "ListItem", position: 3, name: "Laboratorio CAM", item: URL },
        ],
      },
    ],
  }

  return (
    <main className="w-full bg-[#FFFFFF]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <div className="px-4 lg:px-16 pt-6 text-[13px] text-[#6B6A63] flex flex-wrap gap-1.5">
        <LocalizedClientLink href="/" className="hover:text-[#B34D07]"><TS>Inicio</TS></LocalizedClientLink>
        <span>/</span>
        <LocalizedClientLink href="/herramientas-cnc" className="hover:text-[#B34D07]"><TS>Herramientas CNC</TS></LocalizedClientLink>
        <span>/</span>
        <span className="text-[#1B1B18] font-medium"><TS>Laboratorio CAM</TS></span>
      </div>

      {/* Hero */}
      <section className="mx-auto grid max-w-[1280px] grid-cols-1 items-center gap-8 px-4 pt-6 lg:grid-cols-[1fr_1.15fr] lg:px-16">
        <div>
          <p className="text-[13px] font-semibold uppercase tracking-wide text-[#B34D07]"><TS>Laboratorio CAM · simula gratis y sin cuenta</TS></p>
          <h1 className="mt-2 text-[32px] lg:text-[44px] font-bold leading-[1.08] text-[#1B1B18]">
            <TS>Aprende, prueba y prepara tus procesos CNC</TS>
          </h1>
          <p className="mt-4 text-[17px] leading-relaxed text-[#4A4943]">
            <TS>Simula trayectorias, revisa estrategias de corte y valida tu pieza antes de fabricarla. Todo en el navegador, con
            el G-code listo para tu máquina.</TS>
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <LocalizedClientLink href="/cam/lab" className={PRIMARIO}><TS>Entrar al laboratorio</TS></LocalizedClientLink>
            <LocalizedClientLink href="/cam/subir" className={SECUNDARIO}><TS>Subir un DXF</TS></LocalizedClientLink>
            <a href="#ejemplos" className={`${BOTON} text-[#B34D07] underline underline-offset-4`}><TS>Ver ejemplos</TS></a>
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            <Chip><TS>Gratis</TS></Chip>
            <Chip><TS>Simula sin crear cuenta</TS></Chip>
            <Chip><TS>Nada que instalar</TS></Chip>
            <Chip><TS>3 y 4 ejes</TS></Chip>
          </div>
        </div>
        <figure className="m-0">
          <Image
            src="/laboratorio-cam/laboratorio-columna-4-ejes.webp"
            alt="Laboratorio CAM con una columna salomónica en 4.º eje simultáneo, con tiempo estimado y verificación de choques"
            width={1440}
            height={800}
            priority
            sizes="(min-width: 1024px) 640px, 100vw"
            className="h-auto w-full rounded-[14px] border border-[#E7E4DC] shadow-[0_12px_40px_rgba(20,32,51,0.12)]"
          />
          <figcaption className="mt-2 text-[12.5px] text-[#6B6A63]">
            <TS>Captura real: columna salomónica en 4.º eje simultáneo, con 22:13 min estimados y ningún choque detectado.</TS>
          </figcaption>
        </figure>
      </section>

      {/* Qué es, en 5 segundos */}
      <section className="mx-auto max-w-[1280px] px-4 pt-12 lg:px-16">
        <div className="rounded-[16px] bg-[#142033] p-6 text-white lg:p-8">
          <p className="text-[12px] font-semibold uppercase tracking-wide text-[#F5B47E]"><TS>¿Qué es?</TS></p>
          <p className="mt-2 max-w-[900px] text-[19px] lg:text-[22px] font-semibold leading-snug">
            <TS>Un simulador CAM en línea: le das tu pieza, eliges material, herramienta y máquina, y te enseña por dónde va a
            pasar la fresa, cuánto va a tardar y si algo choca. Cuando te convence, descargas el G-code.</TS>
          </p>
          <p className="mt-4 text-[13.5px] text-white/70">
            <TS>Genera programas para</TS> <TS>{CONTROLADORES.join(", ")}</TS>.
          </p>
        </div>
      </section>

      {/* Qué puedes hacer */}
      <section className="mx-auto max-w-[1280px] px-4 pt-14 lg:px-16">
        <Titulo eyebrow="Qué puedes hacer"><TS>Lo que haces en el laboratorio</TS></Titulo>
        <ul className="m-0 mt-6 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {PUEDES.map((x) => (
            <li key={x.t} className="rounded-[14px] border border-[#E7E4DC] bg-white p-5">
              <p className="m-0 flex items-start gap-2 text-[16px] font-bold text-[#1B1B18]">
                <span className="mt-0.5 text-[#C2560A]">●</span>
                <TS>{x.t}</TS>
              </p>
              <p className="m-0 mt-1.5 text-[14px] leading-relaxed text-[#4A4943]"><TS>{x.d}</TS></p>
            </li>
          ))}
        </ul>
      </section>

      {/* Para quién */}
      <section className="mx-auto max-w-[1280px] px-4 pt-14 lg:px-16">
        <Titulo eyebrow="Para quién es"><TS>Hecho para quien corta, diseña o aprende</TS></Titulo>
        <ul className="m-0 mt-6 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {PARA_QUIEN.map((x) => (
            <li key={x.t} className="rounded-[12px] bg-white px-4 py-3.5 ring-1 ring-[#E7E4DC]">
              <p className="m-0 text-[15px] font-bold text-[#142033]"><TS>{x.t}</TS></p>
              <p className="m-0 mt-0.5 text-[13.5px] text-[#4A4943]"><TS>{x.d}</TS></p>
            </li>
          ))}
        </ul>
      </section>

      {/* Cómo funciona */}
      <section className="mx-auto max-w-[1280px] px-4 pt-14 lg:px-16">
        <Titulo eyebrow="Cómo funciona"><TS>De tu archivo al G-code en 4 pasos</TS></Titulo>
        <ol className="m-0 mt-6 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 lg:grid-cols-4">
          {PASOS.map((x, i) => (
            <li key={x.t} className="relative rounded-[14px] border border-[#E7E4DC] bg-white p-5">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#C2560A] text-[16px] font-bold text-white">{i + 1}</span>
              <p className="m-0 mt-3 text-[16px] font-bold text-[#1B1B18]"><TS>{x.t}</TS></p>
              <p className="m-0 mt-1 text-[14px] leading-relaxed text-[#4A4943]"><TS>{x.d}</TS></p>
            </li>
          ))}
        </ol>
        <div className="mt-5 flex flex-wrap gap-3">
          <LocalizedClientLink href="/cam/lab" className={PRIMARIO}><TS>Probar ahora</TS></LocalizedClientLink>
        </div>
      </section>

      {/* Modos */}
      <section className="mx-auto max-w-[1280px] px-4 pt-14 lg:px-16">
        <Titulo eyebrow="Modos del laboratorio"><TS>Aprender, probar y preparar</TS></Titulo>
        <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
          {MODOS.map((m) => (
            <div key={m.t} className="flex flex-col rounded-[16px] border border-[#E7E4DC] bg-white p-6">
              <span className="flex h-11 w-11 items-center justify-center rounded-[12px] bg-[#FDEEE1] text-[#B34D07]">
                <ServicioIcono nombre={m.icono} size={24} />
              </span>
              <h3 className="mt-3 text-[20px] font-bold text-[#1B1B18]"><TS>{m.t}</TS></h3>
              <ul className="m-0 mt-2 flex flex-1 list-none flex-col gap-1.5 p-0 text-[14px] text-[#4A4943]">
                {m.puntos.map((pt) => (
                  <li key={pt} className="flex gap-2">
                    <span className="text-[#1E7B3A]">✓</span>
                    <TS>{pt}</TS>
                  </li>
                ))}
              </ul>
              <LocalizedClientLink href={m.href} className={`${SECUNDARIO} mt-5 self-start`}><TS>{m.cta}</TS></LocalizedClientLink>
            </div>
          ))}
        </div>
      </section>

      {/* Las tres herramientas */}
      <section className="mx-auto max-w-[1280px] px-4 pt-14 lg:px-16">
        <Titulo eyebrow="Elige por dónde entrar"><TS>Tres herramientas, según tu pieza</TS></Titulo>
        <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
          {HERRAMIENTAS.map((h) => (
            <div key={h.t} className="flex flex-col rounded-[16px] border border-[#E7E4DC] bg-white p-6">
              <h3 className="text-[19px] font-bold text-[#1B1B18]"><TS>{h.t}</TS></h3>
              <dl className="m-0 mt-3 flex flex-1 flex-col gap-2 text-[14px]">
                {[
                  ["Acepta", h.acepta],
                  ["Hace", h.hace],
                  ["Entrega", h.entrega],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-[12px] font-semibold uppercase tracking-wide text-[#6B6A63]"><TS>{k}</TS></dt>
                    <dd className="m-0 text-[#1B1B18]"><TS>{v}</TS></dd>
                  </div>
                ))}
              </dl>
              <LocalizedClientLink href={h.href} className={`${PRIMARIO} mt-5`}><TS>{h.cta}</TS></LocalizedClientLink>
            </div>
          ))}
        </div>
      </section>

      {/* Ejemplos */}
      <section className="mx-auto max-w-[1280px] px-4 pt-14 lg:px-16">
        <Titulo eyebrow="Ejemplos" id="ejemplos"><TS>Lo que puedes simular y preparar hoy</TS></Titulo>
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Ejemplo
            titulo="Relieve en madera · 3 ejes"
            texto="Desbaste y acabado de un relieve: aquí va a la mitad, con el material ya retirado. 3:57 min estimados."
            href="/cam/lab?muestra=relief"
            cta="Abrir esta pieza"
            real
          >
            <Image src="/laboratorio-cam/simulacion-relieve-3-ejes.webp" alt="Simulación de desbaste de un relieve en 3 ejes, a la mitad del proceso" width={820} height={927} className="h-56 w-full rounded-[12px] object-cover object-center" sizes="(min-width: 1024px) 400px, 100vw" />
          </Ejemplo>
          <Ejemplo
            titulo="Columna salomónica · 4.º eje simultáneo"
            texto="La pieza gira mientras la fresa avanza: desbaste y acabado en espiral. 22:13 min estimados."
            href="/cam/lab?muestra=column"
            cta="Abrir esta pieza"
            real
          >
            <Image src="/laboratorio-cam/trayectoria-columna-4-ejes.webp" alt="Trayectoria en espiral de 4.º eje simultáneo sobre una columna salomónica" width={820} height={927} className="h-56 w-full rounded-[12px] object-cover object-center" sizes="(min-width: 1024px) 400px, 100vw" />
          </Ejemplo>
          <Ejemplo titulo="Corte de contorno en MDF · 2.5D" texto="Contorno por fuera, barrenos por dentro, compensado a tu fresa y con pestañas para que no se suelte." href="/cam/subir" cta="Subir mi DXF">
            <VistaContornoMdf />
          </Ejemplo>
          <Ejemplo titulo="Placa de aluminio · 2.5D" texto="Elige aluminio y la fresa: las pasadas se reparten según el espesor y lo que aguanta el material." href="/cam/subir" cta="Subir mi DXF">
            <VistaPlacaAluminio />
          </Ejemplo>
          <Ejemplo titulo="Columna salomónica · torno 4 ejes" texto="Arma la pieza por tramos, agrega la espiral y descarga el G-code para Mach3 o Mach4." href="/cam/torno" cta="Diseñar en el torno">
            <VistaColumnaTorno />
          </Ejemplo>
          <div className="flex flex-col justify-center rounded-[16px] bg-[#FDEEE1] p-6">
            <h3 className="text-[19px] font-bold text-[#1B1B18]"><TS>¿Tu pieza es otra?</TS></h3>
            <p className="mt-1 text-[14px] leading-relaxed text-[#4A4943]"><TS>Súbela y simúlala. Si prefieres no hacerlo tú, un especialista te prepara el programa.</TS></p>
            <div className="mt-4 flex flex-wrap gap-2">
              <LocalizedClientLink href="/cam/lab" className={PRIMARIO}><TS>Simular mi pieza</TS></LocalizedClientLink>
              <LocalizedClientLink href="/cam/lab#precios" className={SECUNDARIO}><TS>Ver servicio</TS></LocalizedClientLink>
            </div>
          </div>
        </div>
      </section>

      {/* Hoy y lo que sigue */}
      <section className="mx-auto max-w-[1280px] px-4 pt-14 lg:px-16">
        <Titulo eyebrow="Sin letras chiquitas"><TS>Lo que hace hoy y lo que sigue</TS></Titulo>
        <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-[16px] border border-[#CFE6D6] bg-[#F1F9F3] p-6">
            <p className="m-0 text-[16px] font-bold text-[#14683F]"><TS>Ya funciona</TS></p>
            <ul className="m-0 mt-2 flex list-none flex-col gap-1.5 p-0 text-[14px] text-[#1B1B18]">
              {[
                "Simulación 3D con remoción de material y colisiones",
                "Estrategias de 3 ejes y 4.º eje simultáneo con desbaste previo",
                "Tiempo estimado, metros de corte y líneas de G-code",
                "CAM 2D: contornos, cajeado, grabado en V, barrenado y láser, desde DXF o SVG",
                "Tus máquinas y fresas guardadas en tu cuenta",
                "Torno con eje rotativo: balaustres, patas y columnas",
                "Rampas de entrada y pasada de acabado en el 2D",
                "Acomodar copias de una pieza en la hoja",
                `G-code para ${CONTROLADORES.join(", ")}`,
              ].map((x) => (
                <li key={x} className="flex gap-2"><span className="text-[#1E7B3A]">✓</span><TS>{x}</TS></li>
              ))}
            </ul>
          </div>
          <div className="rounded-[16px] border border-[#E7E4DC] bg-white p-6">
            <p className="m-0 text-[16px] font-bold text-[#6B5A2E]"><TS>En desarrollo</TS></p>
            <ul className="m-0 mt-2 flex list-none flex-col gap-1.5 p-0 text-[14px] text-[#4A4943]">
              {["Anidar piezas distintas en la misma hoja", "Simulación con remoción de material en el 2D"].map((x) => (
                <li key={x} className="flex gap-2"><span className="text-[#B38A2E]">○</span><TS>{x}</TS></li>
              ))}
            </ul>
            <p className="mt-3 text-[13px] text-[#6B6A63]">
              <TS>La simulación es de referencia: antes de cortar revisa el cero de pieza, las herramientas y la sujeción, y corre
              el programa en vacío con avance reducido.</TS>
            </p>
          </div>
        </div>
      </section>

      {/* Preguntas */}
      <section className="mx-auto max-w-[920px] px-4 pt-14 lg:px-16">
        <Titulo eyebrow="Preguntas frecuentes"><TS>Antes de empezar</TS></Titulo>
        <div className="mt-5 flex flex-col gap-3">
          {PREGUNTAS.map((q) => (
            <details key={q.p} className="rounded-[12px] border border-[#E7E4DC] bg-white p-4">
              <summary className="cursor-pointer text-[15px] font-semibold text-[#1B1B18]"><TS>{q.p}</TS></summary>
              <p className="mt-2 text-[14px] leading-relaxed text-[#4A4943]"><TS>{q.r}</TS></p>
            </details>
          ))}
        </div>
      </section>

      <div className="mx-auto max-w-[1280px] px-4 lg:px-16">
        <CtaHerramienta tipo="cnc" />
      </div>

      {/* Cierre */}
      <section className="mx-auto max-w-[1280px] px-4 pb-16 pt-14 lg:px-16">
        <div className="flex flex-col items-start gap-4 rounded-[18px] bg-[#142033] p-7 text-white lg:flex-row lg:items-center lg:justify-between lg:p-9">
          <div>
            <h2 className="text-[24px] font-bold"><TS>Valida tu pieza antes de cortarla</TS></h2>
            <p className="mt-1 text-[15px] text-white/75"><TS>Simula gratis en tu navegador; con tu cuenta descargas 5 programas al mes. Y si no tienes máquina, te la fabricamos.</TS></p>
          </div>
          <div className="flex flex-wrap gap-3">
            <LocalizedClientLink href="/cam/lab" className={PRIMARIO}><TS>Entrar al laboratorio</TS></LocalizedClientLink>
            <LocalizedClientLink href="/fabricacion" className={`${BOTON} border border-white/40 text-white hover:bg-white hover:text-[#142033]`}>
              <TS>Te fabricamos la pieza</TS>
            </LocalizedClientLink>
          </div>
        </div>
      </section>
    </main>
  )
}

function Ejemplo({
  titulo,
  texto,
  href,
  cta,
  real,
  children,
}: {
  titulo: string
  texto: string
  href: string
  cta: string
  real?: boolean
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col rounded-[16px] border border-[#E7E4DC] bg-white p-4">
      <div className="relative">
        {children}
        <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-semibold text-[#6B6A63]">
          <TS>{real ? "Captura real" : "Vista conceptual"}</TS>
        </span>
      </div>
      <h3 className="mt-3 text-[17px] font-bold text-[#1B1B18]"><TS>{titulo}</TS></h3>
      <p className="m-0 mt-1 flex-1 text-[14px] leading-relaxed text-[#4A4943]"><TS>{texto}</TS></p>
      <LocalizedClientLink href={href} className="mt-3 text-[14px] font-semibold text-[#B34D07] hover:underline">
        <TS>{cta}</TS> →
      </LocalizedClientLink>
    </div>
  )
}

// Título y descripción en el idioma de la página (src/i18n/servidor.ts)
export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}
