"use client"
import { type RefObject, useCallback, useEffect, useMemo, useRef } from "react"

import { type Guardado, borrarGuardado, desempacarEstado, empacarEstado, guardar, leerFormulario, leerGuardado, ponerFormulario } from "./formulario-guardado"

const PAUSA_MS = 400

export { desempacarEstado, empacarEstado }

// Volver con «Atrás» o recargar (no una visita nueva desde un enlace)
const esRegreso = () => {
  try {
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined
    return !nav || nav.type === "back_forward" || nav.type === "reload"
  } catch {
    return true
  }
}

/**
 * Guarda un estado de React (un objeto) en sessionStorage y lo restaura al
 * montar: al volver con «Atrás» o al recargar el formulario sigue lleno.
 * Con `scroll` también regresa a la posición donde estaba (antes quedaba en el
 * pie de página porque el estimado aún no existía al restaurar el scroll).
 * Llama a borrar() cuando el envío salió bien. Con clave null no hace nada.
 */
export function useFormularioGuardado<T extends Record<string, unknown>>(
  clave: string | null,
  estado: T,
  setEstado: (v: T) => void,
  opciones: { scroll?: boolean } = {}
) {
  const primera = useRef(true)
  const enviado = useRef(false)
  const conScroll = Boolean(opciones.scroll)
  useEffect(() => {
    if (!clave) return
    const { estado: nuevo, y } = desempacarEstado(leerGuardado(`e:${clave}`), estado)
    if (nuevo) setEstado(nuevo)
    if (conScroll && nuevo && y !== null && y > 0 && esRegreso()) {
      // Espera a que el estimado y la solicitud se pinten con lo restaurado
      const ir = () => window.scrollTo({ top: y, behavior: "auto" })
      const t1 = setTimeout(ir, 120)
      const t2 = setTimeout(ir, 450)
      return () => {
        clearTimeout(t1)
        clearTimeout(t2)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave])
  const ultimo = useRef(estado)
  ultimo.current = estado
  useEffect(() => {
    if (!clave) return
    // El primer render trae el estado inicial: no pisa lo guardado
    if (primera.current) {
      primera.current = false
      return
    }
    if (enviado.current) return
    const t = setTimeout(() => guardar(`e:${clave}`, empacarEstado(estado, conScroll ? window.scrollY : undefined)), PAUSA_MS)
    return () => clearTimeout(t)
  }, [clave, estado, conScroll])
  // La posición cambia sin que cambie el estado: se guarda al salir de la página
  useEffect(() => {
    if (!clave || !conScroll) return
    const alSalir = () => {
      if (enviado.current || primera.current) return
      guardar(`e:${clave}`, empacarEstado(ultimo.current, window.scrollY))
    }
    window.addEventListener("pagehide", alSalir)
    const alOcultar = () => document.visibilityState === "hidden" && alSalir()
    document.addEventListener("visibilitychange", alOcultar)
    return () => {
      window.removeEventListener("pagehide", alSalir)
      document.removeEventListener("visibilitychange", alOcultar)
    }
  }, [clave, conScroll])
  const borrar = useCallback(() => {
    enviado.current = true
    if (clave) borrarGuardado(`e:${clave}`)
  }, [clave])
  return { borrar }
}

/**
 * Lo mismo para un formulario sin control de React (inputs con defaultValue):
 * lee y pone los valores directo en el DOM. `excluir` son los nombres que ya
 * guarda useFormularioGuardado (campos controlados) o que no deben volver.
 */
export function useFormularioDomGuardado(
  clave: string | null,
  form: RefObject<HTMLFormElement | null>,
  opciones: { excluir?: string[]; alRestaurar?: (d: Guardado) => void } = {}
) {
  const excluir = opciones.excluir || []
  const alRestaurar = useRef(opciones.alRestaurar)
  alRestaurar.current = opciones.alRestaurar
  const enviado = useRef(false)
  const lista = excluir.join(",")
  useEffect(() => {
    const f = form.current
    if (!clave || !f) return
    const ex = lista ? lista.split(",") : []
    const g = leerGuardado(`d:${clave}`)
    if (g) {
      ponerFormulario(f, g, ex)
      alRestaurar.current?.(g)
    }
    let t: ReturnType<typeof setTimeout> | null = null
    const alCambiar = () => {
      if (enviado.current) return
      if (t) clearTimeout(t)
      t = setTimeout(() => form.current && guardar(`d:${clave}`, leerFormulario(form.current, ex)), PAUSA_MS)
    }
    f.addEventListener("input", alCambiar)
    f.addEventListener("change", alCambiar)
    return () => {
      if (t) clearTimeout(t)
      f.removeEventListener("input", alCambiar)
      f.removeEventListener("change", alCambiar)
    }
  }, [clave, form, lista])
  const borrar = useCallback(() => {
    enviado.current = true
    if (clave) borrarGuardado(`d:${clave}`)
  }, [clave])
  return { borrar }
}

/**
 * Atajo para componentes con muchos useState sueltos (generadores): recibe
 * { nombre: [valor, setValor] } y guarda/restaura todos juntos.
 * Ej.: useCamposGuardados("gen:letrero", { texto: [texto, setTexto], alto: [alto, setAlto] })
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function useCamposGuardados(clave: string | null, campos: Record<string, readonly [unknown, (v: any) => void]>, opciones: { scroll?: boolean } = {}) {
  const valores: Record<string, unknown> = {}
  for (const [k, [v]] of Object.entries(campos)) valores[k] = v
  const firma = JSON.stringify(valores)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const estado = useMemo(() => valores, [firma])
  const setters = useRef(campos)
  setters.current = campos
  return useFormularioGuardado(
    clave,
    estado,
    (g) => {
      for (const [k, v] of Object.entries(g)) setters.current[k]?.[1](v)
    },
    opciones
  )
}
