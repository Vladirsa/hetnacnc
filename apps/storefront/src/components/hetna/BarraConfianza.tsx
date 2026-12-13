import { TS } from "@/i18n/TS"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { Headphones, Package, Truck, Users } from "lucide-react"

const ITEMS = [
  {
    icono: Package,
    titulo: "Diseños y fabricación",
    texto: "Archivos gratis o desde $30 y piezas a la medida",
  },
  {
    icono: Users,
    titulo: "Talleres y proveedores",
    texto: "Conecta con profesionales CNC",
  },
  {
    icono: Truck,
    titulo: "Envíos a México",
    texto: "Compra desde cualquier estado",
  },
  {
    icono: Headphones,
    titulo: "Soporte en español",
    texto: "Atención y asesoría",
    // Ronda 3 (dic 2026): se veía como enlace y no llevaba a ningún lado
    href: "/contacto",
  },
]

export default function BarraConfianza() {
  return (
    <section
      aria-label="Por qué comprar en HETNA CNC"
      className="border-b border-[#E7E4DC] bg-white"
    >
      <ul className="m-0 grid max-w-[1280px] list-none grid-cols-2 gap-x-4 gap-y-3 px-4 py-3 lg:mx-auto lg:grid-cols-4 lg:gap-0 lg:px-16 lg:py-0">
        {ITEMS.map((it) => {
          const Ico = it.icono
          return (
            <li
              key={it.titulo}
              className="flex items-center gap-3 lg:justify-center lg:border-l lg:border-[#E7E4DC] lg:py-3.5 lg:first:border-l-0"
            >
              {(() => {
                const contenido = (
                  <>
                    <span className="shrink-0 text-[#C2560A]">
                      <Ico size={22} strokeWidth={1.75} />
                    </span>
                    <span className="flex flex-col leading-tight">
                      <span className={`text-[13px] font-semibold text-[#142033] ${"href" in it ? "underline decoration-[#C2560A]/40 underline-offset-2" : ""}`}>
                        <TS>{it.titulo}</TS>
                      </span>
                      <span className="text-[11.5px] text-[#6B6A63]"><TS>{it.texto}</TS></span>
                    </span>
                  </>
                )
                return "href" in it && it.href ? (
                  <LocalizedClientLink href={it.href} className="flex min-h-[44px] items-center gap-3">
                    {contenido}
                  </LocalizedClientLink>
                ) : (
                  contenido
                )
              })()}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
