"use client"

// «Fabrícamelo» desde una herramienta del Estudio llega a la solicitud con el
// archivo ya puesto. Si algún taller tiene precio firme para ese trabajo, aquí
// arriba se muestra su precio para pagar en ese momento, en vez de esperar
// propuestas. Si no hay ninguno, no se ve nada y queda la solicitud de siempre.
import { useEffect, useState } from "react"

import { PreciosFirmes } from "@/components/hetna/cotizador/PreciosFirmes"
import { type GeoCad, leerArchivoCad } from "@/lib/cotizador/archivo-cad"
import type { ServicioPF } from "@/lib/cotizar/precio-firme"

/** Proceso de la solicitud («Corte láser», «Impresión 3D»…) → servicio con precio firme. Pura. */
export function servicioPFDeProceso(proceso: string | undefined, tipo: "2d" | "3d"): ServicioPF | null {
  const p = (proceso || "").toLowerCase()
  if (tipo === "3d") return /impres|3d/.test(p) || !p ? "impresion3d" : null
  if (/plasma/.test(p)) return "plasma"
  if (/router|fresad/.test(p)) return "router"
  if (/l[aá]ser|grabad|corte cnc/.test(p) || !p) return "laser"
  return null
}

export function PrecioFirmeDeArchivo({ archivo, proceso, cantidad }: { archivo: File | null; proceso?: string; cantidad: number }) {
  const [geo, setGeo] = useState<GeoCad | null>(null)
  const [subido, setSubido] = useState<{ clave: string; nombre: string; tamano: number } | null>(null)

  useEffect(() => {
    let vivo = true
    setGeo(null)
    setSubido(null)
    if (!archivo || !/\.(dxf|svg|stl|obj)$/i.test(archivo.name)) return
    leerArchivoCad(archivo)
      .then((g) => vivo && setGeo(g))
      .catch(() => undefined)
    return () => {
      vivo = false
    }
  }, [archivo])

  if (!geo || !archivo) return null
  const servicio = servicioPFDeProceso(proceso, geo.tipo === "3d" ? "3d" : "2d")
  if (!servicio) return null
  return (
    <PreciosFirmes
      silencioso
      servicio={servicio}
      medidas={{ largo: geo.largo, ancho: geo.ancho, alto: geo.tipo === "3d" ? geo.alto : 0, corte_mm: geo.corte_mm, perforaciones: geo.perforaciones, volumen_cm3: geo.volumen_cm3 }}
      cantidad={Math.max(1, cantidad || 1)}
      archivo={archivo}
      subido={subido}
      alSubir={setSubido}
    />
  )
}
