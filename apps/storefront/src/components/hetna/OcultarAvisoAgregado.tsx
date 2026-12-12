"use client"

import { useEffect } from "react"
import { toast } from "sonner"

// Ronda 17 (Marisol): el aviso «Agregado al carrito · Ver carrito» seguía
// encima del carrito ya abierto. En el carrito y el checkout se quita.
export function OcultarAvisoAgregado() {
  useEffect(() => {
    toast.dismiss()
  }, [])
  return null
}
