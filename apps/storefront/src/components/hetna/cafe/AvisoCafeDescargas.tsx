"use client"

import { useEffect, useState } from "react"

import { InvitaCafe } from "./InvitaCafe"
import { OfertasHetna, type OrigenDescarga } from "./OfertasHetna"

// Muestra "Invítanos un café" después de una descarga en los estudios 2D/3D.
//
// Las herramientas tienen ~30 botones de descarga que arman un <a download> y
// llaman a .click() (muchas veces sin pegarlo a la página). En vez de tocar
// cada uno, aquí se envuelve HTMLAnchorElement.prototype.click una sola vez:
// si el enlace trae el atributo download, se hace el clic de siempre y luego
// se avisa con el evento "hetna:descarga". Al recibirlo sale el banner, como
// mucho una vez cada 24 horas (marca de tiempo en localStorage). Al desmontar
// se deja el método original.
const LLAVE = "hetna_cafe_visto"
const DIA_MS = 24 * 60 * 60 * 1000
export const EVENTO_DESCARGA = "hetna:descarga"
export const MARCA_SIN_CUENTA = "__hetnaDescargaSinCuenta"
function descargaBloqueada(): boolean {
  try {
    return Boolean((window as unknown as Record<string, unknown>)[MARCA_SIN_CUENTA])
  } catch {
    return false
  }
}

export function AvisoCafeDescargas({ origen = "herramienta" }: { origen?: OrigenDescarga }) {
  const [visible, setVisible] = useState(false)
  const [aviso, setAviso] = useState("")

  useEffect(() => {
    const original = HTMLAnchorElement.prototype.click
    HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
      original.call(this)
      // Sin sesión (VistaPreviaSinCuenta) la descarga se ataja y no ocurre: el
      // café no debe salir antes del aviso de cuenta (ronda 5: Mariana, Paola, Kevin).
      if (descargaBloqueada()) return
      if (this.hasAttribute("download")) {
        try {
          window.dispatchEvent(new CustomEvent(EVENTO_DESCARGA, { detail: { archivo: this.getAttribute("download") || "" } }))
        } catch {}
      }
    }

    const alDescargar = (e: Event) => {
      // Confirmación visible (ronda 9: Kevin, Elena, Paola, Mariana no sabían si se bajó)
      const archivo = String((e as CustomEvent).detail?.archivo || "")
      const ext = (archivo.split(".").pop() || "").toUpperCase()
      setAviso(ext && ext.length <= 4 ? `Tu ${ext} se descargó` : "Tu archivo se descargó")
      window.setTimeout(() => setAviso(""), 3500)
      let ultimo = 0
      try {
        ultimo = Number(localStorage.getItem(LLAVE) || 0)
      } catch {}
      if (Date.now() - ultimo < DIA_MS) return
      try {
        localStorage.setItem(LLAVE, String(Date.now()))
      } catch {}
      // Un respiro para que la descarga arranque antes de mostrar el banner
      window.setTimeout(() => setVisible(true), 4000)
    }
    window.addEventListener(EVENTO_DESCARGA, alDescargar)

    return () => {
      HTMLAnchorElement.prototype.click = original
      window.removeEventListener(EVENTO_DESCARGA, alDescargar)
    }
  }, [])

  const toast = aviso ? (
    <div
      role="status"
      aria-live="polite"
      className="fixed left-1/2 top-20 z-[70] -translate-x-1/2 rounded-full bg-emerald-600 px-4 py-2 text-[14px] font-semibold text-white shadow-lg"
    >
      ✓ {aviso}
    </div>
  ) : null
  if (!visible) return toast
  // Junto al café, lo que HETNA ofrece (Cotizador, CAM, fabricar, muebles…): OfertasHetna
  return (
    <>
    {toast}
    <InvitaCafe variante="banner" onCerrar={() => setVisible(false)}>
      <OfertasHetna origen={origen} compacta />
    </InvitaCafe>
    </>
  )
}
