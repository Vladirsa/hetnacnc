"use client"

// Si la visita viene de una liga que mandamos nosotros a una empresa, por correo o por
// WhatsApp (utm_source=correo|whatsapp y e=<empresa>), avisa una vez (app/api/app/clic-correo) y quita «e» de la barra de
// direcciones, para que no se comparta ni se cuente otra vez al recargar.
import { useEffect } from "react"

import { guardarOrigen } from "@/lib/hetna/origen-visita"

export function RastreoCorreo() {
  useEffect(() => {
    // De dónde llegó (anuncio, correo, Google…) para el tablero de campañas
    guardarOrigen(window.location.href, document.referrer)
    try {
      const u = new URL(window.location.href)
      const e = u.searchParams.get("e")
      const canal = u.searchParams.get("utm_source") || ""
      if ((canal !== "correo" && canal !== "whatsapp") || !e) return
      void fetch("/api/app/clic-correo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        keepalive: true,
        body: JSON.stringify({ e, ruta: u.pathname, campana: u.searchParams.get("utm_campaign") || "", canal }),
      }).catch(() => {})
      u.searchParams.delete("e")
      window.history.replaceState(window.history.state, "", u.pathname + (u.search ? u.search : "") + u.hash)
    } catch {
      // nada
    }
  }, [])
  return null
}
