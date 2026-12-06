"use client"

import { T } from "@/components/hetna/i18n/Idioma"
import { conPais, usePais } from "@/lib/hetna/con-pais"

/**
 * Sólo en /us: los talleres están en México y no hay una política de envío a
 * EUA publicada (ronda 3: Diego y Sam no sabían si les llegaba). No promete
 * nada: pide escribir antes de comprar.
 */
export function AvisoEnvioFueraMexico({ className = "" }: { className?: string }) {
  const pais = usePais()
  if (pais === "mx") return null
  return (
    <p className={`m-0 rounded-[10px] border border-[#F2C9A5] bg-[#FFF8F1] px-3 py-2 text-[12.5px] leading-snug text-[#5A3A1E] ${className}`}>
      <T>Envíos fuera de México: escríbenos antes de pedir.</T>{" "}
      <a href={conPais(pais, "/mx/contacto")} className="font-semibold text-[#C2560A] underline">
        <T>Contáctanos</T>
      </a>
    </p>
  )
}
