"use client"

// MODELAR EL RELIEVE DENTRO DE DISEÑAR
// Doble clic sobre una forma cerrada la levanta; aquí está la lista de pasos (se reabren, se apagan
// y se reordenan), el editor de cada paso y el cálculo en vivo: primero una vista rápida al momento
// y enseguida la fina, calculada en segundo plano para no trabar el dibujo.
import { T, useT } from "@/components/hetna/i18n/Idioma"
import { useEffect, useMemo, useRef, useState } from "react"

import type { Documento } from "@/lib/disenador/geometria"
import { PASO_INICIO, type PasoRelieve, RELIEVE_VACIO, type RelieveDoc } from "@/lib/relieve/documento"
import { componentesDePasos, gruposCerrados } from "@/lib/relieve/pasos"
import { COMBINAR, type Malla, PERFILES, calcularRelieve, rango, resolucion } from "@/lib/relieve/relieve"

const CELDAS_RAPIDA = 30_000
const CELDAS_FINA = 250_000

/** El relieve del diseño, recalculado solo cuando cambian los vectores o los pasos. */
export function useRelieveVivo(doc: Documento, activo: boolean): { malla: Malla | null; fina: boolean } {
  const [estado, setEstado] = useState<{ malla: Malla | null; fina: boolean }>({ malla: null, fina: false })
  const trabajador = useRef<Worker | null>(null)
  const sinTrabajador = useRef(false)
  const ultimo = useRef(0)
  const { formas, relieve, hoja } = doc
  const componentes = useMemo(() => (activo ? componentesDePasos(formas, relieve) : []), [activo, formas, relieve])

  useEffect(() => {
    const id = ++ultimo.current
    if (!componentes.length) {
      setEstado({ malla: null, fina: false })
      return
    }
    const o = { suavizado: relieve?.suavizado ?? 1, molde: relieve?.molde === true }
    const tam = { ancho: hoja.ancho, alto: hoja.alto }
    // 1) vista rápida, al momento
    setEstado({ malla: calcularRelieve(componentes, tam, { ...o, res: resolucion(tam.ancho, tam.alto, CELDAS_RAPIDA) }), fina: false })
    // 2) la fina, en segundo plano (si el navegador no deja, aquí mismo tras una pausa)
    const fino = { ...o, res: resolucion(tam.ancho, tam.alto, CELDAS_FINA) }
    const espera = setTimeout(() => {
      if (!trabajador.current && !sinTrabajador.current && typeof Worker !== "undefined") {
        try {
          trabajador.current = new Worker(new URL("../../../../lib/relieve/relieve.worker.ts", import.meta.url))
        } catch {
          sinTrabajador.current = true
        }
      }
      const w = trabajador.current
      if (!w) {
        if (id === ultimo.current) setEstado({ malla: calcularRelieve(componentes, tam, fino), fina: true })
        return
      }
      w.onmessage = (e: MessageEvent<{ id: number; malla?: Malla }>) => {
        if (e.data.id === ultimo.current && e.data.malla) setEstado({ malla: e.data.malla, fina: true })
      }
      w.onerror = () => {
        sinTrabajador.current = true
        trabajador.current = null
      }
      w.postMessage({ id, componentes, hoja: tam, o: fino })
    }, 180)
    return () => clearTimeout(espera)
  }, [componentes, hoja.ancho, hoja.alto, relieve?.suavizado, relieve?.molde])

  useEffect(() => () => trabajador.current?.terminate(), [])
  return estado
}

/** El mapa de alturas como imagen en grises (blanco = lo más alto), para verlo sobre el dibujo. */
export function imagenGrises(m: Malla | null): string | null {
  if (!m || typeof document === "undefined") return null
  const { min, max } = rango(m)
  const c = document.createElement("canvas")
  c.width = m.nx
  c.height = m.ny
  const g = c.getContext("2d")
  if (!g) return null
  const img = g.createImageData(m.nx, m.ny)
  const k = max > min ? 255 / (max - min) : 0
  for (let i = 0; i < m.z.length; i++) {
    const v = Math.round((m.z[i] - min) * k)
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v
    img.data[i * 4 + 3] = 255
  }
  g.putImageData(img, 0, 0)
  return c.toDataURL()
}

type Cambiar = (fn: (d: Documento) => Documento, guardar?: boolean) => void
const conRelieve = (d: Documento, fn: (r: RelieveDoc) => RelieveDoc): Documento => ({ ...d, relieve: fn(d.relieve || RELIEVE_VACIO) })

/** Agrega (si falta) el paso de una forma o grupo. */
export const levantar = (cambiar: Cambiar, llave: string) =>
  cambiar((d) => (d.relieve?.pasos.some((p) => p.id === llave) ? d : conRelieve(d, (r) => ({ ...r, pasos: [...r.pasos, { ...PASO_INICIO, id: llave }] }))))

export function PanelRelieve({ doc, cambiar, pasoSel, setPasoSel, llavesElegidas, malla, fina }: {
  doc: Documento
  cambiar: Cambiar
  pasoSel: string | null
  setPasoSel: (id: string | null) => void
  /** Llaves de relieve de lo seleccionado en el dibujo (formas cerradas) */
  llavesElegidas: string[]
  malla: Malla | null
  fina: boolean
}) {
  const t = useT()
  const relieve = doc.relieve || RELIEVE_VACIO
  const vivos = useMemo(() => gruposCerrados(doc.formas, 1), [doc.formas])
  const pasos = relieve.pasos.filter((p) => vivos.has(p.id))
  const paso = pasos.find((p) => p.id === pasoSel) || null
  const r = malla ? rango(malla) : null
  const editar = (id: string, c: Partial<PasoRelieve>, guardar = false) =>
    cambiar((d) => conRelieve(d, (x) => ({ ...x, pasos: x.pasos.map((p) => (p.id === id ? { ...p, ...c } : p)) })), guardar)
  const mover = (id: string, dir: -1 | 1) =>
    cambiar((d) =>
      conRelieve(d, (x) => {
        const l = x.pasos.slice()
        const i = l.findIndex((p) => p.id === id), j = i + dir
        if (i < 0 || j < 0 || j >= l.length) return x
        ;[l[i], l[j]] = [l[j], l[i]]
        return { ...x, pasos: l }
      })
    )
  const quitar = (id: string) => {
    cambiar((d) => conRelieve(d, (x) => ({ ...x, pasos: x.pasos.filter((p) => p.id !== id) })))
    if (pasoSel === id) setPasoSel(null)
  }
  const nuevas = llavesElegidas.filter((k) => !relieve.pasos.some((p) => p.id === k))

  return (
    <section className="flex flex-col gap-2">
      <h2 className="m-0 flex items-baseline justify-between text-[11.5px] font-bold uppercase tracking-wider text-[#8A97AB]">
        <T>Relieve 3D</T>
        {r && (
          <span className="font-mono text-[11px] normal-case tracking-normal">
            {r.min.toFixed(1)} – {r.max.toFixed(1)} mm{fina ? "" : " …"}
          </span>
        )}
      </h2>
      {nuevas.length > 0 && (
        <button
          type="button"
          onClick={() => {
            nuevas.forEach((k) => levantar(cambiar, k))
            setPasoSel(nuevas[0])
          }}
          className="min-h-[40px] rounded-[8px] bg-[#C2560A] px-3 py-2 text-[13px] font-bold text-white hover:bg-[#A84A08]"
        >
          <T>Levantar lo seleccionado</T>
        </button>
      )}
      {!pasos.length ? (
        <p className="m-0 text-[11.5px] leading-snug text-[#8A97AB]">
          <T>Doble clic sobre una forma cerrada para levantarla en 3D. Cada forma es un paso que puedes reabrir, apagar o reordenar.</T>
        </p>
      ) : (
        <ol className="m-0 flex list-none flex-col gap-1 p-0">
          {pasos.map((p, i) => (
            <li key={p.id} className={`flex items-center gap-1 rounded-[8px] px-1.5 py-1 ${p.id === pasoSel ? "bg-[#2B3648]" : "bg-[#1C2431]"}`}>
              <input type="checkbox" checked={p.usar} onChange={(e) => editar(p.id, { usar: e.target.checked }, true)} className="h-4 w-4 accent-[#F07A1A]" aria-label={t("Usar este paso")} />
              <button type="button" onClick={() => setPasoSel(p.id === pasoSel ? null : p.id)} className="min-h-[32px] min-w-0 flex-1 truncate text-left text-[12.5px] text-white">
                {i + 1}. <T>{PERFILES.find((q) => q.id === p.perfil)!.nombre}</T> · {p.altura} mm
              </button>
              <BotonMini titulo="Subir en el orden" onClick={() => mover(p.id, -1)} disabled={i === 0}>↑</BotonMini>
              <BotonMini titulo="Bajar en el orden" onClick={() => mover(p.id, 1)} disabled={i === pasos.length - 1}>↓</BotonMini>
              <BotonMini titulo="Quitar este paso" onClick={() => quitar(p.id)}>✕</BotonMini>
            </li>
          ))}
        </ol>
      )}
      {paso && (
        <div className="flex flex-col gap-2 rounded-[10px] border border-white/10 p-2.5">
          <div className="grid grid-cols-2 gap-1.5">
            {PERFILES.map((q) => (
              <Chip key={q.id} activo={paso.perfil === q.id} onClick={() => editar(paso.id, { perfil: q.id }, true)}>{q.nombre}</Chip>
            ))}
          </div>
          <Rango etiqueta="Altura" valor={paso.altura} min={0.5} max={40} paso={0.5} sufijo="mm" cambiar={(v) => editar(paso.id, { altura: v })} />
          {paso.perfil === "angulo" && <Rango etiqueta="Ángulo" valor={paso.angulo} min={5} max={85} paso={1} sufijo="°" cambiar={(v) => editar(paso.id, { angulo: v })} />}
          <Rango etiqueta="Base (meseta abajo)" valor={paso.base} min={0} max={20} paso={0.5} sufijo="mm" cambiar={(v) => editar(paso.id, { base: v })} />
          {paso.perfil !== "plano" && <Rango etiqueta="Tope (aplana arriba; 0 = sin tope)" valor={paso.tope || 0} min={0} max={40} paso={0.5} sufijo="mm" cambiar={(v) => editar(paso.id, { tope: v })} />}
          <Rango etiqueta="Inclinación" valor={paso.inclinacion || 0} min={0} max={45} paso={1} sufijo="°" cambiar={(v) => editar(paso.id, { inclinacion: v })} />
          {(paso.inclinacion || 0) > 0 && (
            <div className="grid grid-cols-4 gap-1">
              {([[0, "→"], [90, "↓"], [180, "←"], [270, "↑"]] as const).map(([g, f]) => (
                <Chip key={g} activo={(paso.rumbo || 0) === g} onClick={() => editar(paso.id, { rumbo: g }, true)}>{f}</Chip>
              ))}
            </div>
          )}
          <div className="grid grid-cols-2 gap-1">
            {COMBINAR.map((c) => (
              <Chip key={c.id} activo={paso.combinar === c.id} onClick={() => editar(paso.id, { combinar: c.id }, true)}>{c.nombre}</Chip>
            ))}
          </div>
        </div>
      )}
      {pasos.length > 0 && (
        <>
          <Rango etiqueta="Suavizado" valor={relieve.suavizado} min={0} max={6} paso={1} sufijo="" cambiar={(v) => cambiar((d) => conRelieve(d, (x) => ({ ...x, suavizado: v })), false)} />
          <label className="flex min-h-[36px] cursor-pointer items-center gap-2 text-[13px] text-[#C9D2E0]">
            <input type="checkbox" checked={relieve.molde} onChange={(e) => cambiar((d) => conRelieve(d, (x) => ({ ...x, molde: e.target.checked })))} className="h-4 w-4 accent-[#F07A1A]" />
            <T>Molde (relieve invertido)</T>
          </label>
        </>
      )}
    </section>
  )
}

function BotonMini({ titulo, onClick, disabled, children }: { titulo: string; onClick: () => void; disabled?: boolean; children: string }) {
  const t = useT()
  return (
    <button type="button" title={t(titulo)} aria-label={t(titulo)} onClick={onClick} disabled={disabled} className="h-8 w-8 shrink-0 rounded-[6px] text-[13px] text-[#C9D2E0] hover:bg-white/10 disabled:opacity-30">
      {children}
    </button>
  )
}

function Chip({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: string }) {
  return (
    <button type="button" aria-pressed={activo} onClick={onClick} className={`min-h-[34px] rounded-[8px] px-2 py-1.5 text-[12px] font-semibold ${activo ? "bg-[#F07A1A] text-white" : "bg-[#1C2431] text-[#C9D2E0] hover:bg-[#263143]"}`}>
      <T>{children}</T>
    </button>
  )
}

function Rango({ etiqueta, valor, min, max, paso, sufijo, cambiar }: { etiqueta: string; valor: number; min: number; max: number; paso: number; sufijo: string; cambiar: (v: number) => void }) {
  const t = useT()
  return (
    <label className="flex flex-col gap-1 text-[12px] text-[#C9D2E0]">
      <span className="flex justify-between">
        <T>{etiqueta}</T>
        <span className="font-mono text-white">{valor} {sufijo}</span>
      </span>
      <input type="range" min={min} max={max} step={paso} value={valor} onChange={(e) => cambiar(Number(e.target.value))} className="w-full accent-[#F07A1A]" aria-label={t(etiqueta)} />
    </label>
  )
}
