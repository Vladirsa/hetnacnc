"use client"

// Botón ☀️/🌙 de la barra de los estudios: cambia el fondo entre negro (el de siempre) y blanco.
import { useT } from "@/components/hetna/i18n/Idioma"
import { useEffect } from "react"

import { aplicarTemaGuardado, escucharOtrasVentanas, fijarTemaClaro, useTemaClaro } from "@/lib/hetna/tema-estudio"

export function BotonTema() {
  const t = useT()
  const claro = useTemaClaro()
  useEffect(() => {
    aplicarTemaGuardado()
    return escucharOtrasVentanas()
  }, [])
  const texto = claro ? t("Cambiar a fondo negro") : t("Cambiar a fondo blanco")
  return (
    <button
      type="button"
      onClick={() => fijarTemaClaro(!claro)}
      aria-label={texto}
      title={texto}
      aria-pressed={claro}
      data-testid="boton-tema"
      className="boton-tema flex h-8 w-8 items-center justify-center rounded-[8px] text-[16px] text-white/65 hover:bg-white/10 hover:text-white"
    >
      <span aria-hidden>{claro ? "🌙" : "☀️"}</span>
    </button>
  )
}
