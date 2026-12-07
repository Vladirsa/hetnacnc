"use client"

import { T } from "@/components/hetna/i18n/Idioma"

export const ID_FORM_DIRECCION = "form-direccion-envio"

// Botón de la barra fija del checkout en el celular.
//
// Antes era un enlace a #envio: con la dirección ya escrita pero sin guardar,
// llevaba a "Escribe tu dirección arriba" y el botón real quedaba escondido
// (ronda 4, Ana y Elena). Ahora, si el formulario de dirección está abierto,
// lo envía (o marca el campo que falta); si no, lleva al envío o al pago.
export function BotonFijoCheckout({ envioListo }: { envioListo: boolean }) {
  const ir = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })

  const alTocar = () => {
    if (envioListo) return ir("pagar")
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
      {envioListo ? <T>Realizar pedido</T> : <T>Elegir envío</T>}
    </button>
  )
}
