"use client"

// Botón «Instalar app» de la barra del CAM: sirve en escritorio (Chrome y Edge) y en Android.
// En iPhone/iPad explica el camino (Compartir → Agregar a pantalla de inicio). Si ya está instalada, no aparece.
import { useEffect, useState } from "react"
import { T } from "@/components/hetna/i18n/Idioma"
import { AYUDA_IOS, EVENTO_LISTO, hayAvisoInstalacion, instalarAhora, sistemaDe, yaEstaInstalada } from "@/lib/instalar-app"

export function InstalarApp() {
  const [listo, setListo] = useState(false)
  const [ios, setIos] = useState(false)
  const [ayuda, setAyuda] = useState(false)

  useEffect(() => {
    if (yaEstaInstalada()) return
    setIos(sistemaDe(navigator.userAgent) === "ios")
    const revisar = () => setListo(hayAvisoInstalacion())
    revisar()
    window.addEventListener(EVENTO_LISTO, revisar)
    return () => window.removeEventListener(EVENTO_LISTO, revisar)
  }, [])

  if (!listo && !ios) return null
  return (
    <span className="relative">
      <button
        type="button"
        onClick={() => (ios ? setAyuda((v) => !v) : void instalarAhora())}
        className="rounded-[8px] border border-[#F07A1A]/60 px-2.5 py-1.5 text-[12.5px] font-bold hover:bg-[#F07A1A]/15"
        style={{ color: "#F28A3C" }}
        title="Instala HETNA como app: abre en su propia ventana y con acceso directo"
      >
        <T>Instalar app</T>
      </button>
      {ios && ayuda && (
        <span role="status" className="absolute right-0 top-full z-50 mt-1 w-56 rounded-[8px] border border-white/15 bg-[#111722] p-2 text-[12px] font-normal text-white/80 shadow-xl">
          <T>{AYUDA_IOS}</T>
        </span>
      )}
    </span>
  )
}
