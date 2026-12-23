"use client"

// Pantalla completa del CAM. Tres piezas:
//  · usePantallaCompleta(): saber si está puesta (la barra, las secciones y «Mi proyecto» se esconden con esto).
//  · alternarCompleta(): entrar o salir. Además de esconder las barras le pide al navegador su pantalla
//    completa (la de F11); si el navegador no la da (iPhone), las barras se esconden igual.
//  · <GuardiaPantallaCompleta/>: el atajo, la pastilla para salir y volver a la normal si el navegador sale solo.
import { useEffect, useSyncExternalStore } from "react"

import { useT } from "@/components/hetna/i18n/Idioma"
import { asomarProyecto, esAtajoCompleta, estaCompleta, ponerCompleta, proyectoVisible, suscribirCompleta } from "@/lib/cam/pantalla-completa"

type DocFS = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => Promise<void> | void }
type ElemFS = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void }
type Teclado = { lock?: (teclas: string[]) => Promise<void>; unlock?: () => void }

const elementoCompleto = () => (typeof document === "undefined" ? null : document.fullscreenElement || (document as DocFS).webkitFullscreenElement || null)
const teclado = () => (typeof navigator === "undefined" ? undefined : (navigator as Navigator & { keyboard?: Teclado }).keyboard)

export function usePantallaCompleta() {
  return useSyncExternalStore(suscribirCompleta, estaCompleta, () => false)
}

/** Dentro de la pantalla completa: si la franja «Mi proyecto» está asomada (para cambiar material o espesor). */
export function useProyectoAsomado() {
  return useSyncExternalStore(suscribirCompleta, proyectoVisible, () => false)
}

export const alternarProyectoAsomado = () => asomarProyecto(!proyectoVisible())

export function alternarCompleta() {
  if (estaCompleta()) {
    ponerCompleta(false)
    try {
      teclado()?.unlock?.()
      if (elementoCompleto()) void (document.exitFullscreen ? document.exitFullscreen() : (document as DocFS).webkitExitFullscreen?.())
    } catch {
      // el navegador ya había salido: no pasa nada
    }
    return
  }
  ponerCompleta(true)
  try {
    const el = document.documentElement as ElemFS
    const pedido = el.requestFullscreen ? el.requestFullscreen() : el.webkitRequestFullscreen?.()
    // Con el teclado «prestado», Esc sigue cancelando la herramienta de dibujo en vez de sacar de la pantalla
    // completa (Chrome y Edge; en los demás Esc saca, que es lo normal del navegador).
    void Promise.resolve(pedido)
      .then(() => teclado()?.lock?.(["Escape"]))
      .catch(() => {})
  } catch {
    // sin pantalla completa del navegador: las barras ya quedaron escondidas
  }
}

export function GuardiaPantallaCompleta({ sinPestanita = false }: { sinPestanita?: boolean }) {
  const t = useT()
  const completa = usePantallaCompleta()

  useEffect(() => {
    let huboNativa = !!elementoCompleto()
    const alCambiar = () => {
      if (elementoCompleto()) huboNativa = true
      else if (huboNativa) {
        // El navegador salió solo (Esc o F11): regresan las barras
        huboNativa = false
        teclado()?.unlock?.()
        ponerCompleta(false)
      }
    }
    const alTeclear = (e: KeyboardEvent) => {
      if (!esAtajoCompleta(e)) return
      e.preventDefault()
      alternarCompleta()
    }
    document.addEventListener("fullscreenchange", alCambiar)
    document.addEventListener("webkitfullscreenchange", alCambiar)
    window.addEventListener("keydown", alTeclear)
    return () => {
      document.removeEventListener("fullscreenchange", alCambiar)
      document.removeEventListener("webkitfullscreenchange", alCambiar)
      window.removeEventListener("keydown", alTeclear)
      // Al salir del CAM (otra página del sitio) todo vuelve a la normal
      if (estaCompleta()) alternarCompleta()
    }
  }, [])

  if (!completa || sinPestanita) return null
  return (
    <button
      type="button"
      data-testid="salir-pantalla-completa"
      onClick={alternarCompleta}
      title={t("Salir de pantalla completa (Ctrl+Mayús+F)")}
      aria-label={t("Salir de pantalla completa (Ctrl+Mayús+F)")}
      // Una pestañita arriba al centro que no tapa los menús: el letrero sale al pasar el cursor o con el teclado
      className="group fixed left-1/2 top-0 z-50 flex h-4 -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-b-[8px] bg-[#1A2230] px-2.5 text-[11.5px] font-semibold text-[#C5CEDB] opacity-70 shadow-lg transition-all hover:h-6 hover:opacity-100 focus-visible:h-6 focus-visible:opacity-100"
    >
      <span aria-hidden="true" className="leading-none">⤡</span>
      <span className="hidden group-hover:inline group-focus-visible:inline">{t("Salir de pantalla completa")}</span>
    </button>
  )
}

/** Botón de la barra del CAM (arriba a la derecha) para entrar. */
export function BotonPantallaCompleta() {
  const t = useT()
  return (
    <button
      type="button"
      data-testid="entrar-pantalla-completa"
      onClick={alternarCompleta}
      title={t("Pantalla completa: esconde estas barras y deja todo el espacio al trabajo (Ctrl+Mayús+F)")}
      aria-label={t("Pantalla completa")}
      className="flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-[8px] px-2 text-white/75 hover:bg-white/10 hover:text-white"
    >
      <span aria-hidden="true" className="text-[16px] leading-none">⛶</span>
      <span className="hidden xl:inline">{t("Pantalla completa")}</span>
    </button>
  )
}
