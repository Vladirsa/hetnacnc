"use client"

// Precio en vivo (/store/precio-instantaneo) mientras el cliente mueve medidas:
// espera a que deje de mover, descarta respuestas viejas y nunca se queda en
// "Calculando…". Lo usan el 2D Studio y el precio de las herramientas.
import { useEffect, useRef, useState } from "react"

import { type CotizarLeadInput, type PrecioEnVivo, precioEnVivo } from "@/lib/cotizar/acciones"
import { sumarPrecios } from "@/lib/cotizador/sumar-precios"

export type EntradaPrecioEnVivo = Omit<CotizarLeadInput, "email" | "nombre" | "telefono" | "ciudad" | "piezas_mes_estimado" | "rastreo" | "evento_id">

/** Pesos mexicanos; centavos sólo en montos chicos. */
export const pesos = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: n < 100 ? 2 : 0 })

export function usePrecioEnVivo(entrada: EntradaPrecioEnVivo | null, espera = 500): { precio: PrecioEnVivo | null; cargando: boolean } {
  const [precio, setPrecio] = useState<PrecioEnVivo | null>(null)
  const [cargando, setCargando] = useState(false)
  const turno = useRef(0)
  // el objeto cambia en cada render; lo que cuenta es su contenido
  const clave = entrada && entrada.ancho > 0 && entrada.largo > 0 && entrada.cantidad > 0 ? JSON.stringify(entrada) : ""

  useEffect(() => {
    const mio = ++turno.current // cualquier respuesta anterior ya no cuenta
    if (!clave) {
      setPrecio(null)
      setCargando(false)
      return
    }
    setCargando(true)
    const t = setTimeout(async () => {
      let r: PrecioEnVivo | null = null
      try {
        r = await precioEnVivo(JSON.parse(clave) as EntradaPrecioEnVivo)
      } catch {
        r = null
      }
      if (mio !== turno.current) return
      setPrecio(r)
      setCargando(false)
    }, espera)
    return () => clearTimeout(t)
  }, [clave, espera])

  return { precio, cargando }
}

/**
 * Suma de varios precios en vivo: un trabajo con más de un material (letras de
 * MDF con frente de acrílico) es un corte por material. Si falta el precio de
 * uno, no hay suma: una cifra a medias engaña.
 */
export function usePrecioSuma(entradas: EntradaPrecioEnVivo[], espera = 500): { precio: Pick<PrecioEnVivo, "minimo" | "recomendado" | "maximo"> | null; cargando: boolean } {
  const [precio, setPrecio] = useState<Pick<PrecioEnVivo, "minimo" | "recomendado" | "maximo"> | null>(null)
  const [cargando, setCargando] = useState(false)
  const turno = useRef(0)
  const clave = entradas.length && entradas.every((e) => e.ancho > 0 && e.largo > 0 && e.cantidad > 0) ? JSON.stringify(entradas) : ""

  useEffect(() => {
    const mio = ++turno.current
    if (!clave) {
      setPrecio(null)
      setCargando(false)
      return
    }
    setCargando(true)
    const t = setTimeout(async () => {
      const r = await Promise.all((JSON.parse(clave) as EntradaPrecioEnVivo[]).map((e) => precioEnVivo(e).catch(() => null)))
      if (mio !== turno.current) return
      setPrecio(sumarPrecios(r))
      setCargando(false)
    }, espera)
    return () => clearTimeout(t)
  }, [clave, espera])

  return { precio, cargando }
}
