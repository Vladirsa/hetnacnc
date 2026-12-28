"use client"

// Buscador del encabezado con autocompletado (problema 5 de la auditoría).
// Mientras escribes sugiere productos, categorías, servicios de fabricación,
// guías y herramientas (lib/hetna/buscar.ts). Enter sin elegir nada busca en
// la tienda (/<país>/categories?query=...).
//
// Accesible: combobox con lista (flechas, Enter, Escape) y anuncios ARIA.
import { T, useT } from "@/components/hetna/i18n/Idioma"
import clsx from "clsx"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useEffect, useId, useRef, useState } from "react"

import { SearchIcon } from "@/icons"
import { sugerencias, type Sugerencia } from "@/lib/hetna/buscar"

interface Props {
  className?: string
}

const ETIQUETA: Record<Sugerencia["tipo"], string> = {
  producto: "Producto",
  categoria: "Categoría",
  servicio: "Fabricación",
  guia: "Guía",
  herramienta: "Herramienta",
  disenador: "Diseña en línea",
  ayuda: "Ayuda",
}

export const NavbarSearch = ({ className }: Props) => {
  const tr = useT()
  const searchParams = useSearchParams()
  const ruta = usePathname()
  const router = useRouter()
  const id = useId()
  const [texto, setTexto] = useState(searchParams.get("query") || "")
  const [lista, setLista] = useState<Sugerencia[]>([])
  const [abierta, setAbierta] = useState(false)
  const [activa, setActiva] = useState(-1)
  const ultima = useRef(0)
  const caja = useRef<HTMLDivElement>(null)
  // Prueba 3 (dic 2026): en la página de resultados Enter "no hacía nada".
  // La lista abierta bajo el dedo marcaba una sugerencia con mouseenter y
  // Enter iba a ella en vez de buscar. Ahora Enter sólo abre una sugerencia
  // si se eligió con las flechas.
  const conFlechas = useRef(false)
  const consulta = searchParams.get("query") || ""

  // Al cambiar la búsqueda en la URL (otra página de resultados), el campo la sigue
  useEffect(() => {
    setTexto(consulta)
  }, [consulta])

  // País de la URL (/mx/...) para que la búsqueda no pierda el prefijo
  const pais = ruta?.match(/^\/([a-z]{2})(\/|$)/i)?.[1] || "mx"

  // Las sugerencias son una server action: un POST a la página actual. En
  // /<país>/user y /user/register nginx limita los POST a 10 por minuto (login,
  // infra/nginx/hetna-limites.conf): ahí no se piden, para no gastarle el cupo
  // de inicio de sesión a quien escribe en el buscador.
  const sinSugerencias = /^\/[a-z]{2}\/user(\/register)?\/?$/i.test(ruta || "")

  useEffect(() => {
    const q = texto.trim()
    if (q.length < 2 || sinSugerencias) {
      setLista([])
      return
    }
    const n = ++ultima.current
    const t = setTimeout(async () => {
      const r = await sugerencias(q).catch(() => [])
      // Ronda 17: con una búsqueda sin coincidencias salían sugerencias que no
      // tenían que ver. Sólo se muestran las que contienen alguna palabra.
      const norm = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
      const palabras = norm(q).split(/\s+/).filter((w) => w.length >= 2)
      const utiles = r.filter((s: any) => palabras.some((w) => norm(String(s.texto || "")).includes(w.slice(0, Math.max(3, w.length - 2)))))
      if (n === ultima.current) {
        setLista(utiles)
        setActiva(-1)
      }
    }, 250)
    return () => clearTimeout(t)
  }, [texto, sinSugerencias])

  // Cerrar al tocar fuera
  useEffect(() => {
    const fuera = (e: MouseEvent) => {
      if (caja.current && !caja.current.contains(e.target as Node)) setAbierta(false)
    }
    document.addEventListener("mousedown", fuera)
    return () => document.removeEventListener("mousedown", fuera)
  }, [])

  const ir = (href: string) => {
    setAbierta(false)
    router.push(`/${pais}${href}`)
  }

  const buscar = () => {
    const q = texto.trim()
    const destino = `/${pais}${q ? `/categories?query=${encodeURIComponent(q)}` : "/categories"}`
    setAbierta(false)
    // En la página de resultados se carga completa: la navegación suave a la
    // misma ruta con otra búsqueda a veces no cambiaba nada (prueba 3, Sam).
    if (/^\/[a-z]{2}\/categories\/?$/i.test(ruta || "")) window.location.assign(destino)
    else router.push(destino)
  }

  const alTeclear = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" && lista.length) {
      e.preventDefault()
      conFlechas.current = true
      setAbierta(true)
      setActiva((a) => (a + 1) % lista.length)
    } else if (e.key === "ArrowUp" && lista.length) {
      e.preventDefault()
      conFlechas.current = true
      setActiva((a) => (a <= 0 ? lista.length - 1 : a - 1))
    } else if (e.key === "Escape") {
      setAbierta(false)
    } else if (e.key === "Enter") {
      e.preventDefault()
      if (abierta && conFlechas.current && activa >= 0 && lista[activa]) ir(lista[activa].href)
      else buscar()
    }
  }

  const mostrar = abierta && texto.trim().length >= 2

  return (
    <div ref={caja} className={clsx("relative w-full", className)}>
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          buscar()
        }}
      >
        <div className="relative">
          <button
            type="submit"
            aria-label={tr("Buscar")}
            className="absolute left-[8px] top-1/2 flex h-[32px] w-[32px] -translate-y-1/2 items-center justify-center rounded-sm"
          >
            <SearchIcon />
          </button>
          <input
            type="search"
            role="combobox"
            aria-expanded={mostrar}
            aria-controls={`${id}-lista`}
            aria-autocomplete="list"
            aria-activedescendant={mostrar && activa >= 0 ? `${id}-op-${activa}` : undefined}
            aria-label={tr("Buscar productos, servicios y herramientas")}
            placeholder={tr("Buscar")}
            autoComplete="off"
            value={texto}
            onChange={(e) => {
              conFlechas.current = false
              setTexto(e.target.value)
              setAbierta(true)
            }}
            onFocus={() => setAbierta(true)}
            onKeyDown={alTeclear}
            className="w-full rounded-sm border bg-component-secondary py-[12px] pl-[48px] pr-[16px] focus:border-primary focus:outline-none focus:ring-0"
          />
        </div>
      </form>

      {mostrar && (
        <ul
          id={`${id}-lista`}
          role="listbox"
          className="absolute left-0 right-0 top-full z-[60] mt-1 max-h-[70vh] overflow-y-auto rounded-[10px] border border-[#E7E4DC] bg-white py-1 shadow-[0_12px_30px_rgba(15,24,38,0.18)]"
        >
          {lista.map((s, i) => (
            <li
              key={s.href}
              id={`${id}-op-${i}`}
              role="option"
              aria-selected={i === activa}
              onMouseDown={(e) => {
                e.preventDefault()
                ir(s.href)
              }}
              onMouseEnter={() => setActiva(i)}
              className={clsx("flex cursor-pointer items-center gap-3 px-3 py-2", i === activa && "bg-[#FFFFFF]")}
            >
              {s.imagen ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={s.imagen} alt="" width={32} height={32} className="h-8 w-8 shrink-0 rounded object-cover" loading="lazy" />
              ) : (
                <span className="h-8 w-8 shrink-0 rounded bg-[#F4F1EA]" aria-hidden="true" />
              )}
              <span className="min-w-0 flex-1 line-clamp-2 text-[14px] text-[#1B1B18]"><T>{s.texto}</T></span>
              <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wide text-[#8A887F]"><T>{ETIQUETA[s.tipo]}</T></span>
            </li>
          ))}
          {lista.length === 0 && (
            <li className="px-3 py-2 text-[13.5px] text-[#5A5850]"><T>Sin sugerencias para esta búsqueda. Puedes buscar en toda la tienda o cotizar tu pieza.</T></li>
          )}
          <li
            role="option"
            aria-selected={false}
            onMouseDown={(e) => {
              e.preventDefault()
              buscar()
            }}
            className="cursor-pointer border-t border-[#E7E4DC] px-3 py-2 text-[13.5px] font-semibold text-[#B34D07]"
          >
            <T>Buscar “</T>{texto.trim()}<T>” en la tienda</T>
          </li>
        </ul>
      )}
    </div>
  )
}
