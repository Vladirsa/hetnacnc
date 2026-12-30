"use client"

// «Tres preguntas y listo» (maqueta A, Vlado, 30 dic 2026): qué vas a hacer, cuánto mide tu pared y cuál
// te gusta. Sale al abrir Muebles por primera vez y desde «Empezar con 3 preguntas». Las propuestas
// vienen de lib/generador/inicioFacil.ts y ya caben; al usar una se abre el programa con ella puesta.
import { useEffect, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import { MATERIALES, materialDe } from "@/lib/generador/componentes"
import type { Cuarto, ItemEscena, Plantilla } from "@/lib/generador/escenaMuebles"
import { type MedidaInicio, type PropuestaInicio, TIPOS_INICIO, propuestasInicio, tipoInicio } from "@/lib/generador/inicioFacil"

import { DibujoCuarto } from "./DibujoCuarto"
import { DOC_INICIO, GUARDADO, firma, leerDoc } from "./docEstudio"
import type { CostoPropuesta } from "./LlenarPared"

const VISTO = "hetna-inicio-facil"
const COLORES = ["melamina-blanca", "melamina-gris-claro", "melamina-roble", "melamina-nogal", "melamina-gris", "melamina-negra"]
const pesos = (n: number) => `$${Math.round(n).toLocaleString("es-MX")}`

/** ¿Es su primera vez aquí? Sin diseño guardado (o con la cocina de inicio sin tocar), sin haberlo saltado y sin pedir un modo en la liga. */
export function tocaInicio(): boolean {
  try {
    if (new URLSearchParams(window.location.search).has("modo") || localStorage.getItem(VISTO)) return false
    const g = leerDoc(JSON.parse(localStorage.getItem(GUARDADO) || "null"))
    return !g || firma(g) === firma(leerDoc(JSON.parse(JSON.stringify(DOC_INICIO())))!)
  } catch {
    return false
  }
}
export const recordarInicio = () => {
  try { localStorage.setItem(VISTO, "1") } catch { /* sin espacio: vuelve a salir la próxima vez */ }
}

type Props = {
  /** costo de tableros y herrajes de una propuesta con ese color */
  costoDe: (items: ItemEscena[], cuarto: Cuarto, material: string) => CostoPropuesta
  usar: (p: PropuestaInicio, material: string, nombre: string) => void
  /** ir a «Un mueble» */
  unSolo?: () => void
  cerrar: () => void
  /** ya hay un diseño abierto: cerrar es regresar a él */
  conDiseno: boolean
}

export function InicioFacil({ costoDe, usar, unSolo, cerrar, conDiseno }: Props) {
  const t = useT()
  const [tipo, setTipo] = useState<Plantilla | null>(null)
  const [paso, setPaso] = useState<1 | 2 | 3>(1)
  const [cm, setCm] = useState<Partial<Record<MedidaInicio, string>>>({})
  const [elegida, setElegida] = useState("")
  const [material, setMaterial] = useState(COLORES[0])
  const caja = useRef<HTMLDivElement>(null)
  const salir = useRef(cerrar)
  salir.current = cerrar
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") salir.current() }
    window.addEventListener("keydown", tecla)
    return () => window.removeEventListener("keydown", tecla)
  }, [])
  // cada paso empieza desde arriba, con el foco en su título
  useEffect(() => { caja.current?.scrollTo({ top: 0 }); caja.current?.focus() }, [paso])

  const def = tipo ? tipoInicio(tipo) : null
  const mmDe = (k: MedidaInicio) => { const n = Number((cm[k] ?? "").replace(",", ".")); return Number.isFinite(n) && n > 0 ? Math.round(n * 10) : 0 }
  const mal = def?.medidas.filter((m) => mmDe(m.k) < m.min || mmDe(m.k) > m.max) ?? []
  const elegirTipo = (id: Plantilla) => {
    if (id !== tipo) {
      setTipo(id)
      setElegida("")
      setCm(Object.fromEntries(tipoInicio(id).medidas.map((m) => [m.k, String(m.ini / 10)])))
    }
    setPaso(2)
  }
  const medidas = JSON.stringify(def && paso === 3 ? def.medidas.map((m) => [m.k, mmDe(m.k)]) : null)
  const propuestas = useMemo(() => (tipo && medidas !== "null" ? propuestasInicio(tipo, Object.fromEntries(JSON.parse(medidas))) : []), [tipo, medidas])
  const p = propuestas.find((x) => x.id === elegida) ?? propuestas[0]

  // el costo pide armar cada propuesta: una por una, para no trabar la pantalla
  const [costos, setCostos] = useState<Record<string, CostoPropuesta>>({})
  const calcular = useRef(costoDe)
  calcular.current = costoDe
  useEffect(() => {
    setCostos({})
    let vivo = true, reloj: ReturnType<typeof setTimeout>
    const siguiente = (i: number) => {
      const x = propuestas[i]
      if (!vivo || !x) return
      const c = calcular.current(x.items, x.cuarto, material)
      setCostos((v) => ({ ...v, [x.id]: c }))
      reloj = setTimeout(() => siguiente(i + 1), 30)
    }
    reloj = setTimeout(() => siguiente(0), 60)
    return () => { vivo = false; clearTimeout(reloj) }
  }, [propuestas, material])

  // las tarjetas del primer paso: la primera propuesta de cada tipo, con sus medidas de inicio
  const portadas = useMemo(() => TIPOS_INICIO.map((x) => ({ x, p: propuestasInicio(x.id, {})[0] })), [])
  const color = materialDe(material).color
  const H = "m-0 text-[25px] font-black leading-tight text-white lg:text-[34px]"
  const GRANDE = "min-h-[56px] rounded-[12px] bg-[#C2560A] px-6 text-[17px] font-bold text-white disabled:opacity-40"
  const LIGA = "min-h-[44px] text-[14px] font-semibold text-[#C9D2E0] underline-offset-2 hover:underline"
  return createPortal(
    <div ref={caja} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t("Empezar con 3 preguntas")} className="fixed inset-0 z-[90] flex flex-col overflow-y-auto bg-[#0B0F15] text-[#C9D2E0] outline-none" data-testid="inicio-facil">
      <div className="sticky top-0 z-[1] flex min-h-[56px] shrink-0 items-center gap-3 border-b border-[#1F2937] bg-[#0B0F15] px-4 lg:px-10">
        {paso > 1 ? <button type="button" onClick={() => setPaso(paso === 3 ? 2 : 1)} className={LIGA} data-testid="inicio-atras">← <T>Atrás</T></button> : <b className="text-[15px] text-white"><T>Muebles</T></b>}
        <div className="ml-auto flex items-center gap-1.5 text-[13px] font-semibold" aria-label={`${t("Paso")} ${paso} ${t("de")} 3`}>
          <span className="mr-1"><T>Paso</T> {paso} <T>de</T> 3</span>
          {[1, 2, 3].map((n) => <span key={n} aria-hidden className="h-[6px] w-7 rounded-full" style={{ background: n <= paso ? "#C2560A" : "#D9D3C6" }} />)}
        </div>
      </div>

      {paso === 1 && (
        <div className="mx-auto w-full max-w-[1200px] px-4 py-5 lg:px-10 lg:py-8">
          <h2 className={H}><T>¿Qué vas a hacer?</T></h2>
          <p className="m-0 mt-1 text-[15px] lg:text-[17px]"><T>Toca uno. Después lo cambias como quieras.</T></p>
          <div className="mt-4 grid grid-cols-2 gap-3 lg:mt-6 lg:grid-cols-4 lg:gap-4">
            {portadas.map(({ x, p: q }) => (
              <button key={x.id} type="button" onClick={() => elegirTipo(x.id)} className="overflow-hidden rounded-[14px] border-2 border-[#2A3546] bg-[#111821] text-left hover:border-[#C2560A] focus-visible:border-[#C2560A]" data-testid={`inicio-${x.id}`}>
                <span className="block h-[104px] p-1.5 lg:h-[168px] lg:p-3">{q && <DibujoCuarto items={q.items} cuarto={q.cuarto} color="#EDEBE4" titulo={t(x.nombre)} />}</span>
                <span className="block px-3 pb-3 text-[15px] font-bold leading-tight text-white lg:text-[17px]"><T>{x.nombre}</T><span className="mt-0.5 block text-[12.5px] font-normal text-[#8A97AB]"><T>{x.nota}</T></span></span>
              </button>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-1">
            {unSolo && <button type="button" onClick={unSolo} className={LIGA} data-testid="inicio-un-mueble"><T>Un solo mueble: ropero, librero, buró…</T> →</button>}
            <button type="button" onClick={cerrar} className={`${LIGA} sm:ml-auto`} data-testid="inicio-saltar"><T>{conDiseno ? "Regresar a mi diseño" : "Ya sé usarlo, ir directo al programa"}</T></button>
          </div>
        </div>
      )}

      {paso === 2 && def && (
        <form className="mx-auto w-full max-w-[560px] px-4 py-6 lg:py-12" onSubmit={(e) => { e.preventDefault(); if (!mal.length) setPaso(3) }}>
          <h2 className={H}><T>{def.medidas.length > 1 ? "¿Cuánto miden tus paredes?" : "¿Cuánto mide tu pared?"}</T></h2>
          <p className="m-0 mt-1 text-[15px] lg:text-[17px]"><T>Mide de lado a lado, en la parte más angosta. Si no la tienes, deja ésta y la cambias después.</T></p>
          {def.medidas.map((m) => {
            const v = mmDe(m.k), fuera = v < m.min || v > m.max
            const mover = (d: number) => setCm((x) => ({ ...x, [m.k]: String(Math.max(m.min, Math.min(m.max, (v || m.ini) + d)) / 10) }))
            return (
              <div key={m.k} className="mt-5">
                {def.medidas.length > 1 && <label htmlFor={`inicio-${m.k}`} className="mb-1.5 block text-[15px] font-bold text-white"><T>{m.nombre}</T></label>}
                <div className="flex gap-2">
                  <button type="button" onClick={() => mover(-100)} aria-label={t("10 cm menos")} className="h-[64px] w-[64px] shrink-0 rounded-[12px] bg-[#1C2431] text-[28px] font-bold text-white hover:bg-[#243045]">−</button>
                  <div className={`flex h-[64px] min-w-0 flex-1 items-center justify-center gap-2 rounded-[12px] border-2 ${fuera ? "border-[#D9400B]" : "border-[#2A3546]"}`}>
                    <input id={`inicio-${m.k}`} value={cm[m.k] ?? ""} onChange={(e) => setCm((x) => ({ ...x, [m.k]: e.target.value.replace(/[^\d.,]/g, "").slice(0, 6) }))} inputMode="decimal" autoComplete="off" aria-label={t(m.nombre)} aria-invalid={fuera} aria-describedby={`nota-${m.k}`} className="w-[110px] border-0 bg-transparent text-right text-[30px] font-black text-white outline-none" data-testid={`inicio-medida-${m.k}`} />
                    <span className="text-[17px] font-semibold">cm</span>
                  </div>
                  <button type="button" onClick={() => mover(100)} aria-label={t("10 cm más")} className="h-[64px] w-[64px] shrink-0 rounded-[12px] bg-[#1C2431] text-[28px] font-bold text-white hover:bg-[#243045]">+</button>
                </div>
                <p id={`nota-${m.k}`} role={fuera ? "alert" : undefined} className="m-0 mt-1.5 text-center text-[14px]">{fuera ? <><T>Aquí va de</T> {m.min / 10} <T>a</T> {m.max / 10} cm</> : <>{(v / 1000).toFixed(2)} <T>metros</T></>}</p>
              </div>
            )
          })}
          <button type="submit" disabled={mal.length > 0} className={`${GRANDE} mt-6 w-full`} data-testid="inicio-ver"><T>Ver propuestas</T> →</button>
        </form>
      )}

      {paso === 3 && def && (
        <>
        <div className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-5 lg:px-10 lg:py-8">
          <h2 className={H}><T>¿Cuál te gusta?</T></h2>
          <p className="m-0 mt-1 text-[15px] lg:text-[17px]"><T>{def.nombre}</T> · {def.medidas.map((m) => `${(mmDe(m.k) / 1000).toFixed(2)} m`).join(" × ")} · <button type="button" onClick={() => setPaso(2)} className="min-h-[32px] font-semibold text-[#FF8A3D] underline"><T>Cambiar</T></button></p>
          <div className="mt-4 grid gap-3 lg:grid-cols-3 lg:gap-4" role="group" aria-label={t("Propuestas")}>
            {propuestas.map((x) => {
              const c = costos[x.id], si = p?.id === x.id
              return (
                <button key={x.id} type="button" onClick={() => setElegida(x.id)} aria-pressed={si} className={`overflow-hidden rounded-[14px] border-2 bg-[#111821] text-left ${si ? "border-[#C2560A]" : "border-[#2A3546] hover:border-[#C2560A]"}`} data-testid={`inicio-propuesta-${x.id}`}>
                  <span className="block h-[170px] p-2 lg:h-[250px] lg:p-3"><DibujoCuarto items={x.items} cuarto={x.cuarto} color={color} titulo={t(x.nombre)} /></span>
                  <span className="flex items-start justify-between gap-3 px-3 pb-3">
                    <span className="text-[16px] font-bold leading-tight text-white">{si && <span className="text-[#FF8A3D]">✓ </span>}<T>{x.nombre}</T><span className="mt-0.5 block text-[12.5px] font-normal text-[#8A97AB]">{c ? <>{c.muebles} <T>{c.muebles === 1 ? "mueble" : "muebles"}</T> · {c.hojas} <T>{c.hojas === 1 ? "hoja" : "hojas"}</T></> : <T>Calculando…</T>}</span></span>
                    <span className="shrink-0 text-[17px] font-black text-[#FF8A3D]" data-testid={`inicio-costo-${x.id}`}>{c ? `${pesos(c.total)}${c.faltan ? "+" : ""}` : "…"}</span>
                  </span>
                </button>
              )
            })}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2.5" role="group" aria-label={t("Color")}>
            {COLORES.map((id) => {
              const x = MATERIALES.find((y) => y.id === id)!
              return <button key={id} type="button" onClick={() => setMaterial(id)} aria-pressed={material === id} aria-label={t(x.nombre)} title={t(x.nombre)} className="h-[46px] w-[46px] rounded-[11px]" style={{ background: x.color, border: "1px solid #A9A396", outline: material === id ? "3px solid #C2560A" : "none", outlineOffset: 2 }} data-testid={`inicio-color-${id}`} />
            })}
            <span className="text-[14px]"><T>{materialDe(material).nombre}</T></span>
          </div>
          <p className="m-0 mt-3 text-[13px] leading-snug text-[#8A97AB]"><T>Es el costo aproximado de tableros y herrajes, sin mano de obra. El + quiere decir que falta el precio de algún material.</T></p>
        </div>
        <div className="sticky bottom-0 border-t border-[#1F2937] bg-[#0B0F15] px-4 py-3 lg:px-10">
          <div className="mx-auto flex max-w-[1120px] justify-end">
            <button type="button" disabled={!p} onClick={() => p && usar(p, material, def.nombre)} className={`${GRANDE} w-full lg:w-auto`} data-testid="inicio-usar"><T>Usar esta y seguir</T> →</button>
          </div>
        </div>
        </>
      )}
    </div>,
    document.querySelector(".zona-estudio") ?? document.body,
  ) as unknown as React.ReactElement
}
