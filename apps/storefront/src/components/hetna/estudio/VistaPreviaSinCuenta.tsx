"use client"

import { useEffect, useState } from "react"

import { T } from "@/components/hetna/i18n/Idioma"

// Vista previa de una herramienta gratis sin cuenta (ronda 4, dic 2026: Kevin y
// Luis no podían ver qué hacía un generador antes de crear cuenta). Se puede
// usar todo; lo único que pide cuenta es bajar el archivo. Los generadores
// descargan con <a download> o con un enlace blob:, así que aquí se atajan esas
// descargas y se muestra la invitación a crear la cuenta.
export function VistaPreviaSinCuenta({ locale, ruta, nombre }: { locale: string; ruta: string; nombre: string }) {
  const [pedir, setPedir] = useState(false)
  const volver = encodeURIComponent(`/${locale}${ruta}`)

  useEffect(() => {
    // Avisa a AvisoCafeDescargas que aquí no hay descargas reales (sin café).
    const w = window as unknown as Record<string, unknown>
    w.__hetnaDescargaSinCuenta = true
    const esDescarga = (a: HTMLAnchorElement) => a.hasAttribute("download") || a.href.startsWith("blob:") || a.href.startsWith("data:")
    const alClic = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest?.("a")
      if (a && esDescarga(a)) {
        e.preventDefault()
        e.stopPropagation()
        setPedir(true)
      }
    }
    // Los generadores crean el enlace en memoria y llaman a.click(): ese clic no
    // pasa por el documento, por eso también se ataja el método.
    const clicOriginal = HTMLAnchorElement.prototype.click
    HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
      if (esDescarga(this)) {
        setPedir(true)
        return
      }
      return clicOriginal.call(this)
    }
    const abrirOriginal = window.open
    window.open = function (url?: string | URL, ...resto: unknown[]) {
      if (String(url || "").startsWith("blob:")) {
        setPedir(true)
        return null
      }
      return (abrirOriginal as (...a: unknown[]) => Window | null).call(window, url, ...resto)
    } as typeof window.open
    document.addEventListener("click", alClic, true)
    return () => {
      w.__hetnaDescargaSinCuenta = false
      HTMLAnchorElement.prototype.click = clicOriginal
      window.open = abrirOriginal
      document.removeEventListener("click", alClic, true)
    }
  }, [])

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-[#2B3648] bg-[#12161D] px-4 py-2.5 text-[13.5px] text-white/80 lg:px-6">
        <span>
          <b className="text-white"><T>Vista previa sin cuenta.</T></b> <T>Prueba todo lo que quieras; para descargar el archivo crea tu cuenta gratis.</T>
        </span>
        <a href={`/${locale}/register?volver=${volver}`} className="font-semibold text-[#F59A4A] underline underline-offset-2">
          <T>Crear cuenta gratis</T>
        </a>
        <a href={`/${locale}/login?volver=${volver}`} className="text-white/70 underline underline-offset-2">
          <T>Ya tengo cuenta</T>
        </a>
      </div>
      {pedir && (
        <div role="dialog" aria-modal="true" aria-labelledby="pedir-cuenta-titulo" className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 p-4 pb-[calc(16px+env(safe-area-inset-bottom)+64px)] sm:items-center sm:pb-4" onClick={() => setPedir(false)}>
          <div className="w-full max-w-[420px] rounded-[16px] border border-white/10 bg-[#12161D] p-5 text-white" onClick={(e) => e.stopPropagation()}>
            <p id="pedir-cuenta-titulo" className="m-0 text-[18px] font-bold">
              <T>Crea tu cuenta gratis para descargar</T>
            </p>
            <p className="m-0 mt-1.5 text-[14px] leading-relaxed text-white/65">
              <T>Descargar</T> <T>{nombre}</T> <T>es gratis con tu cuenta. Al entrar regresas a esta herramienta; si tu diseño no se guarda, vuelve a poner tus medidas.</T>
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <a href={`/${locale}/register?volver=${volver}`} className="inline-flex justify-center rounded-[10px] bg-gradient-to-r from-[#F07A1A] to-[#E0480F] px-5 py-3 text-[15px] font-semibold text-white">
                <T>Crear cuenta gratis</T>
              </a>
              <a href={`/${locale}/login?volver=${volver}`} className="inline-flex justify-center rounded-[10px] border border-white/20 px-5 py-3 text-[15px] font-semibold">
                <T>Ya tengo cuenta</T>
              </a>
              <button type="button" onClick={() => setPedir(false)} className="min-h-[44px] text-[14px] text-white/60 underline underline-offset-2">
                <T>Seguir probando</T>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
