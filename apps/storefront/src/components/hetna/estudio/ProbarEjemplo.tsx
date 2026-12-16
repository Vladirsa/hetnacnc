"use client"
// "¿No tienes archivo? Prueba con un ejemplo": carga un archivo de /public/ejemplos
// en la herramienta con un clic. También lo carga solo si la página llega con
// ?ejemplo=<id> (tarjetas de "Ideas para empezar", debajo de la herramienta).
// Las pastillas son claras también en el estudio oscuro, para que se vean como botones.
import { useEffect, useRef, useState } from "react"
import { T } from "@/components/hetna/i18n/Idioma"
import { EJEMPLOS_ARCHIVO, archivoDeEjemplo, type EjemploArchivo } from "@/lib/hetna/ejemplos-archivo"

export function ProbarEjemplo({ slug, abrir, oscuro = false }: { slug: string; abrir: (f: File) => unknown; oscuro?: boolean }) {
  const ejemplos = EJEMPLOS_ARCHIVO[slug] || []
  const [cargando, setCargando] = useState<string | null>(null)
  const [error, setError] = useState(false)
  const abrirRef = useRef(abrir)
  abrirRef.current = abrir

  const cargar = async (e: EjemploArchivo) => {
    setCargando(e.id)
    setError(false)
    try {
      await abrirRef.current(await archivoDeEjemplo(e))
    } catch {
      setError(true)
    } finally {
      setCargando(null)
    }
  }

  // ?ejemplo=<id> al llegar (una sola vez)
  const leido = useRef(false)
  useEffect(() => {
    if (leido.current) return
    leido.current = true
    const id = new URLSearchParams(window.location.search).get("ejemplo")
    const e = (EJEMPLOS_ARCHIVO[slug] || []).find((x) => x.id === id)
    if (e) void cargar(e)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug])

  if (!ejemplos.length) return null
  return (
    <div className={`flex flex-wrap items-center gap-1.5 text-[12.5px] ${oscuro ? "text-[#9AA6B8]" : "text-[#6B6A63]"}`}>
      <span>
        <T>¿No tienes archivo? Prueba con:</T>
      </span>
      {ejemplos.map((e) => (
        <button
          key={e.id}
          type="button"
          disabled={cargando !== null}
          onClick={() => void cargar(e)}
          className="rounded-full bg-[#FBEADB] px-2.5 py-1 font-semibold text-[#A84A08] transition hover:bg-[#F6D9BF] disabled:opacity-60"
        >
          {cargando === e.id ? <T>Cargando…</T> : <T>{e.nombre}</T>}
        </button>
      ))}
      {error && (
        <span className="text-[#D9534F]">
          <T>No se pudo cargar el ejemplo. Intenta de nuevo.</T>
        </span>
      )}
    </div>
  )
}
