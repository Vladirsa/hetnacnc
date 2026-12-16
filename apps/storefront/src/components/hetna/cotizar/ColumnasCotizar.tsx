"use client"

// Asistente + columna de ayuda sin huecos (dic 2026). El asistente cambia de
// alto en cada paso (868 px en el primero, ~430 en los cortos): una columna
// fija dejaba aire de un lado o del otro. Aquí, en computadora, junto al
// asistente van sólo las tarjetas que caben a su altura (en orden) y las
// demás bajan a una fila a todo lo ancho (si una no cabe, se prueba la
// siguiente, que puede ser más chica). En el celular todo va apilado.
import type React from "react"
import { useEffect, useLayoutEffect, useRef, useState } from "react"

const HOLGURA = 48 // px que la columna puede pasar al asistente sin que se note
const ESPACIO = 16 // gap-4 entre tarjetas
const useIsoLayout = typeof window === "undefined" ? useEffect : useLayoutEffect

export function ColumnasCotizar({ principal, lado, abajo }: { principal: React.ReactNode; lado: React.ReactNode[]; abajo?: React.ReactNode }) {
  const caja = useRef<HTMLDivElement>(null)
  const columna = useRef<HTMLDivElement>(null)
  const altos = useRef<number[]>([])
  const todos = lado.map((_, i) => i)
  const [elegidos, setElegidos] = useState<number[]>(todos)
  const vistos = useRef<number[]>(todos)
  vistos.current = elegidos

  useIsoLayout(() => {
    const el = caja.current
    if (!el || typeof ResizeObserver === "undefined") return
    const medir = () => {
      const igual = (n: number[]) => setElegidos((x) => (x.length === n.length && x.every((v, i) => v === n[i]) ? x : n))
      if (!window.matchMedia("(min-width: 1024px)").matches) return igual(lado.map((_, i) => i))
      // Alto de cada tarjeta en la columna (se toma cuando está ahí; se recuerda al bajarla)
      const hijos = Array.from(columna.current?.children || []) as HTMLElement[]
      hijos.forEach((h, i) => (altos.current[vistos.current[i]] = h.getBoundingClientRect().height))
      const tope = el.getBoundingClientRect().height + HOLGURA
      let suma = 0
      const n: number[] = []
      for (let i = 0; i < lado.length; i++) {
        const a = altos.current[i]
        if (!a) continue
        const nueva = suma + (n.length ? ESPACIO : 0) + a
        if (nueva > tope && n.length > 0) continue
        suma = nueva
        n.push(i)
      }
      igual(n)
    }
    const ro = new ResizeObserver(medir)
    ro.observe(el)
    window.addEventListener("resize", medir)
    medir()
    return () => {
      ro.disconnect()
      window.removeEventListener("resize", medir)
    }
  }, [lado.length])

  const bajan = lado.filter((_, i) => !elegidos.includes(i))
  const fila = [...bajan, ...(abajo ? [abajo] : [])]
  return (
    <>
      <div className="grid grid-cols-1 gap-6 items-start lg:grid-cols-[minmax(0,1fr)_360px] [&>*]:min-w-0">
        <div ref={caja}>{principal}</div>
        <aside ref={columna} className="grid gap-4 lg:sticky lg:top-[110px]" data-testid="cotizar-maquina-lado">
          {elegidos.map((i) => lado[i])}
        </aside>
      </div>
      {fila.length > 0 && (
        // Dos por renglón; si quedan nones, la última va a todo lo ancho (sin hueco a su lado)
        <div className="grid grid-cols-1 gap-6 items-stretch lg:grid-cols-2" data-testid="cotizar-maquina-abajo">
          {fila.map((x, i) => (
            <div key={i} className={`grid [&>*]:h-full ${i === fila.length - 1 && fila.length % 2 === 1 ? "lg:col-span-2" : ""}`}>{x}</div>
          ))}
        </div>
      )}
    </>
  )
}
