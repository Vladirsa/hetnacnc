// Tipos que comparten los dos paneles de Cuarto completo: Biblioteca (izquierda) y Propiedades (derecha).
import type { KeyboardEvent, PointerEvent } from "react"

import type { Pared } from "@/lib/generador/escenaMuebles"
import type { Doc } from "./docEstudio"

export type Paneles = { izq: number; der: number; verIzq: boolean; verDer: boolean }
type Lado = "izq" | "der"
export type Estirar = (lado: Lado) => (e: PointerEvent<HTMLDivElement>) => void
export type EstirarTecla = (lado: Lado) => (e: KeyboardEvent) => void
export type ChipsPared = (activa: Pared, poner: (p: Pared) => void, etiqueta: string, sinIsla?: boolean) => React.ReactNode
export type CambiarDoc = (f: (d: Doc) => Partial<Doc>, nuevaSel?: string | null) => void
