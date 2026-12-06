"use client"

import { useId, useState, type ChangeEvent } from "react"

import { T } from "@/components/hetna/i18n/Idioma"

// Selector de archivo en español. El <input type="file"> del navegador dice
// "Choose File / No file chosen" según el idioma del sistema, no el de la
// página (ronda 3 con 20 celulares: tres personas lo vieron en inglés). Aquí
// el input queda oculto pero accesible (sr-only, enfocable con el teclado) y
// lo que se ve es un botón y el nombre del archivo elegido.
export function ElegirArchivo({
  accept,
  multiple = false,
  disabled = false,
  onChange,
  texto = "Elegir archivo",
  oscuro = false,
  className = "",
  id,
  ...resto
}: {
  accept?: string
  multiple?: boolean
  disabled?: boolean
  onChange: (e: ChangeEvent<HTMLInputElement>) => void
  texto?: string
  /** Para fondos oscuros (los generadores y el CAM) */
  oscuro?: boolean
  className?: string
  id?: string
  "aria-label"?: string
  capture?: "user" | "environment"
}) {
  const auto = useId()
  const idInput = id || `archivo-${auto}`
  const [nombres, setNombres] = useState<string[]>([])

  const cambiar = (e: ChangeEvent<HTMLInputElement>) => {
    const lista = Array.from(e.target.files || []).map((f) => f.name)
    setNombres(lista)
    onChange(e)
  }

  const elegido =
    nombres.length === 0 ? null : nombres.length === 1 ? nombres[0] : `${nombres.length} archivos`

  return (
    <span className={`inline-flex flex-wrap items-center gap-x-3 gap-y-1 ${className}`}>
      <input
        id={idInput}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        onChange={cambiar}
        className="peer sr-only"
        {...resto}
      />
      <label
        htmlFor={idInput}
        className={`inline-flex min-h-[40px] cursor-pointer items-center rounded-[8px] px-3.5 py-2 text-[13px] font-semibold peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#C2560A] ${
          disabled ? "cursor-not-allowed opacity-60" : ""
        } ${oscuro ? "bg-white text-[#142033] hover:bg-[#E9ECF5]" : "bg-[#142033] text-white hover:bg-[#22324D]"}`}
      >
        <T>{texto}</T>
      </label>
      <span className={`min-w-0 truncate text-[13px] ${oscuro ? "text-[#C9D2E0]" : "text-[#4A4943]"}`}>
        {elegido ? elegido : <T>Ningún archivo elegido</T>}
      </span>
    </span>
  )
}
