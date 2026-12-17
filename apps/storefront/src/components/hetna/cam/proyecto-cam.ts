"use client"

// PROYECTO COMPARTIDO DEL CAM: lo que se captura una vez y usan todas las herramientas
// (hoy: material y espesor; se guarda en el navegador). Cada herramienta lo toma al abrirse y lo
// actualiza cuando el usuario lo cambia, así Diseñar, Relieve y 2D hablan del mismo tablero.
import { useEffect, useRef, useSyncExternalStore } from "react"

import { useHerramientaActiva } from "./activa-cam"

export type ProyectoCam = { espesor?: number; material?: string }

const LLAVE = "hetna_cam_proyecto_v1"
let estado: ProyectoCam = {}
let cargado = false
const oyentes = new Set<() => void>()

function cargar() {
  if (cargado || typeof window === "undefined") return
  cargado = true
  try {
    const d = JSON.parse(localStorage.getItem(LLAVE) || "null")
    if (d && typeof d === "object") {
      if (Number(d.espesor) > 0 && Number(d.espesor) <= 200) estado.espesor = Number(d.espesor)
      if (typeof d.material === "string" && d.material.length < 30) estado.material = d.material
    }
  } catch {
    // sin almacenamiento: el proyecto vive sólo en esta pestaña
  }
}

export const leerProyecto = (): ProyectoCam => {
  cargar()
  return estado
}

/** Cambia uno o varios datos del proyecto y avisa a las herramientas. Sin cambios reales no avisa. */
export function publicarProyecto(cambio: ProyectoCam) {
  cargar()
  const nuevo = { ...estado }
  let hubo = false
  if (cambio.espesor !== undefined && Number.isFinite(cambio.espesor) && cambio.espesor > 0 && cambio.espesor <= 200 && cambio.espesor !== estado.espesor) {
    nuevo.espesor = Math.round(cambio.espesor * 100) / 100
    hubo = true
  }
  if (cambio.material !== undefined && cambio.material && cambio.material !== estado.material) {
    nuevo.material = cambio.material
    hubo = true
  }
  if (!hubo) return
  estado = nuevo
  try {
    localStorage.setItem(LLAVE, JSON.stringify(estado))
  } catch {
    // sin almacenamiento
  }
  oyentes.forEach((f) => f())
}

const suscribir = (f: () => void) => {
  oyentes.add(f)
  return () => {
    oyentes.delete(f)
  }
}

/** El proyecto compartido, para pintarlo (barra del proyecto). */
export function useProyectoCam(): ProyectoCam {
  return useSyncExternalStore(suscribir, leerProyecto, () => ({}))
}

/**
 * Mantiene un dato de la herramienta igual al del proyecto. Al abrirse (o volver a verse) la herramienta toma
 * el dato del proyecto; mientras se ve, lo que el usuario cambie aquí se publica. Oculta, no hace nada.
 */
export function useCampoProyecto<K extends keyof ProyectoCam>(campo: K, valor: ProyectoCam[K], poner: (v: NonNullable<ProyectoCam[K]>) => void) {
  const activa = useHerramientaActiva()
  const proyecto = useProyectoCam()
  const estabaActiva = useRef(false)
  const ultimo = useRef<ProyectoCam[K]>(undefined)

  // Al verse la herramienta: toma el dato del proyecto (o, si el proyecto aún no lo tiene, le pone el suyo)
  useEffect(() => {
    if (!activa) {
      estabaActiva.current = false
      return
    }
    if (estabaActiva.current) return
    estabaActiva.current = true
    const delProyecto = leerProyecto()[campo]
    if (delProyecto !== undefined && delProyecto !== valor) poner(delProyecto as NonNullable<ProyectoCam[K]>)
    else if (delProyecto === undefined && valor !== undefined) publicarProyecto({ [campo]: valor } as ProyectoCam)
    ultimo.current = valor
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activa])

  // Lo que el usuario cambia en esta herramienta mientras se ve, se publica
  useEffect(() => {
    if (!activa || !estabaActiva.current) return
    if (valor === ultimo.current) return
    ultimo.current = valor
    if (valor !== undefined) publicarProyecto({ [campo]: valor } as ProyectoCam)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valor, activa])

  // Si el proyecto cambió desde otro lado (la barra del proyecto) mientras se ve, se adopta
  useEffect(() => {
    if (!activa || !estabaActiva.current) return
    const delProyecto = proyecto[campo]
    if (delProyecto !== undefined && delProyecto !== valor && delProyecto !== ultimo.current) {
      ultimo.current = delProyecto
      poner(delProyecto as NonNullable<ProyectoCam[K]>)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [proyecto])
}
