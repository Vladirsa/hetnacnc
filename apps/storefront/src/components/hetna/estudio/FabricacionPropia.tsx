"use client"

// Simulación del corte y revisión para fabricar en las herramientas con pantalla propia
// (Letrero, Rompecabezas…), las que no usan Estudio2D. Dos piezas:
//  - useFabricacion: material, kerf y revisión de un Dibujo; `aplicar` compensa el kerf
//    sólo en la descarga (al taller va sin compensar: el taller pone el de su máquina).
//  - CentroFabricacion: pestañas Diseño / Simulación sobre el dibujo de la herramienta y la
//    vista con las zonas por revisar marcadas en rojo.
import dynamic from "next/dynamic"
import { useCallback, useEffect, useMemo, useState } from "react"
import { T } from "@/components/hetna/i18n/Idioma"
import { BarraDeshacer, VistaMedir } from "@/components/hetna/estudio/VistaMedir"
import { RevisionFabricacion } from "@/components/hetna/estudio/RevisionFabricacion"
import { compensarKerf, type Maquina2D, materialDeTexto, materialFab, type Revision, revisar } from "@/lib/generador/fabricacion"
import { esDeRouter } from "@/lib/generador/simulacion"
import { type Dibujo, medidas, type P } from "@/lib/generador/vectores"

const SimulacionCorte = dynamic(() => import("@/components/hetna/estudio/SimulacionCorte"), {
  ssr: false,
  loading: () => <p className="m-0 p-6 text-center text-[13px] text-[#8A97AB]"><T>Cargando la simulación…</T></p>,
})

const esMetal = (m?: string) => /l[aá]mina|acero|alumin|metal/i.test(m || "")

export function useFabricacion(dibujo: Dibujo | null, material?: string, opciones: { maquina?: Maquina2D; kerfPropio?: boolean } = {}) {
  const maquina: Maquina2D = opciones.maquina ?? (dibujo && esDeRouter(dibujo) ? "router" : "laser")
  const [fab, setFab] = useState(() => materialDeTexto(material))
  useEffect(() => setFab(materialDeTexto(material)), [material])
  const [kerf, setKerf] = useState(() => materialFab(materialDeTexto(material).id).kerf)
  const [compensar, setCompensar] = useState(false)
  const [verZonas, setVerZonas] = useState(false)
  const metal = esMetal(material)
  const revision = useMemo(
    () => (!metal && dibujo && dibujo.trazos.length ? revisar(dibujo, { material: fab.id, espesor: fab.espesor, maquina }) : null),
    [dibujo, fab, maquina, metal],
  )
  const usarKerf = compensar && maquina === "laser" && !opciones.kerfPropio && !metal
  const aplicar = useCallback((d: Dibujo) => (usarKerf ? compensarKerf(d, kerf) : d), [usarKerf, kerf])
  // sin nada por revisar, las marcas se apagan solas
  useEffect(() => {
    if (revision && !revision.delgadas.length && !revision.chicos.length) setVerZonas(false)
  }, [revision])

  const panel = revision ? (
    <RevisionFabricacion
      revision={revision}
      maquina={maquina}
      kerfPropio={opciones.kerfPropio}
      compensar={compensar}
      cambiarCompensar={setCompensar}
      kerf={kerf}
      cambiarKerf={setKerf}
      cambiarMaterial={(id) => {
        setFab((x) => ({ ...x, id }))
        setKerf(materialFab(id).kerf)
      }}
      cambiarEspesor={(espesor) => setFab((x) => ({ ...x, espesor }))}
      verZonas={verZonas}
      cambiarVerZonas={setVerZonas}
      enAcomodo={false}
    />
  ) : null
  return { revision, usarKerf, kerf, aplicar, panel, verZonas, setVerZonas }
}

// Contorno de las piezas y zonas en rojo (eje Y hacia arriba, como el Dibujo)
export function VistaZonas({ dibujo, revision }: { dibujo: Dibujo; revision: Revision }) {
  const m = medidas(dibujo)
  const mar = Math.max(m.ancho, m.alto) * 0.03
  const W = m.ancho + 2 * mar
  const H = m.alto + 2 * mar
  const X = (x: number) => (x - m.x0 + mar).toFixed(2)
  const Y = (y: number) => (H - mar - (y - m.y0)).toFixed(2)
  const camino = (pts: P[], cerrado: boolean) => pts.map(([x, y], i) => `${i ? "L" : "M"}${X(x)} ${Y(y)}`).join("") + (cerrado ? "Z" : "")
  const zonas = [...revision.delgadas, ...revision.chicos]
  return (
    <svg viewBox={`0 0 ${W.toFixed(2)} ${H.toFixed(2)}`} className="h-auto max-h-[480px] w-full" role="img" aria-label="Dibujo con las zonas por revisar en rojo">
      <path d={dibujo.trazos.map((t) => camino(t.pts, t.cerrado)).join("")} fill="none" stroke="#6B7689" strokeWidth={1} vectorEffect="non-scaling-stroke" />
      {zonas.map((z, i) => {
        const chica = Math.max(z.ancho, z.alto) < 0.15 * Math.max(m.ancho, m.alto)
        return (
          <g key={i}>
            <path d={camino(z.contorno, true)} fill="#E5484D" fillOpacity={0.6} />
            {chica && <circle cx={X(z.x)} cy={Y(z.y)} r={(Math.max(z.ancho, z.alto) / 2 + Math.max(2, m.ancho * 0.01)).toFixed(2)} fill="none" stroke="#E5484D" strokeWidth={2} vectorEffect="non-scaling-stroke" />}
          </g>
        )
      })}
    </svg>
  )
}

// La simulación sola, para herramientas con su propia barra de vistas (Vectorizador)
export function SimulacionPropia({ dibujo, material }: { dibujo: Dibujo; material?: string }) {
  return <SimulacionCorte dibujo={dibujo} material={material} porOperacion={false} cambiarPorOperacion={() => {}} bloqueado />
}

const PESTANAS = [
  ["diseno", "Diseño"],
  ["medir", "Medir"],
  ["sim", "Simulación"],
] as const

export function CentroFabricacion({
  dibujo,
  material,
  revision,
  verZonas,
  ocultarZonas,
  children,
}: {
  dibujo: Dibujo | null
  material?: string
  revision?: Revision | null
  verZonas?: boolean
  ocultarZonas?: () => void
  children: React.ReactNode
}) {
  const [vista, setVista] = useState<"diseno" | "medir" | "sim">("diseno")
  // al pedir las marcas se vuelve al diseño para verlas
  useEffect(() => {
    if (verZonas) setVista("diseno")
  }, [verZonas])
  const hay = !!dibujo && dibujo.trazos.length > 0
  const enSim = hay && vista === "sim"
  const enMedir = hay && vista === "medir"
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex items-center gap-1">
      {hay && (
        <div className="flex gap-1" role="tablist" aria-label="Vista">
          {PESTANAS.map(([id, t]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={vista === id}
              onClick={() => setVista(id)}
              className={`whitespace-nowrap rounded-[8px] px-3 py-1.5 text-[13px] font-semibold ${
                vista === id ? "bg-[#C2560A]/20 text-[#F28A3C] ring-1 ring-[#C2560A]/50" : "text-[#6B6A63] hover:bg-[#C2560A]/10"
              }`}
            >
              <T>{t}</T>
            </button>
          ))}
        </div>
      )}
        <BarraDeshacer className="ml-auto" />
      </div>
      {enMedir ? (
        <VistaMedir dibujo={dibujo!} />
      ) : enSim ? (
        <div className="overflow-hidden rounded-[14px] border border-[#1F2937] bg-[#0B0F15]">
          <SimulacionCorte dibujo={dibujo!} material={material} porOperacion={false} cambiarPorOperacion={() => {}} bloqueado />
        </div>
      ) : verZonas && revision && hay ? (
        <div className="vista-clara flex flex-col gap-2 rounded-[14px] border border-[#E7E4DC] bg-white p-4">
          <VistaZonas dibujo={dibujo!} revision={revision} />
          {ocultarZonas && (
            <button type="button" onClick={ocultarZonas} className="self-start text-[13px] font-semibold text-[#B34D07] hover:underline">
              <T>Volver al diseño</T>
            </button>
          )}
        </div>
      ) : (
        children
      )}
    </div>
  )
}
