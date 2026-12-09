"use client"

import { useEffect } from "react"

import type * as Diccionario from "@/i18n/diccionario"
import { COOKIE_IDIOMA } from "@/i18n/idioma"
import { traducirTexto } from "@/i18n/traducir"

// Traduce la tienda al ingles cuando el cliente elige EN.
// Cambia solo el texto visible (sin tocar la estructura), asi React sigue
// funcionando normal. Las palabras vienen del diccionario src/i18n/en.ts.
// VELOCIDAD: el diccionario se descarga SOLO si el cliente eligio ingles
// (import dinamico). Los visitantes en espanol ya no lo cargan.

// El idioma elegido (cookie) manda. Sin elección, /us va en inglés y lo demás en español.
export const leerIdioma = (): "es" | "en" => {
  try {
    const c = document.cookie
      .split("; ")
      .find((x) => x.startsWith(COOKIE_IDIOMA + "="))
    if (c) return c.split("=")[1] === "en" ? "en" : "es"
    return /^\/us(\/|$)/.test(window.location.pathname) ? "en" : "es"
  } catch {
    return "es"
  }
}

// Se llenan cuando llega el diccionario (solo en ingles)
let EN = {} as typeof Diccionario.EN
let REGLAS = [] as unknown as typeof Diccionario.REGLAS

const ATRIBUTOS = ["placeholder", "aria-label", "title", "alt"]
const IGNORAR = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "CODE", "PRE"])

// Misma traducción que el servidor y <T> (src/i18n/traducir.ts)
const traducir = (texto: string): string | null => traducirTexto(texto, EN, REGLAS)

const traducirAtributo = (el: Element, nombre: string) => {
  const v = el.getAttribute(nombre)
  if (!v) return
  const r = traducir(v)
  if (r !== null && r !== v) el.setAttribute(nombre, r)
}

const recorrer = (nodo: Node) => {
  if (nodo.nodeType === Node.TEXT_NODE) {
    const t = nodo as Text
    // translate="no": datos que escribió el cliente (su nombre, su dirección).
    // Ronda 14 (Diego): "Prueba diego" salía como "Trial diego".
    if (t.parentElement?.closest('[translate="no"]')) return
    const r = traducir(t.nodeValue || "")
    if (r !== null && r !== t.nodeValue) t.nodeValue = r
    return
  }
  if (nodo.nodeType !== Node.ELEMENT_NODE) return
  const el = nodo as HTMLElement
  // El texto escrito en un <textarea> no se toca, pero su placeholder sí
  if (el.tagName === "TEXTAREA") {
    for (const a of ATRIBUTOS) traducirAtributo(el, a)
    return
  }
  if (IGNORAR.has(el.tagName) || el.isContentEditable || el.getAttribute("translate") === "no") return
  for (const a of ATRIBUTOS) traducirAtributo(el, a)
  // (tagName y no instanceof: también recorre el documento del iframe del CAM Lab, que es otro "realm")
  if (el.tagName === "INPUT" && ["submit", "button"].includes((el as HTMLInputElement).type)) {
    const inp = el as HTMLInputElement
    const r = traducir(inp.value)
    if (r !== null && r !== inp.value) inp.value = r
  }
  el.childNodes.forEach(recorrer)
}

let cargaDic: Promise<void> | null = null
const cargarDiccionario = () =>
  (cargaDic ??= import("@/i18n/diccionario").then((m) => {
    EN = m.EN
    REGLAS = m.REGLAS
  }))

/**
 * Traduce otro documento del mismo dominio (el iframe del CAM Lab,
 * public/cam-lab) con el mismo diccionario, y lo sigue traduciendo cuando
 * cambia. Sólo si la página va en inglés. Devuelve la función para soltarlo.
 */
export function traducirDocumento(doc: Document): () => void {
  if (leerIdioma() !== "en" || !doc?.body) return () => {}
  let activo = true
  let observador: MutationObserver | null = null
  cargarDiccionario()
    .then(() => {
      if (!activo) return
      recorrer(doc.body)
      if (!doc.documentElement.lang.startsWith("en")) doc.documentElement.lang = "en-US"
      const Observador = (doc.defaultView as (Window & typeof globalThis) | null)?.MutationObserver ?? MutationObserver
      observador = new Observador((cambios) => {
        for (const c of cambios) {
          if (c.type === "childList") c.addedNodes.forEach(recorrer)
          else if (c.type === "characterData") recorrer(c.target)
          else if (c.type === "attributes" && c.attributeName) traducirAtributo(c.target as Element, c.attributeName)
        }
      })
      observador.observe(doc.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATRIBUTOS })
    })
    .catch(() => {})
  return () => {
    activo = false
    observador?.disconnect()
  }
}

const quitarVelo = () => document.getElementById("hetna-en-velo")?.remove()

export const Traductor = () => {
  useEffect(() => {
    if (leerIdioma() !== "en") {
      quitarVelo()
      return
    }

    let activo = true
    let observador: MutationObserver | null = null

    const titulo = () => {
      const r = traducir(document.title)
      if (r !== null && r !== document.title) document.title = r
    }
    const idiomaHtml = () => {
      if (!document.documentElement.lang.startsWith("en")) document.documentElement.lang = "en-US"
    }

    cargarDiccionario()
      .then(() => {
        if (!activo) return

        recorrer(document.body)
        titulo()
        idiomaHtml()
        quitarVelo()

        observador = new MutationObserver((cambios) => {
          for (const c of cambios) {
            if (c.type === "childList") c.addedNodes.forEach(recorrer)
            else if (c.type === "characterData") recorrer(c.target)
            else if (c.type === "attributes" && c.attributeName)
              traducirAtributo(c.target as Element, c.attributeName)
          }
          titulo()
          idiomaHtml()
        })
        observador.observe(document.body, {
          subtree: true,
          childList: true,
          characterData: true,
          attributes: true,
          attributeFilter: ATRIBUTOS,
        })
      })
      // Si el diccionario no carga, al menos mostramos la pagina en espanol
      .catch(() => quitarVelo())

    return () => {
      activo = false
      observador?.disconnect()
    }
  }, [])

  return null
}
