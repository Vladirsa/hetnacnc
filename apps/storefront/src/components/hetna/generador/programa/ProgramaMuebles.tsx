"use client"

// Estudio de Muebles (fase 1): una pantalla como un programa de cocinas.
// Arriba la barra con los pasos y el precio; a la izquierda las herramientas y
// la biblioteca; al centro el 3D con la pared; a la derecha las propiedades del
// mueble elegido y de toda la cocina; abajo la barra de estado.
//
// Se diseña con muebles enteros (no con tablas): cada mueble se agrega al final
// de su fila (piso o pared) y se acomoda solo junto al anterior. El paso 2 abre
// el editor de siempre (GeneradorTableros) con todos los tableros de la escena:
// piezas, acomodo en hojas, descargas y cotizar.
import dynamic from "next/dynamic"
import { useCallback, useEffect, useMemo, useState } from "react"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { MODELOS_COCINA, opcionesModelo, type ModeloCocina } from "@/lib/generador/bibliotecaCocina"
import { DISENOS_FRENTE, MATERIALES, TIRADORES, materialDe, muebleCompleto, type DisenoFrente, type Tirador } from "@/lib/generador/componentes"
import { armarEscena, escenaInicio, filaDe, HUECO, itemDeNombre, itemNuevo, idNuevo, modeloDe, ESCENA_INICIO, type ItemEscena } from "@/lib/generador/escenaMuebles"
import type { Frente } from "@/lib/generador/gabinete"
import { TABLEROS_INICIO } from "@/lib/generador/tableros"
import { HOJA_MELAMINA_16, HOJA_TRIPLAY_15, LEYENDA_REFERENCIA } from "@/lib/cotizador/referencias-dueno"
import type { AmbienteVista, VistaEstandar } from "../Mueble3D"
import type { DisenoInicial } from "../GeneradorTableros"

const Mueble3D = dynamic(() => import("../Mueble3D"), { ssr: false, loading: () => <div className="grid h-full place-items-center text-[13px] text-[#8A97AB]">Cargando el 3D…</div> })
const GeneradorTableros = dynamic(() => import("../GeneradorTableros").then((x) => x.GeneradorTableros), { ssr: false })

// pestañas de la biblioteca: cocina (bajos, altos, columnas) y casa
const TABS = [
  { id: "cocina", nombre: "Cocina", grupos: ["Bajos", "Altos", "Columnas"] },
  { id: "casa", nombre: "Casa", grupos: ["Casa"] },
] as const
const NOMBRE_GRUPO: Record<string, string> = { Bajos: "Bajos (piso)", Altos: "Altos (pared)", Columnas: "Columnas", Casa: "Muebles de la casa" }
const FRENTES: { id: Frente; nombre: string }[] = [
  { id: "puertas", nombre: "2 puertas" },
  { id: "puerta", nombre: "1 puerta" },
  { id: "cajones", nombre: "Cajones" },
  { id: "cajon-puertas", nombre: "Cajón y puertas" },
  { id: "abatible", nombre: "Abatible" },
  { id: "nada", nombre: "Abierto" },
]
const VISTAS: [VistaEstandar, string][] = [["iso", "3D"], ["frente", "Frente"], ["arriba", "Planta"]]
const HOJA_M2 = (1220 * 2440) / 1e6
const acotarPanel = (n: number) => Math.round(Math.max(200, Math.min(560, n)))
const pesos = (n: number) => `$${Math.round(n).toLocaleString("es-MX")}`
const BTN = "grid h-10 w-10 place-items-center rounded-[8px] text-[#C9D2E0] hover:bg-[#1C2431] disabled:opacity-35 disabled:hover:bg-transparent"
const CAMPO = "w-full rounded-[8px] border border-[#2A3546] bg-[#0B0F15] px-2 py-1.5 text-[13px] text-white outline-none focus:border-[#FF6A1A]"

// precio por hoja que dio el dueño (los demás materiales van aparte)
function precioHoja(material: string, grosor: number) {
  if (material.startsWith("melamina")) return HOJA_MELAMINA_16
  if (material.startsWith("triplay") && Math.round(grosor) === 15) return HOJA_TRIPLAY_15
  return 0
}

// dibujo chico del mueble para la biblioteca: su silueta con puertas o cajones
function IconoModelo({ m }: { m: ModeloCocina }) {
  const { ancho, alto } = m.medidas
  const k = 38 / Math.max(ancho, alto)
  const w = ancho * k, h = alto * k
  const x = (44 - w) / 2, y = (44 - h) / 2
  const f = m.receta.frente
  const lineas: React.ReactNode[] = []
  if (f === "puertas") lineas.push(<line key="p" x1={x + w / 2} y1={y} x2={x + w / 2} y2={y + h} />)
  if (f === "cajones" || f === "cajon-puertas") {
    const n = f === "cajones" ? m.receta.cajones || 3 : 1
    const hc = f === "cajones" ? h / n : h * 0.25
    for (let i = 1; i <= n; i++) if (y + hc * i < y + h - 0.5) lineas.push(<line key={`c${i}`} x1={x} y1={y + hc * i} x2={x + w} y2={y + hc * i} />)
    if (f === "cajon-puertas") lineas.push(<line key="cp" x1={x + w / 2} y1={y + hc} x2={x + w / 2} y2={y + h} />)
  }
  if (f === "nada") for (let i = 1; i <= (m.receta.repisas || 1); i++) lineas.push(<line key={`r${i}`} x1={x} y1={y + (h * i) / ((m.receta.repisas || 1) + 1)} x2={x + w} y2={y + (h * i) / ((m.receta.repisas || 1) + 1)} strokeDasharray="2 2" />)
  if (f === "abatible") lineas.push(<line key="a" x1={x + w * 0.3} y1={y + h - 3} x2={x + w * 0.7} y2={y + h - 3} />)
  return (
    <svg viewBox="0 0 44 44" className="h-11 w-11 shrink-0" fill="none" stroke="currentColor" strokeWidth={1.4} aria-hidden>
      <rect x={x} y={y} width={w} height={h} rx={1} fill="rgba(255,106,26,0.08)" />
      {lineas}
    </svg>
  )
}

// campo de medida en mm: se escribe libre y se aplica al salir o con Enter
function Medida({ etiqueta, valor, min, max, cambiar }: { etiqueta: string; valor: number; min: number; max: number; cambiar: (n: number) => void }) {
  const [txt, setTxt] = useState(String(valor))
  useEffect(() => setTxt(String(valor)), [valor])
  const aplicar = (n: number) => {
    const v = Math.round(Math.max(min, Math.min(max, n)))
    setTxt(String(v))
    if (v !== valor) cambiar(v)
  }
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#8A97AB]">{etiqueta}</span>
      <div className="flex items-center gap-1">
        <button type="button" onClick={() => aplicar(valor - 50)} className="h-8 w-8 shrink-0 rounded-[8px] bg-[#1C2431] text-[#C9D2E0] hover:bg-[#243045]" aria-label={`${etiqueta}: 5 cm menos`}>−</button>
        <input
          value={txt}
          inputMode="numeric"
          onChange={(e) => setTxt(e.target.value)}
          onBlur={() => aplicar(Number(txt) || valor)}
          onKeyDown={(e) => e.key === "Enter" && aplicar(Number(txt) || valor)}
          className={`${CAMPO} text-center`}
          aria-label={`${etiqueta} en milímetros`}
        />
        <button type="button" onClick={() => aplicar(valor + 50)} className="h-8 w-8 shrink-0 rounded-[8px] bg-[#1C2431] text-[#C9D2E0] hover:bg-[#243045]" aria-label={`${etiqueta}: 5 cm más`}>+</button>
      </div>
    </label>
  )
}

function Contador({ etiqueta, valor, min, max, cambiar }: { etiqueta: string; valor: number; min: number; max: number; cambiar: (n: number) => void }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-[13px] text-[#C9D2E0]">{etiqueta}</span>
      <div className="flex items-center gap-1">
        <button type="button" disabled={valor <= min} onClick={() => cambiar(valor - 1)} className="h-8 w-8 rounded-[8px] bg-[#1C2431] text-[#C9D2E0] hover:bg-[#243045] disabled:opacity-35" aria-label={`${etiqueta}: uno menos`}>−</button>
        <span className="w-6 text-center text-[14px] font-semibold text-white">{valor}</span>
        <button type="button" disabled={valor >= max} onClick={() => cambiar(valor + 1)} className="h-8 w-8 rounded-[8px] bg-[#1C2431] text-[#C9D2E0] hover:bg-[#243045] disabled:opacity-35" aria-label={`${etiqueta}: uno más`}>+</button>
      </div>
    </div>
  )
}

const Chip = ({ activo, children, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { activo: boolean }) => (
  <button type="button" {...p} aria-pressed={activo} className={`rounded-[8px] border px-2.5 py-1.5 text-[12px] font-semibold ${activo ? "border-[#FF6A1A] bg-[#FF6A1A]/15 text-white" : "border-[#2A3546] text-[#C9D2E0] hover:border-[#3A475C]"}`}>
    {children}
  </button>
)

export function ProgramaMuebles() {
  const [items, setItems] = useState<ItemEscena[]>(escenaInicio)
  const [pasado, setPasado] = useState<ItemEscena[][]>([])
  const [futuro, setFuturo] = useState<ItemEscena[][]>([])
  const [selId, setSelId] = useState<string | null>(null)
  const [nombre, setNombre] = useState("Mi cocina")
  const [material, setMaterial] = useState("melamina-blanca")
  const [tirador, setTirador] = useState<Tirador>("jaladera")
  const [disenoFrente, setDisenoFrente] = useState<DisenoFrente>("liso")
  const [cubierta, setCubierta] = useState(true)
  const [alturaAltos, setAlturaAltos] = useState(ESCENA_INICIO.alturaAltos)
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("cocina")
  const [buscar, setBuscar] = useState("")
  const [vista, setVista] = useState<{ cual: VistaEstandar; n: number }>({ cual: "iso", n: 0 })
  const [ajustar, setAjustar] = useState(0)
  const [rayosX, setRayosX] = useState(false)
  const [paso, setPaso] = useState<1 | 2>(1)
  const [arrastrando, setArrastrando] = useState(false)
  // paneles de los lados: se ensanchan arrastrando su orilla y se esconden (se recuerda en el navegador)
  const [paneles, setPaneles] = useState({ izq: 260, der: 290, verIzq: true, verDer: true })
  useEffect(() => {
    try {
      const g = JSON.parse(localStorage.getItem("hetna-programa-paneles") || "null")
      if (g && typeof g.izq === "number" && typeof g.der === "number") setPaneles({ izq: acotarPanel(g.izq), der: acotarPanel(g.der), verIzq: g.verIzq !== false, verDer: g.verDer !== false })
    } catch {
      // dañado: se queda lo de inicio
    }
  }, [])
  useEffect(() => {
    try {
      localStorage.setItem("hetna-programa-paneles", JSON.stringify(paneles))
    } catch {
      // sin espacio
    }
  }, [paneles])
  const estirar = (lado: "izq" | "der") => (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault()
    const x0 = e.clientX, a0 = paneles[lado]
    const el = e.currentTarget
    el.setPointerCapture(e.pointerId)
    const mueve = (ev: PointerEvent) => setPaneles((p) => ({ ...p, [lado]: acotarPanel(a0 + (lado === "izq" ? ev.clientX - x0 : x0 - ev.clientX)) }))
    const suelta = () => {
      el.removeEventListener("pointermove", mueve)
      el.removeEventListener("pointerup", suelta)
      el.removeEventListener("pointercancel", suelta)
    }
    el.addEventListener("pointermove", mueve)
    el.addEventListener("pointerup", suelta)
    el.addEventListener("pointercancel", suelta)
  }
  // con el teclado: flechas sobre la orilla (accesible)
  const estirarTecla = (lado: "izq" | "der") => (e: React.KeyboardEvent) => {
    const d = e.key === "ArrowLeft" ? -20 : e.key === "ArrowRight" ? 20 : 0
    if (!d) return
    e.preventDefault()
    e.stopPropagation()
    setPaneles((p) => ({ ...p, [lado]: acotarPanel(p[lado] + (lado === "izq" ? d : -d)) }))
  }

  // ---- escena, piezas y precio ----
  const escena = useMemo(() => armarEscena(items, { ...ESCENA_INICIO, cubierta, alturaAltos }), [items, cubierta, alturaAltos])
  const m = useMemo(
    () => muebleCompleto(escena.tableros, { ...TABLEROS_INICIO, union: "confirmat", grosor: ESCENA_INICIO.grosor, varios: true, material, tirador, disenoFrente }),
    [escena, material, tirador, disenoFrente],
  )
  const piezas3D = useMemo(() => m.piezas.map((p) => ({ ...p, color: materialDe(p.material).color, veta: materialDe(p.material).veta })), [m])
  // piezas (por su índice en el 3D) de cada mueble
  const piezasDe = useMemo(() => {
    const r: Record<string, number[]> = {}
    for (const p of m.piezas) {
      const id = itemDeNombre(escena, p.nombre)
      if (id) (r[id] ||= []).push(p.indice)
    }
    return r
  }, [m, escena])
  const resaltar = useMemo(() => (selId ? piezasDe[selId] || [] : []), [selId, piezasDe])
  const precio = useMemo(() => {
    const areas = new Map<string, { material: string; grosor: number; area: number }>()
    for (const p of m.piezas) {
      const k = `${p.material}|${Math.round(p.grosor)}`
      let a = 0
      const c = p.contorno
      for (let i = 0, j = c.length - 1; i < c.length; j = i++) a += (c[j][0] - c[i][0]) * (c[j][1] + c[i][1])
      const g = areas.get(k) || { material: p.material, grosor: p.grosor, area: 0 }
      g.area += Math.abs(a / 2) / 1e6
      areas.set(k, g)
    }
    let tableros = 0, hojas = 0
    const aparte: string[] = []
    for (const g of areas.values()) {
      const n = Math.max(1, Math.ceil(g.area / HOJA_M2 / 0.8))
      const ph = precioHoja(g.material, g.grosor)
      if (ph) {
        hojas += n
        tableros += n * ph
      } else aparte.push(`${materialDe(g.material).nombre} ${Math.round(g.grosor)} mm`)
    }
    const herrajes = m.compras.reduce((t, c) => t + (c.precio ? c.precio * c.cantidad : 0), 0)
    return { total: tableros + herrajes, hojas, aparte }
  }, [m])
  const ambiente: AmbienteVista = useMemo(() => {
    const largo = Math.max(escena.largo.piso, escena.largo.pared, 1200)
    const W = escena.fondoPared
    return { muros: [{ lo: [-300, W, -20], hi: [largo + 300, W + 60, 2500] }], vidrios: [] }
  }, [escena])

  // ---- cambios con deshacer ----
  const cambiar = useCallback(
    (f: (xs: ItemEscena[]) => ItemEscena[], nuevaSel?: string | null) => {
      setPasado((h) => [...h.slice(-60), items])
      setFuturo([])
      setItems(f(items))
      if (nuevaSel !== undefined) setSelId(nuevaSel)
    },
    [items],
  )
  const deshacer = useCallback(() => {
    if (!pasado.length) return
    setFuturo((f) => [items, ...f])
    setItems(pasado[pasado.length - 1])
    setPasado((h) => h.slice(0, -1))
  }, [pasado, items])
  const rehacer = useCallback(() => {
    if (!futuro.length) return
    setPasado((h) => [...h, items])
    setItems(futuro[0])
    setFuturo((f) => f.slice(1))
  }, [futuro, items])

  const sel = items.find((it) => it.id === selId) || null
  const selModelo = sel ? modeloDe(sel.modelo) : null
  // lo que de verdad se arma (la receta del modelo con lo de inicio de su tipo y lo que cambió el cliente)
  const efectivo = sel && selModelo ? (() => {
    const op = opcionesModelo(selModelo, sel, ESCENA_INICIO.grosor)
    return { frente: sel.frente || op.frente, repisas: sel.repisas ?? op.repisas, cajones: sel.cajones ?? op.cajones }
  })() : null
  const editar = (cambio: Partial<ItemEscena>) => sel && cambiar((xs) => xs.map((it) => (it.id === sel.id ? { ...it, ...cambio } : it)))
  const agregar = (modelo: string) => {
    const it = itemNuevo(modelo)
    if (!it) return
    // un alto nuevo toma el ancho del bajo que le queda abajo (si hay)
    if (filaDe(it) === "pared") {
      const xIni = escena.largo.pared
      const debajo = items.find((b) => filaDe(b) === "piso" && escena.cajas[b.id] && Math.abs(escena.cajas[b.id].lo[0] - xIni) < 1)
      if (debajo && debajo.modelo !== HUECO && debajo.ancho <= 1200) it.ancho = debajo.ancho
    }
    cambiar((xs) => [...xs, it], it.id)
    setAjustar((n) => n + 1)
  }
  const copiar = () => {
    if (!sel) return
    const c = { ...sel, id: idNuevo() }
    cambiar((xs) => {
      const i = xs.findIndex((x) => x.id === sel.id)
      return [...xs.slice(0, i + 1), c, ...xs.slice(i + 1)]
    }, c.id)
  }
  const quitar = () => sel && cambiar((xs) => xs.filter((x) => x.id !== sel.id), null)
  // mover: cambia de lugar con el vecino de su misma fila
  const mover = useCallback(
    (lado: -1 | 1) => {
      if (!sel) return
      const fila = filaDe(sel)
      const i = items.findIndex((x) => x.id === sel.id)
      let j = i + lado
      while (j >= 0 && j < items.length && filaDe(items[j]) !== fila) j += lado
      if (j < 0 || j >= items.length) return
      cambiar((xs) => {
        const ys = [...xs]
        ;[ys[i], ys[j]] = [ys[j], ys[i]]
        return ys
      })
    },
    [sel, items, cambiar],
  )
  const puedeMover = (lado: -1 | 1) => {
    if (!sel) return false
    const fila = filaDe(sel)
    const i = items.findIndex((x) => x.id === sel.id)
    return items.some((x, k) => (lado < 0 ? k < i : k > i) && filaDe(x) === fila)
  }

  // ---- teclado: Supr quita, ←/→ mueve, Ctrl+D copia, Ctrl+Z/Y, Esc suelta ----
  useEffect(() => {
    if (paso !== 1) return
    const tecla = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return
      const ctrl = e.ctrlKey || e.metaKey
      if (!ctrl && t?.closest("button,a,[role=tab]")) return
      if (ctrl && e.key.toLowerCase() === "z") {
        e.preventDefault()
        if (e.shiftKey) rehacer()
        else deshacer()
      } else if (ctrl && e.key.toLowerCase() === "y") {
        e.preventDefault()
        rehacer()
      } else if (!sel) return
      else if (ctrl && e.key.toLowerCase() === "d") {
        e.preventDefault()
        copiar()
      } else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault()
        quitar()
      } else if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && !e.altKey && !ctrl) {
        e.preventDefault()
        mover(e.key === "ArrowLeft" ? -1 : 1)
      } else if (e.key === "Escape") setSelId(null)
    }
    window.addEventListener("keydown", tecla)
    return () => window.removeEventListener("keydown", tecla)
  })

  // ---- biblioteca ----
  const modelos = useMemo(() => {
    const q = buscar.trim().toLowerCase()
    const grupos = TABS.find((t) => t.id === tab)!.grupos as readonly string[]
    const lista = MODELOS_COCINA.filter((x) => (q ? x.nombre.toLowerCase().includes(q) : grupos.includes(x.grupo)))
    return (q ? ["Bajos", "Altos", "Columnas", "Casa"] : grupos).map((g) => [g, lista.filter((x) => x.grupo === g)] as const).filter(([, l]) => l.length)
  }, [tab, buscar])

  const claveDiseno = JSON.stringify([items, material, tirador, disenoFrente, cubierta, alturaAltos])
  const [clavePaso2, setClavePaso2] = useState("")
  const [inicialPaso2, setInicialPaso2] = useState<DisenoInicial | null>(null)
  useEffect(() => {
    if (paso !== 2 || clavePaso2 === claveDiseno) return
    setInicialPaso2({ nombre, tableros: escena.tableros, grosor: ESCENA_INICIO.grosor, union: "confirmat", material, tirador, disenoFrente, varios: true })
    setClavePaso2(claveDiseno)
  }, [paso, claveDiseno, clavePaso2, nombre, escena, material, tirador, disenoFrente])
  const nMuebles = items.filter((x) => x.modelo !== HUECO).length

  // ---- barra de arriba ----
  const barra = (
    <header className="flex h-12 shrink-0 items-center gap-3 border-b border-[#1F2937] bg-[#0B0F15] px-3">
      <LocalizedClientLink href="/disenar" className="flex items-center gap-2 text-[14px] font-black tracking-wide text-white">
        <span className="rounded-[6px] bg-[#FF6A1A] px-1.5 py-0.5 text-[12px] text-black">HETNA</span>
        <span className="hidden sm:inline">Muebles</span>
      </LocalizedClientLink>
      <nav className="flex items-center gap-1" aria-label="Pasos">
        {([[1, "1 · Diseñar", "Diseñar"], [2, "2 · Piezas y fabricar", "Piezas"]] as const).map(([n, t, corto]) => (
          <button key={n} type="button" onClick={() => setPaso(n)} disabled={n === 2 && !nMuebles} aria-current={paso === n ? "step" : undefined} className={`whitespace-nowrap rounded-[8px] px-2.5 py-1.5 text-[13px] font-semibold sm:px-3 ${paso === n ? "bg-[#FF6A1A] text-black" : "text-[#C9D2E0] hover:bg-[#1C2431]"} disabled:opacity-40`}>
            <span className="sm:hidden">{corto}</span>
            <span className="hidden sm:inline">{t}</span>
          </button>
        ))}
      </nav>
      <input value={nombre} onChange={(e) => setNombre(e.target.value.slice(0, 60))} className="hidden w-44 rounded-[8px] border border-transparent bg-transparent px-2 py-1 text-[13px] text-white hover:border-[#2A3546] focus:border-[#FF6A1A] focus:outline-none md:block" aria-label="Nombre del proyecto" />
      <div className="ml-auto flex items-center gap-3">
        {paso === 1 && (
          <div className="text-right leading-tight" title={LEYENDA_REFERENCIA}>
            <div className="hidden text-[10px] font-semibold uppercase tracking-wide text-[#8A97AB] sm:block">Tableros y herrajes, aprox.</div>
            <div className="text-[16px] font-black text-white" data-precio>{pesos(precio.total)}</div>
          </div>
        )}
        {paso === 1 && (
          <button type="button" onClick={() => setPaso(2)} disabled={!nMuebles} className="hidden rounded-[10px] bg-[#FF6A1A] px-3 py-2 text-[13px] font-bold text-black hover:bg-[#FF8A3D] disabled:opacity-40 sm:block">
            Piezas y descarga →
          </button>
        )}
      </div>
    </header>
  )

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden">
      {barra}
      {inicialPaso2 && (
        <div className={paso === 2 ? "min-h-0 flex-1 overflow-auto" : "hidden"}>
          <GeneradorTableros
            key={clavePaso2}
            enfoque="cocina"
            sinBiblioteca
            inicial={inicialPaso2!}
            cabecera={
              <div className="flex flex-wrap items-center gap-2 text-[13px] text-[#C9D2E0]">
                <button type="button" onClick={() => setPaso(1)} className="rounded-[8px] bg-[#1C2431] px-3 py-1.5 font-semibold hover:bg-[#243045]">← Volver a diseñar</button>
                <span>{nombre}: {nMuebles} muebles, {m.piezas.length} piezas. Aquí ves cada pieza, el acomodo en hojas y las descargas. Si cambias el diseño, lo que ajustes aquí se rehace.</span>
              </div>
            }
          />
        </div>
      )}
      {paso === 1 && (
      <>
      <div
        className="flex min-h-0 flex-1 flex-col overflow-auto lg:grid lg:[grid-template-columns:var(--cols)] lg:overflow-hidden"
        /* un panel escondido sale de la cuadrícula: su columna también se quita */
        style={{ "--cols": ["52px", paneles.verIzq && `${paneles.izq}px`, "minmax(0,1fr)", paneles.verDer && `${paneles.der}px`].filter(Boolean).join(" ") } as React.CSSProperties}
      >
        {/* herramientas */}
        <div className="order-2 flex shrink-0 gap-1 overflow-x-auto border-[#1F2937] bg-[#0B0F15] p-1.5 lg:order-none lg:flex-col lg:overflow-visible lg:border-r" role="toolbar" aria-label="Herramientas">
          <button type="button" className={BTN} onClick={deshacer} disabled={!pasado.length} title="Deshacer (Ctrl+Z)" aria-label="Deshacer">↶</button>
          <button type="button" className={BTN} onClick={rehacer} disabled={!futuro.length} title="Rehacer (Ctrl+Y)" aria-label="Rehacer">↷</button>
          <span className="mx-1 my-1 border-[#1F2937] lg:mx-0 lg:border-t" />
          <button type="button" className={BTN} onClick={() => mover(-1)} disabled={!puedeMover(-1)} title="Mover a la izquierda (←)" aria-label="Mover a la izquierda">◀</button>
          <button type="button" className={BTN} onClick={() => mover(1)} disabled={!puedeMover(1)} title="Mover a la derecha (→)" aria-label="Mover a la derecha">▶</button>
          <button type="button" className={BTN} onClick={copiar} disabled={!sel} title="Copiar (Ctrl+D)" aria-label="Copiar mueble">⧉</button>
          <button type="button" className={BTN} onClick={quitar} disabled={!sel} title="Quitar (Supr)" aria-label="Quitar mueble">🗑</button>
          <span className="mx-1 my-1 border-[#1F2937] lg:mx-0 lg:border-t" />
          <button type="button" className={`${BTN} ${rayosX ? "bg-[#1C2431] text-[#FF8A3D]" : ""}`} onClick={() => setRayosX((r) => !r)} title="Rayos X" aria-label="Rayos X" aria-pressed={rayosX}>◎</button>
          <button type="button" className={BTN} onClick={() => setAjustar((n) => n + 1)} title="Ver todo" aria-label="Ver todo">⤢</button>
        </div>

        {/* biblioteca */}
        <aside className={`relative order-3 flex shrink-0 flex-col border-[#1F2937] bg-[#0F141C] lg:order-none lg:min-h-0 lg:shrink lg:border-r ${paneles.verIzq ? "" : "lg:hidden"}`} aria-label="Biblioteca">
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Ancho de la biblioteca (arrastra o usa las flechas)"
            aria-valuenow={paneles.izq}
            aria-valuemin={200}
            aria-valuemax={560}
            tabIndex={0}
            onPointerDown={estirar("izq")}
            onKeyDown={estirarTecla("izq")}
            onDoubleClick={() => setPaneles((p) => ({ ...p, izq: 260 }))}
            className="absolute -right-1 top-0 z-[3] hidden h-full w-2 cursor-col-resize touch-none hover:bg-[#FF6A1A]/40 focus-visible:bg-[#FF6A1A]/60 focus-visible:outline-none lg:block"
            title="Arrastra para ensanchar (doble clic: ancho normal)"
          />
          <div className="flex gap-1 border-b border-[#1F2937] p-2">
            {TABS.map((t) => (
              <button key={t.id} type="button" onClick={() => { setTab(t.id); setBuscar("") }} className={`flex-1 rounded-[8px] px-2 py-1.5 text-[13px] font-semibold ${tab === t.id && !buscar ? "bg-[#1C2431] text-white" : "text-[#8A97AB] hover:text-white"}`}>
                {t.nombre}
              </button>
            ))}
          </div>
          <div className="p-2">
            <input type="search" value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar mueble…" className={CAMPO} aria-label="Buscar en la biblioteca" />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
            <p className="mb-2 text-[11px] leading-snug text-[#8A97AB]">Toca un mueble o arrástralo al 3D: se pone junto al anterior.</p>
            {modelos.map(([g, lista]) => (
              <section key={g} className="mb-3">
                <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[#8A97AB]">{NOMBRE_GRUPO[g]}</h3>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-1.5">
                  {lista.map((x) => (
                    <button
                      key={x.id}
                      type="button"
                      draggable
                      onDragStart={(e) => e.dataTransfer.setData("text/x-modelo", x.id)}
                      onClick={() => agregar(x.id)}
                      className="flex flex-col items-center gap-1 rounded-[10px] border border-[#1F2937] bg-[#121923] p-1.5 text-center text-[#FF8A3D] hover:border-[#FF6A1A]"
                      title={`${x.nombre}: ${x.medidas.ancho} × ${x.medidas.alto} × ${x.medidas.fondo} mm`}
                    >
                      <IconoModelo m={x} />
                      <span className="text-[11px] font-semibold leading-tight text-white">{x.nombre}</span>
                      <span className="text-[10px] text-[#8A97AB]">{x.medidas.ancho / 10} cm</span>
                    </button>
                  ))}
                </div>
              </section>
            ))}
            <section className="mb-3">
              <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[#8A97AB]">Espacios</h3>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-1.5">
                <button type="button" onClick={() => agregar(HUECO)} className="rounded-[10px] border border-dashed border-[#2A3546] p-2 text-[11px] font-semibold text-[#C9D2E0] hover:border-[#FF6A1A]" title="Hueco para el refri, la estufa o la lavadora">
                  Espacio libre (piso)
                </button>
              </div>
            </section>
            <section>
              <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[#8A97AB]">Plantillas</h3>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-1.5">
                <button type="button" onClick={() => { cambiar(() => escenaInicio(), null); setAjustar((n) => n + 1) }} className="rounded-[10px] border border-[#1F2937] bg-[#121923] p-2 text-[11px] font-semibold text-white hover:border-[#FF6A1A]">Cocina en línea</button>
                <button type="button" onClick={() => cambiar(() => [], null)} className="rounded-[10px] border border-[#1F2937] bg-[#121923] p-2 text-[11px] font-semibold text-white hover:border-[#FF6A1A]">Empezar vacío</button>
              </div>
            </section>
          </div>
        </aside>

        {/* 3D */}
        <div
          className={`relative order-1 h-[58vh] shrink-0 bg-[#0D1015] lg:order-none lg:h-auto ${arrastrando ? "outline outline-2 -outline-offset-2 outline-[#FF6A1A]" : ""}`}
          onDragOver={(e) => {
            if (!e.dataTransfer.types.includes("text/x-modelo")) return
            e.preventDefault()
            setArrastrando(true)
          }}
          onDragLeave={() => setArrastrando(false)}
          onDrop={(e) => {
            setArrastrando(false)
            const id = e.dataTransfer.getData("text/x-modelo")
            if (id) {
              e.preventDefault()
              agregar(id)
            }
          }}
        >
          <div className="absolute bottom-2 right-2 z-[2] hidden gap-1 rounded-[10px] bg-[#0B0F15]/90 p-1 lg:flex">
            <button type="button" onClick={() => setPaneles((p) => ({ ...p, verIzq: !p.verIzq }))} aria-pressed={!paneles.verIzq} className="rounded-[7px] px-2 py-1 text-[12px] font-semibold text-[#C9D2E0] hover:bg-[#1C2431]" title="Esconder o mostrar la biblioteca">
              {paneles.verIzq ? "◧ Ocultar biblioteca" : "◧ Biblioteca"}
            </button>
            <button type="button" onClick={() => setPaneles((p) => ({ ...p, verDer: !p.verDer }))} aria-pressed={!paneles.verDer} className="rounded-[7px] px-2 py-1 text-[12px] font-semibold text-[#C9D2E0] hover:bg-[#1C2431]" title="Esconder o mostrar las propiedades">
              {paneles.verDer ? "Ocultar propiedades ◨" : "Propiedades ◨"}
            </button>
          </div>
          <div className="absolute left-2 top-2 z-[2] flex gap-1 rounded-[10px] bg-[#0B0F15]/90 p-1" role="tablist" aria-label="Vista">
            {VISTAS.map(([v, t]) => (
              <button key={v} type="button" role="tab" aria-selected={vista.cual === v} onClick={() => setVista((x) => ({ cual: v, n: x.n + 1 }))} className={`rounded-[7px] px-2.5 py-1 text-[12px] font-semibold ${vista.cual === v ? "bg-[#1C2431] text-white" : "text-[#8A97AB] hover:text-white"}`}>
                {t}
              </button>
            ))}
          </div>
          {nMuebles ? (
            <Mueble3D
              piezas={piezas3D}
              accesorios={m.accesorios}
              seleccion={null}
              resaltar={resaltar}
              rayosX={rayosX}
              cotas={!sel}
              ajustar={ajustar}
              vista={vista}
              ambiente={ambiente}
              alSeleccionar={(i) => {
                const p = i === null ? null : m.piezas.find((x) => x.indice === i)
                setSelId(p ? itemDeNombre(escena, p.nombre) : null)
              }}
            />
          ) : (
            <div className="grid h-full place-items-center p-6 text-center text-[14px] text-[#8A97AB]">Agrega un mueble de la biblioteca para empezar.</div>
          )}
          {sel && selModelo && (
            <div className="absolute left-1/2 top-12 z-[2] flex -translate-x-1/2 lg:top-2 items-center gap-1 rounded-[12px] border border-[#2A3546] bg-[#0B0F15]/95 p-1 shadow-lg" role="toolbar" aria-label="Mueble elegido">
              <span className="px-2 text-[12px] font-semibold text-white">{selModelo.nombre}</span>
              <button type="button" onClick={() => mover(-1)} disabled={!puedeMover(-1)} className="rounded-[8px] px-2 py-1.5 text-[12px] text-[#C9D2E0] hover:bg-[#1C2431] disabled:opacity-35">◀ Mover</button>
              <button type="button" onClick={() => mover(1)} disabled={!puedeMover(1)} className="rounded-[8px] px-2 py-1.5 text-[12px] text-[#C9D2E0] hover:bg-[#1C2431] disabled:opacity-35">Mover ▶</button>
              <button type="button" onClick={copiar} className="rounded-[8px] px-2 py-1.5 text-[12px] text-[#C9D2E0] hover:bg-[#1C2431]">Copiar</button>
              <button type="button" onClick={quitar} className="rounded-[8px] px-2 py-1.5 text-[12px] text-[#FF8A80] hover:bg-[#1C2431]">Quitar</button>
            </div>
          )}
        </div>

        {/* propiedades */}
        <aside className={`relative order-4 shrink-0 border-[#1F2937] bg-[#0F141C] lg:order-none lg:min-h-0 lg:border-l ${paneles.verDer ? "" : "lg:hidden"}`} aria-label="Propiedades">
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Ancho de propiedades (arrastra o usa las flechas)"
            aria-valuenow={paneles.der}
            aria-valuemin={200}
            aria-valuemax={560}
            tabIndex={0}
            onPointerDown={estirar("der")}
            onKeyDown={estirarTecla("der")}
            onDoubleClick={() => setPaneles((p) => ({ ...p, der: 290 }))}
            className="absolute -left-1 top-0 z-[3] hidden h-full w-2 cursor-col-resize touch-none hover:bg-[#FF6A1A]/40 focus-visible:bg-[#FF6A1A]/60 focus-visible:outline-none lg:block"
            title="Arrastra para ensanchar (doble clic: ancho normal)"
          />
          <div className="p-3 lg:h-full lg:overflow-y-auto">
          {sel && selModelo ? (
            <section className="mb-5 space-y-3">
              <div>
                <h2 className="text-[15px] font-bold text-white">{selModelo.nombre}</h2>
                <p className="text-[11px] text-[#8A97AB]">{filaDe(sel) === "pared" ? "Va colgado en la pared" : "Va en el piso"}</p>
              </div>
              <div className="grid grid-cols-1 gap-2">
                <Medida etiqueta="Ancho" valor={sel.ancho} min={150} max={1200} cambiar={(n) => editar({ ancho: n })} />
                <Medida etiqueta="Alto" valor={sel.alto} min={200} max={2600} cambiar={(n) => editar({ alto: n })} />
                <Medida etiqueta="Fondo" valor={sel.fondo} min={150} max={900} cambiar={(n) => editar({ fondo: n })} />
              </div>
              {sel.modelo !== HUECO && (
                <>
                  <div>
                    <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#8A97AB]">Frente</span>
                    <div className="flex flex-wrap gap-1.5">
                      {(selModelo.receta.frente === "esquinero" ? [{ id: "esquinero" as Frente, nombre: "Esquinero" }, ...FRENTES] : FRENTES).map((f) => {
                        const actual = efectivo!.frente
                        return (
                          <Chip key={f.id} activo={actual === f.id} onClick={() => editar({ frente: f.id })}>
                            {f.nombre}
                          </Chip>
                        )
                      })}
                    </div>
                  </div>
                  {(() => {
                    return efectivo!.frente === "cajones" ? (
                      <Contador etiqueta="Cajones" valor={efectivo!.cajones} min={1} max={8} cambiar={(n) => editar({ cajones: n })} />
                    ) : (
                      <Contador etiqueta="Repisas" valor={efectivo!.repisas} min={0} max={8} cambiar={(n) => editar({ repisas: n })} />
                    )
                  })()}
                </>
              )}
            </section>
          ) : (
            <p className="mb-5 rounded-[10px] border border-dashed border-[#2A3546] p-3 text-[12px] leading-snug text-[#8A97AB]">
              Toca un mueble en el 3D para cambiar sus medidas, su frente y sus repisas.
            </p>
          )}

          <section className="space-y-3 border-t border-[#1F2937] pt-4">
            <h2 className="text-[13px] font-bold uppercase tracking-wide text-[#C9D2E0]">Toda la cocina</h2>
            <div>
              <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#8A97AB]">Color</span>
              <div className="flex flex-wrap gap-1.5">
                {MATERIALES.filter((x) => x.canto).map((x) => (
                  <button key={x.id} type="button" onClick={() => setMaterial(x.id)} aria-pressed={material === x.id} title={x.nombre} aria-label={x.nombre} className={`h-8 w-8 rounded-full border-2 ${material === x.id ? "border-[#FF6A1A]" : "border-[#2A3546]"}`} style={{ background: x.color }} />
                ))}
              </div>
              <p className="mt-1 text-[11px] text-[#8A97AB]">{materialDe(material).nombre}</p>
            </div>
            <div>
              <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#8A97AB]">Para abrir</span>
              <div className="flex flex-wrap gap-1.5">
                {TIRADORES.map((x) => (
                  <Chip key={x.id} activo={tirador === x.id} onClick={() => setTirador(x.id)} title={x.nota}>
                    {x.nombre}
                  </Chip>
                ))}
              </div>
            </div>
            <div>
              <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#8A97AB]">Diseño de puertas</span>
              <div className="flex flex-wrap gap-1.5">
                {DISENOS_FRENTE.map((x) => (
                  <Chip key={x.id} activo={disenoFrente === x.id} onClick={() => setDisenoFrente(x.id)} title={x.nota}>
                    {x.nombre}
                  </Chip>
                ))}
              </div>
            </div>
            <label className="flex items-center gap-2 text-[13px] text-[#C9D2E0]">
              <input type="checkbox" checked={cubierta} onChange={(e) => setCubierta(e.target.checked)} className="h-4 w-4 accent-[#FF6A1A]" />
              Cubierta de madera sobre los bajos
            </label>
            <Medida etiqueta="Altura de los altos (desde el piso)" valor={alturaAltos} min={900} max={2200} cambiar={setAlturaAltos} />
          </section>
          {(escena.avisos.length > 0 || m.errores.length > 0) && (
            <section className="mt-4 space-y-1.5 border-t border-[#1F2937] pt-3" aria-label="Avisos">
              {[...m.errores, ...escena.avisos].map((a, i) => (
                <p key={i} className="rounded-[8px] bg-[#2A1A0E] px-2 py-1.5 text-[12px] leading-snug text-[#FFCF9E]">{a}</p>
              ))}
            </section>
          )}
          </div>
        </aside>
      </div>

      {/* barra de estado */}
      <footer className="flex h-8 shrink-0 items-center gap-4 overflow-x-auto whitespace-nowrap border-t border-[#1F2937] bg-[#0B0F15] px-3 text-[12px] text-[#8A97AB]">
        <span><b className="text-white">{nMuebles}</b> muebles</span>
        <span><b className="text-white">{m.piezas.length}</b> piezas</span>
        <span><b className="text-white">{precio.hojas}</b> hojas aprox.</span>
        <span>Piso <b className="text-white">{(escena.largo.piso / 1000).toFixed(2)} m</b></span>
        <span>Pared <b className="text-white">{(escena.largo.pared / 1000).toFixed(2)} m</b></span>
        {precio.aparte.length > 0 && <span>Aparte: {precio.aparte.join(", ")}</span>}
        <span className="ml-auto">{LEYENDA_REFERENCIA}</span>
      </footer>
      </>
      )}
    </div>
  )
}

