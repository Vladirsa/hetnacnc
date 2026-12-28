"use client"

// Cuenta el uso de la herramienta abierta (lib/generador/uso.ts): que una persona
// la abrió (con su primer gesto, no al cargar: así no cuentan los robots), el primer cambio que hace la persona (diseñó), las descargas (cualquier <a download> que la herramienta dispare) y
// lo que avisan Cotizar, Fabrícamelo, CAM y "Mándamelo por correo". Cada cosa
// cuenta una vez por herramienta y por sesión del navegador: el número dice
// cuánta gente lo hizo, no cuántos clics. No se manda nada personal.
//
// Con `soloAvisos` (Muebles del Laboratorio CAM) no se adivina nada por los clics: cuenta que una
// persona la abrió y lo que la herramienta avisa con avisarUso. Ahí «descargó» son los archivos de
// corte ya cobrados (no el render ni el respaldo) y «diseñó» es un cambio de verdad al mueble (no
// cambiar de modo ni buscar en la biblioteca).
import { useEffect } from "react"

import { EVENTOS_USO, EVENTO_USO, type EventoUso } from "@/lib/generador/uso"
import { noContarAqui } from "@/lib/hetna/no-contar"
import { alPrimerGesto } from "@/lib/hetna/primer-gesto"

function contar(herramienta: string, evento: EventoUso) {
  if (noContarAqui()) return // el equipo de HETNA y las pruebas automáticas
  try {
    const clave = `hetna-uso:${herramienta}:${evento}`
    if (sessionStorage.getItem(clave)) return
    sessionStorage.setItem(clave, "1")
  } catch {
    // sin sessionStorage (modo privado estricto): se cuenta igual
  }
  fetch("/api/herramienta-uso", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ herramienta, evento }),
    keepalive: true,
  }).catch(() => {})
}

export function ContarUsoHerramienta({ herramienta, soloAvisos = false }: { herramienta: string; soloAvisos?: boolean }) {
  useEffect(() => {
    // Lo que pase antes del primer gesto (p. ej. el precio ya visible al abrir) espera
    let hayPersona = false
    const enEspera = new Set<EventoUso>()
    const quitarGesto = alPrimerGesto(() => {
      hayPersona = true
      contar(herramienta, "abrio")
      enEspera.forEach((ev) => contar(herramienta, ev))
    })
    const alAvisar = (e: Event) => {
      const ev = (e as CustomEvent).detail
      if (!(EVENTOS_USO as readonly string[]).includes(ev)) return
      if (hayPersona) contar(herramienta, ev as EventoUso)
      else enEspera.add(ev as EventoUso)
    }
    // las herramientas descargan creando un <a download> y dándole clic
    const alClic = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[download]")
      if (a) contar(herramienta, "descarga")
    }
    // diseñó: cambió un valor del diseño (campo, lista, casilla, archivo subido) o
    // eligió una opción; no cuentan el menú, las pestañas de vista ni medir/deshacer
    const fuera = "nav, header, [role=tablist], [role=dialog], [data-sin-deshacer]"
    const alCambiar = (e: Event) => {
      const el = e.target as Element | null
      if (el?.closest?.("main") && !el.closest(fuera)) contar(herramienta, "diseno")
    }
    const alElegir = (e: MouseEvent) => {
      const b = (e.target as Element | null)?.closest?.("button[aria-pressed]")
      if (b?.closest("main") && !b.closest(fuera)) contar(herramienta, "diseno")
    }
    window.addEventListener(EVENTO_USO, alAvisar)
    if (!soloAvisos) {
      document.addEventListener("click", alClic, true)
      document.addEventListener("change", alCambiar, true)
      document.addEventListener("input", alCambiar, true)
      document.addEventListener("click", alElegir, true)
    }
    return () => {
      quitarGesto()
      window.removeEventListener(EVENTO_USO, alAvisar)
      document.removeEventListener("click", alClic, true)
      document.removeEventListener("change", alCambiar, true)
      document.removeEventListener("input", alCambiar, true)
      document.removeEventListener("click", alElegir, true)
    }
  }, [herramienta, soloAvisos])
  return null
}
