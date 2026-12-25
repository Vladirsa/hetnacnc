"use client"

import { useEffect, useState } from "react"

/**
 * ¿Pantalla de computadora (≥ 1024 px, el `lg` de Tailwind)? `undefined` hasta
 * saberlo. Para poner UNA sola copia de algo que en el celular va en otro lugar:
 * con dos copias escondidas por CSS se pediría el precio dos veces.
 */
export function useEscritorio(): boolean | undefined {
  const [es, setEs] = useState<boolean>()
  useEffect(() => {
    const m = window.matchMedia("(min-width: 1024px)")
    const leer = () => setEs(m.matches)
    leer()
    m.addEventListener("change", leer)
    return () => m.removeEventListener("change", leer)
  }, [])
  return es
}
