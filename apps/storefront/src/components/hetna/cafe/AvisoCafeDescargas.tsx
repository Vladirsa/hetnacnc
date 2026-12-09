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
// se avisa con el evento "hetna:descarga". Al recibirlo sale el aviso "✓ Tu
// DXF se descargó" y, como mucho una vez cada 24 horas (localStorage), la
// franja del café. Al desmontar se deja el método original.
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

// Cuántas descargas lleva en esta visita: el café sale hasta la segunda (o 8 s
// después de la primera), como franja que no tapa Fabrícamelo ni Cotizar (ronda 10).
let descargasVisita = 0

export function AvisoCafeDescargas({ origen = "herramienta", sinMenu = false }: { origen?: OrigenDescarga; sinMenu?: boolean }) {
  const [visible, setVisible] = useState(false)
  const [aviso, setAviso] = useState("")

  useEffect(() => {
    // Un clic de verdad en un <a download> también pasa por el listener de
    // documento: se avisa una sola vez por enlace en medio segundo.
    let ultimo: { a: EventTarget | null; t: number } = { a: null, t: 0 }
    const avisar = (a: HTMLAnchorElement) => {
      if (descargaBloqueada() || !a.hasAttribute("download")) return
      const ahora = Date.now()
      if (ultimo.a === a && ahora - ultimo.t < 500) return
      ultimo = { a, t: ahora }
      // nombre: el del atributo download o, si viene vacío, el final de la liga
      let archivo = a.getAttribute("download") || ""
      if (!archivo) {
        try {
          const u = new URL(a.href, window.location.href)
          archivo = u.pathname.split("/").pop() || ""
          const f = u.searchParams.get("formato")
          if (f) archivo = `archivo.${f.replace(/^svg_.*/, "svg")}`
        } catch {}
      }
      try {
        window.dispatchEvent(new CustomEvent(EVENTO_DESCARGA, { detail: { archivo } }))
      } catch {}
    }
    const original = HTMLAnchorElement.prototype.click
    HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
      original.call(this)
      // Sin sesión (VistaPreviaSinCuenta) la descarga se ataja y no ocurre: el
      // café no debe salir antes del aviso de cuenta (ronda 5: Mariana, Paola, Kevin).
      avisar(this)
    }
    // Los <a download> que toca el usuario (catálogo de cajas: ronda 10, Kevin
    // no vio el aviso) no pasan por .click()
    const alClic = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[download]") as HTMLAnchorElement | null
      if (a) avisar(a)
    }
    document.addEventListener("click", alClic, true)

    let reloj8: number | undefined
    let relojAviso: number | undefined
    const alDescargar = (e: Event) => {
      // Confirmación visible (ronda 9: Kevin, Elena, Paola, Mariana no sabían si se bajó)
      const archivo = String((e as CustomEvent).detail?.archivo || "")
      const ext = (archivo.split(".").pop() || "").toUpperCase()
      // Con el nombre del archivo y más tiempo en pantalla (ronda 12: Paola no lo alcanzó a ver)
      const corto = archivo.length > 0 && archivo.length <= 48 && !archivo.includes("/") ? archivo : ""
      setAviso(corto ? `Listo: ${corto} descargado` : ext && ext.length <= 6 && /^[A-Z0-9]+$/.test(ext) ? `Tu ${ext} se descargó` : "Tu archivo se descargó")
      window.clearTimeout(relojAviso)
      relojAviso = window.setTimeout(() => setAviso(""), 6000)
      descargasVisita++
      let visto = 0
      try {
        visto = Number(localStorage.getItem(LLAVE) || 0)
      } catch {}
      if (Date.now() - visto < DIA_MS) return
      const mostrar = () => {
        try {
          localStorage.setItem(LLAVE, String(Date.now()))
        } catch {}
        setVisible(true)
      }
      if (descargasVisita >= 2) {
        window.clearTimeout(reloj8)
        window.setTimeout(mostrar, 1500)
      } else if (reloj8 === undefined) reloj8 = window.setTimeout(mostrar, 8000)
    }
    window.addEventListener(EVENTO_DESCARGA, alDescargar)

    return () => {
      HTMLAnchorElement.prototype.click = original
      document.removeEventListener("click", alClic, true)
      window.removeEventListener(EVENTO_DESCARGA, alDescargar)
      window.clearTimeout(reloj8)
      window.clearTimeout(relojAviso)
    }
  }, [])

  const toast = aviso ? (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed left-1/2 bottom-[calc(80px+env(safe-area-inset-bottom))] z-[70] max-w-[calc(100vw-24px)] -translate-x-1/2 truncate rounded-full bg-emerald-600 px-3 py-1.5 text-[13px] font-semibold text-white shadow-lg md:bottom-6"
    >
      ✓ {aviso}
    </div>
  ) : null
  if (!visible) return toast
  // Junto al café, lo que HETNA ofrece (Cotizador, CAM, fabricar, muebles…): OfertasHetna
  return (
    <>
    {toast}
    <InvitaCafe variante="franja" sinMenu={sinMenu} onCerrar={() => setVisible(false)}>
      <OfertasHetna origen={origen} compacta />
    </InvitaCafe>
    </>
  )
}
