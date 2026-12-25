"use client"

import { useEffect } from "react"

/** ¿La visita viene de TikTok? Por la liga medida del perfil o por la página de donde llegó. */
const vieneDeTikTok = () => {
  if (new URLSearchParams(window.location.search).get("utm_source") === "tiktok") return true
  try {
    return /(^|\.)tiktok\.com$/.test(new URL(document.referrer).hostname)
  } catch {
    return false
  }
}

// Cuenta la visita al perfil del taller que llegó de TikTok, una por sesión y sin
// datos personales (packages/api/src/lib/tiktok-perfil.ts). No dibuja nada.
export const ContarVisitaTikTok = ({ handle }: { handle: string }) => {
  useEffect(() => {
    if (!vieneDeTikTok()) return
    try {
      const clave = `hetna-tt-${handle}`
      if (sessionStorage.getItem(clave)) return
      sessionStorage.setItem(clave, "1")
    } catch {
      // sin sessionStorage se cuenta igual
    }
    fetch("/api/vistas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ taller_tiktok: handle }), keepalive: true }).catch(() => {})
  }, [handle])
  return null
}
