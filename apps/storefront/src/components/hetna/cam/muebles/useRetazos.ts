"use client"

// Inventario «Mis retazos» del taller. Se guarda en este navegador y, con sesión, en la cuenta
// (lib/muebles/retazosCuenta.ts). Lo comparten el acomodo (para usar los retazos primero) y el
// panel de Hojas.
import { useCallback, useEffect, useRef, useState } from "react"

import { guardarTallerEnCuenta } from "@/lib/muebles/accionesTaller"
import { LLAVE_RETAZOS, type RetazoGuardado, retazosValidos } from "@/lib/muebles/retazos"
import { LLAVE_NOTA_RETAZOS, type NotaRetazos, anotar, juntarRetazos, notaRetazosValida, subido } from "@/lib/muebles/retazosCuenta"

import { type EstadoCuenta, leerCuenta } from "./useTallerCuenta"

const leerDe = (llave: string): unknown => {
  try {
    return JSON.parse(window.localStorage.getItem(llave) || "null")
  } catch {
    return null
  }
}
const leer = () => retazosValidos(leerDe(LLAVE_RETAZOS))
const leerNota = () => notaRetazosValida(leerDe(LLAVE_NOTA_RETAZOS))
function escribir(llave: string, x: unknown): boolean {
  try {
    window.localStorage.setItem(llave, JSON.stringify(x))
    return true
  } catch {
    return false
  }
}
const ponerNota = (n: NotaRetazos) => escribir(LLAVE_NOTA_RETAZOS, n)

/** Al volver a la pestaña se revisa si en otro equipo movieron los retazos, a lo más cada tanto. */
const REVISAR_CADA = 20_000

export function useRetazos() {
  const [inventario, setInventario] = useState<RetazoGuardado[]>([])
  const [fallo, setFallo] = useState(false)
  const [cuenta, setCuenta] = useState<EstadoCuenta>("leyendo")
  // los que se guardaron desde el trabajo abierto: todavía no existen (salen de estas mismas hojas)
  const [recientes, setRecientes] = useState<string[]>([])

  const poner = useCallback((lista: RetazoGuardado[]) => {
    // la misma lista no vuelve a acomodar las hojas
    setInventario((v) => (JSON.stringify(v) === JSON.stringify(lista) ? v : lista))
    setFallo(!escribir(LLAVE_RETAZOS, lista))
  }, [])

  // de uno en uno: si algo cambia mientras se habla con la cuenta, se da otra vuelta al terminar
  const ocupado = useRef(false), otraVez = useRef(false), ultima = useRef(0)
  const ponerAlDia = useCallback(async () => {
    if (ocupado.current) {
      otraVez.current = true
      return
    }
    ocupado.current = true
    try {
      do {
        otraVez.current = false
        ultima.current = Date.now()
        let r = await leerCuenta()
        if (!r.ok) return setCuenta(r.sinCuenta ? "sin-cuenta" : "fallo")
        const j = juntarRetazos({ nota: leerNota(), cuenta: r.cuenta, aqui: leer(), alla: retazosValidos(r.retazos) })
        if (j.agregar.length || j.quitar.length) {
          setCuenta("guardando")
          const mandado = r.cuenta
          // hasta que la cuenta conteste, esto sigue anotado como pendiente
          const n = leerNota()
          if (n.cuenta !== mandado) ponerNota({ cuenta: mandado, agregar: j.agregar.map((x) => x.id), quitar: [] })
          r = await guardarTallerEnCuenta({ ...(j.agregar.length ? { agregar: j.agregar } : {}), ...(j.quitar.length ? { quitar: j.quitar } : {}) })
          if (!r.ok) return setCuenta(r.sinCuenta ? "sin-cuenta" : "fallo")
          if (r.cuenta !== mandado) return setCuenta("fallo")
        }
        // lo pendiente que ya está como debe en la cuenta se borra de la nota
        const alla = retazosValidos(r.retazos), hay = new Set(alla.map((x) => x.id)), nota = leerNota()
        const mia = nota.cuenta === r.cuenta
        const nueva = mia ? subido(nota, r.cuenta, nota.agregar.filter((id) => hay.has(id)), nota.quitar.filter((id) => !hay.has(id))) : { cuenta: r.cuenta, agregar: [], quitar: [] }
        poner(juntarRetazos({ nota: mia ? nueva : nota, cuenta: r.cuenta, aqui: leer(), alla }).lista)
        ponerNota(nueva)
        setCuenta("guardado")
      } while (otraVez.current)
    } finally {
      ocupado.current = false
    }
  }, [poner])

  useEffect(() => {
    setInventario(leer())
    void ponerAlDia()
    // otra pestaña del taller guardó o quitó un retazo
    const alCambiar = (e: StorageEvent) => {
      if (e.key === LLAVE_RETAZOS) setInventario(leer())
    }
    const alVolver = () => {
      if (document.visibilityState === "visible" && Date.now() - ultima.current > REVISAR_CADA) void ponerAlDia()
    }
    window.addEventListener("storage", alCambiar)
    document.addEventListener("visibilitychange", alVolver)
    return () => {
      window.removeEventListener("storage", alCambiar)
      document.removeEventListener("visibilitychange", alVolver)
    }
  }, [ponerAlDia])

  /** Cambia el inventario a partir de lo que hay guardado en este momento (no de una copia vieja). */
  const cambiar = useCallback((hacer: (actual: RetazoGuardado[]) => RetazoGuardado[]) => {
    const antes = leer()
    const nuevo = hacer(antes)
    const ya = new Set(antes.map((r) => r.id))
    const entran = nuevo.filter((r) => !ya.has(r.id)).map((r) => r.id)
    if (entran.length) setRecientes((x) => [...x, ...entran])
    ponerNota(anotar(leerNota(), antes, nuevo))
    poner(nuevo)
    void ponerAlDia()
  }, [poner, ponerAlDia])
  const olvidarRecientes = useCallback(() => setRecientes([]), [])
  return { inventario, cambiar, fallo, recientes, olvidarRecientes, cuenta }
}
