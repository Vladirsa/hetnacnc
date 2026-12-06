// Pasa por ImagenSegura: estas direcciones vienen de la base o del
// navegador, y next/image TRUENA con las que no empiezan en "/" o
// "https://" (una vista previa "blob:", por ejemplo).
import { TS } from "@/i18n/TS"
import { ImagenSegura as Image } from '@/components/hetna/ImagenSegura'
import { HttpTypes } from "@medusajs/types"
import { htmlSeguro } from "@/lib/seguridad/html-seguro"
import { SellerDTO } from "@mercurjs/types"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"

import { Chat } from "../Chat/Chat"

export const SellerHeading = ({
  seller,
  user,
}: {
  header?: boolean
  seller: SellerDTO
  user: HttpTypes.StoreCustomer | null
}) => {
  const s = seller as any
  const foto: string | undefined = s.photo || s.logo || s.image || undefined
  const ubicacion = [s.city || s.address?.city, s.state || s.address?.province].filter(Boolean).join(", ")
  // Una fecha que no se puede leer salía como «Invalid Date»: mejor nada
  const fechaAlta = seller.created_at ? new Date(seller.created_at as any) : null
  const desde =
    fechaAlta && Number.isFinite(fechaAlta.getTime())
      ? fechaAlta.toLocaleDateString("es-MX", { month: "long", year: "numeric" })
      : null

  return (
    <div className="border-b border-[#E7E4DC]">
      <div className="h-[110px] md:h-[160px] bg-gradient-to-br from-[#142033] via-[#1B2A42] to-[#C2560A]" />
      <div className="px-5 md:px-8 pb-5">
        <div className="flex flex-col md:flex-row md:items-end gap-4 -mt-12 md:-mt-14">
          <span className={`w-24 h-24 md:w-28 md:h-28 rounded-2xl ring-4 ring-white ${foto ? "bg-white" : "bg-[#C2560A]"} text-white text-[40px] font-bold flex items-center justify-center overflow-hidden shrink-0`}>
            {foto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <Image src={foto} alt={seller.name} className="w-full h-full object-contain p-1.5" width={300} height={300} />
            ) : (
              (seller.name?.trim()[0] || "?").toUpperCase()
            )}
          </span>
          <div className="flex-1 min-w-0 md:pb-1">
            <h1 className="m-0 text-[24px] md:text-[28px] font-bold text-[#1B1B18] leading-tight"><TS>{seller.name}</TS></h1>
            <p className="m-0 mt-1 text-[14px] text-[#6B6A63] flex flex-wrap gap-x-3 gap-y-1">
              {s.handle && <span>@<TS>{s.handle}</TS></span>}
              {ubicacion && <span>📍 <TS>{ubicacion}</TS></span>}
              {desde && <span><TS>En HETNA desde</TS> <TS>{desde}</TS></span>}
            </p>
          </div>
          <div className="md:pb-1">
            {user ? (
              <Chat user={user} seller={seller} buttonClassNames="uppercase h-10" variant="filled" buttonSize="small" />
            ) : (
              <LocalizedClientLink
                href="/login"
                className="inline-flex items-center justify-center bg-[#C2560A] hover:bg-[#A84A08] text-white font-semibold px-5 h-10 rounded-full text-[14px]"
              >
                <TS>Inicia sesión para contactar</TS>
              </LocalizedClientLink>
            )}
          </div>
        </div>
        {seller.description ? (
          <p
            dangerouslySetInnerHTML={{ __html: htmlSeguro(seller.description) }}
            className="label-md mt-5 max-w-[760px] text-[#44433D] leading-relaxed"
          />
        ) : null}
      </div>
    </div>
  )
}
