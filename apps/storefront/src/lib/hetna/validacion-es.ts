import type { FormEvent } from "react"

// Mensajes de validación en español para todo un <form>.
//
// La validación nativa del navegador habla en el idioma del SISTEMA, no en el
// de la página: en un teléfono en inglés salía «Value must be greater than or
// equal to 1.» (ronda 3 con 20 celulares). El evento «invalid» no burbujea,
// pero sí se puede escuchar en la fase de captura del <form>, así que basta
// con esparcir esto en el formulario:
//
//   <form {...validacionEnEspanol} onSubmit={...}>
//
// Cada campo recupera su validez normal en cuanto se vuelve a escribir.
type Campo = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement

export function mensajeEnEspanol(el: Campo): string {
  const v = el.validity
  if (v.valid) return ""
  const input = el as HTMLInputElement
  if (v.valueMissing) {
    if (el instanceof HTMLSelectElement) return "Elige una opción."
    if (input.type === "checkbox") return "Marca esta casilla para continuar."
    if (input.type === "file") return "Elige un archivo."
    return "Llena este campo."
  }
  if (v.badInput) return "Escribe sólo números."
  if (v.rangeUnderflow) return `El valor mínimo es ${input.min}.`
  if (v.rangeOverflow) return `El valor máximo es ${input.max}.`
  if (v.stepMismatch) return "Escribe un número válido."
  if (v.tooShort) return `Escribe al menos ${input.minLength} caracteres.`
  if (v.tooLong) return `Escribe como máximo ${input.maxLength} caracteres.`
  if (v.typeMismatch) {
    if (input.type === "email") return "Escribe un correo válido, como nombre@correo.com."
    if (input.type === "url") return "Escribe una dirección web válida."
    return "Revisa este dato."
  }
  if (v.patternMismatch) return input.title || "Revisa el formato de este dato."
  return "Revisa este dato."
}

const esCampo = (t: EventTarget | null): t is Campo =>
  t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement

export const validacionEnEspanol = {
  onInvalidCapture: (e: FormEvent<HTMLFormElement>) => {
    const t = e.target
    if (!esCampo(t)) return
    // Sólo se reemplaza el mensaje del navegador, no uno puesto a propósito
    if (t.validationMessage && t.dataset.validacionPropia !== "1") {
      t.setCustomValidity("")
      const m = mensajeEnEspanol(t)
      if (m) t.setCustomValidity(m)
    }
  },
  onInputCapture: (e: FormEvent<HTMLFormElement>) => {
    const t = e.target
    if (esCampo(t) && t.dataset.validacionPropia !== "1") t.setCustomValidity("")
  },
  onChangeCapture: (e: FormEvent<HTMLFormElement>) => {
    const t = e.target
    if (esCampo(t) && t.dataset.validacionPropia !== "1") t.setCustomValidity("")
  },
}
