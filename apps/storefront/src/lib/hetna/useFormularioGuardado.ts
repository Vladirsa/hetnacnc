"use client"
import { type RefObject, useCallback, useEffect, useRef } from "react"

import { type Guardado, borrarGuardado, guardar, leerFormulario, leerGuardado, ponerFormulario } from "./formulario-guardado"

const PAUSA_MS = 400

/**
 * Guarda un estado de React (un objeto) en sessionStorage y lo restaura al
 * montar: al volver con «Atrás» el formulario sigue lleno. Llama a borrar()
 * cuando el envío salió bien. Con clave null no hace nada.
 */
export function useFormularioGuardado<T extends Record<string, unknown>>(clave: string | null, estado: T, setEstado: (v: T) => void) {
  const primera = useRef(true)
  const enviado = useRef(false)
  useEffect(() => {
    if (!clave) return
    const g = leerGuardado(`e:${clave}`)
    // Sólo las llaves que el estado ya tiene, con el mismo tipo
    if (g) {
      const nuevo = { ...estado }
      let cambia = false
      for (const k of Object.keys(estado)) {
        if (k in g && typeof g[k] === typeof estado[k]) {
          ;(nuevo as Record<string, unknown>)[k] = g[k]
          cambia = true
        }
      }
      if (cambia) setEstado(nuevo)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave])
  useEffect(() => {
    if (!clave) return
    // El primer render trae el estado inicial: no pisa lo guardado
    if (primera.current) {
      primera.current = false
      return
    }
    if (enviado.current) return
    const t = setTimeout(() => guardar(`e:${clave}`, estado), PAUSA_MS)
    return () => clearTimeout(t)
  }, [clave, estado])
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
