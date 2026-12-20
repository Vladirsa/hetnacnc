"use client"

// Árbol de estructura del mueble (Un mueble): Mueble → Secciones → Estructura, Repisas,
// Puertas, Cajones… → piezas. Tocar una rama la pinta completa en el 3D; tocar una
// pieza la selecciona. La flecha abre y cierra la rama sin cambiar la selección.
import { useEffect, useMemo, useState } from "react"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import { type NodoArbol, abiertasDeInicio, caminoA } from "@/lib/muebles/arbolEstructura"

type Props = {
  raiz: NodoArbol
  /** pieza seleccionada (índice de mueble.piezas) */
  pieza: number | null
  /** rama seleccionada (id del nodo) */
  rama: string | null
  alTocarPieza: (indice: number) => void
  alTocarRama: (id: string) => void
}

export function ArbolEstructura({ raiz, pieza, rama, alTocarPieza, alTocarRama }: Props) {
  const t = useT()
  // la forma del árbol (qué ramas hay): si cambia, se vuelve a abrir como al inicio
  const forma = useMemo(() => {
    const ids: string[] = []
    const baja = (n: NodoArbol) => {
      if (n.tipo !== "pieza") ids.push(n.id)
      n.hijos.forEach(baja)
    }
    baja(raiz)
    return ids.join("|")
  }, [raiz])
  const [abiertas, setAbiertas] = useState<Set<string>>(() => new Set(abiertasDeInicio(raiz)))
  useEffect(() => {
    // en el celular empieza cerrado para no empujar el mueble hacia abajo
    const chica = typeof window !== "undefined" && window.innerWidth < 1024
    setAbiertas(new Set(chica ? [] : abiertasDeInicio(raiz)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [forma])
  // al elegir una pieza en el 3D, se abre el camino hasta ella
  useEffect(() => {
    if (pieza === null) return
    setAbiertas((a) => {
      const camino = caminoA(raiz, pieza)
      if (camino.every((id) => a.has(id))) return a
      return new Set([...a, ...camino])
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pieza, forma])

  const alternar = (id: string) =>
    setAbiertas((a) => {
      const b = new Set(a)
      if (b.has(id)) b.delete(id)
      else b.add(id)
      return b
    })

  const fila = (n: NodoArbol, nivel: number) => {
    if (n.tipo === "pieza") {
      const elegida = pieza === n.piezas[0]
      return (
        <li key={n.id} role="none">
          <button
            type="button"
            role="treeitem"
            aria-selected={elegida}
            onClick={() => alTocarPieza(n.piezas[0])}
            style={{ paddingLeft: 8 + nivel * 12 + 18 }}
            className={`flex min-h-[30px] w-full items-center gap-2 pr-1 text-left text-[12.5px] transition ${elegida ? "text-white" : "text-white/50 hover:text-white/85"}`}
          >
            <span className={`h-[7px] w-[7px] shrink-0 border ${elegida ? "border-[#F07A1A] bg-[#F07A1A]" : "border-white/35"}`} />
            <span className="truncate">
              <T>{n.nombre}</T>
            </span>
          </button>
        </li>
      )
    }
    const abierta = abiertas.has(n.id)
    const elegida = rama === n.id
    const fuerte = n.tipo === "mueble" || n.tipo === "seccion"
    return (
      <li key={n.id} role="none">
        <div role="treeitem" aria-expanded={abierta} aria-selected={elegida} className={`flex min-h-[32px] items-center rounded-[7px] ${elegida ? "bg-[#F07A1A]/[0.12]" : ""}`} style={{ paddingLeft: nivel * 12 }}>
          <button type="button" onClick={() => alternar(n.id)} aria-label={`${t(abierta ? "Cerrar" : "Abrir")} ${t(n.nombre)}`} className="grid h-[30px] w-[26px] shrink-0 place-items-center text-white/45 hover:text-white">
            <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" className={`transition-transform ${abierta ? "rotate-90" : ""}`}>
              <path d="M3 1.5 7 5 3 8.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <button type="button" onClick={() => alTocarRama(n.id)} className={`flex min-w-0 flex-1 items-center justify-between gap-2 py-1 pr-2 text-left text-[12.5px] transition ${elegida ? "text-white" : fuerte ? "text-white/85 hover:text-white" : "text-white/70 hover:text-white"} ${fuerte ? "font-semibold" : "font-medium"}`}>
            <span className="truncate">
              <T>{n.nombre}</T>
            </span>
            <span className={`shrink-0 font-mono text-[10.5px] ${elegida ? "text-[#F07A1A]" : "text-white/35"}`}>{n.piezas.length}</span>
          </button>
        </div>
        {abierta && (
          <ul role="group" className="m-0 list-none p-0">
            {n.hijos.map((h) => fila(h, nivel + 1))}
          </ul>
        )}
      </li>
    )
  }

  return (
    <ul role="tree" aria-label={t("Estructura del mueble")} className="m-0 list-none p-0">
      {fila(raiz, 0)}
    </ul>
  )
}
