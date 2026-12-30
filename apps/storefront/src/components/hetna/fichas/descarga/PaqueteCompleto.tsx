// "Llévate el paquete completo", en la ficha de un diseño que también viene en un
// paquete. Sólo números reales: cuántos trae, cuánto cuesta y a cuánto sale cada uno.
import { TS } from "@/i18n/TS"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import Image from "@/lib/imagenes/Imagen"
import { convertToLocale } from "@/lib/helpers/money"
import type { Paquete } from "@/lib/hetna/paquete-diseno"

export function PaqueteCompleto({ paquete: p, precioSuelto }: { paquete: Paquete; precioSuelto?: number | null }) {
  const dinero = (n: number) => convertToLocale({ amount: n, currency_code: p.moneda })
  const cadaUno = p.precio / p.piezas
  const conviene = !!precioSuelto && cadaUno < precioSuelto
  // Si suelto sale igual o más barato, el paquete no se ofrece
  if (precioSuelto && !conviene) return null
  return (
    <LocalizedClientLink
      href={`/products/${p.handle}`}
      className="mt-4 flex items-center gap-3 rounded-xl border-2 border-[#C2560A] bg-[#FFF8F2] p-3 hover:bg-[#FDEEE1]"
      data-testid="paquete-completo"
    >
      {p.imagen && (
        <span className="relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-lg border border-[#E7E4DC] bg-white">
          <Image src={p.imagen} alt="" fill sizes="72px" className="object-cover" />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold leading-tight text-[#1E2329]"><TS>Llévate el paquete completo</TS></span>
        <span className="mt-0.5 block text-[13.5px] leading-snug text-[#3A414B]">
          <TS>{`${p.piezas} diseños por ${dinero(p.precio)}, incluido éste.`}</TS>
          {conviene && <b className="text-[#17803F]"> <TS>{`Cada uno sale en ${dinero(cadaUno)}.`}</TS></b>}
        </span>
      </span>
      <span className="shrink-0 text-[13.5px] font-bold text-[#B34D07]"><TS>Ver paquete →</TS></span>
    </LocalizedClientLink>
  )
}
