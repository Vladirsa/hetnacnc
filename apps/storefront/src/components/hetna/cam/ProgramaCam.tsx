"use client"

// PROGRAMA ÚNICO DEL LABORATORIO CAM
// Antes eran 7 pantallas sueltas que sólo compartían la barra de arriba: al cambiar de una a otra
// se perdía el dibujo, el DXF cargado o el G-code. Ahora el layout del CAM mantiene este programa
// siempre abierto y cada herramienta (Diseñar, Muebles, Relieve, 2D, 3D, Torno, Simulador) vive
// dentro: se monta la primera vez que entras y después sólo se oculta, así conserva su estado.
//
// Las ligas de siempre (/cam/subir, /cam/lab, /cam/torno…) siguen existiendo: cada una abre este
// mismo programa ya parado en su herramienta, y conservan su título y descripción para Google.
import { T } from "@/components/hetna/i18n/Idioma"
import dynamic from "next/dynamic"
import { usePathname, useRouter } from "next/navigation"
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react"

import { BarraProyecto } from "./BarraProyecto"
import { SeccionesCam } from "./SeccionesCam"
import { seccionesDe } from "./herramientas-cam"
import { ActivaCamCtx, type HerramientaCam, herramientaDeRuta } from "./activa-cam"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"

const Cargando = () => (
  <div className="flex flex-1 items-center justify-center p-10 text-[13px] text-[#8A97AB]" role="status">
    <T>Abriendo herramienta…</T>
  </div>
)

const DisenadorVectorial = dynamic(() => import("./disenador/DisenadorVectorial").then((m) => m.DisenadorVectorial), { loading: Cargando })
const EstudioMuebles = dynamic(() => import("./muebles/EstudioMuebles").then((m) => m.EstudioMuebles), { loading: Cargando })
const EstudioAccesorios = dynamic(() => import("./accesorios/EstudioAccesorios").then((m) => m.EstudioAccesorios), { loading: Cargando })
const EstudioRelieve = dynamic(() => import("./relieve/EstudioRelieve").then((m) => m.EstudioRelieve), { loading: Cargando })
const EstudioCam2D = dynamic(() => import("./EstudioCam2D").then((m) => m.EstudioCam2D), { loading: Cargando })
const MarcoLaboratorio = dynamic(() => import("./lab/MarcoLaboratorio").then((m) => m.MarcoLaboratorio), { loading: Cargando })
const EstudioTorno = dynamic(() => import("./torno/EstudioTorno").then((m) => m.EstudioTorno), { loading: Cargando })
const SimuladorModos = dynamic(() => import("@/components/hetna/simulador/SimuladorModos").then((m) => m.SimuladorModos), { loading: Cargando })

// Huella corta del diseño de Diseñar (para saber si cambió desde que Relieve lo leyó)
const huellaDiseno = () => {
  try {
    const t = localStorage.getItem("hetna_disenador_v1") || ""
    let h = t.length
    for (let i = 0; i < t.length; i += 7) h = (h * 31 + t.charCodeAt(i)) | 0
    return String(h)
  } catch {
    return "0"
  }
}

export function ProgramaCam({ locale, publishableKey, children }: { locale: string; publishableKey: string; children: ReactNode }) {
  const ruta = usePathname() || ""
  const router = useRouter()
  const activa = herramientaDeRuta(ruta)
  const [montadas, setMontadas] = useState<HerramientaCam[]>(activa ? [activa] : [])
  // Claves para volver a abrir una herramienta desde cero cuando algo nuevo le llega (otro diseño, otra pieza)
  const [claves, setClaves] = useState<Record<string, string>>({})
  const huellaRelieve = useRef<string>("")

  useEffect(() => {
    ;(window as unknown as { __programaCam?: boolean }).__programaCam = true
    return () => {
      ;(window as unknown as { __programaCam?: boolean }).__programaCam = false
    }
  }, [])

  // Cada herramienta se monta la primera vez que se visita; después sólo se oculta
  useEffect(() => {
    if (!activa) return
    setMontadas((m) => (m.includes(activa) ? m : [...m, activa]))
    window.scrollTo(0, 0)
    // Relieve toma el diseño de Diseñar al abrirse: si el diseño cambió desde la última vez, se vuelve a abrir
    if (activa === "relieve") {
      const h = huellaDiseno()
      if (huellaRelieve.current && huellaRelieve.current !== h) setClaves((c) => ({ ...c, relieve: h }))
      huellaRelieve.current = h
    }
  }, [activa])

  // Pasar piezas entre herramientas sin recargar: Diseñar → 2D / Relieve, generadores → 2D
  const alPedirIr = useCallback(
    (ev: Event) => {
      const d = (ev as CustomEvent<{ herramienta: HerramientaCam; consulta?: string; reiniciar?: boolean }>).detail
      if (!d) return
      if (d.reiniciar) setClaves((c) => ({ ...c, [d.herramienta]: String(Date.now()) }))
      setMontadas((m) => (m.includes(d.herramienta) ? m : [...m, d.herramienta]))
      router.push(`/${locale}/cam/${d.herramienta}${d.consulta ? `?${d.consulta}` : ""}`)
    },
    [locale, router]
  )
  useEffect(() => {
    window.addEventListener("hetna-cam:ir", alPedirIr)
    return () => window.removeEventListener("hetna-cam:ir", alPedirIr)
  }, [alPedirIr])

  const panel = (id: HerramientaCam, contenido: ReactNode) =>
    montadas.includes(id) ? (
      <div
        key={`${id}-${claves[id] || ""}`}
        data-herramienta={id}
        // El simulador lleva texto debajo (cómo se usa, códigos, preguntas): no debe encogerse para dejarle
        // lugar, o ese texto se le encima. Crece a su alto y la página se desplaza.
        className={activa === id ? (id === "simulador" ? "flex shrink-0 flex-col" : "flex min-h-0 flex-1 flex-col") : "hidden"}
        aria-hidden={activa === id ? undefined : true}
      >
        <ActivaCamCtx.Provider value={activa === id}>{contenido}</ActivaCamCtx.Provider>
      </div>
    ) : null

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      {/* Diseñar + CAM 2D y Relieve + Accesorios son pantallas unidas, cada una con dos secciones */}
      {seccionesDe(activa) && <SeccionesCam secciones={seccionesDe(activa)!} activa={activa} />}
      {(activa === "disenar" || activa === "relieve" || activa === "subir") && <BarraProyecto />}
      {panel("disenar", <DisenadorVectorial />)}
      {panel("muebles", <EstudioMuebles />)}
      {panel("relieve", <EstudioRelieve />)}
      {panel("accesorios", <EstudioAccesorios />)}
      {panel("subir", <EstudioCam2D />)}
      {panel("lab", <MarcoLaboratorio locale={locale} publishableKey={publishableKey} pantallaCompleta />)}
      {panel(
        "torno",
        <div className="tema-estudio flex-1 px-3 py-4 lg:px-5">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h1 className="m-0 text-[16px] font-bold">
              <T>Torno</T> <span className="text-[#F28A3C]"><T>4 ejes</T></span>{" "}
              <span className="text-[12.5px] font-normal text-[#8A97AB]"><T>balaustres, patas y columnas con tu eje rotativo</T></span>
            </h1>
            <LocalizedClientLink href="/cam/lab" className="text-[12.5px] font-semibold text-[#F28A3C] hover:underline">
              <T>¿Tallados, estrías o STL? Usa el 3D →</T>
            </LocalizedClientLink>
          </div>
          <EstudioTorno />
        </div>
      )}
      {panel(
        "simulador",
        <div className="tema-estudio px-3 pt-4 lg:px-5">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h1 className="m-0 text-[16px] font-bold">
              <T>Simulador</T> <span className="text-[#F28A3C]"><T>CNC</T></span>{" "}
              <span className="text-[12.5px] font-normal text-[#8A97AB]"><T>fresadora, router y torno: escribe tu G-code y míralo cortar</T></span>
            </h1>
            <LocalizedClientLink href="/servicios/aprendizaje-cnc" className="text-[12.5px] font-semibold text-[#F28A3C] hover:underline">
              <T>Cursos de la Academia →</T>
            </LocalizedClientLink>
          </div>
          <SimuladorModos />
        </div>
      )}
      {/* Lo propio de cada ruta: textos para Google (simulador), precios del servicio (3D), constancia… */}
      {children}
      </div>
    </div>
  )
}
