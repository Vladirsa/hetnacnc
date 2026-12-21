"use client"

// Repisas y divisiones con la mano (Un mueble → Diseño): une lo que sabe el motor
// (lib/muebles/interior.ts) con el 3D (la orilla que se jala), la tarjeta de la pieza
// (altura, subir, bajar, quitar) y el botón «+ Repisa».
import { useMemo, useState } from "react"

import type { PiezaTirable } from "@/components/hetna/generador/Mueble3D"
import type { MuebleCompleto } from "@/lib/generador/componentes"
import type { EstadoMueble } from "@/lib/muebles/estudio"
import { cabeOtraRepisa, llegaA, movibleDe, mover, pasoDe, ponerRepisa, quitar } from "@/lib/muebles/interior"

import type { LugarPieza } from "./TarjetaPieza"

type Punto = [number, number, number]
type Opciones = {
  /** el diseño con que se armó `m` */
  estado: EstadoMueble
  m: MuebleCompleto
  sel: number | null
  setSel: (i: number | null) => void
  cambiar: (parcial: Partial<EstadoMueble>, etiqueta: string) => void
  /** abre las puertas para que se vea lo que se acaba de poner */
  alPoner: () => void
}

export function useInterior({ estado, m, sel, setSel, cambiar, alPoner }: Opciones) {
  // dónde se tocó el fondo del mueble: ahí se pone la siguiente repisa
  const [punto, setPunto] = useState<Punto | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const mv = useMemo(() => movibleDe(estado, m, sel), [estado, m, sel])
  const poner = (a: number) => {
    if (mv && Math.abs(a - mv.valor) > 0.05) cambiar(mover(m, mv, a), mv.tipo === "repisa" ? `Repisa a ${Math.round(a)} mm` : `División a ${Math.round(a)} mm`)
  }
  const tirable: PiezaTirable | null = mv && {
    piezas: mv.piezas,
    eje: mv.eje,
    borde: mv.borde,
    medir: (delta, fino) => {
      const ds = llegaA(mv, delta, fino) - mv.valor
      const [a, b] = [Math.round(mv.libre[0] + ds), Math.round(mv.libre[1] - ds)]
      return { ds, texto: mv.tipo === "repisa" ? `↑ ${b} mm · ↓ ${a} mm` : `← ${a} mm · → ${b} mm` }
    },
    soltar: (ds) => poner(mv.valor + ds),
  }
  const lugar: LugarPieza | undefined = mv
    ? {
        division: mv.tipo === "division",
        valor: Math.round(mv.valor * 10) / 10,
        libre: mv.libre,
        alPoner: (v) => poner(llegaA(mv, v - mv.valor, true)),
        alPaso: (s) => poner(pasoDe(mv, s)),
        alQuitar: () => {
          setSel(null)
          cambiar(quitar(m, mv), mv.tipo === "repisa" ? "Quitar repisa" : "Quitar división")
        },
      }
    : undefined
  return {
    tirable,
    lugar,
    punto,
    /** lo que se tocó en el 3D: tocar el fondo marca dónde va la siguiente repisa */
    alTocar: (i: number | null, p: Punto | null) => {
      setAviso(null)
      setPunto(i !== null && p && m.piezas[i]?.rol === "fondo" && cabeOtraRepisa(estado) ? p : null)
    },
    aviso,
    puedePoner: cabeOtraRepisa(estado),
    ponerRepisa: () => {
      const n = ponerRepisa(estado, m, punto?.[2])
      setPunto(null)
      setAviso(n ? null : "Ya no cabe otra repisa: sube o baja las que tiene, o haz el mueble más alto.")
      if (!n) return
      cambiar(n.cambio, `Repisas ${n.cambio.repisas}`)
      setSel(n.indice)
      alPoner()
    },
  }
}
