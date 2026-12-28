"use client"

// Un diseño del catálogo 2D (lib/generador/disenos2d): baja sólo su familia y lo dibuja.
import { useEffect, useState } from "react"

import { T } from "@/components/hetna/i18n/Idioma"
import { cargarFicha } from "@/lib/generador/disenos2d/cargar"
import type { MetaDiseno } from "@/lib/generador/disenos2d/catalogo"
import type { Ficha } from "@/lib/generador/fichas"

import { PantallaFicha } from "./PantallaFicha"

export function GeneradorDiseno2D({ meta }: { meta: MetaDiseno }) {
  const { id } = meta
  const [ficha, setFicha] = useState<{ id: string; ficha: Ficha } | null>(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    let vivo = true
    setError(false)
    cargarFicha(meta).then((f) => vivo && setFicha({ id, ficha: f })).catch(() => vivo && setError(true))
    return () => { vivo = false }
  }, [id, meta])
  if (ficha?.id === id) return <PantallaFicha key={id} ficha={ficha.ficha} />
  return <div className="grid min-h-[70vh] place-items-center p-6 text-center text-[14px] text-[#8A97AB]"><T>{error ? "No se pudo abrir el diseño. Revisa tu conexión y vuelve a cargar la página." : "Abriendo el diseño…"}</T></div>
}
