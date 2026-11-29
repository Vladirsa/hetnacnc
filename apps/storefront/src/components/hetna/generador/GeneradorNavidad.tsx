"use client"

// Navidad (2D Studio): adornos con apellido, esfera plana con nombre, copo de
// nieve, esfera de discos encastrados y árbol de encastre, en una sola herramienta con modos. Cada modo
// tiene su dirección (/disenar/<slug>) y la liga compartida abre el mismo.
import dynamic from "next/dynamic"
import { useState } from "react"

import type { ModoNavidad2D } from "./GeneradorNavidad2D"
import { SelectorModos, type Modo } from "./SelectorModos"

const GeneradorAdornos = dynamic(() => import("./GeneradorAdornos").then((x) => x.GeneradorAdornos))
const GeneradorEsferas = dynamic(() => import("./GeneradorEsferas").then((x) => x.GeneradorEsferas))
const GeneradorNavidad2D = dynamic(() => import("./GeneradorNavidad2D").then((x) => x.GeneradorNavidad2D))

export type ModoNavidad = "apellido" | "esfera" | ModoNavidad2D

const MODOS: Modo<ModoNavidad>[] = [
  {
    id: "apellido",
    slug: "adornos-apellido",
    nombre: "Con nombre o apellido",
    nota: "Calado o grabado: escribe \"Rivera\" y listo",
    icono: (
      <>
        <circle cx="20" cy="23" r="12" />
        <path d="M16 11h8V8h-8zM13 23h14M15 28h10" />
      </>
    ),
  },
  {
    id: "esfera",
    slug: "esferas-navidad",
    nombre: "Esfera con nombre",
    nota: "Plana, una por nombre",
    icono: (
      <>
        <circle cx="20" cy="23" r="12" />
        <path d="M16 11h8V8h-8zM20 8V5M8 21h24M8 26h24" />
      </>
    ),
  },
  {
    id: "copo",
    slug: "copos-nieve",
    nombre: "Copo de nieve",
    nota: "Cada número, un copo distinto",
    icono: <path d="M20 4v32M6 12l28 16M6 28l28-16M15 6l5 4 5-4M15 34l5-4 5 4" />,
  },
  {
    id: "discos",
    slug: "esfera-discos",
    nombre: "Esfera de discos",
    nota: "Dos discos que se cruzan",
    icono: (
      <>
        <circle cx="20" cy="21" r="13" />
        <ellipse cx="20" cy="21" rx="5" ry="13" />
        <path d="M20 8V4" />
      </>
    ),
  },
  {
    id: "arbol",
    slug: "arbol-encastre",
    nombre: "Árbol de encastre",
    nota: "Dos pinos que se paran solos",
    icono: <path d="M20 4l-9 12h5l-8 11h24l-8-11h5zM18 27h4v8h-4z" />,
  },
]

export function GeneradorNavidad({ modoInicial = "apellido" }: { modoInicial?: ModoNavidad }) {
  const [modo, setModo] = useState<ModoNavidad>(modoInicial)
  const cabecera = <SelectorModos titulo="Navidad" modos={MODOS} modo={modo} cambiar={setModo} />
  if (modo === "apellido") return <GeneradorAdornos cabecera={cabecera} />
  if (modo === "esfera") return <GeneradorEsferas cabecera={cabecera} />
  // key: cada modo arranca con sus medidas de partida
  return <GeneradorNavidad2D key={modo} modo={modo} cabecera={cabecera} />
}
