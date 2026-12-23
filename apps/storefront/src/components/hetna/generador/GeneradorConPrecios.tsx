"use client"

// El editor pieza por pieza lee los precios del navegador una sola vez, al abrir. Aquí se espera
// un momento a que lleguen los de la cuenta y, con el editor abierto, se sube lo que cambie.
import { type ComponentProps, useEffect, useState } from "react"

import { editorAbierto, preciosListos } from "@/components/hetna/cam/muebles/usePreciosCuenta"

import { GeneradorTableros } from "./GeneradorTableros"

/** Si la cuenta no contesta en este tiempo, el editor abre con los precios de este navegador. */
const ESPERA_MAXIMA = 2500

export function GeneradorConPrecios(p: ComponentProps<typeof GeneradorTableros>) {
  const [listo, setListo] = useState(false)
  useEffect(() => {
    let cerrar: (() => void) | null = null, fuera = false
    const abrir = () => {
      if (fuera || cerrar) return
      cerrar = editorAbierto()
      setListo(true)
    }
    const t = setTimeout(abrir, ESPERA_MAXIMA)
    void preciosListos().then(abrir)
    return () => {
      fuera = true
      clearTimeout(t)
      cerrar?.()
    }
  }, [])
  return listo ? <GeneradorTableros {...p} /> : null
}
