"use client"

// Lo que comparten las partes del editor de muebles pieza por pieza (GeneradorTableros.tsx):
// medidas de inicio, el ejemplo, los tipos y utilidades sin pantalla.
import { useEffect, useState } from "react"
import dynamic from "next/dynamic"
import type { Plano } from "@/lib/generador/ensamble"
import { type Tablero, type TipoUnion } from "@/lib/generador/tableros"
import { type DefHerraje } from "@/lib/generador/herrajes"
import { type DisenoFrente, type Tirador, type TableroC } from "@/lib/generador/componentes"
import type { CajaVista, VistaEstandar } from "../Mueble3D"

export const Mueble3D = dynamic(() => import("../Mueble3D"), { ssr: false })

export type Pt = [number, number, number]

export const cajaVista = (t: Tablero): CajaVista => ({ lo: [t.x0, t.y0, t.z0], hi: [t.x1, t.y1, t.z1] })

export const TABLERO = { ancho: 1220, largo: 2440 }

export const PLANOS: { id: Plano; nombre: string }[] = [
  { id: "lateral", nombre: "Costado" },
  { id: "horizontal", nombre: "Repisa" },
  { id: "frontal", nombre: "Frente" },
]

// Ejemplo mientras no hay imagen: un librero
// Medida de un tablero como la pide el taller: largo × ancho · grueso (ronda 5,
// Héctor: con las tres medidas en x·y·z el grueso salía en medio).
export function medidaTablero(t: { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }) {
  const [largo, ancho, grueso] = [t.x1 - t.x0, t.y1 - t.y0, t.z1 - t.z0].map((n) => Math.round(Math.abs(n))).sort((a, b) => b - a)
  return `${largo} × ${ancho} · ${grueso} mm`
}

export const EJEMPLO: { nombre: string; grosor: number; tableros: Tablero[] } = {
  nombre: "Librero (ejemplo)",
  grosor: 18,
  tableros: [
    { nombre: "Costado izquierdo", plano: "lateral", x0: 0, x1: 18, y0: 0, y1: 300, z0: 0, z1: 1800 },
    { nombre: "Costado derecho", plano: "lateral", x0: 782, x1: 800, y0: 0, y1: 300, z0: 0, z1: 1800 },
    { nombre: "Piso", plano: "horizontal", x0: 18, x1: 782, y0: 0, y1: 300, z0: 60, z1: 78 },
    { nombre: "Repisa 1", plano: "horizontal", x0: 18, x1: 782, y0: 0, y1: 300, z0: 480, z1: 498 },
    { nombre: "Repisa 2", plano: "horizontal", x0: 18, x1: 782, y0: 0, y1: 300, z0: 900, z1: 918 },
    { nombre: "Repisa 3", plano: "horizontal", x0: 18, x1: 782, y0: 0, y1: 300, z0: 1320, z1: 1338 },
    { nombre: "Techo", plano: "horizontal", x0: 18, x1: 782, y0: 0, y1: 300, z0: 1782, z1: 1800 },
    { nombre: "Respaldo", plano: "frontal", x0: 18, x1: 782, y0: 282, y1: 300, z0: 78, z1: 480 },
  ],
}

// tablero nuevo: una repisa al centro del mueble actual
export const VISTAS: [VistaEstandar, string][] = [["iso", "Iso"], ["arriba", "Arriba"], ["frente", "Frente"], ["derecha", "Derecha"], ["atras", "Atrás"], ["izquierda", "Izquierda"], ["abajo", "Abajo"]]

// Ronda 8 (dic 2026): precio inicial por hoja que dio el dueño. Sólo se usa si
// la persona no ha escrito (ni guardado) un precio para ese material: lo suyo manda.
// botón de la barra de atajos del visor 3D
export const BTN_ATAJO = "rounded-[8px] bg-[#1C2431] px-1 py-1.5 font-semibold text-[#C9D2E0] hover:bg-[#243045] disabled:opacity-40"

// valor guardado en el navegador (precios, capas): se lee al abrir y se guarda al cambiar; `releer` lo
// vuelve a leer, por si otra pantalla lo cambió mientras ésta seguía abierta
export function useGuardado<T>(clave: string, inicio: T): [T, (f: (x: T) => T) => void, () => void] {
  const [v, setV] = useState<T>(inicio)
  const releer = () => {
    try {
      const x = localStorage.getItem(clave)
      if (x) setV({ ...inicio, ...JSON.parse(x) })
    } catch {
      // nada guardado
    }
  }
  useEffect(releer, []) // eslint-disable-line react-hooks/exhaustive-deps
  const cambiar = (f: (x: T) => T) =>
    setV((x) => {
      const n = f(x)
      try {
        localStorage.setItem(clave, JSON.stringify(n))
      } catch {
        // sin espacio
      }
      return n
    })
  return [v, cambiar, releer]
}

export function bajarArchivo(nombre: string, datos: BlobPart, tipo: string) {
  const url = URL.createObjectURL(new Blob([datos], { type: tipo }))
  const a = document.createElement("a")
  a.href = url
  a.download = nombre
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export const nombreArchivo = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\w]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase() || "pieza"

export function tableroNuevo(ts: Tablero[], g: number): Tablero {
  const x1 = Math.max(400, ...ts.map((t) => t.x1)), y1 = Math.max(250, ...ts.map((t) => t.y1)), z1 = Math.max(400, ...ts.map((t) => t.z1))
  const z = Math.round(z1 / 2)
  return { nombre: `Tablero ${ts.length + 1}`, plano: "horizontal", x0: 0, x1, y0: 0, y1, z0: z, z1: z + g }
}

// enfoque "imagen": mueble desde una foto o del catálogo; "cocina": biblioteca de gabinetes de cocina y cocina completa
// Diseño que llega del estudio de muebles (/cam/muebles, modo Avanzado) para editarlo pieza por pieza
export type DisenoInicial = { nombre: string; tableros: TableroC[]; grosor: number; union: TipoUnion; material: string; tirador: Tirador; disenoFrente: DisenoFrente; varios?: boolean; herraje?: DefHerraje; herrajes?: DefHerraje[] }
