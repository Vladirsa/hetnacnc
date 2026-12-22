"use client"

// Navidad para láser y router (2D Studio › Navidad): copo de nieve generativo,
// esfera de discos encastrados y árbol de encastre. Motor: lib/generador/navidad2d.ts.
import { T } from "@/components/hetna/i18n/Idioma"
import { useDeferredValue, useMemo, useState } from "react"
import dynamic from "next/dynamic"

import { CampoNum, Opciones, Seccion, numero } from "@/components/hetna/estudio3d/Controles"
import { Estudio2D } from "@/components/hetna/estudio/Estudio2D"
import { extruirEn } from "@/lib/generador/contornos"
import {
  ARBOL_INICIO,
  COPO_INICIO,
  DISCOS_INICIO,
  PATRONES_DISCO,
  type Herramienta2D,
  type PatronDisco,
  anchoRanura,
  armado3D,
  hacerArbol,
  hacerCopo,
  hacerDiscos,
} from "@/lib/generador/navidad2d"
import { ENCASTRE_DE, avisoMinimos, avisosDeMaterial } from "@/lib/generador/ajusteMaquina"
import type { ProcesoCorte } from "@/lib/generador/procesoCorte"
import { mallaSTL } from "@/lib/generador/vectores"

import { SelectorMaquina, useMaquina } from "./SelectorMaquina"
import { Visor3D } from "./Visor3D"

const Malla3D = dynamic(() => import("./Malla3D"), { ssr: false })

export type ModoNavidad2D = "copo" | "discos" | "arbol"

const TITULOS: Record<ModoNavidad2D, { titulo: string; subtitulo: string; pieza: string }> = {
  copo: { titulo: "Copo de nieve", subtitulo: "Cada número de diseño da un copo distinto, de una pieza", pieza: "Copo de nieve navideño" },
  discos: { titulo: "Esfera de discos encastrados", subtitulo: "Dos discos que se cruzan y forman la esfera, sin pegamento", pieza: "Esfera navideña de discos encastrados" },
  arbol: { titulo: "Árbol de encastre", subtitulo: "Dos pinos que se cruzan y se paran solos", pieza: "Árbol de Navidad de encastre" },
}

/** "3.2" → 3.2 (vacío o raro → valor de partida). */
const num = (t: string, d: number) => {
  const v = numero(t)
  return Number.isFinite(v) && t.trim() !== "" ? v : d
}

export function GeneradorNavidad2D({ modo, cabecera }: { modo: ModoNavidad2D; cabecera?: React.ReactNode }) {
  // copo
  const [semilla, setSemilla] = useState(String(COPO_INICIO.semilla))
  const [ramas, setRamas] = useState(String(COPO_INICIO.ramas))
  const [trazo, setTrazo] = useState(String(COPO_INICIO.trazo))
  const [argolla, setArgolla] = useState(true)
  // medidas
  const [diametro, setDiametro] = useState(modo === "copo" ? String(COPO_INICIO.diametro) : String(DISCOS_INICIO.diametro))
  const [alto, setAlto] = useState(String(ARBOL_INICIO.alto))
  const [ancho, setAncho] = useState(String(ARBOL_INICIO.ancho))
  const [niveles, setNiveles] = useState(String(ARBOL_INICIO.niveles))
  const [adornos, setAdornos] = useState(true)
  const [patron, setPatron] = useState<PatronDisco>("copos")
  // material y encastre
  const maquina = useMaquina("navidad-2d")
  const { proceso, espesor, metal } = maquina
  const minimo = maquina.reglas.minimoMm(espesor)
  const [kerf, setKerf] = useState("0.15")
  const [holgura, setHolgura] = useState("0.1")
  const [fresa, setFresa] = useState("3.175")
  const [puente, setPuente] = useState("3")
  // cada máquina arranca con sus holguras; después se ajustan a mano
  const elegirMaquina = (p: ProcesoCorte) => {
    maquina.setProceso(p)
    setKerf(ENCASTRE_DE[p].kerf)
    setHolgura(ENCASTRE_DE[p].holgura)
    setPuente(ENCASTRE_DE[p].puente)
  }

  // se difiere un texto (no un objeto nuevo en cada render): así el cálculo corre sólo cuando algo cambió
  const clave = useDeferredValue(JSON.stringify({ modo, semilla, ramas, trazo, argolla, diametro, alto, ancho, niveles, adornos, patron, espesor, kerf, holgura, proceso, minimo, fresa, puente }))
  const opciones = useMemo(() => JSON.parse(clave) as { modo: ModoNavidad2D; semilla: string; ramas: string; trazo: string; argolla: boolean; diametro: string; alto: string; ancho: string; niveles: string; adornos: boolean; patron: PatronDisco; espesor: number; kerf: string; holgura: string; proceso: ProcesoCorte; minimo: number; fresa: string; puente: string }, [clave])
  const herramientaDe = (o: typeof opciones): Herramienta2D => (o.proceso === "router" ? { tipo: "fresa", diametro: num(o.fresa, 3.175) } : o.proceso === "co2" || o.proceso === "fibra" ? { tipo: "laser" } : { tipo: "directa" })
  const r = useMemo(() => {
    const o = opciones
    const h = herramientaDe(o)
    // (nada queda más delgado de lo que la máquina puede cortar)
    const enc = { espesor: o.espesor, kerf: num(o.kerf, 0.15), holgura: num(o.holgura, 0.1), puente: Math.max(o.minimo, num(o.puente, 3)), herramienta: h }
    if (o.modo === "copo") return hacerCopo({ diametro: num(o.diametro, 90), trazo: Math.max(o.minimo, num(o.trazo, 3)), ramas: num(o.ramas, 3), semilla: num(o.semilla, 7), argolla: o.argolla })
    if (o.modo === "discos") return hacerDiscos({ ...enc, diametro: num(o.diametro, 90), patron: o.patron })
    return hacerArbol({ ...enc, alto: num(o.alto, 200), ancho: num(o.ancho, 140), niveles: num(o.niveles, 4), adornos: o.adornos })
  }, [opciones])

  const listo = !r.errores.length && r.piezas.length > 0
  // todo lo que se muestra sale del mismo valor diferido que el dibujo
  const G = opciones.espesor
  // armado en 3D (encastres): se arma al momento, es liviano
  const tris3D = useMemo(() => (listo && modo !== "copo" ? armado3D(r, G, extruirEn) : null), [r, listo, modo, G])
  const colorMat = metal ? 0x8b95a3 : modo === "arbol" ? 0x2f7d4a : 0xd8b98e
  const t = TITULOS[modo]
  const s = anchoRanura(opciones.espesor, num(opciones.kerf, 0.15), num(opciones.holgura, 0.1), herramientaDe(opciones))
  const nuevoCopo = () => setSemilla(String(1 + Math.floor(Math.random() * 9999)))

  const conRanura = modo !== "copo"
  const encastre = (
    <>
      <SelectorMaquina m={{ ...maquina, setProceso: elegirMaquina }}>
        {proceso === "router" && conRanura && <CampoNum etiqueta="Diámetro de la fresa" valor={fresa} cambiar={setFresa} />}
      </SelectorMaquina>
      {conRanura && (
        <Seccion titulo="Encastre" nota={proceso === "co2" || proceso === "fibra" ? "La ranura se dibuja del espesor menos el kerf más la holgura (mide tu kerf con la prueba de kerf en Archivos › Pruebas). Corta primero un par de piezas." : "La ranura se dibuja del espesor más la holgura. Corta primero un par de piezas."}>
          <div className="grid grid-cols-2 gap-2">
            {(proceso === "co2" || proceso === "fibra") && <CampoNum etiqueta="Kerf (lo que se come el corte)" valor={kerf} cambiar={setKerf} />}
            <CampoNum etiqueta="Holgura" valor={holgura} cambiar={setHolgura} />
            <CampoNum etiqueta="Puente mínimo" valor={puente} cambiar={setPuente} />
          </div>
          <span className="text-[12px] text-[#8A97AB]">
            <T>Ranura dibujada:</T> {s.toFixed(2)} mm{proceso === "router" ? <> · <T>con hueso en las esquinas</T></> : null}
          </span>
        </Seccion>
      )}
    </>
  )
  const avisos = useMemo(() => [...r.errores, ...avisosDeMaterial(r.avisos, opciones.proceso), ...(r.errores.length ? [] : avisoMinimos(r.piezas.map((p) => p.contornos), opciones.minimo, opciones.proceso))], [r, opciones])

  const panel = (
    <div className="flex flex-col gap-4">
      {modo === "copo" && (
        <>
          <Seccion titulo="Diseño" nota="Cada número da un copo distinto: guarda el número del que te guste para volver a sacarlo igual.">
            <div className="grid grid-cols-2 gap-2">
              <CampoNum etiqueta="Número de diseño" valor={semilla} cambiar={setSemilla} sufijo="" />
              <CampoNum etiqueta="Ramas por brazo" valor={ramas} cambiar={setRamas} sufijo="" />
            </div>
            <button type="button" onClick={nuevoCopo} className="rounded-[8px] bg-[#243045] px-3 py-2.5 text-[13px] font-semibold text-white ring-1 ring-[#C2560A] hover:bg-[#2C3A52]">
              <T>Otro copo al azar</T>
            </button>
          </Seccion>
          <Seccion titulo="Tamaño">
            <div className="grid grid-cols-2 gap-2">
              <CampoNum etiqueta="Diámetro" valor={diametro} cambiar={setDiametro} />
              <CampoNum etiqueta="Grueso del trazo" valor={trazo} cambiar={setTrazo} />
            </div>
            <Opciones opciones={[{ id: "si", nombre: "Con argolla" }, { id: "no", nombre: "Sin argolla" }]} valor={argolla ? "si" : "no"} cambiar={(v) => setArgolla(v === "si")} />
          </Seccion>
          {encastre}
        </>
      )}
      {modo === "discos" && (
        <>
          <Seccion titulo="Diseño">
            <Opciones opciones={PATRONES_DISCO} valor={patron} cambiar={setPatron} columnas={4} />
            <CampoNum etiqueta="Diámetro" valor={diametro} cambiar={setDiametro} />
          </Seccion>
          {encastre}
        </>
      )}
      {modo === "arbol" && (
        <>
          <Seccion titulo="Tamaño" nota="De adorno de mesa (8 a 30 cm, MDF de 3 mm) a pino de jardín (hasta 1.8 m, triplay de 15 mm con router).">
            <div className="grid grid-cols-2 gap-2">
              <CampoNum etiqueta="Alto" valor={alto} cambiar={setAlto} />
              <CampoNum etiqueta="Ancho" valor={ancho} cambiar={setAncho} />
              <CampoNum etiqueta="Niveles" valor={niveles} cambiar={setNiveles} sufijo="" />
            </div>
            <Opciones opciones={[{ id: "si", nombre: "Con esferas caladas" }, { id: "no", nombre: "Liso" }]} valor={adornos ? "si" : "no"} cambiar={(v) => setAdornos(v === "si")} />
          </Seccion>
          {encastre}
        </>
      )}
    </div>
  )

  return (
    <Estudio2D
      kerfPropio
      titulo={t.titulo}
      acento="2D"
      subtitulo={t.subtitulo}
      icono={
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M9 4l3 2 3-2M9 20l3-2 3 2" />
        </svg>
      }
      panel={
        <>
          {cabecera}
          {panel}
        </>
      }
      dibujo={listo ? r.dibujo : null}
      avisos={avisos}
      archivo={modo === "copo" ? `copo-nieve-${num(semilla, 7)}-${Math.round(num(diametro, 90))}mm` : modo === "discos" ? `esfera-discos-${Math.round(num(diametro, 90))}mm` : `arbol-encastre-${Math.round(num(alto, 200))}mm`}
      pieza={t.pieza}
      material={maquina.material}
      cotizar={maquina.cotizar}
      precio={maquina.precio}
      datos={[
        ["Piezas", String(r.piezas.length)],
        ...(modo !== "copo" ? ([["Ranura", `${s.toFixed(2)} mm`]] as [string, string][]) : []),
        ["Máquina", maquina.nombre],
      ]}
      stl={async () => {
        if (!listo) return null
        if (tris3D) return mallaSTL({ tris: tris3D, avisos: [] })
        const t3 = extruirEn(r.piezas[0].contornos, G)
        return t3.length ? mallaSTL({ tris: t3, avisos: [] }) : null
      }}
      vista3D={
        tris3D && tris3D.length ? (
          <Visor3D oscuro alto="h-full min-h-[260px]">
            <Malla3D oscuro tris={tris3D} color={colorMat} />
          </Visor3D>
        ) : undefined
      }
    />
  )
}
