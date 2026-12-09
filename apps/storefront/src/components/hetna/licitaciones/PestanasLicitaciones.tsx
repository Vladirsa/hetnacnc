import { TS } from "@/i18n/TS"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"

// "Licitaciones" de la barra de abajo junta dos tableros: los trabajos que
// publican los clientes en HETNA (/trabajos) y las licitaciones públicas del
// gobierno (/licitaciones-gobierno). Cada uno sigue en su dirección (Google ya
// las conoce); estas pestañas pasan de uno a otro.
export function PestanasLicitaciones({ actual }: { actual: "abiertas" | "gobierno" }) {
  const pestana = (id: "abiertas" | "gobierno", href: string, texto: string) => {
    const activa = actual === id
    return (
      <LocalizedClientLink
        href={href}
        aria-current={activa ? "page" : undefined}
        className={`flex-1 rounded-full px-4 py-2 text-center text-[14px] font-semibold transition-colors sm:flex-none ${
          activa ? "bg-[#142033] text-white" : "text-[#4A4943] hover:bg-[#EFEDE6]"
        }`}
      >
        <TS>{texto}</TS>
      </LocalizedClientLink>
    )
  }
  return (
    <nav aria-label="Licitaciones" className="mb-4 flex gap-1 rounded-full border border-[#E7E4DC] bg-white p-1 sm:inline-flex">
      {pestana("abiertas", "/trabajos", "Abiertas en HETNA")}
      {pestana("gobierno", "/licitaciones-gobierno", "De gobierno")}
    </nav>
  )
}
