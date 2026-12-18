// Portada del inicio (auditoría de mejoras del 14 nov 2026, tarea 3): un solo
// héroe fijo, sin carrusel ni rotación, con una acción principal. En los
// primeros 5 segundos se entiende qué es HETNA CNC, para quién es y qué hacer.
//
// Antes: carrusel de 4 diapositivas donde competían "Explorar", "Cotizar" y
// "Vende con nosotros". "Vende con nosotros" ahora vive en su propia sección,
// más abajo (VenderConNosotros en HetnaHome).
import { TS } from "@/i18n/TS"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { EMPRESA } from "@/lib/hetna/empresa"

const PASOS = [
  { n: "1", t: "Describe tu pieza", d: "Medidas, material y tu archivo, si lo tienes" },
  { n: "2", t: "Recibe propuestas", d: "Talleres de México te cotizan" },
  { n: "3", t: "Elige y paga seguro", d: "Dentro de HETNA, con seguimiento" },
]

export default function HeroFijo() {
  return (
    <section
      className="relative overflow-hidden bg-[#142033] text-white"
      style={{
        backgroundImage:
          "radial-gradient(ellipse at 85% 20%, rgba(194,86,10,0.35), transparent 55%), radial-gradient(circle, rgba(255,255,255,0.06) 1px, transparent 1px)",
        backgroundSize: "auto, 22px 22px",
      }}
      aria-label="Portada de HETNA CNC"
      data-testid="hero-fijo"
    >
      <div className="mx-auto flex max-w-[1280px] items-center gap-10 px-4 pb-5 pt-5 md:pb-8 md:pt-8 lg:px-16 lg:pb-9 lg:pt-9">
        <div className="flex flex-1 flex-col gap-3 md:gap-4">
          <h1 className="font-display m-0 text-[22px] font-bold leading-[1.12] tracking-[-0.015em] md:text-[34px] lg:text-[40px] lg:tracking-[-0.02em]">
            <TS>Fabricación CNC a medida en México</TS>
          </h1>
          <p className="m-0 hidden max-w-[560px] text-[15px] leading-[1.55] text-[#C9D2E0] sm:block md:text-[17px]">
            <TS>Cotiza tu pieza sin registro: corte láser, router, plasma, maquinado e impresión 3D con talleres de todo
            México.</TS>
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 md:mt-1">
            <LocalizedClientLink
              href="/cotizar"
              className="rounded-[12px] bg-[#C2560A] px-5 py-3 text-[15px] font-bold text-white shadow-[0_10px_24px_-10px_rgba(217,96,11,0.9)] hover:bg-[#A84A08] md:px-7 md:py-4 md:text-[17px]"
              data-testid="hero-accion-principal"
            >
              <TS>Cotiza tu pieza en 2 minutos</TS>
            </LocalizedClientLink>
            <LocalizedClientLink
              href="/categories?tipo=disenos"
              className="inline-block py-2 text-[14px] font-semibold text-white underline decoration-white/40 underline-offset-4 hover:decoration-white md:py-3 md:text-[15px]"
            >
              <TS>Ver diseños (hay gratis)</TS>
            </LocalizedClientLink>
            <LocalizedClientLink
              href="/cam/muebles?modo=guiado"
              className="inline-block py-2 text-[14px] font-semibold text-white underline decoration-white/40 underline-offset-4 hover:decoration-white md:py-3 md:text-[15px]"
              data-testid="hero-muebles"
            >
              <TS>Diseña tu mueble y mándalo a cortar</TS>
            </LocalizedClientLink>
          </div>
          <p className="m-0 hidden text-[13px] text-[#C9D2E0] sm:block">
            <a
              href={`https://wa.me/${EMPRESA.whatsapp}?text=${encodeURIComponent("Hola HETNA CNC, quiero cotizar una pieza")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-white hover:underline"
            >
              <TS>WhatsApp</TS> <TS>{EMPRESA.whatsappVisible}</TS>
            </a><TS>{" "}</TS>
            <TS>· Fabricación en México · Sin registro para cotizar</TS>
          </p>
        </div>
        <ol className="m-0 hidden w-[380px] shrink-0 list-none flex-col gap-3 p-0 lg:flex">
          {PASOS.map((p) => (
            <li key={p.n} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C2560A] text-[16px] font-bold">
                {p.n}
              </span>
              <span>
                <span className="block text-[15px] font-bold"><TS>{p.t}</TS></span>
                <span className="block text-[13px] text-[#C9D2E0]"><TS>{p.d}</TS></span>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

/** "Vende con nosotros" fuera del héroe, en su propia franja. */
export function VenderConNosotros() {
  return (
    <section className="mx-4 my-10 flex flex-col items-start justify-between gap-4 rounded-[20px] border border-[#E7E4DC] bg-white px-6 py-6 lg:mx-16 lg:flex-row lg:items-center lg:px-10">
      <div>
        <p className="m-0 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-[#C2560A]"><TS>Para talleres</TS></p>
        <h2 className="font-display m-0 mt-1 text-[22px] font-bold text-[#142033]"><TS>¿Tienes un taller CNC? Vende con nosotros</TS></h2>
        <p className="m-0 mt-1 max-w-[620px] text-[14px] text-[#6B675C]">
          <TS>Recibe solicitudes de clientes de todo México y cotiza desde tu panel. Los primeros talleres entran como Taller
          Fundador.</TS>
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap gap-3">
        <LocalizedClientLink href="/talleres/unete" className="rounded-[10px] bg-[#142033] px-5 py-3 text-[14.5px] font-semibold text-white hover:brightness-110">
          <TS>Vende con nosotros</TS>
        </LocalizedClientLink>
        <LocalizedClientLink href="/talleres/fundadores" className="rounded-[10px] border border-[#142033] px-5 py-3 text-[14.5px] font-semibold text-[#142033]">
          <TS>Taller Fundador</TS>
        </LocalizedClientLink>
      </div>
    </section>
  )
}
