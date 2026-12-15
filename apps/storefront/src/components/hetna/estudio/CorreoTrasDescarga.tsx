"use client"

// Después de la primera descarga en una herramienta que no trae su propio
// "Mándamelo por correo": una tarjeta abajo que ofrece mandarse la liga de la
// herramienta y cómo fabricarlo (estas herramientas no guardan el diseño). Con su permiso entra al Reactivador de estimados
// (correo a los 2 y 7 días; se detiene si manda su solicitud o se da de baja).
// Sale una vez por herramienta y por sesión, y se cierra con la ✕.
import { useEffect, useState } from "react"

import { MandarDisenoCorreo } from "@/components/hetna/estudio/MandarDisenoCorreo"
import { T } from "@/components/hetna/i18n/Idioma"

export function CorreoTrasDescarga({ herramienta, servicio }: { herramienta: string; servicio?: string }) {
  const [ver, setVer] = useState(false)
  const clave = `hetna-correo-tras-descarga:${herramienta}`

  useEffect(() => {
    try {
      if (sessionStorage.getItem(clave)) return
    } catch {
      /* sin sessionStorage: se ofrece igual */
    }
    const alClic = (e: MouseEvent) => {
      if (!(e.target as Element | null)?.closest?.("a[download]")) return
      // la herramienta ya tiene su propio botón: no se repite
      if (document.querySelector("[data-mandar-correo]")) return
      try {
        sessionStorage.setItem(clave, "1")
      } catch {
        /* nada */
      }
      document.removeEventListener("click", alClic, true)
      // después de que el navegador arranque la descarga
      setTimeout(() => setVer(true), 600)
    }
    document.addEventListener("click", alClic, true)
    return () => document.removeEventListener("click", alClic, true)
  }, [clave])

  if (!ver) return null
  return (
    <div
      role="region"
      aria-label="Mándate tu diseño por correo"
      data-sin-deshacer
      className="fixed inset-x-3 bottom-3 z-50 [html[data-cookies-abierto]_&]:bottom-[112px] mx-auto max-w-[420px] rounded-[12px] border border-[#2B3648] bg-[#0F1520] p-4 text-[#C9D2DF] shadow-2xl sm:left-4 sm:right-auto sm:mx-0"
    >
      <button
        type="button"
        onClick={() => setVer(false)}
        aria-label="Cerrar"
        className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-full text-[18px] text-white/60 hover:bg-white/10 hover:text-white"
      >
        ×
      </button>
      <p className="m-0 pr-8 text-[14.5px] font-semibold text-white"><T>¿No tienes máquina para cortarlo?</T></p>
      <p className="m-0 mt-1 text-[13px] leading-relaxed">
        <T>Te mandamos por correo cómo fabricarlo: subes el archivo que descargaste y talleres verificados te mandan su propuesta sin costo; tú eliges.</T>
      </p>
      <MandarDisenoCorreo herramienta={herramienta} archivo={herramienta} servicio={servicio} abiertoInicial />
    </div>
  )
}
