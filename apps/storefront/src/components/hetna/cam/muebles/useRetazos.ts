"use client"

// Inventario «Mis retazos» del taller, guardado en este navegador. Lo comparten el
// acomodo (para usar los retazos primero) y el panel de Hojas.
import { useCallback, useEffect, useState } from "react"

import { LLAVE_RETAZOS, type RetazoGuardado, retazosValidos } from "@/lib/muebles/retazos"

function leer(): RetazoGuardado[] {
  try {
    return retazosValidos(JSON.parse(window.localStorage.getItem(LLAVE_RETAZOS) || "[]"))
  } catch {
    return []
  }
}

export function useRetazos() {
  const [inventario, setInventario] = useState<RetazoGuardado[]>([])
  const [fallo, setFallo] = useState(false)
  // los que se guardaron desde el trabajo abierto: todavía no existen (salen de estas mismas hojas)
  const [recientes, setRecientes] = useState<string[]>([])
  useEffect(() => {
    setInventario(leer())
    // otra pestaña del taller guardó o quitó un retazo
    const alCambiar = (e: StorageEvent) => {
      if (e.key === LLAVE_RETAZOS) setInventario(leer())
    }
    window.addEventListener("storage", alCambiar)
    return () => window.removeEventListener("storage", alCambiar)
  }, [])
  /** Cambia el inventario a partir de lo que hay guardado en este momento (no de una copia vieja). */
  const cambiar = useCallback((hacer: (actual: RetazoGuardado[]) => RetazoGuardado[]) => {
    const antes = leer()
    const nuevo = hacer(antes)
    const ya = new Set(antes.map((r) => r.id))
    const entran = nuevo.filter((r) => !ya.has(r.id)).map((r) => r.id)
    if (entran.length) setRecientes((x) => [...x, ...entran])
    setInventario(nuevo)
    try {
      window.localStorage.setItem(LLAVE_RETAZOS, JSON.stringify(nuevo))
      setFallo(false)
    } catch {
      setFallo(true)
    }
  }, [])
  const olvidarRecientes = useCallback(() => setRecientes([]), [])
  return { inventario, cambiar, fallo, recientes, olvidarRecientes }
}
