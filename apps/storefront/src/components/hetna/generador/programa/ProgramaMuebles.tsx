"use client"

// Estudio de Muebles: una pantalla como un programa de cocinas.
// Arriba la barra con los pasos y el precio; a la izquierda las herramientas y
// la biblioteca; al centro el 3D del cuarto (o su planta o el frente de una pared,
// con medidas); a la derecha las propiedades del mueble elegido, de toda la cocina
// y del cuarto (forma, medidas, ventanas y puertas); abajo la barra de estado.
//
// Se diseña con muebles enteros (no con tablas): cada mueble se agrega al final
// de su fila (piso o pared) en la pared que se elija y se acomoda solo junto al
// anterior; en los planos se arrastra y se pega solo (imán). El paso 2 abre el
// editor de siempre (GeneradorTableros) con todos los tableros de la escena:
// piezas, acomodo en hojas, descargas y cotizar.
import dynamic from "next/dynamic"
import { useCallback, useEffect, useMemo, useState } from "react"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { MODELOS_COCINA, opcionesModelo, type ModeloCocina } from "@/lib/generador/bibliotecaCocina"
import { DISENOS_FRENTE, MATERIALES, TIRADORES, materialDe, muebleCompleto, type DisenoFrente, type Tirador } from "@/lib/generador/componentes"
import {
  armarEscena,
  CUARTO_INICIO,
  escenaInicio,
  filaDe,
  HUECO,
  idNuevo,
  itemDeNombre,
  itemNuevo,
  modeloDe,
  NOMBRE_PARED,
  paredDe,
  plantilla,
  ESCENA_INICIO,
  type Abertura,
  type Cuarto,
  type ItemEscena,
  type Pared,
} from "@/lib/generador/escenaMuebles"
import type { Frente } from "@/lib/generador/gabinete"
import { TABLEROS_INICIO } from "@/lib/generador/tableros"
import { HOJA_MELAMINA_16, HOJA_TRIPLAY_15, LEYENDA_REFERENCIA } from "@/lib/cotizador/referencias-dueno"
import type { AmbienteVista } from "../Mueble3D"
import type { DisenoInicial } from "../GeneradorTableros"

const Mueble3D = dynamic(() => import("../Mueble3D"), { ssr: false, loading: () => <div className="grid h-full place-items-center text-[13px] text-[#8A97AB]">Cargando el 3D…</div> })
const PlanoEscena = dynamic(() => import("./PlanoEscena"), { ssr: false })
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
type Vista = "3d" | "planta" | "frente"
const VISTAS: [Vista, string][] = [["3d", "3D"], ["planta", "Planta"], ["frente", "Frente"]]
const CORTO_PARED: Record<Pared, string> = { A: "Fondo", izq: "Izquierda", der: "Derecha", isla: "Isla" }
const SUBTITULO = "mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#8A97AB]"

// todo lo que se diseña (lo que se deshace, se guarda en el navegador y abre el paso 2)
type Doc = { items: ItemEscena[]; material: string; tirador: Tirador; disenoFrente: DisenoFrente; cubierta: boolean; alturaAltos: number; cuarto: Cuarto }
const DOC_INICIO = (): Doc => ({ items: escenaInicio(), material: "melamina-blanca", tirador: "jaladera", disenoFrente: "liso", cubierta: true, alturaAltos: ESCENA_INICIO.alturaAltos, cuarto: CUARTO_INICIO })
const GUARDADO = "hetna-programa-doc"
const num = (v: unknown, min: number, max: number, def: number) => (typeof v === "number" && isFinite(v) ? Math.max(min, Math.min(max, Math.round(v))) : def)
// lo guardado en el navegador se revisa antes de usarlo (puede venir de otra versión o dañado)
function leerDoc(g: unknown): Doc | null {
  if (!g || typeof g !== "object") return null
  const d = g as Partial<Doc>
  if (!Array.isArray(d.items)) return null
  const paredes: Pared[] = ["A", "izq", "der", "isla"]
  const items = d.items
    .filter((it): it is ItemEscena => !!it && typeof it === "object" && typeof it.id === "string" && !!modeloDe(it.modelo))
    .filter((it, i, xs) => xs.findIndex((x) => x.id === it.id) === i)
    .slice(0, 80)
    .map((it) => {
      const md = modeloDe(it.modelo)!.medidas
      return {
        id: it.id,
        modelo: it.modelo,
        frente: FRENTES.some((f) => f.id === it.frente) || it.frente === "esquinero" ? it.frente : undefined,
        repisas: typeof it.repisas === "number" ? num(it.repisas, 0, 8, 0) : undefined,
        cajones: typeof it.cajones === "number" ? num(it.cajones, 1, 8, 3) : undefined,
        ancho: num(it.ancho, 150, 1200, md.ancho),
        alto: num(it.alto, 200, 2600, md.alto),
        fondo: num(it.fondo, 150, 900, md.fondo),
        pared: it.pared && paredes.includes(it.pared) ? it.pared : undefined,
        separacion: it.separacion ? num(it.separacion, 0, 3000, 0) : undefined,
      }
    })
  const c = (d.cuarto || {}) as Partial<Cuarto>
  const cuarto: Cuarto = {
    forma: c.forma === "L" || c.forma === "U" ? c.forma : "recta",
    ladoL: c.ladoL === "der" ? "der" : "izq",
    isla: !!c.isla,
    ancho: num(c.ancho, 1200, 12000, CUARTO_INICIO.ancho),
    izq: num(c.izq, 600, 12000, CUARTO_INICIO.izq),
    der: num(c.der, 600, 12000, CUARTO_INICIO.der),
    alto: num(c.alto, 2100, 4000, CUARTO_INICIO.alto),
    pasilloIsla: num(c.pasilloIsla, 700, 3000, CUARTO_INICIO.pasilloIsla),
    aberturas: (Array.isArray(c.aberturas) ? c.aberturas : [])
      .filter((a): a is Abertura => !!a && typeof a === "object" && ["A", "izq", "der"].includes(a.pared) && (a.tipo === "ventana" || a.tipo === "puerta"))
      .slice(0, 12)
      .map((a) => ({ id: idNuevo(), pared: a.pared, tipo: a.tipo, desde: num(a.desde, 0, 12000, 0), ancho: num(a.ancho, 200, 6000, 900), alto: num(a.alto, 200, 3000, 1000), sobrePiso: num(a.sobrePiso, 0, 3000, 1000) })),
  }
  return {
    items,
    material: typeof d.material === "string" && MATERIALES.some((x) => x.id === d.material) ? d.material : "melamina-blanca",
    tirador: TIRADORES.some((x) => x.id === d.tirador) ? (d.tirador as Tirador) : "jaladera",
    disenoFrente: DISENOS_FRENTE.some((x) => x.id === d.disenoFrente) ? (d.disenoFrente as DisenoFrente) : "liso",
    cubierta: d.cubierta !== false,
    alturaAltos: num(d.alturaAltos, 900, 2200, ESCENA_INICIO.alturaAltos),
    cuarto,
  }
}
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

// número escrito por el cliente (el 0 vale; vacío o basura deja el anterior)
const leerNum = (txt: string, antes: number) => {
  const n = txt.trim() === "" ? NaN : Number(txt)
  return Number.isFinite(n) ? n : antes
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
          onBlur={() => aplicar(leerNum(txt, valor))}
          onKeyDown={(e) => e.key === "Enter" && aplicar(leerNum(txt, valor))}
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


// número chico (ventanas y puertas): se escribe libre y se aplica al salir o con Enter
function Num({ etiqueta, valor, min, max, cambiar }: { etiqueta: string; valor: number; min: number; max: number; cambiar: (n: number) => void }) {
  const [txt, setTxt] = useState(String(valor))
  useEffect(() => setTxt(String(valor)), [valor])
  const aplicar = () => {
    const v = Math.round(Math.max(min, Math.min(max, leerNum(txt, valor))))
    setTxt(String(v))
    if (v !== valor) cambiar(v)
  }
  return (
    <label className="block">
      <span className="block text-[10px] font-semibold uppercase tracking-wide text-[#8A97AB]">{etiqueta}</span>
      <input value={txt} inputMode="numeric" onChange={(e) => setTxt(e.target.value)} onBlur={aplicar} onKeyDown={(e) => e.key === "Enter" && aplicar()} className={`${CAMPO} px-1.5 py-1`} aria-label={`${etiqueta} en milímetros`} />
    </label>
  )
}

export function ProgramaMuebles() {
  const [doc, setDoc] = useState<Doc>(DOC_INICIO)
  const [pasado, setPasado] = useState<Doc[]>([])
  const [futuro, setFuturo] = useState<Doc[]>([])
  const { items, material, tirador, disenoFrente, cubierta, alturaAltos, cuarto } = doc
  const [selId, setSelId] = useState<string | null>(null)
  const [nombre, setNombre] = useState("Mi cocina")
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("cocina")
  const [buscar, setBuscar] = useState("")
  const [vista, setVista] = useState<Vista>("3d")
  const [ajustar, setAjustar] = useState(0)
  const [rayosX, setRayosX] = useState(false)
  const [paso, setPaso] = useState<1 | 2>(1)
  const [arrastrando, setArrastrando] = useState(false)
  const [paredActiva, setParedActiva] = useState<Pared>("A") // a dónde van los muebles nuevos
  const [paredFrente, setParedFrente] = useState<Pared>("A") // qué pared se ve en la vista de frente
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
  // el diseño se guarda solo en el navegador y se recupera al volver
  const [cargado, setCargado] = useState(false)
  useEffect(() => {
    try {
      const g = leerDoc(JSON.parse(localStorage.getItem(GUARDADO) || "null"))
      if (g) {
        setDoc(g)
        const n = localStorage.getItem(`${GUARDADO}-nombre`)
        if (n) setNombre(n.slice(0, 60))
      }
    } catch {
      // dañado: se queda la cocina de inicio
    }
    setCargado(true)
  }, [])
  useEffect(() => {
    if (!cargado) return
    const t = setTimeout(() => {
      try {
        localStorage.setItem(GUARDADO, JSON.stringify(doc))
        localStorage.setItem(`${GUARDADO}-nombre`, nombre)
      } catch {
        // sin espacio
      }
    }, 400)
    return () => clearTimeout(t)
  }, [doc, nombre, cargado])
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
  const escena = useMemo(() => armarEscena(items, { ...ESCENA_INICIO, cubierta, alturaAltos, cuarto }), [items, cubierta, alturaAltos, cuarto])
  const paredes = escena.paredes
  const paredAgregar: Pared = paredes.includes(paredActiva) ? paredActiva : "A"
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
  const ambiente: AmbienteVista = useMemo(() => ({ muros: escena.muros, vidrios: escena.vidrios }), [escena])

  // ---- cambios con deshacer (todo el diseño: muebles, colores y cuarto) ----
  const cambiarDoc = useCallback(
    (f: (d: Doc) => Partial<Doc>, nuevaSel?: string | null) => {
      setPasado((h) => [...h.slice(-60), doc])
      setFuturo([])
      setDoc({ ...doc, ...f(doc) })
      if (nuevaSel !== undefined) setSelId(nuevaSel)
    },
    [doc],
  )
  const cambiar = useCallback((f: (xs: ItemEscena[]) => ItemEscena[], nuevaSel?: string | null) => cambiarDoc((d) => ({ items: f(d.items) }), nuevaSel), [cambiarDoc])
  const cambiarCuarto = (c: Partial<Cuarto>) => cambiarDoc((d) => ({ cuarto: { ...d.cuarto, ...c } }))
  const deshacer = useCallback(() => {
    if (!pasado.length) return
    setFuturo((f) => [doc, ...f])
    setDoc(pasado[pasado.length - 1])
    setPasado((h) => h.slice(0, -1))
  }, [pasado, doc])
  const rehacer = useCallback(() => {
    if (!futuro.length) return
    setPasado((h) => [...h, doc])
    setDoc(futuro[0])
    setFuturo((f) => f.slice(1))
  }, [futuro, doc])

  const sel = items.find((it) => it.id === selId) || null
  const selModelo = sel ? modeloDe(sel.modelo) : null
  const elegir = (id: string | null) => {
    setSelId(id)
    const it = id ? items.find((x) => x.id === id) : null
    if (it && paredes.includes(paredDe(it))) {
      setParedActiva(paredDe(it))
      setParedFrente(paredDe(it))
    }
  }
  // lo que de verdad se arma (la receta del modelo con lo de inicio de su tipo y lo que cambió el cliente)
  const efectivo = sel && selModelo ? (() => {
    const op = opcionesModelo(selModelo, sel, ESCENA_INICIO.grosor)
    return { frente: sel.frente || op.frente, repisas: sel.repisas ?? op.repisas, cajones: sel.cajones ?? op.cajones }
  })() : null
  const editar = (cambio: Partial<ItemEscena>) => sel && cambiar((xs) => xs.map((it) => (it.id === sel.id ? { ...it, ...cambio } : it)))
  const agregar = (modelo: string) => {
    const it = itemNuevo(modelo, paredAgregar)
    if (!it) return
    if (paredAgregar === "isla" && filaDe(it) === "pared") return
    // un alto nuevo toma el ancho del bajo que le queda abajo (si hay)
    if (filaDe(it) === "pared" && paredAgregar !== "izq") {
      const fin = Math.max(0, ...items.filter((b) => paredDe(b) === paredAgregar && filaDe(b) === "pared").map((b) => escena.lugar[b.id]?.s1 ?? 0))
      const debajo = items.find((b) => paredDe(b) === paredAgregar && filaDe(b) === "piso" && escena.lugar[b.id] && Math.abs(escena.lugar[b.id].s0 - fin) < 1)
      if (debajo && debajo.modelo !== HUECO && debajo.ancho <= 1200) it.ancho = debajo.ancho
    }
    cambiar((xs) => [...xs, it], it.id)
    setAjustar((n) => n + 1)
  }
  const copiar = () => {
    if (!sel) return
    const c = { ...sel, id: idNuevo(), separacion: undefined }
    cambiar((xs) => {
      const i = xs.findIndex((x) => x.id === sel.id)
      return [...xs.slice(0, i + 1), c, ...xs.slice(i + 1)]
    }, c.id)
  }
  const quitar = () => sel && cambiar((xs) => xs.filter((x) => x.id !== sel.id), null)
  // vecino de la misma fila y la misma pared (en el orden en que se ve de frente)
  const vecino = (lado: -1 | 1) => {
    if (!sel) return -1
    const i = items.findIndex((x) => x.id === sel.id)
    let j = i + lado
    while (j >= 0 && j < items.length && (filaDe(items[j]) !== filaDe(sel) || paredDe(items[j]) !== paredDe(sel))) j += lado
    return j >= 0 && j < items.length ? j : -1
  }
  // mover: cambia de lugar con el vecino
  const mover = (lado: -1 | 1) => {
    const j = vecino(lado)
    if (!sel || j < 0) return
    const i = items.findIndex((x) => x.id === sel.id)
    cambiar((xs) => {
      const ys = [...xs]
      ;[ys[i], ys[j]] = [ys[j], ys[i]]
      return ys
    })
  }
  const puedeMover = (lado: -1 | 1) => vecino(lado) >= 0

  // ---- teclado: Supr quita, ←/→ mueve, Ctrl+D copia, Ctrl+Z/Y, Esc suelta ----
  useEffect(() => {
    if (paso !== 1) return
    const tecla = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return
      const ctrl = e.ctrlKey || e.metaKey
      if (!ctrl && t?.closest("button,a,[role=tab],[role=separator]")) return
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
  const usarPlantilla = (k: "recta" | "L" | "U" | "isla") => {
    const p = plantilla(k)
    cambiarDoc((d) => ({ items: p.items, cuarto: { ...d.cuarto, ...p.cuarto } }), null)
    setParedActiva("A")
    setAjustar((n) => n + 1)
  }

  // ---- ventanas y puertas ----
  const largoDe = (p: Exclude<Pared, "isla">) => (p === "A" ? cuarto.ancho : cuarto[p])
  const agregarAbertura = (tipo: Abertura["tipo"]) => {
    const preferida = (paredFrente !== "isla" && paredes.includes(paredFrente) ? paredFrente : "A") as Exclude<Pared, "isla">
    const ancho = tipo === "ventana" ? 1000 : 900
    // la ventana va al centro (sobre la tarja, lo común); la puerta, donde ya no hay muebles
    // (en la pared que se está viendo o en otra del cuarto) y si no cabe en ninguna, al centro
    const libre = (p: Exclude<Pared, "isla">) => {
      const usado = (p === "A" ? 0 : escena.inicioLado) + escena.largo[p]
      return usado + 100 + ancho <= largoDe(p) ? Math.round(usado + 100) : null
    }
    let pared = preferida
    let desde = Math.max(0, Math.round((largoDe(pared) - ancho) / 2))
    if (tipo === "puerta") {
      const otras = (["A", "izq", "der"] as const).filter((p) => p !== preferida && paredes.includes(p))
      const con = [preferida, ...otras].find((p) => libre(p) !== null)
      if (con) {
        pared = con
        desde = libre(con)!
      }
    }
    const a: Abertura = { id: idNuevo(), pared, tipo, ancho, alto: tipo === "ventana" ? 1000 : 2100, sobrePiso: tipo === "ventana" ? 1100 : 0, desde }
    cambiarCuarto({ aberturas: [...cuarto.aberturas, a] })
  }
  const editarAbertura = (id: string, c: Partial<Abertura>) => cambiarCuarto({ aberturas: cuarto.aberturas.map((a) => (a.id === id ? { ...a, ...c } : a)) })

  // el paso 2 se rehace sólo si cambian los tableros o sus acabados (no por mover una ventana)
  const claveDiseno = useMemo(() => JSON.stringify([escena.tableros, material, tirador, disenoFrente]), [escena, material, tirador, disenoFrente])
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

  const chipsPared = (activa: Pared, poner: (p: Pared) => void, etiqueta: string, sinIsla = false) =>
    paredes.length > 1 && (
      <div className="flex flex-wrap items-center gap-1" role="group" aria-label={etiqueta}>
        {paredes.map((p) => (
          <Chip key={p} activo={activa === p} disabled={sinIsla && p === "isla"} onClick={() => poner(p)} title={NOMBRE_PARED[p]}>
            {CORTO_PARED[p]}
          </Chip>
        ))}
      </div>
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
                <span>
                  {nombre}: {nMuebles} muebles, {m.piezas.length} piezas. Aquí ves cada pieza, el acomodo en hojas y las descargas{paredes.length > 1 ? " (las paredes se ven una tras otra, como se fabrican)" : ""}. Si cambias el diseño, lo que ajustes aquí se rehace.
                </span>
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
          <button type="button" className={BTN} onClick={() => agregarAbertura("ventana")} title="Agregar ventana" aria-label="Agregar ventana">⊞</button>
          <button type="button" className={BTN} onClick={() => agregarAbertura("puerta")} title="Agregar puerta" aria-label="Agregar puerta">⍓</button>
          <span className="mx-1 my-1 border-[#1F2937] lg:mx-0 lg:border-t" />
          <button type="button" className={`${BTN} ${rayosX ? "bg-[#1C2431] text-[#FF8A3D]" : ""}`} onClick={() => setRayosX((r) => !r)} title="Rayos X" aria-label="Rayos X" aria-pressed={rayosX}>◎</button>
          <button type="button" className={BTN} onClick={() => { setVista("3d"); setAjustar((n) => n + 1) }} title="Ver todo" aria-label="Ver todo">⤢</button>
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
          <div className="space-y-2 p-2">
            <input type="search" value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar mueble…" className={CAMPO} aria-label="Buscar en la biblioteca" />
            {paredes.length > 1 && (
              <div>
                <span className={SUBTITULO}>Agregar a la pared</span>
                {chipsPared(paredAgregar, setParedActiva, "Pared donde se agregan los muebles")}
              </div>
            )}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
            <p className="mb-2 text-[11px] leading-snug text-[#8A97AB]">Toca un mueble o arrástralo al 3D: se pone junto al anterior.</p>
            {modelos.map(([g, lista]) => (
              <section key={g} className="mb-3">
                <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[#8A97AB]">{NOMBRE_GRUPO[g]}</h3>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-1.5">
                  {lista.map((x) => {
                    const noVa = paredAgregar === "isla" && x.base === "alto"
                    return (
                      <button
                        key={x.id}
                        type="button"
                        draggable={!noVa}
                        disabled={noVa}
                        onDragStart={(e) => e.dataTransfer.setData("text/x-modelo", x.id)}
                        onClick={() => agregar(x.id)}
                        className="flex flex-col items-center gap-1 rounded-[10px] border border-[#1F2937] bg-[#121923] p-1.5 text-center text-[#FF8A3D] hover:border-[#FF6A1A] disabled:opacity-35 disabled:hover:border-[#1F2937]"
                        title={noVa ? "La isla no lleva muebles de pared" : `${x.nombre}: ${x.medidas.ancho} × ${x.medidas.alto} × ${x.medidas.fondo} mm`}
                      >
                        <IconoModelo m={x} />
                        <span className="text-[11px] font-semibold leading-tight text-white">{x.nombre}</span>
                        <span className="text-[10px] text-[#8A97AB]">{x.medidas.ancho / 10} cm</span>
                      </button>
                    )
                  })}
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
                {([["recta", "Cocina en línea"], ["L", "Cocina en L"], ["U", "Cocina en U"], ["isla", "Cocina con isla"]] as const).map(([k, t]) => (
                  <button key={k} type="button" onClick={() => usarPlantilla(k)} className="rounded-[10px] border border-[#1F2937] bg-[#121923] p-2 text-[11px] font-semibold text-white hover:border-[#FF6A1A]">{t}</button>
                ))}
                <button type="button" onClick={() => cambiarDoc(() => ({ items: [] }), null)} className="rounded-[10px] border border-[#1F2937] bg-[#121923] p-2 text-[11px] font-semibold text-white hover:border-[#FF6A1A]">Empezar vacío</button>
              </div>
            </section>
          </div>
        </aside>

        {/* 3D y planos */}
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
          <div className="absolute left-2 top-2 z-[2] flex flex-col items-start gap-1">
            <div className="flex gap-1 rounded-[10px] bg-[#0B0F15]/90 p-1" role="tablist" aria-label="Vista">
              {VISTAS.map(([v, t]) => (
                <button key={v} type="button" role="tab" aria-selected={vista === v} onClick={() => setVista(v)} className={`rounded-[7px] px-2.5 py-1 text-[12px] font-semibold ${vista === v ? "bg-[#1C2431] text-white" : "text-[#8A97AB] hover:text-white"}`}>
                  {t}
                </button>
              ))}
            </div>
            {vista === "frente" && paredes.length > 1 && <div className="rounded-[10px] bg-[#0B0F15]/90 p-1">{chipsPared(paredes.includes(paredFrente) ? paredFrente : "A", setParedFrente, "Pared que se ve de frente")}</div>}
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
              colocacion={escena.colocacion}
              ambiente={ambiente}
              alSeleccionar={(i) => {
                const p = i === null ? null : m.piezas.find((x) => x.indice === i)
                elegir(p ? itemDeNombre(escena, p.nombre) : null)
              }}
            />
          ) : (
            <div className="grid h-full place-items-center p-6 text-center text-[14px] text-[#8A97AB]">Agrega un mueble de la biblioteca para empezar.</div>
          )}
          {vista !== "3d" && (
            <div className="absolute inset-0 z-[1]" style={{ background: "#F7F5F0" }}>
              <PlanoEscena
                modo={vista}
                escena={escena}
                items={items}
                cuarto={cuarto}
                selId={selId}
                paredFrente={paredFrente}
                alElegir={elegir}
                alSeparar={(cambios) => cambiar((xs) => xs.map((x) => (x.id in cambios ? { ...x, separacion: cambios[x.id] || undefined } : x)))}
              />
            </div>
          )}
          {sel && selModelo && (
            <div className="absolute left-1/2 top-12 z-[2] flex -translate-x-1/2 items-center gap-1 overflow-x-auto rounded-[12px] border border-[#2A3546] bg-[#0B0F15]/95 p-1 shadow-lg lg:top-2 [&>*]:shrink-0" role="toolbar" aria-label="Mueble elegido">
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
              {paredes.length > 1 && (
                <div>
                  <span className={SUBTITULO}>Pared</span>
                  {chipsPared(paredDe(sel), (p) => { editar({ pared: p === "A" ? undefined : p, separacion: undefined }); setParedActiva(p); setParedFrente(p) }, "Pared del mueble", filaDe(sel) === "pared")}
                </div>
              )}
              <div className="grid grid-cols-1 gap-2">
                <Medida etiqueta="Ancho" valor={sel.ancho} min={150} max={1200} cambiar={(n) => editar({ ancho: n })} />
                <Medida etiqueta="Alto" valor={sel.alto} min={200} max={2600} cambiar={(n) => editar({ alto: n })} />
                <Medida etiqueta="Fondo" valor={sel.fondo} min={150} max={900} cambiar={(n) => editar({ fondo: n })} />
                <Medida etiqueta={paredDe(sel) === "izq" ? "Espacio a su derecha" : "Espacio a su izquierda"} valor={sel.separacion || 0} min={0} max={3000} cambiar={(n) => editar({ separacion: n || undefined })} />
                <p className="text-[11px] leading-snug text-[#8A97AB]">En la Planta o el Frente arrastra el mueble a lo largo de su pared: se pega solo a sus vecinos y a la esquina.</p>
              </div>
              {sel.modelo !== HUECO && (
                <>
                  <div>
                    <span className={SUBTITULO}>Frente</span>
                    <div className="flex flex-wrap gap-1.5">
                      {(selModelo.receta.frente === "esquinero" ? [{ id: "esquinero" as Frente, nombre: "Esquinero" }, ...FRENTES] : FRENTES).map((f) => (
                        <Chip key={f.id} activo={efectivo!.frente === f.id} onClick={() => editar({ frente: f.id })}>
                          {f.nombre}
                        </Chip>
                      ))}
                    </div>
                  </div>
                  {efectivo!.frente === "cajones" ? (
                    <Contador etiqueta="Cajones" valor={efectivo!.cajones} min={1} max={8} cambiar={(n) => editar({ cajones: n })} />
                  ) : (
                    <Contador etiqueta="Repisas" valor={efectivo!.repisas} min={0} max={8} cambiar={(n) => editar({ repisas: n })} />
                  )}
                </>
              )}
            </section>
          ) : (
            <p className="mb-5 rounded-[10px] border border-dashed border-[#2A3546] p-3 text-[12px] leading-snug text-[#8A97AB]">
              Toca un mueble en el 3D o en los planos para cambiar sus medidas, su frente, sus repisas y su pared.
            </p>
          )}

          <section className="space-y-3 border-t border-[#1F2937] pt-4" aria-label="El cuarto">
            <h2 className="text-[13px] font-bold uppercase tracking-wide text-[#C9D2E0]">El cuarto</h2>
            <div>
              <span className={SUBTITULO}>Forma de la cocina</span>
              <div className="flex flex-wrap gap-1.5">
                {([["recta", "En línea"], ["L", "En L"], ["U", "En U"]] as const).map(([f, t]) => (
                  <Chip key={f} activo={cuarto.forma === f} onClick={() => cambiarCuarto({ forma: f })}>{t}</Chip>
                ))}
              </div>
            </div>
            {cuarto.forma === "L" && (
              <div>
                <span className={SUBTITULO}>La segunda pared va</span>
                <div className="flex flex-wrap gap-1.5">
                  <Chip activo={cuarto.ladoL === "izq"} onClick={() => cambiarCuarto({ ladoL: "izq" })}>A la izquierda</Chip>
                  <Chip activo={cuarto.ladoL === "der"} onClick={() => cambiarCuarto({ ladoL: "der" })}>A la derecha</Chip>
                </div>
              </div>
            )}
            <label className="flex items-center gap-2 text-[13px] text-[#C9D2E0]">
              <input type="checkbox" checked={cuarto.isla} onChange={(e) => cambiarCuarto({ isla: e.target.checked })} className="h-4 w-4 accent-[#FF6A1A]" />
              Con isla al centro
            </label>
            <Medida etiqueta="Pared del fondo" valor={cuarto.ancho} min={1200} max={12000} cambiar={(n) => cambiarCuarto({ ancho: n })} />
            {paredes.includes("izq") && <Medida etiqueta="Pared izquierda" valor={cuarto.izq} min={600} max={12000} cambiar={(n) => cambiarCuarto({ izq: n })} />}
            {paredes.includes("der") && <Medida etiqueta="Pared derecha" valor={cuarto.der} min={600} max={12000} cambiar={(n) => cambiarCuarto({ der: n })} />}
            <Medida etiqueta="Alto del techo" valor={cuarto.alto} min={2100} max={4000} cambiar={(n) => cambiarCuarto({ alto: n })} />
            {cuarto.isla && <Medida etiqueta="Pasillo hasta la isla" valor={cuarto.pasilloIsla} min={700} max={3000} cambiar={(n) => cambiarCuarto({ pasilloIsla: n })} />}
            <div>
              <span className={SUBTITULO}>Ventanas y puertas</span>
              <div className="space-y-2">
                {cuarto.aberturas.map((a) => (
                  <div key={a.id} className="rounded-[10px] border border-[#1F2937] bg-[#121923] p-2">
                    <div className="mb-1.5 flex items-center gap-1.5">
                      <span className="text-[12px] font-bold text-white">{a.tipo === "ventana" ? "Ventana" : "Puerta"}</span>
                      <select value={a.pared} onChange={(e) => editarAbertura(a.id, { pared: e.target.value as Abertura["pared"] })} className="rounded-[6px] border border-[#2A3546] bg-[#0B0F15] px-1 py-0.5 text-[12px] text-white" aria-label="Pared de la abertura">
                        {(["A", "izq", "der"] as const).filter((p) => paredes.includes(p) || p === a.pared).map((p) => (
                          <option key={p} value={p}>{CORTO_PARED[p]}</option>
                        ))}
                      </select>
                      <button type="button" onClick={() => cambiarCuarto({ aberturas: cuarto.aberturas.filter((x) => x.id !== a.id) })} className="ml-auto rounded-[6px] px-1.5 py-0.5 text-[12px] text-[#FF8A80] hover:bg-[#1C2431]" aria-label={`Quitar ${a.tipo}`}>Quitar</button>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <Num etiqueta={a.pared === "A" ? "Desde la izquierda" : "Desde el fondo"} valor={a.desde} min={0} max={12000} cambiar={(n) => editarAbertura(a.id, { desde: n })} />
                      <Num etiqueta="Ancho" valor={a.ancho} min={200} max={6000} cambiar={(n) => editarAbertura(a.id, { ancho: n })} />
                      <Num etiqueta="Alto" valor={a.alto} min={200} max={3000} cambiar={(n) => editarAbertura(a.id, { alto: n })} />
                      {a.tipo === "ventana" && <Num etiqueta="Sobre el piso" valor={a.sobrePiso} min={0} max={3000} cambiar={(n) => editarAbertura(a.id, { sobrePiso: n })} />}
                    </div>
                  </div>
                ))}
                <div className="flex gap-1.5">
                  <button type="button" onClick={() => agregarAbertura("ventana")} className="flex-1 rounded-[8px] border border-dashed border-[#2A3546] px-2 py-1.5 text-[12px] font-semibold text-[#C9D2E0] hover:border-[#FF6A1A]">+ Ventana</button>
                  <button type="button" onClick={() => agregarAbertura("puerta")} className="flex-1 rounded-[8px] border border-dashed border-[#2A3546] px-2 py-1.5 text-[12px] font-semibold text-[#C9D2E0] hover:border-[#FF6A1A]">+ Puerta</button>
                </div>
              </div>
            </div>
          </section>

          <section className="mt-4 space-y-3 border-t border-[#1F2937] pt-4">
            <h2 className="text-[13px] font-bold uppercase tracking-wide text-[#C9D2E0]">Toda la cocina</h2>
            <div>
              <span className={SUBTITULO}>Color</span>
              <div className="flex flex-wrap gap-1.5">
                {MATERIALES.filter((x) => x.canto).map((x) => (
                  <button key={x.id} type="button" onClick={() => cambiarDoc(() => ({ material: x.id }))} aria-pressed={material === x.id} title={x.nombre} aria-label={x.nombre} className={`h-8 w-8 rounded-full border-2 ${material === x.id ? "border-[#FF6A1A]" : "border-[#2A3546]"}`} style={{ background: x.color }} />
                ))}
              </div>
              <p className="mt-1 text-[11px] text-[#8A97AB]">{materialDe(material).nombre}</p>
            </div>
            <div>
              <span className={SUBTITULO}>Para abrir</span>
              <div className="flex flex-wrap gap-1.5">
                {TIRADORES.map((x) => (
                  <Chip key={x.id} activo={tirador === x.id} onClick={() => cambiarDoc(() => ({ tirador: x.id }))} title={x.nota}>
                    {x.nombre}
                  </Chip>
                ))}
              </div>
            </div>
            <div>
              <span className={SUBTITULO}>Diseño de puertas</span>
              <div className="flex flex-wrap gap-1.5">
                {DISENOS_FRENTE.map((x) => (
                  <Chip key={x.id} activo={disenoFrente === x.id} onClick={() => cambiarDoc(() => ({ disenoFrente: x.id }))} title={x.nota}>
                    {x.nombre}
                  </Chip>
                ))}
              </div>
            </div>
            <label className="flex items-center gap-2 text-[13px] text-[#C9D2E0]">
              <input type="checkbox" checked={cubierta} onChange={(e) => cambiarDoc(() => ({ cubierta: e.target.checked }))} className="h-4 w-4 accent-[#FF6A1A]" />
              Cubierta de madera sobre los bajos
            </label>
            <Medida etiqueta="Altura de los altos (desde el piso)" valor={alturaAltos} min={900} max={2200} cambiar={(n) => cambiarDoc(() => ({ alturaAltos: n }))} />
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
        {paredes.map((p) => (
          <span key={p}>{CORTO_PARED[p]} <b className="text-white">{(escena.largo[p] / 1000).toFixed(2)} m</b></span>
        ))}
        {precio.aparte.length > 0 && <span>Aparte: {precio.aparte.join(", ")}</span>}
        <span className="ml-auto">{LEYENDA_REFERENCIA}</span>
      </footer>
      </>
      )}
    </div>
  )
}
