"use client"

import { useEffect } from "react"
import { ID_FORM_DIRECCION } from "./BotonFijoCheckout"

// Ronda 20 (Ana, Beto, Héctor, Lupita): la URL iba un paso atrás del que se ve
// (step=address con el envío a la vista, step=delivery en el pago). Los
// router.replace de cada sección se cancelaban entre sí con los router.refresh
// del envío automático. Aquí la URL se calcula de lo que de verdad está en
// pantalla y se escribe con replaceState, que no navega ni se puede cancelar.
export function SincronizarPasoUrl({ direccion, envio }: { direccion: boolean; envio: boolean }) {
  useEffect(() => {
    const sincronizar = () => {
      const formAbierto = Boolean(document.getElementById(ID_FORM_DIRECCION))
      const paso = formAbierto || !direccion ? "address" : envio ? "payment" : "delivery"
      const params = new URLSearchParams(window.location.search)
      if (params.get("step") === paso) return
      params.set("step", paso)
      window.history.replaceState(window.history.state, "", window.location.pathname + "?" + params.toString())
    }
    sincronizar()
    const t = window.setTimeout(sincronizar, 700)
    const eventos = ["hetna:metodo-elegido", "hetna:pago-listo"]
    eventos.forEach(e => window.addEventListener(e, sincronizar))
    const obs = new MutationObserver(sincronizar)
    const pasos = document.getElementById("checkout-steps")
    if (pasos) obs.observe(pasos, { childList: true, subtree: true })
    return () => {
      window.clearTimeout(t)
      eventos.forEach(e => window.removeEventListener(e, sincronizar))
      obs.disconnect()
    }
  }, [direccion, envio])
  return null
}
