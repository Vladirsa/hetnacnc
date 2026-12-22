"use client"

// Lleva las reglas del taller a la cuenta del cliente y las trae de regreso en cualquier equipo.
// Sin sesión no hace nada: todo sigue guardado en este navegador, como siempre.
import { useCallback, useEffect, useRef, useState } from "react"

import { guardarTallerEnCuenta, leerTallerDeCuenta } from "@/lib/muebles/accionesTaller"
import { LLAVE_NOTA, type Nota, type RespuestaTaller, decidirReglas, notaValida } from "@/lib/muebles/tallerCuenta"

/** sin-cuenta: no ha entrado · guardado: la cuenta está al día · guardando · fallo: se reintenta al volver a abrir */
export type EstadoCuenta = "leyendo" | "sin-cuenta" | "guardando" | "guardado" | "fallo"

let enCamino: Promise<RespuestaTaller> | null = null
/** Lee la cuenta. Al abrir la piden a la vez las reglas y los retazos: con una vuelta alcanza. */
export const leerCuenta = () => (enCamino ??= leerTallerDeCuenta().finally(() => (enCamino = null)))

const leerNota = (): Nota => {
  try {
    return notaValida(JSON.parse(window.localStorage.getItem(LLAVE_NOTA) || "null"))
  } catch {
    return notaValida(null)
  }
}
const ponerNota = (n: Nota) => {
  try {
    window.localStorage.setItem(LLAVE_NOTA, JSON.stringify(n))
  } catch {
    // sin permiso de guardar: se vuelve a decidir al abrir
  }
}

/** Espera a que dejen de tocar los botones − y + antes de mandar. */
const PAUSA = 900

export function useReglasEnCuenta<R extends Record<string, number>>(o: { leer: () => R; aplicar: (r: unknown) => void; inicio: R }) {
  const [estado, setEstado] = useState<EstadoCuenta>("leyendo")
  const ref = useRef(o)
  ref.current = o
  const cuenta = useRef<string | null>(null)
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null)
  // cada cambio sube el número: si cambió algo mientras se guardaba, todavía falta subir
  const cambio = useRef(0)

  const subir = useCallback(async () => {
    const de = cuenta.current
    if (!de) return
    const n = cambio.current
    setEstado("guardando")
    const r = await guardarTallerEnCuenta({ reglas: ref.current.leer() })
    if (n !== cambio.current) return // ya viene otro guardado con lo más nuevo
    if (!r.ok) return setEstado(r.sinCuenta ? "sin-cuenta" : "fallo")
    ponerNota({ cuenta: r.cuenta })
    setEstado("guardado")
  }, [])

  useEffect(() => {
    let vivo = true
    void (async () => {
      const n = cambio.current
      const r = await leerCuenta()
      if (!vivo) return
      if (!r.ok) return setEstado(r.sinCuenta ? "sin-cuenta" : "fallo")
      cuenta.current = r.cuenta
      const { leer, aplicar, inicio } = ref.current
      const aqui = leer()
      // si movió una regla mientras se leía la cuenta, manda lo que acaba de hacer
      const que = n !== cambio.current ? "subir" : decidirReglas({ nota: leerNota(), cuenta: r.cuenta, hayEnCuenta: !!r.reglas, cambiadasAqui: Object.keys(inicio).some((k) => aqui[k] !== inicio[k]) })
      if (que === "subir") {
        ponerNota({ cuenta: r.cuenta, reglasSinSubir: true })
        return void subir()
      }
      if (que === "bajar") aplicar(r.reglas)
      if (que === "fabrica") aplicar(inicio)
      ponerNota({ cuenta: r.cuenta })
      setEstado("guardado")
    })()
    return () => {
      vivo = false
      if (espera.current) clearTimeout(espera.current)
    }
  }, [subir])

  /** Avisar después de guardar en el navegador: se manda a la cuenta en un momento. */
  const cambiaron = useCallback(() => {
    cambio.current++
    const nota = leerNota()
    if (nota.cuenta) ponerNota({ ...nota, reglasSinSubir: true })
    if (!cuenta.current) return
    ponerNota({ cuenta: cuenta.current, reglasSinSubir: true })
    setEstado("guardando")
    if (espera.current) clearTimeout(espera.current)
    espera.current = setTimeout(() => void subir(), PAUSA)
  }, [subir])

  return { estado, cambiaron }
}
