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

    const alDescargar = () => {
      let ultimo = 0
      try {
        ultimo = Number(localStorage.getItem(LLAVE) || 0)
      } catch {}
      if (Date.now() - ultimo < DIA_MS) return
      try {
        localStorage.setItem(LLAVE, String(Date.now()))
      } catch {}
      // Un respiro para que la descarga arranque antes de mostrar el banner
      window.setTimeout(() => setVisible(true), 800)
    }
    window.addEventListener(EVENTO_DESCARGA, alDescargar)

    return () => {
      HTMLAnchorElement.prototype.click = original
      window.removeEventListener(EVENTO_DESCARGA, alDescargar)
    }
  }, [])

  if (!visible) return null
  // Junto al café, lo que HETNA ofrece (Cotizador, CAM, fabricar, muebles…): OfertasHetna
  return (
    <InvitaCafe variante="banner" onCerrar={() => setVisible(false)}>
      <OfertasHetna origen={origen} compacta />
    </InvitaCafe>
  )
}
