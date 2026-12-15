"use client"

import { useCallback, useEffect, useRef, useState } from "react"

// Deshacer / rehacer genérico para el panel de una herramienta del estudio.
//
// Cada herramienta guarda sus valores en su propio estado, así que aquí no se
// guarda ese estado: se toma una "foto" de los controles del panel (campos,
// deslizadores, listas, casillas y botones de opción con aria-pressed) después
// de cada cambio del usuario. Deshacer vuelve a poner la foto anterior como si
// el usuario la tecleara o le diera clic, y la herramienta recalcula sola.

export type Foto = Map<string, string>

const TEXTOS = new Set(["text", "number", "range", "color", "search", "url", "tel", "email", ""])

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | HTMLButtonElement

function controles(raiz: HTMLElement): Control[] {
  return [...raiz.querySelectorAll<Control>("input, select, textarea, button[aria-pressed]")].filter((el) => {
    // ni la navegación ni las pestañas de vista: no son valores del diseño
    if (el.closest("[data-sin-deshacer], nav, header, [role=tablist], [role=dialog]")) return false
    if (el instanceof HTMLInputElement) return TEXTOS.has(el.type) || el.type === "checkbox" || el.type === "radio"
    return true
  })
}

// por la etiqueta visible y no por el id: los ids de React (useId) cambian
// cuando un campo se oculta y vuelve a aparecer
function textoEtiqueta(el: Control, raiz: HTMLElement) {
  if (el.id) {
    const l = raiz.querySelector(`label[for="${CSS.escape(el.id)}"]`)
    if (l?.textContent?.trim()) return l.textContent.trim().slice(0, 40)
  }
  const dentro = el.closest("label")
  if (dentro && !(el instanceof HTMLButtonElement)) return (dentro.textContent || "").trim().slice(0, 40)
  return ""
}

function nombre(el: Control, raiz: HTMLElement) {
  const etiqueta = el.getAttribute("aria-label") || textoEtiqueta(el, raiz) || el.getAttribute("name") || el.getAttribute("placeholder") || ""
  if (el instanceof HTMLButtonElement) return `b:${etiqueta || (el.textContent || "").trim().slice(0, 40)}`
  return `${el.tagName}:${(el as HTMLInputElement).type || ""}:${etiqueta}`
}

function valor(el: Control) {
  if (el instanceof HTMLButtonElement) return el.getAttribute("aria-pressed") === "true" ? "1" : "0"
  if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) return el.checked ? "1" : "0"
  return el.value
}

/** Controles del panel por clave estable (nombre + número de repetición). */
export function mapaControles(raiz: HTMLElement) {
  const vistos = new Map<string, number>()
  const m = new Map<string, Control>()
  for (const el of controles(raiz)) {
    const n = nombre(el, raiz)
    const i = vistos.get(n) || 0
    vistos.set(n, i + 1)
    m.set(`${n}~${i}`, el)
  }
  return m
}

export function foto(raiz: HTMLElement): Foto {
  const f: Foto = new Map()
  for (const [k, el] of mapaControles(raiz)) f.set(k, valor(el))
  return f
}

export function mismaFoto(a: Foto, b: Foto) {
  if (a.size !== b.size) return false
  for (const [k, v] of a) if (b.get(k) !== v) return false
  return true
}

/** Claves que cambiaron de una foto a otra. */
export function cambios(a: Foto, b: Foto) {
  const s = new Set<string>()
  for (const [k, v] of a) if (b.get(k) !== v) s.add(k)
  for (const k of b.keys()) if (!a.has(k)) s.add(k)
  return [...s].sort().join("|")
}

function poner(el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement, v: string) {
  // con el "setter" nativo React sí se entera del cambio
  const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, v)
  el.dispatchEvent(new Event("input", { bubbles: true }))
  el.dispatchEvent(new Event("change", { bubbles: true }))
}

/** Una pasada: aplica lo que difiere. Primero los botones de opción (pueden
 *  cambiar qué campos se ven), después lo demás. Regresa si aplicó algo.
 *  `tocados`: botones ya clicados en esta restauración (no se repiten: un botón
 *  de "plantilla" que cambia varias cosas a la vez podría ciclar). */
function aplicarPasada(raiz: HTMLElement, meta: Foto, tocados: Set<string>) {
  const m = mapaControles(raiz)
  const botones: [string, HTMLButtonElement][] = []
  const resto: [string, Control][] = []
  for (const [k, el] of m) (el instanceof HTMLButtonElement ? botones : resto).push([k, el as never])
  const pendientes = botones.filter(([k, el]) => !tocados.has(k) && meta.get(k) !== undefined && valor(el) !== meta.get(k))
  // primero lo que debe quedar elegido (una opción de grupo apaga sola a la
  // anterior); lo que siga encendido después es un interruptor: otro clic lo apaga
  const elegir = pendientes.find(([k]) => meta.get(k) === "1")
  const apagar = elegir ? undefined : pendientes.find(([k]) => meta.get(k) === "0")
  const boton = elegir || apagar
  if (boton) {
    tocados.add(boton[0])
    boton[1].click()
    return true // la vista puede cambiar: lo demás en la siguiente pasada
  }
  let hizo = false
  for (const [k, el] of resto) {
    const v = meta.get(k)
    if (v === undefined || valor(el) === v) continue
    if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) {
      if (tocados.has(k)) continue
      tocados.add(k)
      el.click()
    } else poner(el as HTMLInputElement, v)
    hizo = true
  }
  return hizo
}

const esperar = () => new Promise((r) => setTimeout(r, 0))

export async function restaurar(raiz: HTMLElement, meta: Foto) {
  const tocados = new Set<string>()
  for (let i = 0; i < 20; i++) {
    if (!aplicarPasada(raiz, meta, tocados)) return
    await esperar()
  }
}

const MAX = 60
// cambios seguidos del mismo control (teclear, arrastrar un deslizador) cuentan como uno
const JUNTAR_MS = 800

export function useDeshacerPanel(ref: React.RefObject<HTMLElement | null>, activo = true) {
  const pasado = useRef<Foto[]>([])
  const futuro = useRef<Foto[]>([])
  const actual = useRef<Foto | null>(null)
  const ultimo = useRef({ t: 0, claves: "" })
  const aplicando = useRef(false)
  const [, refrescar] = useState(0)

  const revisarCambio = useCallback(() => {
    const raiz = ref.current
    if (!raiz || aplicando.current) return
    const nueva = foto(raiz)
    const antes = actual.current
    actual.current = nueva
    if (!antes || mismaFoto(antes, nueva)) return
    const claves = cambios(antes, nueva)
    const ahora = Date.now()
    const juntar = ahora - ultimo.current.t < JUNTAR_MS && claves === ultimo.current.claves && pasado.current.length > 0
    ultimo.current = { t: ahora, claves }
    if (!juntar) {
      pasado.current.push(antes)
      if (pasado.current.length > MAX) pasado.current.shift()
    }
    futuro.current = []
    refrescar((n) => n + 1)
  }, [ref])

  useEffect(() => {
    const raiz = ref.current
    if (!raiz || !activo) return
    actual.current = foto(raiz)
    // la foto de "antes" se toma justo antes de que el usuario toque algo: así no
    // se mezcla con lo que la herramienta cambie sola (una fuente que carga, etc.)
    const antesDeTocar = () => {
      if (!aplicando.current) actual.current = foto(raiz)
    }
    let t: ReturnType<typeof setTimeout> | undefined
    // después de que React pinta el cambio
    const alCambiar = () => {
      clearTimeout(t)
      t = setTimeout(revisarCambio, 0)
    }
    raiz.addEventListener("pointerdown", antesDeTocar, true)
    raiz.addEventListener("keydown", antesDeTocar, true)
    raiz.addEventListener("focusin", antesDeTocar, true)
    raiz.addEventListener("input", alCambiar)
    raiz.addEventListener("change", alCambiar)
    raiz.addEventListener("click", alCambiar)
    raiz.addEventListener("keyup", alCambiar)
    return () => {
      clearTimeout(t)
      raiz.removeEventListener("pointerdown", antesDeTocar, true)
      raiz.removeEventListener("keydown", antesDeTocar, true)
      raiz.removeEventListener("focusin", antesDeTocar, true)
      raiz.removeEventListener("input", alCambiar)
      raiz.removeEventListener("change", alCambiar)
      raiz.removeEventListener("click", alCambiar)
      raiz.removeEventListener("keyup", alCambiar)
    }
  }, [ref, revisarCambio, activo])

  const mover = useCallback(
    async (de: React.MutableRefObject<Foto[]>, a: React.MutableRefObject<Foto[]>) => {
      const raiz = ref.current
      if (!raiz || aplicando.current) return
      aplicando.current = true
      try {
        // un paso que ya no se puede volver a poner (p. ej. los controles cambiaron
        // al subir un archivo) se descarta y se sigue con el anterior
        while (de.current.length) {
          const meta = de.current.pop()!
          const antes = foto(raiz)
          await restaurar(raiz, meta)
          if (!mismaFoto(antes, foto(raiz))) {
            a.current.push(antes)
            break
          }
        }
      } finally {
        actual.current = foto(raiz)
        ultimo.current = { t: 0, claves: "" }
        aplicando.current = false
        refrescar((n) => n + 1)
      }
    },
    [ref],
  )
  const deshacer = useCallback(() => mover(pasado, futuro), [mover])
  const rehacer = useCallback(() => mover(futuro, pasado), [mover])

  // Ctrl/Cmd+Z y Ctrl+Shift+Z / Ctrl+Y (no mientras se escribe en un campo:
  // ahí el navegador deshace el texto)
  useEffect(() => {
    if (!activo) return
    const onTecla = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return
      const k = e.key.toLowerCase()
      if (k !== "z" && k !== "y") return
      const a = document.activeElement as HTMLElement | null
      if (a && (a.tagName === "TEXTAREA" || (a.tagName === "INPUT" && TEXTOS.has((a as HTMLInputElement).type) && (a as HTMLInputElement).type !== "range")) || a?.isContentEditable) return
      const re = k === "y" || e.shiftKey
      if (re ? !futuro.current.length : !pasado.current.length) return
      e.preventDefault()
      if (re) rehacer()
      else deshacer()
    }
    window.addEventListener("keydown", onTecla)
    return () => window.removeEventListener("keydown", onTecla)
  }, [deshacer, rehacer, activo])

  return { activo, deshacer, rehacer, puedeDeshacer: activo && pasado.current.length > 0, puedeRehacer: activo && futuro.current.length > 0 }
}
