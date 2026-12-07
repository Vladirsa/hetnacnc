"use client"

import { T } from "@/components/hetna/i18n/Idioma"
import { conPais, usePais } from "@/lib/hetna/con-pais"
import { RESPUESTA_ENVIO_EUA } from "@/lib/hetna/respuestas-confianza"

/**
 * Sólo en /us. Decisión del dueño (dic 2026): sí se envía a Estados Unidos con
 * el cotizador de Skydropx; el costo y el plazo los determina la paquetería.
 * No promete costos ni días (ronda 4: Diego no sabía si le llegaba).
 */
export function AvisoEnvioFueraMexico({ className = "" }: { className?: string }) {
  const pais = usePais()
  if (pais === "mx") return null
  return (
    <p className={`m-0 rounded-[10px] border border-[#F2C9A5] bg-[#FFF8F1] px-3 py-2 text-[12.5px] leading-snug text-[#5A3A1E] ${className}`}>
      <T>¿Envían a Estados Unidos?</T> <T>{RESPUESTA_ENVIO_EUA}</T>{" "}
      <a href={conPais(pais, "/mx/servicios/envios-hetna#estados-unidos")} className="font-semibold text-[#C2560A] underline">
        <T>Cómo funcionan los envíos</T>
      </a>
    </p>
  )
}
