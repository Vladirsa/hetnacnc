"use client"

import { T } from "@/components/hetna/i18n/Idioma"
import { useEffect, useState } from "react"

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
// Ronda 16 (Héctor, Beto, Ana): con la forma de pago ya elegida seguía
// diciendo «Elegir forma de pago» y sólo bajaba a la sección. Ahora dice
// «Ir a pagar» y lleva directo al botón que cobra (#pagar).
// Ronda 17: el estado del pago llega también del cliente (evento
// «hetna:pago-listo» de la sección de pago), sin esperar al servidor.
export function BotonFijoCheckout({ envioListo: envioServidor, sinEnvios = false, pagoListo: pagoServidor = false }: { envioListo: boolean; sinEnvios?: boolean; pagoListo?: boolean }) {
  // Ronda 18: el aviso decía «toca Pagar con Mercado Pago» y esta barra «Ir a
  // pagar». Ahora la barra lleva el mismo nombre que el botón que cobra y, al
  // tocarla, lo toca: una sola acción final con un solo nombre.
  const [etiqueta, setEtiqueta] = useState(pagoServidor ? "Pagar" : "")
  // Ronda 21 (Lupita, Beto, Héctor): con el envío o Mercado Pago ya elegidos
  // la barra seguía en «Elegir envío» / «Elegir forma de pago» mientras se
  // preparaba la sesión. Se escuchan las elecciones del cliente al momento.
  const [envioCliente, setEnvioCliente] = useState(false)
  const [metodo, setMetodo] = useState(false)
  const envioListo = envioServidor || envioCliente
  const pagoListo = !!etiqueta || (envioListo && metodo)
  useEffect(() => {
    const e1 = () => setEnvioCliente(true)
    const e2 = () => setMetodo(true)
    window.addEventListener("hetna:envio-elegido", e1)
    window.addEventListener("hetna:metodo-elegido", e2)
    return () => { window.removeEventListener("hetna:envio-elegido", e1); window.removeEventListener("hetna:metodo-elegido", e2) }
  }, [])
  // Ronda 21 (Beto, Marisol): en el paso de dirección la barra repetía
  // «Continuar al envío» con el botón del formulario a la vista. Se esconde
  // mientras ese botón está en pantalla.
  useEffect(() => {
    const form = document.getElementById(ID_FORM_DIRECCION)
    const boton = form?.querySelector<HTMLElement>('button[type="submit"]')
    const barra = document.getElementById(ID_BARRA_FIJA)
    if (!boton || !barra || typeof IntersectionObserver === "undefined") return
    const obs = new IntersectionObserver(([e]) => { barra.style.visibility = e.isIntersecting ? "hidden" : "" })
    obs.observe(boton)
    return () => { obs.disconnect(); barra.style.visibility = "" }
  }, [envioListo])
  useEffect(() => { if (pagoServidor) setEtiqueta((e) => e || "Pagar") }, [pagoServidor])
  useEffect(() => {
    const oir = (e: Event) => setEtiqueta(String((e as CustomEvent).detail || ""))
    window.addEventListener("hetna:pago-listo", oir)
    return () => window.removeEventListener("hetna:pago-listo", oir)
  }, [])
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
    if (envioListo && pagoListo) {
      // Ronda 19 (Marisol): la barra cambiaba a «Pagar» en el mismo lugar y el
      // siguiente toque abría Mercado Pago sin revisar. La barra ya NO cobra:
      // lleva al resumen y al botón real, que es el único que paga.
      const destino = document.getElementById("revisar-pedido") || document.getElementById("pagar")
      if (destino) {
        destino.scrollIntoView({ behavior: "smooth", block: "start" })
        document.getElementById("pagar")?.querySelector<HTMLButtonElement>('[data-testid="submit-order-button"]')?.focus({ preventScroll: true })
        return
      }
      return ir("pago")
    }
    if (envioListo) return ir("pago")
    if (sinEnvios) return ir("envio")
    const form = document.getElementById(ID_FORM_DIRECCION) as HTMLFormElement | null
    if (form) {
      if (form.checkValidity()) {
        // al guardar, la sección de dirección lleva sola al envío
        return form.requestSubmit()
      }
      const falta = form.querySelector<HTMLElement>(":invalid")
      falta?.scrollIntoView({ behavior: "smooth", block: "center" })
      form.reportValidity()
      return
    }
    ir("envio")
  }

  // Ronda 20 (Marisol): «Revisar y pagar» no coincidía con el botón final
  // «Pagar con Mercado Pago» y no quedaba claro cuál cobra. La barra nombra
  // ese mismo botón («Ir a «Pagar con Mercado Pago»») y sigue sin cobrar.
  return (
    <button
      type="button"
      // Ronda 20 (Beto): con el teclado abierto, el primer toque sólo quitaba
      // el foco del campo; el teclado se cerraba, la página saltaba y el
      // clic se perdía. Se evita que el toque robe el foco: avanza a la primera.
      onPointerDown={(e) => e.preventDefault()}
      onMouseDown={(e) => e.preventDefault()}
      onClick={alTocar}
      className="flex-1 whitespace-nowrap rounded-[12px] bg-[#C2560A] py-3.5 text-center text-[16px] font-extrabold text-white"
      data-testid="checkout-sticky-button"
    >
      {/* Ronda 21 (Beto): «Ir a «Pagar con Mercado Pago»» se partía en dos líneas. */}
      {envioListo && pagoListo ? <T>Ir a pagar</T> : envioListo ? <T>Continuar al pago</T> : sinEnvios ? <T>Ver opciones</T> : <T>Elegir envío</T>}
    </button>
  )
}
