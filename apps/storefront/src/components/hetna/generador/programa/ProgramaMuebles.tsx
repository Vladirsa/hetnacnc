"use client"

// Estudio de Muebles: una pantalla como un programa de cocinas.
// Arriba la barra con los pasos y el precio; a la izquierda las herramientas y
// la biblioteca; al centro el 3D del cuarto (o su planta o el frente de una pared,
// con medidas); a la derecha las propiedades del mueble elegido, de todo el proyecto
// y del cuarto (forma, medidas, ventanas y puertas); abajo la barra de estado.
//
// Se diseña con muebles enteros (no con tablas): cada mueble se agrega al final
// de su fila (piso o pared) en la pared que se elija y se acomoda solo junto al
// anterior; en los planos se arrastra y se pega solo (imán). El paso 2 abre el
// editor de siempre (GeneradorTableros) con todos los tableros de la escena:
// piezas, acomodo en hojas, descargas y cotizar.
import dynamic from "next/dynamic"
import { useParams } from "next/navigation"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"

import { claveDiseno as huellaDiseno } from "@/lib/generador/piezasTendidas"
import { permisoPresupuesto } from "@/lib/muebles/acciones"

import { useHerramientaActiva } from "@/components/hetna/cam/activa-cam"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { MODELOS_COCINA, opcionesModelo } from "@/lib/generador/bibliotecaCocina"
import { DISENOS_FRENTE, MATERIALES, TIRADORES, materialDe, muebleCompleto } from "@/lib/generador/componentes"
import CantoPieza from "./CantoPieza"
import {
  armarEscena,
  filaDe,
  HUECO,
  HUECO_ESCRITORIO,
  esHueco,
  sinCaja,
  esRelleno,
  maxAncho,
  RELLENO,
  RELLENO_ALTO,
  MODELOS_COCCION,
  esCampana,
  esCoccion,
  ANCHO_MIN_RELLENO,
  variacionPared,
  PLANTILLAS,
  idNuevo,
  itemDeNombre,
  nombreEnMueble,
  deslizar,
  estirar as estirarItem,
  cambiosDeslizar,
  DERECHA_PLANTA,
  sentidoS,
  itemNuevo,
  itemDeProveedor,
  modeloDe,
  NOMBRE_PARED,
  paredDe,
  plantilla,
  ESCENA_INICIO,
  type Abertura,
  type Cuarto,
  type MedidaReal,
  type ParedReal,
  type ItemEscena,
  type AjustePieza,
  type Pared,
  type Plantilla,
  escenaInicio,
} from "@/lib/generador/escenaMuebles"
import { AccesoriosProveedor, CompraAccesorio } from "./AccesoriosProveedor"
import { ACCESORIOS, CATEGORIAS_ACC, COLORES_ACC, FILTRO_ACC_VACIO, esAccesorio, filtrarAccesorios, hexValido, tamanoDe, type FiltroAcc } from "@/lib/generador/accesorios"
import type { Frente } from "@/lib/generador/gabinete"
import { esCocinaDeMuestra, perdidasAlEditarSolo, puedeEditarSolo } from "@/lib/generador/muebleACuarto"
import { TABLEROS_INICIO } from "@/lib/generador/tableros"
import { herrajeDe } from "@/lib/generador/herrajes"
import { BibliotecaHerrajes, useHerrajes } from "../BibliotecaHerrajes"
import { mandarVariosAFabricar, slugArchivo } from "@/lib/generador/aCotizador"
import { avisosHojas, hojasParaFabricar, materialReferencia, textoHojas } from "@/lib/generador/hojasFabricar"
import { HOJA_MELAMINA_16, HOJA_TRIPLAY_15, LEYENDA_REFERENCIA } from "@/lib/cotizador/referencias-dueno"
import { partesDeMueble } from "@/lib/cotizador/partes-proyecto"
import type { AmbienteVista, ArrastreMueble } from "../Mueble3D"
import type { DisenoInicial } from "../GeneradorTableros"
import { BTN, CAMPO, Chip, Contador, IconoModelo, Medida, Num, SUBTITULO } from "./controles"
import { Proyectos } from "./Proyectos"
import { DOC_INICIO, FRENTES, GROSORES_PROYECTO, GUARDADO, grosorPara, leerDoc, NOMBRE_INICIO, NOMBRE_NUEVO, type Doc } from "./docEstudio"

const Mueble3D = dynamic(() => import("../Mueble3D"), { ssr: false, loading: () => <div className="grid h-full place-items-center text-[13px] text-[#8A97AB]">Cargando el 3D…</div> })
const PlanoEscena = dynamic(() => import("./PlanoEscena"), { ssr: false })
const GeneradorTableros = dynamic(() => import("../GeneradorTableros").then((x) => x.GeneradorTableros), { ssr: false })

// pestañas de la biblioteca: cocina (bajos, altos, columnas), closet, baño, oficina y casa
const TABS = [
  { id: "cocina", nombre: "Cocina", grupos: ["Bajos", "Altos", "Columnas"] },
  { id: "closet", nombre: "Closet", grupos: ["Closet"] },
  { id: "bano", nombre: "Baño", grupos: ["Baño"] },
  { id: "oficina", nombre: "Oficina", grupos: ["Oficina"] },
  { id: "casa", nombre: "Casa", grupos: ["Casa"] },
  { id: "accesorios", nombre: "Accesorios", grupos: [] },
] as const
// pestaña de la biblioteca que va con un diseño: la del primer mueble que no es hueco
function tabDeItems(items: ItemEscena[]) {
  const grupo = items.map((it) => modeloDe(it.modelo)).find((m) => m && !sinCaja(m.id))?.grupo
  return grupo ? TABS.find((x) => (x.grupos as readonly string[]).includes(grupo))?.id : undefined
}
const NOMBRE_GRUPO: Record<string, string> = { Bajos: "Bajos (piso)", Altos: "Altos (pared)", Columnas: "Columnas", Casa: "Muebles de la casa", Closet: "Closet y vestidor", Baño: "Baño", Oficina: "Oficina" }
type Vista = "3d" | "planta" | "frente"
const VISTAS: [Vista, string][] = [["3d", "3D"], ["planta", "Planta"], ["frente", "Frente"]]
const CORTO_PARED: Record<Pared, string> = { A: "Fondo", izq: "Izquierda", der: "Derecha", isla: "Isla" }
const HOJA_M2 = (1220 * 2440) / 1e6
const acotarPanel = (n: number) => Math.round(Math.max(200, Math.min(560, n)))
const pesos = (n: number) => `$${Math.round(n).toLocaleString("es-MX")}`

// tipos de tablero para todo el proyecto (la melamina escoge además su color)
const TIPOS_TABLERO: { id: string; nombre: string; nota: string; es: (m: string) => boolean }[] = [
  { id: "melamina-blanca", nombre: "Melamina", nota: "Con canto de PVC; muchos colores", es: (m) => m.startsWith("melamina") },
  { id: "mdf-brillo", nombre: "MDF alto brillo", nota: "Blanco brillante, con canto", es: (m) => m === "mdf-brillo" },
  { id: "mdf", nombre: "MDF para pintar", nota: "Crudo: se pinta o laquea", es: (m) => m === "mdf" },
  { id: "triplay-pino", nombre: "Triplay", nota: "De pino: barniz o pintura", es: (m) => m.startsWith("triplay") },
  { id: "encino", nombre: "Madera de encino", nota: "Maciza: el taller la cotiza aparte", es: (m) => m === "encino" },
]

// precio por hoja de 122 × 244: el que dio el dueño y, para MDF y triplay, el de referencia
// del cotizador. El MDF alto brillo y la madera maciza van aparte (el taller los cotiza).
function precioHoja(material: string, grosor: number) {
  if (material.startsWith("melamina")) return HOJA_MELAMINA_16
  if (material.startsWith("triplay") && Math.round(grosor) === 15) return HOJA_TRIPLAY_15
  if (material === "mdf" || material === "hdf" || material.startsWith("triplay")) {
    const ref = materialReferencia(material.startsWith("triplay") ? "Triplay" : "MDF", grosor)
    return ref && ref.unidad === "hoja" && Math.abs(ref.espesor - grosor) <= 1 ? ref.precio : 0
  }
  return 0
}

/**
 * El Estudio de Muebles (cuarto completo). Vive en el Laboratorio CAM (/cam/muebles, modo
 * «Cuarto completo»): "modos" es el selector de modos del CAM, que va en lugar de la marca.
 */
/** Un mueble que llega de «Un mueble» para meterse al cuarto (n cambia con cada envío). */
export type EntradaMueble = { n: number; item: ItemEscena }

export function ProgramaMuebles({ modos, entrada, alEditarSolo }: { modos?: React.ReactNode; entrada?: EntradaMueble | null; alEditarSolo?: (it: ItemEscena, materialDoc: string) => void } = {}) {
  const activa = useHerramientaActiva() // en el CAM, oculta mientras se usa otra herramienta
  const [doc, setDoc] = useState<Doc>(DOC_INICIO)
  const [pasado, setPasado] = useState<Doc[]>([])
  const [futuro, setFuturo] = useState<Doc[]>([])
  const { items, material, tirador, disenoFrente, cubierta, alturaAltos, cuarto } = doc
  // grosor de la estructura: el escogido, si el material lo tiene (si no, el más cercano)
  const grosor = grosorPara(material, doc.grosor ?? ESCENA_INICIO.grosor)
  const grosoresMat = materialDe(material).grosores.filter((g) => GROSORES_PROYECTO.includes(g))
  // colores (con canto) que sí vienen en el grosor de la estructura
  const coloresGrosor = useMemo(() => MATERIALES.filter((x) => x.canto && x.grosores.includes(grosor)), [grosor])
  // muebles o piezas con un color que no viene en ese grosor
  const avisosGrosor = useMemo(() => {
    const malos = new Set<string>()
    for (const it of items) {
      for (const mt of [it.material, ...Object.values(it.piezas || {}).map((x) => x?.material)]) {
        if (mt && !materialDe(mt).grosores.includes(grosor)) malos.add(materialDe(mt).nombre)
      }
    }
    return [...malos].map((n) => `${n} no viene en ${grosor} mm: cambia el color de ese mueble o el grosor del proyecto.`)
  }, [items, grosor])
  // herrajes de las uniones: el del proyecto (confirmat si no se escogió) y los que piden los muebles
  const herrajesLista = useHerrajes()
  const herrajeProyecto = doc.herraje || herrajeDe("confirmat")
  // los de este navegador mandan (con sus medidas al día); los guardados en el proyecto, si este navegador no los tiene
  const herrajesDoc = useMemo(() => [...herrajesLista.todos, ...(doc.herrajes || []).filter((h) => !herrajesLista.todos.some((x) => x.id === h.id))], [doc.herrajes, herrajesLista.todos])
  const [selId, setSelId] = useState<string | null>(null)
  // pieza elegida dentro del mueble elegido (por su nombre en el mueble): un clic elige la pieza, doble clic el mueble
  const [pzSel, setPzSel] = useState<string | null>(null)
  const [nombre, setNombre] = useState(NOMBRE_INICIO)
  const [proyectoId, setProyectoId] = useState<string | null>(null) // el proyecto guardado que está abierto
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("cocina")
  const [buscar, setBuscar] = useState("")
  const [filtroAcc, setFiltroAcc] = useState<FiltroAcc>(FILTRO_ACC_VACIO)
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
        const t = tabDeItems(g.items)
        if (t) setTab(t)
        const n = localStorage.getItem(`${GUARDADO}-nombre`)
        if (n) setNombre(n.slice(0, 60))
        const pid = localStorage.getItem(`${GUARDADO}-proyecto`)
        if (pid && /^p[a-z0-9]{1,39}$/.test(pid)) setProyectoId(pid)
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
        if (proyectoId) localStorage.setItem(`${GUARDADO}-proyecto`, proyectoId)
        else localStorage.removeItem(`${GUARDADO}-proyecto`)
      } catch {
        // sin espacio
      }
    }, 400)
    return () => clearTimeout(t)
  }, [doc, nombre, proyectoId, cargado])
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
  const escena = useMemo(() => armarEscena(items, { ...ESCENA_INICIO, grosor, cubierta, alturaAltos, cuarto }), [items, grosor, cubierta, alturaAltos, cuarto])
  const paredes = escena.paredes
  const paredAgregar: Pared = paredes.includes(paredActiva) ? paredActiva : "A"
  const m = useMemo(
    () => muebleCompleto(escena.tableros, { ...TABLEROS_INICIO, union: "biblioteca", herraje: herrajeProyecto, herrajes: herrajesDoc, grosor, varios: true, material, tirador, disenoFrente }),
    [escena, grosor, material, tirador, disenoFrente, herrajeProyecto, herrajesDoc],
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
  const itemPorId = useMemo(() => new Map(items.map((it) => [it.id, it])), [items])
  // índice en el 3D de la pieza elegida
  const idxPieza = useMemo(() => {
    const it = selId ? itemPorId.get(selId) : null
    if (!it || !pzSel) return null
    return m.piezas.find((p) => itemDeNombre(escena, p.nombre) === it.id && nombreEnMueble(escena, it, p.nombre) === pzSel)?.indice ?? null
  }, [selId, pzSel, itemPorId, m, escena])
  const piezaSel = idxPieza === null ? null : m.piezas.find((p) => p.indice === idxPieza) || null
  const resaltar = useMemo(() => (selId && idxPieza === null ? piezasDe[selId] || [] : []), [selId, idxPieza, piezasDe])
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
    return { total: tableros + herrajes, tableros, herrajes, hojas, aparte }
  }, [m])
  const ambiente: AmbienteVista = useMemo(() => ({ muros: escena.muros, vidrios: escena.vidrios, aparatos: escena.aparatos }), [escena])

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
  // medida real de una pared (0 = sin dato: se quita)
  const cambiarReal = (p: ParedReal, k: keyof MedidaReal, v: number) =>
    cambiarDoc((d) => {
      const actual: MedidaReal = { ...(d.cuarto.reales?.[p] || {}) }
      // lo mismo que acepta lo guardado (leerReales): fuera de eso cuenta como "sin dato"
      const ok = k === "desplome" || k === "desnivel" ? v !== 0 : k === "techo" ? v >= 2000 : v >= 300
      if (ok) actual[k] = v
      else delete actual[k]
      const reales = { ...(d.cuarto.reales || {}) }
      if (Object.keys(actual).length) reales[p] = actual
      else delete reales[p]
      return { cuarto: { ...d.cuarto, reales: Object.keys(reales).length ? reales : undefined } }
    })
  const [verReales, setVerReales] = useState(false)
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

  // un mueble de «Un mueble»: entra al cuarto (con su deshacer), queda elegido y su pestaña de la biblioteca se abre
  const entradaHecha = useRef(0)
  useEffect(() => {
    if (!entrada || !cargado || entradaHecha.current === entrada.n) return
    entradaHecha.current = entrada.n
    const it: ItemEscena = { ...entrada.item, ...(entrada.item.material === doc.material ? { material: undefined } : {}) }
    if (!it.material) delete it.material
    const t = tabDeItems([it])
    if (t) setTab(t)
    setParedActiva("A")
    setPaso(1)
    // si el cuarto sigue siendo la cocina de muestra, sin tocar nada, el mueble queda solo en su cuarto; si no, se suma
    const sola = esCocinaDeMuestra(items, escenaInicio()) && !proyectoId
    cambiar((xs) => (sola ? [it] : [...xs, it]), it.id)
    setAjustar((n) => n + 1)
  }, [entrada, cargado, doc.material, cambiar, items, proyectoId])
  const sel = items.find((it) => it.id === selId) || null
  const selModelo = sel ? modeloDe(sel.modelo) : null
  const elegir = (id: string | null) => {
    setSelId(id)
    setPzSel(null)
    const it = id ? items.find((x) => x.id === id) : null
    if (it && paredes.includes(paredDe(it))) {
      setParedActiva(paredDe(it))
      setParedFrente(paredDe(it))
    }
  }
  // lo que de verdad se arma (la receta del modelo con lo de inicio de su tipo y lo que cambió el cliente)
  const efectivo = sel && selModelo ? (() => {
    const op = opcionesModelo(selModelo, sel, grosor)
    return { frente: sel.frente || op.frente, repisas: sel.repisas ?? op.repisas, cajones: sel.cajones ?? op.cajones, cajonesInt: sel.cajonesInt ?? op.cajonesInternos ?? 0, movibles: sel.movibles ?? !!op.repisasMovibles }
  })() : null
  const editar = (cambio: Partial<ItemEscena>) => sel && cambiar((xs) => xs.map((it) => (it.id === sel.id ? { ...it, ...cambio } : it)))
  // cambiar una pieza del mueble elegido (null: dejarla como sale del mueble)
  const ajustarPieza = (nombre: string, aj: AjustePieza | null) => {
    if (!sel) return
    const piezas = { ...(sel.piezas || {}) }
    // siempre en el mismo orden que leerDoc: si no, «sin guardar» no se apaga al guardar
    if (aj && (aj.material || aj.quitar || aj.canto)) piezas[nombre] = { ...(aj.material ? { material: aj.material } : {}), ...(aj.quitar ? { quitar: true } : {}), ...(aj.canto ? { canto: aj.canto } : {}) }
    else delete piezas[nombre]
    editar({ piezas: Object.keys(piezas).length ? piezas : undefined })
  }
  // arrastrar el mueble elegido en el 3D: del centro se mueve por su pared (con imán); de una orilla se estira
  const arrastreMueble = useMemo<ArrastreMueble | null>(() => {
    const l = sel ? escena.lugar[sel.id] : null
    if (!sel || !l || pzSel) return null
    const [ux, uy] = DERECHA_PLANTA[l.pared]
    const dir: [number, number] = [ux * sentidoS(l.pared), uy * sentidoS(l.pared)]
    const proy = (p: readonly number[]) => p[0] * dir[0] + p[1] * dir[1]
    return {
      dir,
      empezar: (pt) => {
        const a = proy(l.frente[0]), b = proy(l.frente[1])
        const lo = Math.min(a, b), hi = Math.max(a, b), t = proy(pt)
        const borde = Math.max(60, (hi - lo) * 0.15)
        return t > hi - borde ? "fin" : t < lo + borde ? "inicio" : "mover"
      },
      medir: (modo, dsLibre, mmPorPx) => {
        if (modo === "mover") {
          const { ds, pego } = deslizar(escena, items, sel.id, dsLibre, 12 * mmPorPx)
          return { ds, texto: `${pego ? "🧲 " : ""}Mover ${ds > 0 ? "+" : ""}${Math.round(ds)} mm` }
        }
        const r = estirarItem(escena, items, sel.id, modo, dsLibre)
        return { ds: r.ds, texto: `Ancho ${Math.round(r.cambios[sel.id]?.ancho ?? sel.ancho)} mm` }
      },
      soltar: (modo, ds) => {
        if (modo === "mover") {
          const c = cambiosDeslizar(escena, items, sel.id, ds)
          cambiar((xs) => xs.map((x) => (x.id in c ? { ...x, separacion: c[x.id] || undefined } : x)))
        } else {
          const { cambios } = estirarItem(escena, items, sel.id, modo, ds)
          cambiar((xs) => xs.map((x) => (cambios[x.id] ? { ...x, ...cambios[x.id] } : x)))
        }
      },
    }
  }, [sel, pzSel, escena, items, cambiar])
  const tableroSel = sel && pzSel ? escena.tableros.find((t) => nombreEnMueble(escena, sel, t.nombre) === pzSel) || null : null
  // en tablet vertical y teléfono todo va en una columna: si el 3D quedó fuera de
  // la pantalla, se regresa a él para ver lo que cambió
  const visor = useRef<HTMLDivElement>(null)
  const verVisor = () => {
    const v = visor.current
    if (!v || window.matchMedia("(min-width: 1024px)").matches) return
    const r = v.getBoundingClientRect()
    if (r.bottom < 120 || r.top > window.innerHeight - 120) v.scrollIntoView({ behavior: "smooth", block: "start" })
  }
  const agregar = (modelo: string) => {
    const it = itemNuevo(modelo, paredAgregar)
    if (!it) return
    if (paredAgregar === "isla" && filaDe(it) === "pared") return
    // un alto nuevo toma el ancho del bajo que le queda abajo (si hay)
    if (filaDe(it) === "pared" && paredAgregar !== "izq") {
      const fin = Math.max(0, ...items.filter((b) => paredDe(b) === paredAgregar && filaDe(b) === "pared").map((b) => escena.lugar[b.id]?.s1 ?? 0))
      const debajo = items.find((b) => paredDe(b) === paredAgregar && filaDe(b) === "piso" && escena.lugar[b.id] && Math.abs(escena.lugar[b.id].s0 - fin) < 1)
      // la campana toma el ancho de la estufa o parrilla de abajo
      const igualA = (b: ItemEscena) => (esRelleno(it.modelo) ? esRelleno(b.modelo) : esCampana(it.modelo) ? esCoccion(b.modelo) || !sinCaja(b.modelo) : !sinCaja(b.modelo))
      if (debajo && igualA(debajo) && debajo.ancho <= 1200) it.ancho = debajo.ancho
    }
    cambiar((xs) => [...xs, it], it.id)
    setAjustar((n) => n + 1)
    verVisor()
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
    if (paso !== 1 || !activa) return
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
        if (pzSel) {
          ajustarPieza(pzSel, { ...sel.piezas?.[pzSel], quitar: true })
          setPzSel(null)
        } else quitar()
      } else if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && !e.altKey && !ctrl) {
        e.preventDefault()
        mover(e.key === "ArrowLeft" ? -1 : 1)
      } else if (e.key === "Escape") {
        if (pzSel) setPzSel(null)
        else setSelId(null)
      }
    }
    window.addEventListener("keydown", tecla)
    return () => window.removeEventListener("keydown", tecla)
  })

  // ---- biblioteca ----
  const accesorios = useMemo(() => filtrarAccesorios({ ...(tab === "accesorios" ? filtroAcc : FILTRO_ACC_VACIO), texto: buscar }), [filtroAcc, buscar, tab])
  const verAccesorios = tab === "accesorios" || !!buscar.trim()
  const modelos = useMemo(() => {
    const q = buscar.trim().toLowerCase()
    const grupos = TABS.find((t) => t.id === tab)!.grupos as readonly string[]
    const lista = MODELOS_COCINA.filter((x) => (q ? x.nombre.toLowerCase().includes(q) : grupos.includes(x.grupo)))
    return (q ? TABS.flatMap((t) => t.grupos as readonly string[]) : grupos).map((g) => [g, lista.filter((x) => x.grupo === g)] as const).filter(([, l]) => l.length)
  }, [tab, buscar])
  // después de cambiar todo el diseño: la biblioteca en la pestaña de esos muebles (closet,
  // baño…), a la pared del fondo, encuadrar y (en tablet) ver el 3D
  const reiniciarVista = (nuevos: ItemEscena[]) => {
    const t = tabDeItems(nuevos)
    if (t) {
      setTab(t)
      setBuscar("")
    }
    setParedActiva("A")
    setParedFrente("A")
    setAjustar((x) => x + 1)
    verVisor()
  }
  // abrir otro proyecto: empieza su propio historial (lo de antes ya quedó guardado en Proyectos)
  const abrirProyecto = (p: { id: string | null; nombre: string; doc: Doc }) => {
    setDoc(p.doc)
    setPasado([])
    setFuturo([])
    setSelId(null)
    setNombre(p.nombre)
    setProyectoId(p.id)
    reiniciarVista(p.doc.items)
  }
  const usarPlantilla = (k: Plantilla, titulo: string) => {
    const p = plantilla(k)
    // si aún no se guarda y el nombre es el de inicio o el de otra plantilla, toma el de esta
    if (!proyectoId && [NOMBRE_INICIO, NOMBRE_NUEVO, ...PLANTILLAS.map(([, t]) => t)].includes(nombre)) setNombre(titulo)
    cambiarDoc((d) => ({ items: p.items, cuarto: { ...d.cuarto, ...p.cuarto } }), null)
    reiniciarVista(p.items)
  }

  // ---- PDF para el cliente: el 3D como se ve, los muebles, acabados, herrajes y avisos ----
  const [haciendoPdf, setHaciendoPdf] = useState(false)
  const captura = useRef<((opc?: { ancho: number }) => string | null) | null>(null)
  const [haciendoRender, setHaciendoRender] = useState(false)
  const pdfEnCurso = useRef(false)
  // ---- mandar a maquilar: la cocina acomodada en hojas (un DXF por hoja) a la solicitud,
  // donde salen los talleres de su ciudad ordenados por cercanía y calificación ----
  const { locale } = useParams<{ locale: string }>()
  const [avisoMaquila, setAvisoMaquila] = useState("")
  const [armandoArchivos, setArmandoArchivos] = useState(false)
  // con veta (encino, nogal…) las piezas no se giran contra la veta
  const hojasProyecto = () => hojasParaFabricar(m.piezas, { proyecto: nombre, numeros: true, conVeta: (mat) => materialDe(mat).veta })
  const nombreArchivo = (fin: string) => `${slugArchivo(nombre, "proyecto")}-${fin}`
  const enviando = useRef(false) // un solo envío aunque le den doble clic
  // lista de corte y etiquetas con QR (el número de cada pieza es el que va en el DXF)
  const pdfEtiquetas = async (hp: ReturnType<typeof hojasParaFabricar>) => {
    const { etiquetasPdf } = await import("@/lib/generador/etiquetasPdf")
    const bytes = await etiquetasPdf(hp.lista, { proyecto: nombre })
    return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
  }
  // Las etiquetas (lista de corte) son de los archivos para fabricar: se sueltan al pagar la
  // descarga del proyecto en el paso 2 (o si su plan de taller la incluye). Mandar a maquilar es gratis.
  const [pagadoClave, setPagadoClave] = useState<string | null>(null)
  const [claveCobroPaso2, setClaveCobroPaso2] = useState<string | null>(null) // la clave con la que el paso 2 cobra
  const yaPagado = (k: string) => {
    if (pagadoClave === k) return true
    try {
      return (JSON.parse(localStorage.getItem("hetna-proyectos-pagados") || "[]") as string[]).includes(huellaDiseno(k))
    } catch {
      return false
    }
  }
  const claveDisenoRef = useRef("") // la clave del diseño se calcula más abajo
  const descargarEtiquetas = async () => {
    if (armandoArchivos || !m.piezas.length) return
    if (!yaPagado(claveDisenoRef.current)) {
      setPaso(2)
      setAvisoMaquila("Las etiquetas vienen con los archivos del proyecto: bájalos abajo, en «Descargar archivos» ($50 MXN, o incluido con plan Taller, Pro o Industrial). Luego dale otra vez a «Etiquetas».")
      setTimeout(() => document.getElementById("descargar-mueble")?.scrollIntoView({ behavior: "smooth", block: "center" }), 400)
      return
    }
    setArmandoArchivos(true)
    try {
      const buf = await pdfEtiquetas(hojasProyecto())
      const a = document.createElement("a")
      a.href = URL.createObjectURL(new Blob([buf], { type: "application/pdf" }))
      a.download = nombreArchivo("etiquetas.pdf")
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    } catch {
      alert("No se pudieron hacer las etiquetas. Recarga la página e intenta de nuevo.")
    } finally {
      setArmandoArchivos(false)
    }
  }
  const mandarAMaquilar = async () => {
    setAvisoMaquila("")
    if (enviando.current || !m.piezas.length || m.errores.length) return
    const hp = hojasProyecto()
    if (!hp.archivos.length) return setAvisoMaquila("No se pudieron acomodar las piezas en hojas.")
    // el taller recibe también la lista de corte y las etiquetas para pegar en cada pieza
    enviando.current = true
    setArmandoArchivos(true)
    let etiquetas: ArrayBuffer | null = null
    try {
      etiquetas = await pdfEtiquetas(hp)
    } catch {
      etiquetas = null
    }
    const mats = [...new Set(m.piezas.map((p) => `${materialDe(p.material).nombre} ${Math.round(p.grosor * 10) / 10} mm`))].slice(0, 3).join(", ")
    const herr = m.compras.filter((c) => !/^Canto/.test(c.nombre)).slice(0, 6).map((c) => `${c.cantidad} ${c.nombre}`)
    const nota = [`${nombre}: ${nMuebles} ${nMuebles === 1 ? "mueble" : "muebles"}, ${m.piezas.length} piezas.`, `Material: ${textoHojas(hp)}.`, herr.length ? `Herrajes: ${herr.join(", ")}.` : "", m.cantoMetros ? `Canto: ${m.cantoMetros} m de PVC en las orillas que dice la lista (enchapado aparte).` : "", avisosHojas(hp), "Los números de pieza van en la capa ETIQUETA (se marcan, no se cortan) y en el PDF de etiquetas.", "Quiero que me lo corten."].filter(Boolean).join(" ")
    const ok = mandarVariosAFabricar(
      [...hp.archivos, ...(etiquetas ? [{ nombre: nombreArchivo("lista-de-corte-y-etiquetas.pdf"), contenido: etiquetas }] : [])],
      locale || "mx",
      { pieza: `${nombre} (${m.piezas.length} piezas)`, medidas: `${hp.hojas} ${hp.hojas === 1 ? "hoja" : "hojas"} con las piezas acomodadas`, material: mats, proceso: "Corte CNC", cantidad: `1 proyecto (${m.piezas.length} piezas)`, nota: nota.slice(0, 1400), ...(hp.estimado ? { estimado: hp.estimado } : {}), partes: partesDeMueble(m, nMuebles) },
      nombreArchivo("hojas.zip"),
    )
    if (!ok) {
      enviando.current = false
      setArmandoArchivos(false)
      setAvisoMaquila("No se pudo mandar desde este navegador. Prueba de nuevo o desde Chrome; si sigue, escríbenos y te ayudamos a mandarlo.")
    } else if (!etiquetas) setAvisoMaquila("Se mandó sin la lista de corte y las etiquetas (no se pudo hacer el PDF): el taller las saca de los DXF, que llevan el número de cada pieza.")
  }

  // render: el 3D como se ve, en PNG grande y limpio (sin rejilla, cotas ni pieza resaltada)
  const descargarRender = async () => {
    if (haciendoRender) return
    setHaciendoRender(true)
    const selAntes = selId
    try {
      const espera = (ms: number) => new Promise((r) => setTimeout(r, ms))
      if (selAntes) {
        setSelId(null)
        await espera(150)
      }
      if (!captura.current) {
        setPaso(1)
        for (let i = 0; i < 40 && !captura.current; i++) await espera(100)
        await espera(500)
      }
      const url = captura.current?.({ ancho: 3000 })
      if (!url?.startsWith("data:image/png")) {
        alert("No se pudo hacer el render. Recarga la página e intenta de nuevo.")
        return
      }
      const a = document.createElement("a")
      a.href = url
      a.download = nombreArchivo("render.png")
      a.click()
    } finally {
      if (selAntes) setSelId(selAntes)
      setHaciendoRender(false)
    }
  }
  const descargarPdf = async () => {
    if (pdfEnCurso.current) return
    pdfEnCurso.current = true
    setHaciendoPdf(true)
    const selAntes = selId
    try {
      // el PDF es el presupuesto del proyecto: 1 gratis al mes; libre si ya se pagó la descarga o con plan
      if (!yaPagado(claveDisenoRef.current)) {
        const r = await permisoPresupuesto(huellaDiseno(claveDisenoRef.current), clavePaso2 === claveDisenoRef.current ? claveCobroPaso2 : null)
        if (!r.ok) {
          setAvisoMaquila(r.noAutenticado ? "Inicia sesión para bajar el PDF: con tu cuenta gratis tienes 1 presupuesto al mes." : r.cupo ? "Ya usaste tu presupuesto gratis del mes. Baja los archivos del proyecto ($50 MXN) en «Piezas y fabricar» y el PDF queda libre; con plan Taller, Pro o Industrial es sin límite." : r.mensaje)
          return
        }
      }
      // Sin la pieza elegida resaltada en naranja: se quita, se deja pintar y luego se regresa.
      const espera = (ms: number) => new Promise((r) => setTimeout(r, ms))
      if (selAntes) {
        setSelId(null)
        await espera(150)
      }
      // desde el paso 2 el 3D no está montado: se regresa al diseño y se espera a que aparezca
      if (!captura.current) {
        setPaso(1)
        for (let i = 0; i < 40 && !captura.current; i++) await espera(100)
        await espera(500)
      }
      let imagen: { bytes: Uint8Array; tipo: "jpg" } | undefined
      const url = captura.current?.()
      if (url?.startsWith("data:image/jpeg")) imagen = { bytes: Uint8Array.from(atob(url.split(",")[1]), (c) => c.charCodeAt(0)), tipo: "jpg" }
      const nombreFrente = (f: string) => (f === "esquinero" ? "Esquinero" : FRENTES.find((x) => x.id === f)?.nombre || f)
      const muebles = items
        .filter((it) => !esHueco(it.modelo) && escena.prefijo[it.id])
        // los muebles (M1, M2…) primero y luego los rellenos (R1…), cada uno en su orden
        .sort((a, b) => {
          const pa = escena.prefijo[a.id], pb = escena.prefijo[b.id]
          return pa[0] !== pb[0] ? (pa[0] === "M" ? -1 : 1) : parseInt(pa.slice(1)) - parseInt(pb.slice(1))
        })
        .map((it) => {
          const md = modeloDe(it.modelo)!
          const op = opcionesModelo(md, it, grosor)
          const f = it.frente || op.frente
          // el detalle se cuenta de las piezas que de verdad salieron (lo que no cupo no aparece)
          const pre = `${escena.prefijo[it.id]}${md.nombre}: ` // los tableros se llaman "M1 Closet esquinero: Repisa 1"
          const nombres = escena.tableros.filter((tb) => tb.nombre.startsWith(pre)).map((tb) => tb.nombre.slice(pre.length))
          const cuenta = (re: RegExp) => nombres.filter((n) => re.test(n)).length
          const caj = cuenta(/^Cajón( \d+)?: frente interior$/)
          const ci = cuenta(/^Cajón interior( \d+)?: frente interior$/)
          const rep = cuenta(/^Repisa( \d+)?( \(hueco \d+\))?$/), mov = cuenta(/^Repisa movible( \d+)?( \(hueco \d+\))?$/), div = cuenta(/^División \d+$/)
          const porHueco = (n: number) => (div ? n / (div + 1) : n) // con divisiones, cada hueco repite las mismas repisas
          const det = esRelleno(it.modelo) ? [nombres.find((n) => n.startsWith("Frente")) || "Frente"] : [
            nombreFrente(f),
            caj ? `${caj} ${caj > 1 ? "cajones" : "cajón"}` : "",
            rep ? `${porHueco(rep)} repisa${porHueco(rep) > 1 ? "s" : ""}${div ? " por hueco" : ""}` : "",
            mov ? `${porHueco(mov)} repisa${porHueco(mov) > 1 ? "s movibles" : " movible"}${div ? " por hueco" : ""}` : "",
            div ? `${div} división${div > 1 ? "es" : ""} vertical${div > 1 ? "es" : ""}` : "",
            ci ? (ci > 1 ? `${ci} cajones por dentro` : "1 cajón por dentro") : "",
            nombres.includes("Tubo de colgar") ? "tubo para colgar" : "",
          ]
          return { clave: escena.prefijo[it.id].trim(), nombre: md.nombre, medidas: `${it.ancho} × ${it.alto} × ${it.fondo} mm`, pared: NOMBRE_PARED[paredDe(it)], detalle: det.filter(Boolean).join(", ") }
        })
      const forma = cuarto.forma === "recta" ? "En línea" : cuarto.forma === "L" ? "En L" : "En U"
      const { pdfProyecto } = await import("@/lib/generador/pdfProyecto")
      const bytes = await pdfProyecto({
        nombre,
        fecha: new Date(),
        imagen,
        muebles,
        acabados: [
          ["Color", materialDe(material).nombre],
          ["Para abrir", TIRADORES.find((x) => x.id === tirador)?.nombre || tirador],
          ["Diseño de puertas", DISENOS_FRENTE.find((x) => x.id === disenoFrente)?.nombre || disenoFrente],
          ["Cubierta", escena.cubiertas.length ? "Madera de encino 28 mm" : "Sin cubierta"],
          ["Cuarto", `${forma}${cuarto.isla ? " con isla" : ""} · pared del fondo ${cuarto.ancho} mm · techo ${cuarto.alto} mm`],
        ],
        resumen: { muebles: muebles.length, piezas: m.piezas.length, hojas: precio.hojas, tableros: precio.tableros, herrajes: precio.herrajes, total: precio.total, aparte: precio.aparte },
        compras: m.compras.map((c) => ({ nombre: c.nombre, cantidad: c.cantidad })),
        avisos: [...avisosGrosor, ...escena.avisos],
        leyenda: LEYENDA_REFERENCIA,
        url: "hetnacnc.com/mx/cam/muebles",
      })
      const a = document.createElement("a")
      a.href = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }))
      a.download = `${nombre.replace(/[^\p{L}\p{N} _-]/gu, "").trim().replace(/\s+/g, "-") || "proyecto"}-hetna.pdf`
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    } catch {
      alert("No se pudo hacer el PDF. Recarga la página e intenta de nuevo.")
    } finally {
      pdfEnCurso.current = false
      setHaciendoPdf(false)
      if (selAntes) setSelId((s) => s ?? selAntes)
    }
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
  const claveDiseno = useMemo(() => JSON.stringify([escena.tableros, grosor, material, tirador, disenoFrente, herrajeProyecto, herrajesDoc]), [escena, grosor, material, tirador, disenoFrente, herrajeProyecto, herrajesDoc])
  claveDisenoRef.current = claveDiseno
  const [clavePaso2, setClavePaso2] = useState("")
  const [inicialPaso2, setInicialPaso2] = useState<DisenoInicial | null>(null)
  useEffect(() => {
    if (paso !== 2 || clavePaso2 === claveDiseno) return
    setInicialPaso2({ nombre, tableros: escena.tableros, grosor, union: "biblioteca", herraje: herrajeProyecto, herrajes: herrajesDoc, material, tirador, disenoFrente, varios: true })
    setClavePaso2(claveDiseno)
  }, [paso, claveDiseno, clavePaso2, nombre, escena, grosor, material, tirador, disenoFrente, herrajeProyecto, herrajesDoc])
  const nMuebles = items.filter((x) => !sinCaja(x.modelo)).length
  const alPagarPaso2 = useCallback(() => {
    setPagadoClave(clavePaso2)
    try {
      const h = huellaDiseno(clavePaso2)
      const lista = (JSON.parse(localStorage.getItem("hetna-proyectos-pagados") || "[]") as string[]).filter((x) => x !== h)
      localStorage.setItem("hetna-proyectos-pagados", JSON.stringify([h, ...lista].slice(0, 50)))
    } catch {
      // sin localStorage sólo dura esta visita
    }
    setAvisoMaquila((a) => (/^Las etiquetas vienen/.test(a) ? "" : a))
  }, [clavePaso2])

  // ---- barra de arriba ----
  const barra = (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b border-[#1F2937] bg-[#0B0F15] px-3">
      {modos ?? (
        <LocalizedClientLink href="/cam/muebles" className="flex items-center gap-2 text-[14px] font-black tracking-wide text-white">
          <span className="rounded-[6px] bg-[#FF6A1A] px-1.5 py-0.5 text-[12px] text-black">HETNA</span>
          <span className="hidden xl:inline">Muebles</span>
        </LocalizedClientLink>
      )}
      <nav className="flex items-center gap-1" aria-label="Pasos">
        {([[1, "1 · Diseñar", "Diseñar"], [2, "2 · Piezas y fabricar", "Piezas"]] as const).map(([n, t, corto]) => (
          <button key={n} type="button" onClick={() => setPaso(n)} disabled={n === 2 && !nMuebles} aria-current={paso === n ? "step" : undefined} className={`whitespace-nowrap rounded-[8px] px-2.5 py-1.5 text-[13px] font-semibold sm:px-3 ${paso === n ? "max-sm:hidden " : ""}${paso === n ? "bg-[#FF6A1A] text-black" : "text-[#C9D2E0] hover:bg-[#1C2431]"} disabled:opacity-40`}>
            <span className="xl:hidden">{n === 2 && paso === 1 ? <><span className="sm:hidden">{corto} →</span><span className="hidden sm:inline">{corto}</span></> : n === 1 && paso === 2 ? <><span className="sm:hidden">← {corto}</span><span className="hidden sm:inline">{corto}</span></> : corto}</span>
            <span className="hidden xl:inline">{t}</span>
          </button>
        ))}
      </nav>
      <button type="button" onClick={descargarPdf} disabled={!nMuebles || haciendoPdf} className="whitespace-nowrap rounded-[8px] px-2 py-1.5 text-[13px] font-semibold text-[#C9D2E0] hover:bg-[#1C2431] disabled:opacity-40" title="Descarga un PDF con el 3D, los muebles, acabados y el precio aproximado">
        {haciendoPdf ? "PDF…" : "PDF ↓"}
      </button>
      <button type="button" data-testid="descargar-render" onClick={descargarRender} disabled={!nMuebles || haciendoRender} className="hidden whitespace-nowrap rounded-[8px] px-2 py-1.5 text-[13px] font-semibold text-[#C9D2E0] hover:bg-[#1C2431] disabled:opacity-40 lg:block" title="Descarga una imagen PNG grande del 3D, limpia, para mostrar el diseño">
        {haciendoRender ? "Render…" : "Render ↓"}
      </button>
      <button type="button" onClick={descargarEtiquetas} disabled={!nMuebles || armandoArchivos} className="hidden whitespace-nowrap rounded-[8px] px-2 py-1.5 text-[13px] font-semibold text-[#C9D2E0] hover:bg-[#1C2431] disabled:opacity-40 lg:block" title="Lista de corte y una etiqueta con número y QR por pieza, para hojas de etiquetas carta (30 por hoja, 2 5/8 × 1 pulgada). Se activa al bajar los archivos del proyecto.">
        Etiquetas ↓
      </button>
      <Proyectos nombre={nombre} cambiarNombre={setNombre} doc={doc} proyectoId={proyectoId} marcar={setProyectoId} abrir={abrirProyecto} />
      <input value={nombre} onChange={(e) => setNombre(e.target.value.slice(0, 60))} className="hidden w-40 min-w-0 rounded-[8px] border border-transparent bg-transparent px-2 py-1 text-[13px] text-white hover:border-[#2A3546] focus:border-[#FF6A1A] focus:outline-none xl:block" aria-label="Nombre del proyecto" />
      <div className="ml-auto flex items-center gap-3">
        {paso === 1 && (
          <div className="text-right leading-tight" title={LEYENDA_REFERENCIA}>
            <div className="hidden whitespace-nowrap text-[10px] font-semibold uppercase tracking-wide text-[#8A97AB] xl:block">Tableros y herrajes, aprox.</div>
            <div className="whitespace-nowrap text-[14px] font-black text-white sm:text-[16px]" data-precio>{pesos(precio.total)}</div>
          </div>
        )}
        {avisoMaquila && <span className="max-w-[16rem] text-[11px] leading-tight text-[#FFCF9E]" role="status">{avisoMaquila}</span>}
        {paso === 1 && (
          <button type="button" onClick={mandarAMaquilar} disabled={!nMuebles || m.errores.length > 0 || armandoArchivos} className="whitespace-nowrap rounded-[10px] border border-[#19B374] px-3 py-2 text-[13px] font-bold text-[#5FE0A6] hover:bg-[#0F2A1E] disabled:opacity-40" title={m.errores.length ? "Corrige los avisos del proyecto para mandarlo" : "Manda tu proyecto acomodado en hojas a los talleres de tu ciudad: te mandan su precio y eliges"}>
            {armandoArchivos ? "Preparando…" : "Mandar a maquilar"}
          </button>
        )}
        {paso === 1 && (
          <button type="button" onClick={() => setPaso(2)} disabled={!nMuebles} className="hidden rounded-[10px] bg-[#FF6A1A] whitespace-nowrap px-3 py-2 text-[13px] font-bold text-black hover:bg-[#FF8A3D] disabled:opacity-40 xl:block">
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
    // dentro del CAM: toda la pantalla menos su barra de arriba (57 px). En celular esa barra trae los
    // modos del CAM en dos renglones (138 px), y debajo de md queda la barra del sitio abajo (~60 px).
    <div className="flex h-[calc(100dvh-200px)] min-h-[480px] flex-col overflow-hidden sm:h-[calc(100dvh-120px)] md:h-[calc(100dvh-57px)]">
      {barra}
      {inicialPaso2 && (
        <div className={paso === 2 ? "min-h-0 flex-1 overflow-auto" : "hidden"}>
          <GeneradorTableros
            key={clavePaso2}
            alPagar={alPagarPaso2}
            claveAlias={huellaDiseno(clavePaso2)}
            alClave={setClaveCobroPaso2}
            enfoque="cocina"
            sinBiblioteca
            inicial={inicialPaso2!}
            cabecera={
              <div className="flex flex-wrap items-center gap-2 text-[13px] text-[#C9D2E0]">
                <button type="button" onClick={() => setPaso(1)} className="rounded-[8px] bg-[#1C2431] px-3 py-1.5 font-semibold hover:bg-[#243045]">← Volver a diseñar</button>
                <span>
                  {nombre}: {nMuebles} {nMuebles === 1 ? "mueble" : "muebles"}, {m.piezas.length} piezas. Aquí ves cada pieza, el acomodo en hojas y las descargas{paredes.length > 1 ? " (las paredes se ven una tras otra, como se fabrican)" : ""}. Si cambias el diseño, lo que ajustes aquí se rehace.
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
        style={{ "--cols": ["52px", paneles.verIzq && `min(${paneles.izq}px, 22vw)`, "minmax(0,1fr)", paneles.verDer && `min(${paneles.der}px, 26vw)`].filter(Boolean).join(" ") } as React.CSSProperties}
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
          <div className="flex flex-wrap gap-1 border-b border-[#1F2937] p-2" role="tablist" aria-label="Tipo de mueble">
            {TABS.map((t) => (
              <button key={t.id} type="button" role="tab" aria-selected={tab === t.id && !buscar} onClick={() => { setTab(t.id); setBuscar("") }} className={`flex-1 whitespace-nowrap rounded-[8px] px-2 py-1.5 text-[12px] font-semibold ${tab === t.id && !buscar ? "bg-[#1C2431] text-white" : "text-[#8A97AB] hover:text-white"}`}>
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
            {verAccesorios && (
              <section className="mb-3">
                <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[#8A97AB]">Accesorios (no se fabrican)</h3>
                {tab === "accesorios" && (
                  <div className="mb-2 grid grid-cols-1 gap-1.5" aria-label="Filtros de accesorios">
                    <select aria-label="Categoría" value={filtroAcc.categoria} onChange={(e) => setFiltroAcc((f) => ({ ...f, categoria: e.target.value as FiltroAcc["categoria"] }))} className={CAMPO}>
                      <option value="">Todas las categorías</option>
                      {CATEGORIAS_ACC.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <select aria-label="Tamaño" value={filtroAcc.tamano} onChange={(e) => setFiltroAcc((f) => ({ ...f, tamano: e.target.value as FiltroAcc["tamano"] }))} className={CAMPO}>
                      <option value="">Cualquier tamaño</option>
                      <option value="chico">Chico (menos de 90 cm)</option>
                      <option value="mediano">Mediano</option>
                      <option value="grande">Grande (más de 170 cm)</option>
                    </select>
                    <select aria-label="Color" value={filtroAcc.color} onChange={(e) => setFiltroAcc((f) => ({ ...f, color: e.target.value }))} className={CAMPO}>
                      <option value="">Cualquier color</option>
                      {COLORES_ACC.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                    </select>
                  </div>
                )}
                {accesorios.length === 0 ? (
                  <p className="text-[11px] text-[#8A97AB]">Ninguno cumple esos filtros.{" "}<button type="button" className="underline" onClick={() => { setFiltroAcc(FILTRO_ACC_VACIO); setBuscar("") }}>Quitar filtros</button></p>
                ) : (
                  <div className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-1.5">
                    {accesorios.map((a) => (
                      <button key={a.id} type="button" draggable onDragStart={(e) => e.dataTransfer.setData("text/x-modelo", a.id)} onClick={() => agregar(a.id)} className="flex flex-col items-center gap-1 rounded-[10px] border border-dashed border-[#2A3546] p-2 text-center hover:border-[#FF6A1A]" title={`${a.nombre}: ${a.medidas.ancho} × ${a.medidas.alto} × ${a.medidas.fondo} mm. Sólo para ver el cuarto amueblado: no se fabrica ni se cobra.`}>
                        <span className="h-5 w-5 rounded-full border border-[#2A3546]" style={{ background: a.color }} aria-hidden />
                        <span className="text-[11px] font-semibold leading-tight text-white">{a.nombre}</span>
                        <span className="text-[10px] text-[#8A97AB]">{a.medidas.ancho / 10} × {a.medidas.fondo / 10} cm · {tamanoDe(a)}</span>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            )}
            {tab === "accesorios" && (
              <AccesoriosProveedor
                locale={locale || "mx"}
                filtro={{ ...filtroAcc, texto: buscar }}
                onElegir={(a) => {
                  const it = itemDeProveedor(a, paredAgregar)
                  if (!it) return
                  cambiar((xs) => [...xs, it], it.id)
                  setAjustar((n) => n + 1)
                  verVisor()
                }}
              />
            )}
            {(tab !== "accesorios" || buscar.trim()) && modelos.map(([g, lista]) => (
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
            {tab === "cocina" && !buscar.trim() && (
              <section className="mb-3">
                <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[#8A97AB]">Cocción</h3>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-1.5">
                  {MODELOS_COCCION.map(([id, ayuda]) => {
                    const noVa = paredAgregar === "isla" && modeloDe(id)?.base === "alto"
                    return (
                      <button
                        key={id}
                        type="button"
                        draggable={!noVa}
                        disabled={noVa}
                        onDragStart={(e) => e.dataTransfer.setData("text/x-modelo", id)}
                        onClick={() => agregar(id)}
                        className="rounded-[10px] border border-[#2A3546] p-2 text-[11px] font-semibold text-[#C9D2E0] hover:border-[#FF6A1A] disabled:opacity-35 disabled:hover:border-[#2A3546]"
                        title={noVa ? "La isla no lleva muebles de pared (la campana de isla va colgada del techo)" : ayuda}
                      >
                        {modeloDe(id)?.nombre}
                      </button>
                    )
                  })}
                </div>
              </section>
            )}
            {tab !== "accesorios" && (<section className="mb-3">
              <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[#8A97AB]">Espacios</h3>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-1.5">
                <button type="button" onClick={() => agregar(HUECO)} className="rounded-[10px] border border-dashed border-[#2A3546] p-2 text-[11px] font-semibold text-[#C9D2E0] hover:border-[#FF6A1A]" title="Hueco para el refri, la estufa o la lavadora">
                  Espacio libre (piso)
                </button>
                <button type="button" onClick={() => agregar(RELLENO)} className="rounded-[10px] border border-dashed border-[#2A3546] p-2 text-[11px] font-semibold text-[#C9D2E0] hover:border-[#FF6A1A]" title="Tira de ajuste entre el último mueble de piso y la pared">
                  Relleno de ajuste (piso)
                </button>
                <button type="button" onClick={() => agregar(RELLENO_ALTO)} className="rounded-[10px] border border-dashed border-[#2A3546] p-2 text-[11px] font-semibold text-[#C9D2E0] hover:border-[#FF6A1A]" title="Tira de ajuste entre el último alto y la pared">
                  Relleno de ajuste (alto)
                </button>
                <button type="button" onClick={() => agregar(HUECO_ESCRITORIO)} className="rounded-[10px] border border-dashed border-[#2A3546] p-2 text-[11px] font-semibold text-[#C9D2E0] hover:border-[#FF6A1A]" title="Escritorio: hueco para la silla con la cubierta encima, entre dos cajoneras">
                  Hueco para la silla (escritorio)
                </button>
              </div>
            </section>
            )}
            {tab !== "accesorios" && (<section>
              <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[#8A97AB]">Plantillas</h3>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-1.5">
                {PLANTILLAS.map(([k, t]) => (
                  <button key={k} type="button" onClick={() => usarPlantilla(k, t)} className="rounded-[10px] border border-[#1F2937] bg-[#121923] p-2 text-[11px] font-semibold text-white hover:border-[#FF6A1A]">{t}</button>
                ))}
                <button type="button" onClick={() => {
                    cambiarDoc(() => ({ items: [] }), null)
                    reiniciarVista([])
                  }} className="rounded-[10px] border border-[#1F2937] bg-[#121923] p-2 text-[11px] font-semibold text-white hover:border-[#FF6A1A]">Empezar vacío</button>
              </div>
            </section>)}
          </div>
        </aside>

        {/* 3D y planos */}
        <div
          ref={visor}
          className={`relative order-1 h-[42vh] shrink-0 md:h-[58vh] bg-[#0D1015] lg:order-none lg:h-auto ${arrastrando ? "outline outline-2 -outline-offset-2 outline-[#FF6A1A]" : ""}`}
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
              seleccion={idxPieza}
              resaltar={resaltar}
              rayosX={rayosX}
              cotas={!sel}
              ajustar={ajustar}
              colocacion={escena.colocacion}
              ambiente={ambiente}
              capturar={captura}
              alSeleccionar={(i) => {
                const p = i === null ? null : m.piezas.find((x) => x.indice === i)
                const id = p ? itemDeNombre(escena, p.nombre) : null
                const it = id ? itemPorId.get(id) : null
                elegir(id)
                // un clic: la pieza (si es del mueble; las que no son de ninguno, como la cubierta, eligen nada)
                if (it && p) setPzSel(nombreEnMueble(escena, it, p.nombre))
              }}
              arrastreMueble={arrastreMueble}
              alDobleClic={(i) => {
                const p = m.piezas.find((x) => x.indice === i)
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
                grosor={grosor}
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
          {sel && selModelo && pzSel && (
            <section className="mb-4 space-y-3 rounded-[12px] border border-[#FF6A1A]/60 bg-[#1A1410] p-3" aria-label="Pieza elegida">
              <div>
                <p className="text-[11px] uppercase tracking-wide text-[#FF8A3D]">Pieza</p>
                <h2 className="text-[15px] font-bold text-white">{pzSel}</h2>
                {tableroSel && (
                  <p className="text-[11px] text-[#8A97AB]">
                    {(() => {
                      const d = [tableroSel.x1 - tableroSel.x0, tableroSel.y1 - tableroSel.y0, tableroSel.z1 - tableroSel.z0].map((v) => Math.round(v))
                      const g = Math.min(...d)
                      const [a, b] = d.filter((_, k) => k !== d.indexOf(g)).sort((u, v) => v - u)
                      return `${a} × ${b} mm · ${g} mm de grueso · ${materialDe(tableroSel.material || material).nombre}`
                    })()}
                  </p>
                )}
                <p className="text-[11px] text-[#8A97AB]">Doble clic en el 3D (o «Todo el mueble») para elegir el mueble completo.</p>
              </div>
              <div>
                <span className={SUBTITULO}>Color de esta pieza</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {coloresGrosor.map((x) => (
                    <button key={x.id} type="button" onClick={() => ajustarPieza(pzSel, { ...sel.piezas?.[pzSel], material: x.id })} aria-pressed={sel.piezas?.[pzSel]?.material === x.id} title={x.nombre} aria-label={`${x.nombre} para esta pieza`} className={`h-7 w-7 rounded-full border-2 ${sel.piezas?.[pzSel]?.material === x.id ? "border-[#FF6A1A]" : "border-[#2A3546]"}`} style={{ background: x.color }} />
                  ))}
                  {sel.piezas?.[pzSel]?.material && (
                    <button type="button" onClick={() => ajustarPieza(pzSel, { ...sel.piezas?.[pzSel], material: undefined })} className="rounded-[8px] px-2 py-1 text-[11px] text-[#C9D2E0] underline hover:text-white">
                      Como el mueble
                    </button>
                  )}
                </div>
              </div>
              {piezaSel && materialDe(piezaSel.material).canto && (
                <CantoPieza
                  pieza={piezaSel}
                  aMano={!!sel.piezas?.[pzSel]?.canto}
                  cambiar={(canto) => ajustarPieza(pzSel, { ...sel.piezas?.[pzSel], canto })}
                />
              )}
              {piezaSel && !materialDe(piezaSel.material).canto && sel.piezas?.[pzSel]?.canto && (
                <p className="text-[11px] leading-snug text-[#8A97AB]">
                  {materialDe(piezaSel.material).nombre} no lleva canto de PVC: el canto que escogiste se guarda para cuando cambies a melamina.{" "}
                  <button type="button" onClick={() => ajustarPieza(pzSel, { ...sel.piezas?.[pzSel], canto: undefined })} className="underline hover:text-white">Quitarlo</button>
                </p>
              )}
              <div className="flex flex-wrap gap-1.5">
                <button type="button" onClick={() => setPzSel(null)} className="rounded-[8px] border border-[#2A3546] px-2.5 py-1.5 text-[12px] font-semibold text-[#C9D2E0] hover:border-[#FF6A1A]">
                  Todo el mueble
                </button>
                <button
                  type="button"
                  onClick={() => {
                    ajustarPieza(pzSel, { ...sel.piezas?.[pzSel], quitar: true })
                    setPzSel(null)
                  }}
                  className="rounded-[8px] border border-[#2A3546] px-2.5 py-1.5 text-[12px] font-semibold text-[#FF8A80] hover:border-[#FF8A80]"
                  title="No se corta ni se arma (se puede regresar desde el mueble)"
                >
                  Quitar pieza
                </button>
              </div>
            </section>
          )}
          {sel && selModelo ? (
            <section className="mb-5 space-y-3">
              <div>
                <h2 className="text-[15px] font-bold text-white">{selModelo.nombre}</h2>
                <p className="text-[11px] text-[#8A97AB]">{filaDe(sel) === "pared" ? "Va colgado en la pared" : "Va en el piso"}</p>
                {alEditarSolo && puedeEditarSolo(sel) && (() => { const pierde = perdidasAlEditarSolo(sel); return (
                  <div className="mt-2">
                    <button type="button" data-testid="editar-solo" onClick={() => alEditarSolo(sel, doc.material)} className="rounded-[8px] border border-[#2A3546] px-2.5 py-1 text-[12px] font-semibold text-[#C9D2E0] hover:border-[#FF6A1A] hover:text-white">
                      Editar solo este mueble
                    </button>
                    <p className="mt-1 text-[11px] text-[#8A97AB]">
                      Abre una copia en «Un mueble» (con sus medidas, frente y material); esta pieza se queda en el cuarto.
                      {pierde.length > 0 && ` No viaja: ${pierde.join(", ")}.`}
                    </p>
                  </div>
                ) })()}
              </div>
              {paredes.length > 1 && (
                <div>
                  <span className={SUBTITULO}>Pared</span>
                  {chipsPared(paredDe(sel), (p) => { editar({ pared: p === "A" ? undefined : p, separacion: undefined }); setParedActiva(p); setParedFrente(p) }, "Pared del mueble", filaDe(sel) === "pared")}
                </div>
              )}
              <div className="grid grid-cols-1 gap-2">
                <Medida etiqueta="Ancho" valor={sel.ancho} min={esRelleno(sel.modelo) ? ANCHO_MIN_RELLENO : 150} max={maxAncho(sel.modelo)} cambiar={(n) => editar({ ancho: n })} />
                <Medida etiqueta="Alto" valor={sel.alto} min={200} max={2600} cambiar={(n) => editar({ alto: n })} />
                <Medida etiqueta="Fondo" valor={sel.fondo} min={150} max={900} cambiar={(n) => editar({ fondo: n })} />
                <Medida etiqueta={paredDe(sel) === "izq" ? "Espacio a su derecha" : "Espacio a su izquierda"} valor={sel.separacion || 0} min={0} max={3000} cambiar={(n) => editar({ separacion: n || undefined })} />
                <p className="text-[11px] leading-snug text-[#8A97AB]">En la Planta o el Frente arrastra el mueble a lo largo de su pared: se pega solo a sus vecinos y a la esquina.</p>
              </div>
              {sel.oferta && <CompraAccesorio oferta={sel.oferta} locale={locale || "mx"} />}
              {esAccesorio(sel.modelo) && (
                <div>
                  <span className={SUBTITULO}>Color</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {COLORES_ACC.map((x) => (
                      <button key={x.id} type="button" onClick={() => editar({ color: x.hex })} aria-pressed={hexValido(sel.color)?.toLowerCase() === x.hex.toLowerCase()} title={x.nombre} aria-label={x.nombre} className={`h-7 w-7 rounded-full border-2 ${hexValido(sel.color)?.toLowerCase() === x.hex.toLowerCase() ? "border-[#FF6A1A]" : "border-[#2A3546]"}`} style={{ background: x.hex }} />
                    ))}
                    {sel.color && <button type="button" onClick={() => editar({ color: undefined })} className="rounded-[8px] px-2 py-1 text-[11px] text-[#C9D2E0] underline hover:text-white">Color de inicio</button>}
                  </div>
                  <p className="mt-1 text-[11px] text-[#8A97AB]">{sel.oferta ? "El diseño no lo cobra: se compra aparte con el botón de arriba. No se fabrica ni lleva piezas." : "Accesorio: sólo para ver el cuarto amueblado. No se fabrica, no lleva piezas y no se cobra."}</p>
                </div>
              )}
              {!sinCaja(sel.modelo) && (
                <div>
                  <span className={SUBTITULO}>Color de este mueble</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {coloresGrosor.map((x) => (
                      <button key={x.id} type="button" onClick={() => editar({ material: x.id })} aria-pressed={sel.material === x.id} title={x.nombre} aria-label={`${x.nombre} para este mueble`} className={`h-7 w-7 rounded-full border-2 ${sel.material === x.id ? "border-[#FF6A1A]" : "border-[#2A3546]"}`} style={{ background: x.color }} />
                    ))}
                    {sel.material && (
                      <button type="button" onClick={() => editar({ material: undefined })} className="rounded-[8px] px-2 py-1 text-[11px] text-[#C9D2E0] underline hover:text-white">
                        Como el proyecto
                      </button>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] text-[#8A97AB]">Toca una pieza en el 3D para cambiarle el color o quitarla.</p>
                  {(() => {
                    const quitadas = Object.entries(sel.piezas || {}).filter(([, a]) => a.quitar).map(([n]) => n)
                    return quitadas.length ? (
                      <div className="mt-2 rounded-[8px] border border-[#2A3546] p-2">
                        <p className="text-[11px] text-[#C9D2E0]">Piezas quitadas: {quitadas.join(", ")}</p>
                        <button type="button" onClick={() => {
                            const quedan = Object.fromEntries(Object.entries(sel.piezas || {}).flatMap(([n, a]) => (a.material ? [[n, { material: a.material }]] : [])))
                            editar({ piezas: Object.keys(quedan).length ? quedan : undefined })
                          }} className="mt-1 text-[11px] font-semibold text-[#FF8A3D] underline">
                          Regresarlas
                        </button>
                      </div>
                    ) : null
                  })()}
                </div>
              )}
              {!sinCaja(sel.modelo) && (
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
                    <>
                      <Contador etiqueta="Repisas" valor={sel.repisasEn ? sel.repisasEn.length : efectivo!.repisas} min={0} max={8} cambiar={(n) => editar({ repisas: n, repisasEn: undefined })} />
                      <RepisasAMano alto={sel.alto} zs={sel.repisasEn} reparto={Array.from({ length: efectivo!.repisas }, (_, k) => Math.round(((k + 1) * sel.alto) / (efectivo!.repisas + 1)))} cambiar={(zs) => editar(zs ? { repisasEn: zs, repisas: zs.length } : { repisasEn: undefined })} />
                      {["puerta", "puertas", "nada"].includes(efectivo!.frente) && !efectivo!.cajonesInt && !opcionesModelo(selModelo, sel, grosor).colgador && (
                        <DivisionesAMano ancho={sel.ancho} xs={sel.divisionesX} cambiar={(xs) => editar({ divisionesX: xs ?? undefined })}  />
                      )}
                      {efectivo!.repisas > 0 && (
                        <label className="flex items-center gap-2 text-[12px] text-[#C9D2E0]">
                          <input type="checkbox" checked={efectivo!.movibles} onChange={(e) => editar({ movibles: e.target.checked })} className="h-4 w-4 accent-[#FF6A1A]" />
                          Repisas movibles (se suben o bajan sobre pijas)
                        </label>
                      )}
                    </>
                  )}
                  {selModelo.grupo === "Closet" && selModelo.base === "columna" && ["puerta", "puertas", "nada"].includes(efectivo!.frente) && (
                    <Contador etiqueta="Cajones por dentro" valor={efectivo!.cajonesInt} min={0} max={4} cambiar={(n) => editar({ cajonesInt: n })} />
                  )}
                  <label className="block">
                    <span className={SUBTITULO}>Herraje de este mueble</span>
                    <select
                      value={sel?.herraje || ""}
                      onChange={(e) => {
                        const id = e.target.value
                        const h = herrajesDoc.find((x) => x.id === id)
                        // los herrajes del cliente se guardan en el proyecto (para abrirlo en otro equipo)
                        cambiarDoc((d) => ({
                          items: d.items.map((it) => (it.id === sel?.id ? { ...it, herraje: id || undefined } : it)),
                          ...(h && herrajesLista.esMio(h.id) ? { herrajes: [h, ...(d.herrajes || []).filter((x) => x.id !== h.id)].slice(0, 12) } : {}),
                        }))
                      }}
                      className={CAMPO}
                      aria-label="Herraje de este mueble"
                    >
                      <option value="">Como el proyecto ({herrajeProyecto.nombre})</option>
                      {sel?.herraje && !herrajesDoc.some((h) => h.id === sel.herraje) && <option value={sel.herraje}>Herraje que ya no está (se usa el del proyecto)</option>}
                      {herrajesDoc.map((h) => (
                        <option key={h.id} value={h.id}>{h.nombre}{h.precio ? ` · $${h.precio}` : ""}</option>
                      ))}
                    </select>
                  </label>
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
              <span className={SUBTITULO}>Forma del cuarto</span>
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
              <span className={SUBTITULO}>Zoclo de la pared (rodapié)</span>
              <label className="mb-1.5 flex items-center gap-2 text-[13px] text-[#C9D2E0]">
                <input type="checkbox" checked={!!cuarto.zoclo} onChange={(e) => cambiarCuarto({ zoclo: e.target.checked ? { alto: 80, grueso: 12, solucion: "separar" } : undefined })} className="h-4 w-4 accent-[#FF6A1A]" />
                Las paredes tienen zoclo en el piso
              </label>
              {cuarto.zoclo && (
                <div className="space-y-1.5 rounded-[10px] border border-[#1F2937] bg-[#121923] p-2">
                  <div className="grid grid-cols-2 gap-1.5">
                    <Num etiqueta="Alto" valor={cuarto.zoclo.alto} min={10} max={300} cambiar={(n) => cambiarCuarto({ zoclo: { ...cuarto.zoclo!, alto: n } })} />
                    <Num etiqueta="Grueso" valor={cuarto.zoclo.grueso} min={1} max={60} cambiar={(n) => cambiarCuarto({ zoclo: { ...cuarto.zoclo!, grueso: n } })} />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Chip activo={cuarto.zoclo.solucion === "separar"} onClick={() => cambiarCuarto({ zoclo: { ...cuarto.zoclo!, solucion: "separar" } })}>Separar de la pared</Chip>
                    <Chip activo={cuarto.zoclo.solucion === "muesca"} onClick={() => cambiarCuarto({ zoclo: { ...cuarto.zoclo!, solucion: "muesca" } })}>Muesca en costados</Chip>
                  </div>
                  <p className="text-[11px] leading-snug text-[#8A97AB]">
                    {cuarto.zoclo.solucion === "separar"
                      ? "Los muebles de piso quedan separados de la pared lo que mide el zoclo de grueso; la cubierta llega hasta la pared y tapa el hueco."
                      : "Los costados de los muebles de piso llevan una muesca atrás, abajo (3 mm más grande que el zoclo), y quedan pegados a la pared."}
                  </p>
                </div>
              )}
            </div>
            <div>
              <button type="button" onClick={() => setVerReales((v) => !v)} aria-expanded={verReales} className="flex w-full items-center justify-between text-left">
                <span className={SUBTITULO}>Medidas reales (paredes chuecas)</span>
                <span className="text-[12px] text-[#8A97AB]">{verReales ? "▲" : "▼"}</span>
              </button>
              {verReales && (
                <div className="space-y-2">
                  <p className="text-[11px] leading-snug text-[#8A97AB]">
                    Mide cada pared en tres alturas y anota cuánto se sale de plomo. Se diseña con la medida más chica y te dice qué rellenos poner. Deja en 0 lo que no midas.
                  </p>
                  {(["A", "izq", "der"] as ParedReal[]).filter((p) => paredes.includes(p)).map((p) => {
                    const r = cuarto.reales?.[p] || {}
                    const v = variacionPared(r)
                    return (
                      <div key={p} className="rounded-[10px] border border-[#1F2937] bg-[#121923] p-2">
                        <div className="mb-1.5 flex items-baseline justify-between">
                          <span className="text-[12px] font-bold text-white">{NOMBRE_PARED[p]}</span>
                          {v > 0 && <span className={`text-[11px] ${v >= 5 ? "text-[#F5A524]" : "text-[#8A97AB]"}`}>varía {v} mm</span>}
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          <Num etiqueta="Abajo" valor={r.abajo || 0} min={0} max={12000} cambiar={(n) => cambiarReal(p, "abajo", n)} />
                          <Num etiqueta="A 90 cm" valor={r.medio || 0} min={0} max={12000} cambiar={(n) => cambiarReal(p, "medio", n)} />
                          <Num etiqueta="A 2 m" valor={r.arriba || 0} min={0} max={12000} cambiar={(n) => cambiarReal(p, "arriba", n)} />
                          <Num etiqueta="Desplome" valor={r.desplome || 0} min={-100} max={100} cambiar={(n) => cambiarReal(p, "desplome", n)} />
                          <Num etiqueta="Desnivel piso" valor={r.desnivel || 0} min={-100} max={100} cambiar={(n) => cambiarReal(p, "desnivel", n)} />
                          <Num etiqueta="Techo" valor={r.techo || 0} min={0} max={4000} cambiar={(n) => cambiarReal(p, "techo", n)} />
                        </div>
                      </div>
                    )
                  })}
                  <p className="text-[11px] leading-snug text-[#8A97AB]">
                    {paredes.length > 1 ? "Ancho: la del fondo de muro a muro; las de los lados, de la esquina al final. " : "Ancho: de muro a muro. "}
                    Desplome: cuántos mm se viene la pared hacia ti de abajo a arriba (negativo si se va hacia atrás). Desnivel: diferencia del piso de un extremo al otro. Techo: su punto más bajo en esa pared.
                  </p>
                </div>
              )}
            </div>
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
            <h2 className="text-[13px] font-bold uppercase tracking-wide text-[#C9D2E0]">Todo el proyecto</h2>
            <div>
              <span className={SUBTITULO}>Tablero</span>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Tipo de tablero">
                {TIPOS_TABLERO.map((t) => {
                  const activo = t.es(material)
                  return (
                    <Chip key={t.id} activo={activo} onClick={() => !activo && cambiarDoc(() => ({ material: t.id, grosor: grosorPara(t.id, grosor) }))} title={t.nota}>
                      {t.nombre}
                    </Chip>
                  )
                })}
              </div>
              <p className="mt-1 text-[11px] leading-snug text-[#8A97AB]">{TIPOS_TABLERO.find((t) => t.es(material))?.nota}</p>
            </div>
            <div>
              <span className={SUBTITULO}>Grosor de la estructura</span>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Grosor de la estructura">
                {(grosoresMat.length ? grosoresMat : [grosor]).map((g) => (
                  <Chip key={g} activo={grosor === g} onClick={() => grosor !== g && cambiarDoc(() => ({ grosor: g }))} title={`${g} mm`}>
                    {g} mm
                  </Chip>
                ))}
              </div>
              <p className="mt-1 text-[11px] leading-snug text-[#8A97AB]">Costados, piso, techo y repisas. El fondo va en HDF de 3 mm.</p>
            </div>
            {materialDe(material).canto && (
            <div>
              <span className={SUBTITULO}>Color</span>
              <div className="flex flex-wrap gap-1.5">
                {MATERIALES.filter((x) => x.canto).map((x) => (
                  <button key={x.id} type="button" onClick={() => cambiarDoc(() => ({ material: x.id, grosor: grosorPara(x.id, grosor) }))} aria-pressed={material === x.id} title={x.nombre} aria-label={x.nombre} className={`h-8 w-8 rounded-full border-2 ${material === x.id ? "border-[#FF6A1A]" : "border-[#2A3546]"}`} style={{ background: x.color }} />
                ))}
              </div>
              <p className="mt-1 text-[11px] text-[#8A97AB]">{materialDe(material).nombre}</p>
            </div>
            )}
            {!materialDe(material).canto && <p className="text-[11px] leading-snug text-[#8A97AB]">{materialDe(material).nombre}: sin canto de PVC. Las orillas se lijan y se pintan o barnizan.</p>}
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
            <div>
              <span className={SUBTITULO}>Herrajes y barrenos de las uniones</span>
              <BibliotecaHerrajes valor={herrajeProyecto} lista={herrajesLista} cambiar={(h) => cambiarDoc(() => ({ herraje: h }))} />
              <p className="mt-1 text-[11px] leading-snug text-[#8A97AB]">Los barrenos salen en el 3D y en el archivo; el herraje va en la lista de compra y en el precio. Cada mueble puede llevar otro.</p>
            </div>
            <label className="flex items-center gap-2 text-[13px] text-[#C9D2E0]">
              <input type="checkbox" checked={cubierta} onChange={(e) => cambiarDoc(() => ({ cubierta: e.target.checked }))} className="h-4 w-4 accent-[#FF6A1A]" />
              Cubierta de madera sobre los bajos
            </label>
            <Medida etiqueta="Altura de los altos (desde el piso)" valor={alturaAltos} min={900} max={2200} cambiar={(n) => cambiarDoc(() => ({ alturaAltos: n }))} />
          </section>
          {(escena.avisos.length > 0 || m.errores.length > 0 || avisosGrosor.length > 0) && (
            <section className="mt-4 space-y-1.5 border-t border-[#1F2937] pt-3" aria-label="Avisos">
              {[...m.errores, ...avisosGrosor, ...escena.avisos].map((a, i) => (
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
        {m.cantoMetros > 0 && <span title="Canto de PVC de las orillas marcadas (sin desperdicio). El enchapado lo cotiza el taller aparte."><b className="text-white">{m.cantoMetros} m</b> de canto</span>}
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


/** Repisas con la altura que se quiera (mm desde el piso del mueble): sin esto se reparten parejo. */
function RepisasAMano({ alto, zs, reparto, cambiar }: { alto: number; zs?: number[]; reparto: number[]; cambiar: (zs: number[] | null) => void }) {
  if (!zs)
    return (
      <button type="button" data-testid="repisas-a-mano" onClick={() => cambiar(reparto.length ? reparto : [Math.round(alto / 2)])} className="self-start rounded-md border border-[#2B3A55] px-2 py-1 text-[11px] font-semibold text-[#C9D2E0] hover:border-[#FF6A1A]">
        Poner cada repisa a la altura que quiera
      </button>
    )
  const poner = (i: number, v: number) => cambiar(zs.map((z, k) => (k === i ? Math.max(0, Math.min(alto, Math.round(v) || 0)) : z)).sort((a, b) => a - b))
  return (
    <div className="flex flex-col gap-1.5 rounded-md border border-[#2B3A55] p-2" data-testid="lista-repisas">
      <p className="text-[11px] leading-snug text-[#8A97AB]">Altura de cada repisa, en mm desde el piso del mueble. Si una no cabe o queda pegada a otra, al armar el mueble se mueve o se quita y sale un aviso.</p>
      {zs.map((z, i) => (
        <div key={i} className="flex items-center gap-2 text-[12px] text-[#C9D2E0]">
          <span className="w-16">Repisa {i + 1}</span>
          <input key={`${i}-${z}`} type="number" min={0} max={alto} step={10} defaultValue={z} aria-label={`Altura de la repisa ${i + 1} en mm`} onBlur={(e) => e.target.value !== "" && Number(e.target.value) !== z && poner(i, Number(e.target.value))} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} className="w-20 rounded bg-[#0F1829] px-2 py-1 text-right text-white" />
          <span>mm</span>
          <button type="button" aria-label={`Quitar la repisa ${i + 1}`} onClick={() => cambiar(zs.filter((_, k) => k !== i))} className="ml-auto text-[#FF6A1A]">
            Quitar
          </button>
        </div>
      ))}
      <div className="flex gap-2">
        {zs.length < 8 && (
          <button type="button" onClick={() => cambiar([...zs, Math.round(alto / 2)].sort((a, b) => a - b))} className="rounded-md border border-[#2B3A55] px-2 py-1 text-[11px] font-semibold text-[#C9D2E0] hover:border-[#FF6A1A]">
            + Agregar repisa
          </button>
        )}
        <button type="button" onClick={() => cambiar(null)} className="rounded-md px-2 py-1 text-[11px] text-[#8A97AB] underline">
          Repartirlas parejo
        </button>
      </div>
    </div>
  )
}

/** Divisiones verticales dentro del mueble: posición del centro de cada una, en mm desde el costado izquierdo. */
function DivisionesAMano({ ancho, xs, cambiar }: { ancho: number; xs?: number[]; cambiar: (xs: number[] | null) => void }) {
  const lista = xs ?? []
  const poner = (i: number, v: number) => cambiar(lista.map((x, k) => (k === i ? Math.max(0, Math.min(ancho, Math.round(v) || 0)) : x)).sort((a, b) => a - b))
  return (
    <div className="flex flex-col gap-1.5" data-testid="divisiones">
      {lista.length > 0 && <p className="text-[11px] leading-snug text-[#8A97AB]">Posición de cada división, en mm desde el costado izquierdo. Cada hueco lleva sus propias repisas.</p>}
      {lista.map((x, i) => (
        <div key={`${i}-${x}`} className="flex items-center gap-2 text-[12px] text-[#C9D2E0]">
          <span className="w-20">División {i + 1}</span>
          <input type="number" min={0} max={ancho} step={10} defaultValue={x} aria-label={`Posición de la división ${i + 1} en mm`} onBlur={(e) => e.target.value !== "" && Number(e.target.value) !== x && poner(i, Number(e.target.value))} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} className="w-20 rounded bg-[#0F1829] px-2 py-1 text-right text-white" />
          <span>mm</span>
          <button type="button" aria-label={`Quitar la división ${i + 1}`} onClick={() => cambiar(lista.filter((_, k) => k !== i).length ? lista.filter((_, k) => k !== i) : null)} className="ml-auto text-[#FF6A1A]">
            Quitar
          </button>
        </div>
      ))}
      {lista.length < 5 && (
        <button type="button" data-testid="agregar-division" onClick={() => cambiar([...lista, masLibre(ancho, lista)].sort((a, b) => a - b))} className="self-start rounded-md border border-[#2B3A55] px-2 py-1 text-[11px] font-semibold text-[#C9D2E0] hover:border-[#FF6A1A]">
          + Agregar división vertical
        </button>
      )}
    </div>
  )
}

/** Centro del hueco más ancho entre costados y divisiones (para que la nueva división no caiga sobre otra). */
function masLibre(ancho: number, xs: number[]): number {
  const p = [0, ...[...xs].sort((a, b) => a - b), ancho]
  let mejor = [0, ancho]
  for (let i = 0; i < p.length - 1; i++) if (p[i + 1] - p[i] > mejor[1] - mejor[0]) mejor = [p[i], p[i + 1]]
  return Math.round((mejor[0] + mejor[1]) / 2)
}
