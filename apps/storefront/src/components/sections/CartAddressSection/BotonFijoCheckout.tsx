"use client"

import { T } from "@/components/hetna/i18n/Idioma"
import { useEffect } from "react"

export const ID_FORM_DIRECCION = "form-direccion-envio"

// Botón de la barra fija del checkout en el celular.
//
// Antes era un enlace a #envio: con la dirección ya escrita pero sin guardar,
// llevaba a "Escribe tu dirección arriba" y el botón real quedaba escondido
// (ronda 4, Ana y Elena). Ahora, si el formulario de dirección está abierto,
// lo envía (o marca el campo que falta); si no, lleva al envío o al pago.
// Ronda 14 (Beto, Héctor, Sofía): decía «Realizar pedido» desde que había
// envío, sin que se viera la forma de pago. Ahora sólo lleva al pago; el botón
// que cobra es el de la sección de pago. Sin envíos para la dirección (fuera de
// México), en lugar de un botón muerto lleva al aviso con la salida.
// Ronda 15 (Ana, Beto, Sofía): «Continuar al pago» bajaba al final y competía
// con el botón que cobra. Ahora lleva a la forma de pago (#pago) y la barra se
// esconde cuando el botón real de pagar (#pagar) está en pantalla: un solo
// botón final a la vista.
export const ID_BARRA_FIJA = "barra-fija-checkout"
export function BotonFijoCheckout({ envioListo, sinEnvios = false }: { envioListo: boolean; sinEnvios?: boolean }) {
  useEffect(() => {
    const pagar = document.getElementById("pagar")
    const barra = document.getElementById(ID_BARRA_FIJA)
    if (!pagar || !barra || typeof IntersectionObserver === "undefined") return
    const obs = new IntersectionObserver(([e]) => {
      barra.style.visibility = e.isIntersecting ? "hidden" : ""
    })
    obs.observe(pagar)
    return () => obs.disconnect()
  }, [])
  const ir = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })

  const alTocar = () => {
    if (envioListo) return ir("pago")
    if (sinEnvios) return ir("envio")
    const form = document.getElementById(ID_FORM_DIRECCION) as HTMLFormElement | null
    if (form) {
      if (form.checkValidity()) {
        form.requestSubmit()
        return ir("envio")
      }
      const falta = form.querySelector<HTMLElement>(":invalid")
      falta?.scrollIntoView({ behavior: "smooth", block: "center" })
      form.reportValidity()
      return
    }
    ir("envio")
  }

  return (
    <button
      type="button"
      onClick={alTocar}
      className="flex-1 rounded-[12px] bg-[#C2560A] py-3.5 text-center text-[16px] font-extrabold text-white"
      data-testid="checkout-sticky-button"
    >
      {envioListo ? <T>Elegir forma de pago</T> : sinEnvios ? <T>Ver opciones</T> : <T>Elegir envío</T>}
    </button>
  )
}
