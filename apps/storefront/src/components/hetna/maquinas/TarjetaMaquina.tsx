import Image from "next/image"

import { TS } from "@/i18n/TS"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { datosTarjeta, pesos, rutaModelo, type ResumenMaquina } from "@/lib/maquinas/datos"
import { BotonComparar } from "./Comparar"

// Tarjeta de una máquina en el catálogo: foto, nombre, 3 datos clave, precio más bajo,
// cuántos vendedores la ofrecen, entrega y el botón "Comparar".
export function TarjetaMaquina({ m }: { m: ResumenMaquina }) {
  const datos = datosTarjeta(m)
  return (
    <div className="group flex flex-col overflow-hidden rounded-2xl border border-[#E7E4DC] bg-white hover:border-[#C2560A]">
      <LocalizedClientLink href={rutaModelo(m)} className="relative block aspect-[4/3] bg-white">
        {m.thumbnail ? (
          <Image src={m.thumbnail} alt={m.titulo} fill sizes="(max-width: 640px) 100vw, 33vw" className="object-contain p-3" />
        ) : (
          <div className="flex h-full items-center justify-center text-[40px] text-[#C9C3B6]">⚙️</div>
        )}
        {m.fabricado_mexico && (
          <span className="absolute left-2 top-2 rounded-full bg-[#1E7A52] px-2.5 py-0.5 text-[11.5px] font-bold text-white">🇲🇽 <TS>Fabricado en México</TS></span>
        )}
      </LocalizedClientLink>
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <LocalizedClientLink href={rutaModelo(m)} className="text-[16px] font-bold leading-snug text-[#142033] group-hover:text-[#B34D07]">{m.titulo}</LocalizedClientLink>
        {datos.length > 0 && <p className="m-0 text-[13px] text-[#6B675C]">{datos.map((d, i) => <span key={i}>{i > 0 && " · "}<TS>{d}</TS></span>)}</p>}
        <div className="mt-auto pt-2">
          <p className="m-0 text-[12px] text-[#6B675C]"><TS>{m.vendedores > 1 ? "Desde" : "Precio"}</TS></p>
          <p className="m-0 text-[20px] font-extrabold text-[#142033]">{pesos(m.precio)} <span className="text-[12px] font-normal text-[#6B675C]">MXN</span></p>
          <p className="m-0 text-[12.5px] text-[#40403A]">
            <TS>{m.vendedores === 1 ? "1 vendedor" : `${m.vendedores} vendedores la ofrecen`}</TS>
            {m.entrega_min != null && Number.isFinite(m.entrega_min) && <> · <TS>{m.entrega_min <= 3 ? "Entrega inmediata" : `Entrega en ${m.entrega_min} días`}</TS></>}
          </p>
        </div>
        <div className="flex items-center justify-between pt-2">
          <BotonComparar handle={m.handle} titulo={m.titulo} categoria={m.categoria} />
          {m.ciudades[0] && <span className="text-[12px] text-[#6B675C]">📍 {m.ciudades[0]}{m.ciudades.length > 1 ? ` +${m.ciudades.length - 1}` : ""}</span>}
        </div>
      </div>
    </div>
  )
}
