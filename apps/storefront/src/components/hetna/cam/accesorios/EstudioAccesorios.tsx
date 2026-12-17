"use client"

// Laboratorio CAM · Accesorios listos para fabricar.
// Aquí viven las molduras, los paneles tallados y las costillas (pared paramétrica
// o banca): piezas que no son un mueble completo sino un complemento. Antes estaban
// en el 2D Studio; ahora están junto a las máquinas, porque lo que se diseña aquí
// se manda directo al Laboratorio CAM (router en 3D) o al CAM 2D (router, láser).
//
// Cada accesorio dice, antes de diseñarlo, qué archivo le sirve a cada máquina
// (router, láser y plasma) para que nadie baje algo que su máquina no puede cortar.
import dynamic from "next/dynamic"
import { useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"

import { T } from "@/components/hetna/i18n/Idioma"
import { SelectorModos, type Modo } from "@/components/hetna/generador/SelectorModos"

// Cada accesorio se baja sólo cuando se abre
const GeneradorMolduras = dynamic(() => import("@/components/hetna/generador/GeneradorMolduras").then((x) => x.GeneradorMolduras))
const GeneradorCostillas = dynamic(() => import("@/components/hetna/generador/GeneradorCostillas").then((x) => x.GeneradorCostillas))

export type ModoAccesorio = "molduras" | "costillas"

const MODOS: Modo<ModoAccesorio>[] = [
  {
    id: "molduras",
    slug: "molduras",
    nombre: "Molduras y tallados",
    nota: "Perfiles de fresa y paneles tallados en 3D",
    icono: (
      <>
        <rect x="6" y="6" width="28" height="28" rx="2" />
        <rect x="12" y="12" width="16" height="16" rx="1" />
        <circle cx="20" cy="20" r="3" />
      </>
    ),
  },
  {
    id: "costillas",
    slug: "costillas",
    nombre: "Costillas desde imagen",
    nota: "Pared paramétrica o banca de tablas que siguen tu imagen",
    icono: <path d="M8 34V14c0-3 2-5 4-5s4 2 4 5v20M18 34V8c0-2 2-4 4-4s4 2 4 4v26M28 34V16c0-3 2-5 4-5s4 2 4 5v18" />,
  },
]

type Maquina = { id: "router" | "laser" | "plasma"; nombre: string }
const MAQUINAS: Maquina[] = [
  { id: "router", nombre: "Router" },
  { id: "laser", nombre: "Láser" },
  { id: "plasma", nombre: "Plasma" },
]

// Qué archivo le sirve a cada máquina. Sin inventar: el CAM genera G-code de router
// y de láser; para plasma hoy se baja el contorno en DXF y se corta con su propio programa.
const ARCHIVOS: Record<ModoAccesorio, Record<Maquina["id"], { ok: boolean; texto: string }>> = {
  molduras: {
    router: { ok: true, texto: "STL al Laboratorio CAM (desbaste y acabado) o DXF al CAM 2D" },
    laser: { ok: true, texto: "Sólo el contorno del panel (DXF)" },
    plasma: { ok: false, texto: "No aplica: el perfil de fresa y el tallado son de router" },
  },
  costillas: {
    router: { ok: true, texto: "DXF al CAM 2D, con ranuras y alivio de fresa" },
    laser: { ok: true, texto: "DXF al CAM 2D" },
    plasma: { ok: true, texto: "Baja el DXF de contorno (el CAM aún no genera G-code de plasma)" },
  },
}

function ListoPara({ modo }: { modo: ModoAccesorio }) {
  return (
    <section aria-label="Listo para fabricar en" className="flex flex-col gap-2 rounded-[12px] border border-[#1F2937] bg-[#0F151E] p-3">
      <span className="text-[12px] font-bold uppercase tracking-wide text-[#8A97AB]"><T>Listo para fabricar en</T></span>
      <ul className="flex flex-col gap-1.5">
        {MAQUINAS.map((m) => {
          const a = ARCHIVOS[modo][m.id]
          return (
            <li key={m.id} className="flex items-start gap-2 text-[12px] leading-snug">
              <span
                className={`mt-px shrink-0 rounded-[6px] px-1.5 py-0.5 text-[11px] font-bold ${a.ok ? "bg-[#C2560A]/25 text-[#FFD2B0]" : "bg-white/5 text-[#8A97AB]"}`}
              >
                <T>{m.nombre}</T>
              </span>
              <span className={a.ok ? "text-[#C9D2E0]" : "text-[#8A97AB]"}><T>{a.texto}</T></span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export function EstudioAccesorios() {
  // ?modo=costillas abre las costillas; como el programa del CAM deja la herramienta abierta, también se escucha al cambiar
  const modoLiga = useSearchParams()?.get("modo")
  const [modo, setModo] = useState<ModoAccesorio>(modoLiga === "costillas" ? "costillas" : "molduras")
  useEffect(() => {
    if (modoLiga === "costillas" || modoLiga === "molduras") setModo(modoLiga)
  }, [modoLiga])
  const cabecera = (
    <div className="flex flex-col gap-3">
      <SelectorModos titulo="Accesorios" modos={MODOS} modo={modo} cambiar={setModo} ruta={(m) => `/cam/accesorios?modo=${m.slug}`} />
      <ListoPara modo={modo} />
    </div>
  )
  // key: cada accesorio arranca limpio, con sus propias medidas
  return modo === "molduras" ? <GeneradorMolduras key="molduras" cabecera={cabecera} /> : <GeneradorCostillas key="costillas" cabecera={cabecera} />
}
