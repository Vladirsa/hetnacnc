"use client"

import { useEffect } from "react"

// El navegador avisa «Please fill out this field» en inglés aunque la página
// esté en español (ronda 15, Marisol). Se cambia el mensaje nativo por uno en
// el idioma de la página para todos los campos del checkout.
export function ValidacionIdioma() {
  useEffect(() => {
    const ingles = document.documentElement.lang?.startsWith("en") || window.location.pathname.startsWith("/us")
    const mensaje = (el: HTMLInputElement) => {
      const v = el.validity
      if (v.valueMissing) return ingles ? "Please fill out this field." : "Llena este campo."
      if (v.typeMismatch && el.type === "email") return ingles ? "Enter a valid email." : "Escribe un correo válido."
      if (v.patternMismatch || v.tooShort || v.typeMismatch) return ingles ? "Check this field." : "Revisa este dato."
      return ""
    }
    const alInvalido = (e: Event) => {
      const el = e.target as HTMLInputElement
      if (!el || typeof el.setCustomValidity !== "function") return
      el.setCustomValidity("")
      if (!el.validity.valid) el.setCustomValidity(mensaje(el))
    }
    const alEscribir = (e: Event) => {
      const el = e.target as HTMLInputElement
      if (el && typeof el.setCustomValidity === "function") el.setCustomValidity("")
    }
    document.addEventListener("invalid", alInvalido, true)
    document.addEventListener("input", alEscribir, true)
    return () => {
      document.removeEventListener("invalid", alInvalido, true)
      document.removeEventListener("input", alEscribir, true)
    }
  }, [])
  return null
}
