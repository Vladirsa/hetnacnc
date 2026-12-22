"use client"

// Barra de arriba de los estudios de pantalla completa: cambia entre 3D y 2D
// y entre las herramientas del estudio, sin el encabezado ni el pie del sitio.
//
// En la computadora el 2D Studio va en tres filas, como un programa de dibujo:
// 1) los módulos, 2) las pestañas del módulo y 3) las variantes de la
// herramienta abierta (SelectorModos las manda a #fila-modos). En el celular
// queda como antes: una tira con todas las pestañas.
import { T, useT } from "@/components/hetna/i18n/Idioma"
import { useEffect, useRef } from "react"
import { useParams, usePathname } from "next/navigation"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { BotonTema } from "./BotonTema"
import { ESCANEAR, ESTUDIOS, MODULOS, ABRE_CON_VARIANTES, estudioDe, moduloDe, pestanaDe, type Estudio } from "@/lib/hetna/disenar"

// Con qué herramienta abre cada estudio desde el botón 3D/2D. No la primera
// pestaña: en temporada es la de Navidad y "2D Studio" abría Adornos navideños
// (ronda 3, dic 2026).
const INICIO_ESTUDIO: Record<Estudio, string> = { "3d": ESCANEAR, "2d": "caja-con-juntas" }

export function BarraEstudio() {
  const tr = useT()
  const params = useParams()
  const ruta = usePathname() || ""
  // el catálogo de cajas (/disenar/cajas y /disenar/cajas/<Id>) cuenta como "Cajas"
  // y el organizador de cajón, que ahora es un tipo de caja
  // Las que tienen carpeta propia (/disenar/modelos-3d y /disenar/modelos-3d/<modelo>)
  // no traen el parámetro: se lee de la ruta (si no, Modelos 3D abría el 2D Studio).
  const herramienta = String(params?.herramienta || ruta.match(/\/disenar\/([^/?#]+)/)?.[1] || "")
  const actual = /\/disenar\/cajas(\/|$)/.test(ruta) ? "caja-con-juntas" : pestanaDe(herramienta)
  const estudio: Estudio = estudioDe(actual)
  const modulo = moduloDe(actual)
  // En el celular las pestañas se desplazan de lado: deja a la vista la activa.
  // Sólo desplaza la tira de pestañas de lado (scrollIntoView podía mover la página).
  useEffect(() => {
    document.querySelectorAll<HTMLElement>('[data-pestanas] [aria-current="page"], [data-pestanas] [aria-current="true"]').forEach((a) => {
      const tira = a.closest<HTMLElement>("[data-pestanas]")
      if (!tira) return
      const ra = a.getBoundingClientRect(), rt = tira.getBoundingClientRect()
      tira.scrollLeft += ra.left - rt.left - (rt.width - ra.width) / 2
    })
  }, [actual])
  // La barra mide 56 px en una fila y más con módulos y variantes: los paneles
  // pegados arriba (lg:top-[var(--alto-barra)]) usan su alto real. Sólo en
  // computadora; en el celular siguen como antes.
  const barra = useRef<HTMLElement>(null)
  useEffect(() => {
    const h = barra.current
    const zona = h?.parentElement
    if (!h || !zona) return
    const lg = window.matchMedia("(min-width: 1024px)")
    const medir = () => {
      if (lg.matches) zona.style.setProperty("--alto-barra", `${h.offsetHeight}px`)
      else zona.style.removeProperty("--alto-barra")
    }
    medir()
    const ro = new ResizeObserver(medir)
    ro.observe(h)
    lg.addEventListener("change", medir)
    return () => {
      ro.disconnect()
      lg.removeEventListener("change", medir)
    }
  }, [])
  // Ronda 9 (Elena): la caja abría desplazada hasta el texto SEO del final.
  // Al entrar a una herramienta sin #ancla, arriba del todo.
  useEffect(() => {
    if (!window.location.hash) window.scrollTo(0, 0)
  }, [ruta])

  return (
    <header ref={barra} className="sticky top-0 z-40 border-b border-white/10 bg-[#0A0C10]/95 text-white backdrop-blur">
      {/* En celular cabe justo: gap menor y la palabra HETNA sólo desde 400 px
          (la barra se salía hasta 38 px; prueba 2 con 20 celulares, dic 2026) */}
      <div className="flex h-14 min-w-0 items-center gap-2 px-3 sm:gap-3 lg:px-4">
        {/* Logo oficial de HetNa CNC (pedido de Vlado, 16 dic 2026: nada de letras sueltas).
            En celular sólo el hexágono, para que la barra no se salga de la pantalla. */}
        <LocalizedClientLink href="/" className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center" aria-label={tr("Ir a HETNA CNC")}>
          <span className="block h-8 w-[31px] overflow-hidden sm:hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-hetna.webp" alt="HetNa CNC" width={120} height={32} className="h-8 w-auto max-w-none" />
          </span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-hetna.webp" alt="HetNa CNC" width={135} height={36} className="hidden h-9 w-auto sm:block" />
        </LocalizedClientLink>

        <nav aria-label={tr("Estudio")} className="flex shrink-0 rounded-[10px] bg-white/[0.06] p-1">
          {(["3d", "2d"] as const).map((e) => (
            <LocalizedClientLink
              key={e}
              href={`/disenar/${INICIO_ESTUDIO[e]}`}
              aria-current={estudio === e ? "page" : undefined}
              className={`rounded-[8px] px-2.5 py-1 text-[13px] font-bold transition sm:px-3 ${
                estudio === e ? "bg-[#F07A1A] text-white" : "text-white/65 hover:text-white"
              }`}
            >
              <T>{ESTUDIOS[e].nombre}</T>
            </LocalizedClientLink>
          ))}
        </nav>

        {/* Módulos de los dos estudios (el 3D juntó sus 11 pestañas en 5, opción A, 16 dic 2026) */}
        <nav aria-label={tr("Módulos")} className="hidden min-w-0 flex-1 lg:block">
          <Modulos estudio={estudio} activo={modulo.id} />
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-0.5 text-[13px] font-semibold sm:gap-1">
          <LocalizedClientLink href="/disenar" className={`hidden rounded-[8px] px-2.5 py-1.5 text-white/65 hover:bg-white/10 hover:text-white sm:block lg:hidden xl:block`}>
            <T>Todas</T>
          </LocalizedClientLink>
          <LocalizedClientLink href="/user" className="whitespace-nowrap rounded-[8px] px-2 py-1.5 text-white/65 sm:px-2.5 hover:bg-white/10 hover:text-white">
            <T>Mi cuenta</T>
          </LocalizedClientLink>
          <BotonTema />
        </div>
      </div>
      {/* Celular: el 2D sigue con todas sus pestañas en una tira; el 3D enseña sus
          5 módulos y abajo las herramientas del módulo. */}
      {estudio === "3d" ? (
        <nav aria-label={tr("Módulos")} className="border-t border-white/5 px-3 pb-2 pt-1 lg:hidden">
          <Modulos estudio={estudio} activo={modulo.id} />
        </nav>
      ) : (
        <nav aria-label={tr("Herramientas")} className="border-t border-white/5 px-3 pb-2 pt-1 lg:hidden">
          <Pestanas estudio={estudio} actual={actual} />
        </nav>
      )}
      {modulo.pestanas.length > 1 && (
        <nav aria-label={tr("Herramientas del módulo")} className={`border-t border-white/5 px-3 py-1.5 lg:block lg:px-4 ${estudio === "3d" ? "" : "hidden"}`}>
          <Pestanas estudio={estudio} actual={actual} slugs={modulo.pestanas} />
        </nav>
      )}
      {/* Variantes de la herramienta abierta (las pone SelectorModos). Si la
          pestaña las tiene, la fila se aparta desde el servidor (sin brinco). */}
      <div
        id="fila-modos"
        className={`hidden border-t border-white/5 bg-white/[0.03] px-4 py-1.5 ${
          ABRE_CON_VARIANTES.has(herramienta) || ABRE_CON_VARIANTES.has(actual) ? "lg:block lg:min-h-[42px]" : "lg:[&:not(:empty)]:block"
        }`}
      />
    </header>
  )
}

function Modulos({ estudio, activo }: { estudio: Estudio; activo: string }) {
  return (
    <ul data-pestanas className="m-0 flex list-none gap-1 overflow-x-auto p-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {MODULOS[estudio].map((m) => {
        const es = m.id === activo
        return (
          <li key={m.id} className="shrink-0">
            <LocalizedClientLink
              href={`/disenar/${m.pestanas[0]}`}
              aria-current={es ? "true" : undefined}
              className={`block whitespace-nowrap rounded-[8px] px-2.5 py-1.5 text-[13px] font-bold transition xl:px-3 ${
                es ? "bg-white/10 text-white" : "text-white/65 hover:bg-white/10 hover:text-white"
              }`}
            >
              <T>{m.nombre}</T>
            </LocalizedClientLink>
          </li>
        )
      })}
    </ul>
  )
}

function Pestanas({ estudio, actual, slugs }: { estudio: Estudio; actual: string; slugs?: string[] }) {
  const lista = ESTUDIOS[estudio].herramientas
  const pestanas = slugs ? slugs.map((s) => lista.find((h) => h.slug === s)!).filter(Boolean) : lista
  return (
    <ul data-pestanas className="m-0 flex list-none gap-1 overflow-x-auto p-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {pestanas.map((h) => {
        const es = h.slug === actual
        return (
          <li key={h.slug} className="shrink-0">
            <LocalizedClientLink
              href={`/disenar/${h.slug}`}
              aria-current={es ? "page" : undefined}
              className={`block whitespace-nowrap rounded-[8px] px-3 py-1.5 text-[13px] font-semibold transition ${
                es
                  ? slugs
                    ? "bg-white/10 text-white shadow-[inset_0_-2px_0_#F07A1A]" // fila 2: se distingue también con fondo blanco
                    : "bg-white text-[#0D1015]"
                  : "text-white/65 hover:bg-white/10 hover:text-white"
              }`}
            >
              <T>{h.corto}</T>
            </LocalizedClientLink>
          </li>
        )
      })}
    </ul>
  )
}
