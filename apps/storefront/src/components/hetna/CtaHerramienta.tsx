// Siguiente paso en las herramientas gratis (17 dic 2026). GA4 del 7 al 16 dic:
// ChatGPT es la fuente número 1 del sitio (64 de 227 visitas) y casi todas caen en
// el Simulador CNC, Planos y el Laboratorio CAM. Usan la herramienta y se van sin
// ver que en HETNA también se compra y se manda fabricar. Esta franja se lo dice.
// Los clics se miden como clic_cta_herramienta (lib/analytics/events.ts).
import { TS } from "@/i18n/TS"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"

type Opcion = { href: string; titulo: string; texto: string }

const OPCIONES: Record<"planos" | "cnc", { titulo: string; opciones: Opcion[] }> = {
  planos: {
    titulo: "¿No tienes router CNC? Te lo cortamos",
    opciones: [
      { href: "/cotizar?servicio=Corte%20CNC", titulo: "Pide que un taller te lo corte", texto: "Sube el plano y recibe propuestas con precio y envío." },
      { href: "/cotizar/router-cnc", titulo: "Cotizar corte en router CNC", texto: "Responde unas preguntas y recibe propuestas de talleres." },
      { href: "/tienda/disenos-digitales", titulo: "Más diseños listos para cortar", texto: "DXF y STL que descargas al momento." },
    ],
  },
  cnc: {
    titulo: "Del simulador a tu máquina",
    opciones: [
      { href: "/categories", titulo: "Fresas, herramientas y material", texto: "Lo que usas en tu máquina, en la tienda de HETNA." },
      { href: "/maquinas", titulo: "Máquinas CNC", texto: "Routers, láser y plasma para tu taller." },
      { href: "/cotizar", titulo: "¿Sin máquina? Un taller te lo fabrica", texto: "Publica tu pieza gratis y compara propuestas." },
    ],
  },
}

// «oscuro» es para las pantallas de los estudios: usa los grises del estudio, que el tema claro sí voltea a blanco
// (con los azules marino fijos el texto se perdía al elegir fondo blanco).
export function CtaHerramienta({ tipo, oscuro = false }: { tipo: keyof typeof OPCIONES; oscuro?: boolean }) {
  const { titulo, opciones } = OPCIONES[tipo]
  return (
    <section
      aria-label={titulo}
      className={`mt-8 rounded-2xl border p-5 sm:p-6 ${oscuro ? "border-[#2B3648] bg-[#111722]" : "border-[#E7E4DC] bg-[#FAF9F6]"}`}
    >
      <h2 className={`m-0 text-[18px] font-bold ${oscuro ? "text-white" : "text-[#142033]"}`}><TS>{titulo}</TS></h2>
      <ul className="mt-3 grid list-none gap-3 p-0 sm:grid-cols-3">
        {opciones.map((o) => (
          <li key={o.href}>
            <LocalizedClientLink
              href={o.href}
              data-evento="clic_cta_herramienta"
              data-evento-detalle={`${tipo}:${o.href}`}
              className={`flex h-full flex-col rounded-xl border p-4 transition ${
                oscuro ? "border-[#2B3648] bg-[#0D1015] hover:border-[#F28A3C]" : "border-[#E7E4DC] bg-white hover:border-[#C2560A]"
              }`}
            >
              <span className={`font-bold ${oscuro ? "text-[#F28A3C]" : "text-[#B34D07]"}`}><TS>{o.titulo}</TS> →</span>
              <span className={`mt-1 text-[13.5px] ${oscuro ? "text-[#C9CED6]" : "text-[#40403A]"}`}><TS>{o.texto}</TS></span>
            </LocalizedClientLink>
          </li>
        ))}
      </ul>
    </section>
  )
}
