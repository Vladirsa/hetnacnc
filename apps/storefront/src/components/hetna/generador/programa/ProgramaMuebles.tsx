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
import { usePantallaCompleta } from "@/components/hetna/cam/PantallaCompletaCam"
import dynamic from "next/dynamic"
import { useParams } from "next/navigation"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"

import { metrosDeCubierta, metrosLineales } from "@/lib/muebles/cobros"
import { marcarPaso, pasoPedido } from "@/lib/muebles/regreso"
import { claveDiseno as huellaDiseno } from "@/lib/generador/piezasTendidas"
import { type ReglasTaller, conReglas } from "@/lib/generador/reglasTaller"
import { opcionesCuarto, precioCuarto } from "@/lib/muebles/precioCuarto"

import { usePrecios } from "@/components/hetna/cam/muebles/CostoMueble"
import { useCubiertaAparte } from "@/components/hetna/cam/muebles/PrecioCliente"
import { useVersionMateriales } from "@/components/hetna/cam/muebles/useMisMateriales"
import { useHerramientaActiva } from "@/components/hetna/cam/activa-cam"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { opcionesModelo } from "@/lib/generador/bibliotecaCocina"
import { MATERIALES, materialDe, materialesPropios, muebleCompleto } from "@/lib/generador/componentes"
import { armarEscena, filaDe, esHueco, sinCaja, esRelleno, esCampana, esCoccion, PLANTILLAS, idNuevo, itemDeNombre, nombreEnMueble, deslizar, estirar as estirarItem, cambiosDeslizar, DERECHA_PLANTA, sentidoS, itemNuevo, modeloDe, NOMBRE_PARED, paredDe, plantilla, ESCENA_INICIO, type Abertura, type Cuarto, type MedidaReal, type ParedReal, type ItemEscena, type AjustePieza, type Pared, type Plantilla, escenaInicio } from "@/lib/generador/escenaMuebles"
import { FILTRO_ACC_VACIO, type FiltroAcc } from "@/lib/generador/accesorios"
import { esCocinaDeMuestra } from "@/lib/generador/muebleACuarto"
import { TABLEROS_INICIO } from "@/lib/generador/tableros"
import { herrajeDe } from "@/lib/generador/herrajes"
import { useHerrajes } from "../BibliotecaHerrajes"
import { mandarVariosAFabricar, slugArchivo } from "@/lib/generador/aCotizador"
import { avisarUso } from "@/lib/generador/uso"
import { avisosHojas, hojasParaFabricar, textoHojas } from "@/lib/generador/hojasFabricar"
import { LEYENDA_REFERENCIA } from "@/lib/cotizador/referencias-dueno"
import { partesDeMueble } from "@/lib/cotizador/partes-proyecto"
import type { AmbienteVista, ArrastreMueble, RectPantalla } from "../Mueble3D"
import type { DisenoInicial } from "../GeneradorTableros"
import { type AtajoCel, BarraAtajos, EncabezadoAtajo, pestanaDe } from "./AtajosCelular"
import { BTN, Chip } from "./controles"
import { Proyectos } from "./Proyectos"
import { useProyectosCuenta } from "./useProyectosCuenta"
import { fotoChica } from "./fotoChica"
import type { PropuestaInicio } from "@/lib/generador/inicioFacil"
import { InicioFacil, recordarInicio, tocaInicio } from "./InicioFacil"
import { DOC_INICIO, GROSORES_PROYECTO, GUARDADO, grosorPara, leerDoc, NOMBRE_INICIO, NOMBRE_NUEVO, type Doc, type Ficha } from "./docEstudio"
import { FaltaBarra, HojasBarra, PrecioBarra, usePrecioCuarto } from "./HojasCuarto"
import { PanelBiblioteca, TABS } from "./PanelBiblioteca"
import { CORTO_PARED, PanelPropiedades } from "./PanelPropiedades"
import { TarjetaMueble } from "./TarjetaMueble"

const Mueble3D = dynamic(() => import("../Mueble3D"), { ssr: false, loading: () => <div className="grid h-full place-items-center text-[13px] text-[#8A97AB]">Cargando el 3D…</div> })
const PlanoEscena = dynamic(() => import("./PlanoEscena"), { ssr: false })
const GeneradorTableros = dynamic(() => import("../GeneradorConPrecios").then((x) => x.GeneradorConPrecios), { ssr: false })

// pestaña de la biblioteca que va con un diseño: la del primer mueble que no es hueco
function tabDeItems(items: ItemEscena[]) {
  const grupo = items.map((it) => modeloDe(it.modelo)).find((m) => m && !sinCaja(m.id))?.grupo
  return grupo ? TABS.find((x) => (x.grupos as readonly string[]).includes(grupo))?.id : undefined
}
/** Los diseños con archivos ya pagados, para soltar sus etiquetas. */
function recordarPagado(h: string) {
  try {
    const lista = (JSON.parse(localStorage.getItem("hetna-proyectos-pagados") || "[]") as string[]).filter((x) => x !== h)
    localStorage.setItem("hetna-proyectos-pagados", JSON.stringify([h, ...lista].slice(0, 50)))
  } catch {
    // sin localStorage sólo dura esta visita
  }
}
type Vista = "3d" | "planta" | "frente"
const VISTAS: [Vista, string][] = [["3d", "3D"], ["planta", "Planta"], ["frente", "Frente"]]
const acotarPanel = (n: number) => Math.round(Math.max(200, Math.min(560, n)))
/** Tamaño de la tarjeta del mueble en computadora (px). */
const TARJETA = { ancho: 312, alto: 415 }


/**
 * El Estudio de Muebles (cuarto completo). Vive en el Laboratorio CAM (/cam/muebles, modo
 * «Cuarto completo»): "modos" es el selector de modos del CAM, que va en lugar de la marca.
 */
/** Un mueble que llega de «Un mueble» para meterse al cuarto (n cambia con cada envío). */
export type EntradaMueble = { n: number; item: ItemEscena }

export function ProgramaMuebles({ modos, entrada, alEditarSolo, reglasTaller, gruesoCanto = 0, alUnMueble }: { alUnMueble?: () => void; /** regla del taller: mm que descuenta al cortar en cada orilla con canto */ gruesoCanto?: number; modos?: React.ReactNode; /** las reglas del taller de «Un mueble»: aquí se usan si el proyecto lo pide */ reglasTaller?: ReglasTaller & { separacionCorte?: number }; entrada?: EntradaMueble | null; alEditarSolo?: (it: ItemEscena, materialDoc: string) => void } = {}) {
  const sinBarras = usePantallaCompleta() // pantalla completa del CAM: sin barra arriba, todo el alto
  const activa = useHerramientaActiva() // en el CAM, oculta mientras se usa otra herramienta
  const [doc, setDoc] = useState<Doc>(DOC_INICIO)
  const [pasado, setPasado] = useState<Doc[]>([])
  const [futuro, setFuturo] = useState<Doc[]>([])
  const { items, material, tirador, disenoFrente, cubierta, alturaAltos, cuarto, reglas, materialFrentes } = doc
  // los tableros propios del taller («Mis materiales»): al cambiar, se arma y se pinta de nuevo
  const vMat = useVersionMateriales()
  // grosor de la estructura: el escogido, si el material lo tiene (si no, el más cercano)
  const grosor = grosorPara(material, doc.grosor ?? ESCENA_INICIO.grosor)
  const grosoresMat = materialDe(material).grosores.filter((g) => GROSORES_PROYECTO.includes(g))
  // colores (con canto) que sí vienen en el grosor de la estructura
  const coloresGrosor = useMemo(() => [...MATERIALES, ...materialesPropios()].filter((x) => x.canto && x.grosores.includes(grosor)), [grosor, vMat])
  // muebles o piezas con un color que no viene en ese grosor
  const avisosGrosor = useMemo(() => {
    const malos = new Set<string>()
    for (const it of items) {
      for (const mt of [it.material, ...Object.values(it.piezas || {}).map((x) => x?.material)]) {
        if (mt && !materialDe(mt).grosores.includes(grosor)) malos.add(materialDe(mt).nombre)
      }
    }
    const deFrentes = materialFrentes && !materialDe(materialFrentes).grosores.includes(grosor) ? [`Frentes: ${materialDe(materialFrentes).nombre} no viene en ${grosor} mm. Escoge otro material para los frentes o cambia el grosor del cuerpo.`] : []
    return [...deFrentes, ...[...malos].map((n) => `${n} no viene en ${grosor} mm: cambia el color de ese mueble o el grosor del proyecto.`)]
  }, [items, grosor, vMat, materialFrentes])
  // herrajes de las uniones: el del proyecto (confirmat si no se escogió) y los que piden los muebles
  const herrajesLista = useHerrajes()
  const herrajeProyecto = doc.herraje || herrajeDe("confirmat")
  // los de este navegador mandan (con sus medidas al día); los guardados en el proyecto, si este navegador no los tiene
  const herrajesDoc = useMemo(() => [...herrajesLista.todos, ...(doc.herrajes || []).filter((h) => !herrajesLista.todos.some((x) => x.id === h.id))], [doc.herrajes, herrajesLista.todos])
  const [selId, setSelId] = useState<string | null>(null)
  // pieza elegida dentro del mueble elegido (por su nombre en el mueble): un toque elige el mueble; doble clic o «Cambiar una pieza», la pieza
  const [pzSel, setPzSel] = useState<string | null>(null)
  const [eligiendoPieza, setEligiendoPieza] = useState(false) // el próximo toque en el 3D elige una pieza
  // tarjeta del mueble elegido: junto a él en computadora, hoja de abajo en celular y tablet
  const [verTarjeta, setVerTarjeta] = useState(true)
  // celular y tableta: lo que se abrió con los atajos, debajo del 3D (la tarjeta del mueble cuenta como «Mueble»)
  const [atajo, setAtajo] = useState<AtajoCel | null>(null)
  const [amplio, setAmplio] = useState(false)
  const [angosto, setAngosto] = useState(false)
  const [lugarTarjeta, setLugarTarjeta] = useState<{ x: number; y: number } | null>(null)
  const ubicar = useRef<((indices: number[]) => RectPantalla | null) | null>(null)
  useEffect(() => {
    const q = window.matchMedia("(max-width: 1023px)")
    const f = () => setAngosto(q.matches)
    f()
    q.addEventListener("change", f)
    return () => q.removeEventListener("change", f)
  }, [])
  const [nombre, setNombre] = useState(NOMBRE_INICIO)
  const [proyectoId, setProyectoId] = useState<string | null>(null) // el proyecto guardado que está abierto
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("cocina")
  const [buscar, setBuscar] = useState("")
  const [filtroAcc, setFiltroAcc] = useState<FiltroAcc>(FILTRO_ACC_VACIO)
  const [vista, setVista] = useState<Vista>("3d")
  const [ajustar, setAjustar] = useState(0)
  const [rayosX, setRayosX] = useState(false)
  const [paso, setPaso] = useState<1 | 2>(1)
  // Resultados: «diseñó» es que la persona ya cambió algo del cuarto (hay qué deshacer)
  const yaCambio = pasado.length > 0
  useEffect(() => {
    if (yaCambio) avisarUso("diseno")
  }, [yaCambio])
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
  useEffect(() => marcarPaso("cuarto", paso), [paso])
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
        // de vuelta de entrar a la cuenta o de pagar: directo a bajar los archivos
        if (pasoPedido("cuarto") === 2 && g.items.some((x) => !sinCaja(x.modelo))) {
          setPaso(2)
          setTimeout(() => document.getElementById("descargar-mueble")?.scrollIntoView({ block: "center" }), 1500)
        }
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
  const escena = useMemo(() => {
    const e = conReglas(reglas, () => armarEscena(items, { ...ESCENA_INICIO, grosor, cubierta, alturaAltos, cuarto, materialFrentes }))
    // los tableros llevan las reglas: el paso 2 rearma los barrenos con las mismas
    return reglas ? { ...e, tableros: e.tableros.map((x) => ({ ...x, reglas })) } : e
  }, [items, grosor, cubierta, alturaAltos, cuarto, reglas, materialFrentes])
  const paredes = escena.paredes
  const paredAgregar: Pared = paredes.includes(paredActiva) ? paredActiva : "A"
  const m = useMemo(
    () => muebleCompleto(escena.tableros, { ...TABLEROS_INICIO, union: "biblioteca", herraje: herrajeProyecto, herrajes: herrajesDoc, grosor, varios: true, material, tirador, disenoFrente }),
    [escena, grosor, material, tirador, disenoFrente, herrajeProyecto, herrajesDoc, vMat],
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
  // los precios del taller (los mismos de Un mueble); se releen al volver del paso 2, que también los cambia
  const { precios, poner: ponerPrecio } = usePrecios(`cuarto-${paso}`)
  // una sola cuenta: las hojas del acomodo real, con las reglas de corte del taller; si cobra otra cubierta, sin la de madera
  const otraCubierta = useCubiertaAparte()
  const sinCubierta = otraCubierta && metrosDeCubierta(escena.cubiertas) > 0
  const corte = { gruesoCanto, separacion: reglasTaller?.separacionCorte, sinCubierta }
  const { precio, calculando, alDia: precioAlDia } = usePrecioCuarto(m, precios, corte)
  // «Llenar la pared»: lo que cuesta cada cocina propuesta, con lo mismo que ya está escogido en el proyecto
  const costoDe = (its: ItemEscena[], cu: Cuarto, mat?: string) => {
    const e = conReglas(reglas, () => armarEscena(its, { ...ESCENA_INICIO, grosor, cubierta, alturaAltos, cuarto: cu, materialFrentes: mat ? undefined : materialFrentes }))
    const x = precioCuarto(muebleCompleto(e.tableros, { ...TABLEROS_INICIO, union: "biblioteca", herraje: herrajeProyecto, herrajes: herrajesDoc, grosor, varios: true, material: mat ?? material, tirador, disenoFrente }), precios, { ...corte, sinCubierta: otraCubierta && metrosDeCubierta(e.cubiertas) > 0 })
    return { muebles: its.filter((i) => !sinCaja(i.modelo)).length, hojas: x.hojas, total: x.total, faltan: x.faltan }
  }
  const ambiente: AmbienteVista = useMemo(() => ({ muros: escena.muros, vidrios: escena.vidrios, aparatos: escena.aparatos }), [escena])

  // ---- cambios con deshacer (todo el diseño: muebles, colores y cuarto) ----
  const cambiarDoc = useCallback(
    (f: (d: Doc) => Partial<Doc>, nuevaSel?: string | null) => {
      setPasado((h) => [...h.slice(-60), doc])
      setFuturo([])
      const nuevo = { ...doc, ...f(doc) }
      // frentes iguales al cuerpo es lo mismo que no escogerlos (así lo deja también leerDoc)
      if (!nuevo.materialFrentes || nuevo.materialFrentes === nuevo.material) delete nuevo.materialFrentes
      setDoc(nuevo)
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
    setEligiendoPieza(false)
    setVerTarjeta(true)
    // tocar un mueble enseña su tarjeta; si ya se estaba en todas sus opciones, ahí se queda
    if (id) setAtajo((a) => (a === "mueble" ? a : null))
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
  // dónde va la tarjeta: al lado del mueble donde quepa sin taparlo; se queda quieta mientras se edita
  const sinLugar = !selId || vista !== "3d" || paso !== 1 || angosto
  const piezasRef = useRef(piezasDe)
  piezasRef.current = piezasDe
  useEffect(() => {
    if (sinLugar || !selId) return setLugarTarjeta(null)
    const poner = () => {
      const r = ubicar.current?.(piezasRef.current[selId] || [])
      if (!r || r.ancho < TARJETA.ancho * 2) return setLugarTarjeta(null) // no cabe: se queda la barra de siempre
      const der = r.ancho - r.x1, izq = r.x0
      const x = der >= TARJETA.ancho + 24 || der >= izq ? Math.min(r.x1 + 14, r.ancho - TARJETA.ancho - 8) : Math.max(8, r.x0 - 14 - TARJETA.ancho)
      const y = Math.max(x < 260 ? 52 : 8, Math.min((r.y0 + r.y1 - TARJETA.alto) / 2, r.alto - TARJETA.alto - 8))
      setLugarTarjeta({ x, y })
    }
    const t = setTimeout(poner, 60) // el 3D ya con el mueble nuevo y la cámara en su lugar
    window.addEventListener("resize", poner)
    return () => {
      clearTimeout(t)
      window.removeEventListener("resize", poner)
    }
  }, [sinLugar, selId, paneles.verIzq, paneles.verDer])
  const conTarjeta = verTarjeta && (angosto || !!lugarTarjeta)
  const masOpciones = () => {
    setVerTarjeta(false)
    setPaneles((p) => ({ ...p, verDer: true }))
    if (angosto) setAtajo("mueble")
  }
  const agregar = (modelo: string) => {
    const it = itemNuevo(modelo, paredAgregar)
    if (!it) return
    // en celular la hoja taparía la biblioteca y no se podrían agregar varios seguidos
    setVerTarjeta(!angosto)
    setPzSel(null)
    setEligiendoPieza(false)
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
        if (eligiendoPieza) setEligiendoPieza(false)
        else if (pzSel) setPzSel(null)
        else setSelId(null)
      }
    }
    window.addEventListener("keydown", tecla)
    return () => window.removeEventListener("keydown", tecla)
  })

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
  const abrirProyecto = (p: { id: string | null; nombre: string; doc: Doc; ficha?: Ficha }) => {
    // lo que ya se pagó en otro equipo también suelta aquí sus etiquetas
    if (p.ficha?.arch) recordarPagado(p.ficha.arch)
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

  // «Tres preguntas y listo»: la primera vez, o al pedirlo
  const [inicio, setInicio] = useState<"" | "primera" | "pedido">("")
  useEffect(() => { if (tocaInicio()) setInicio("primera") }, [])
  const cerrarInicio = () => { recordarInicio(); setInicio("") }
  const usarInicio = (p: PropuestaInicio, mat: string, titulo: string) => {
    const d = { items: p.items, cuarto: p.cuarto, material: mat, materialFrentes: undefined }
    // con un proyecto guardado abierto, esto es otro proyecto: aquél se queda como estaba
    if (proyectoId) abrirProyecto({ id: null, nombre: titulo, doc: { ...DOC_INICIO(), ...d } })
    else { cambiarDoc(() => d, null); setNombre(titulo); reiniciarVista(p.items) }
    setPaso(1)
    cerrarInicio()
  }

  const captura = useRef<((opc?: { ancho: number }) => string | null) | null>(null)
  const [haciendoRender, setHaciendoRender] = useState(false)
  // ---- mandar a maquilar: la cocina acomodada en hojas (un DXF por hoja) a la solicitud,
  // donde salen los talleres de su ciudad ordenados por cercanía y calificación ----
  const { locale } = useParams<{ locale: string }>()
  const [avisoMaquila, setAvisoMaquila] = useState("")
  const [armandoArchivos, setArmandoArchivos] = useState(false)
  // el mismo acomodo del costo: cada tablero en su hoja de compra
  const hojasProyecto = () => hojasParaFabricar(m.piezas, { proyecto: nombre, numeros: true, ...opcionesCuarto(precios, corte) })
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
  // Cotizar: la cotización se crea en el Cotizador del taller, desde «Precio al cliente» (pestaña Costo).
  // Ya no hay PDF de presupuesto propio. El número es la hora del toque: así el panel la atiende aunque se acabe de montar.
  const [irACotizar, setIrACotizar] = useState(0)
  const cotizar = () => {
    setPaso(1)
    setPaneles((x) => ({ ...x, verDer: true }))
    if (angosto) setAtajo("costo")
    setIrACotizar(Date.now())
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
  // de qué tamaño es el cuarto, para cobrar por mueble y por metro (sin aparatos ni huecos): una sola cuenta para los dos pasos
  const baseCobro = {
    muebles: nMuebles,
    metros: metrosLineales(items.filter((x) => !sinCaja(x.modelo) || esRelleno(x.modelo)).flatMap((x) => escena.lugar[x.id] ?? [])),
    metrosCubierta: metrosDeCubierta(escena.cubiertas),
  }
  // «Mis proyectos»: con sesión, cada cambio se guarda solo en la cuenta
  const cuenta = useProyectosCuenta({
    doc,
    nombre,
    proyectoId,
    cargado,
    marcar: setProyectoId,
    cambiarNombre: setNombre,
    abrir: abrirProyecto,
    ficha: async () => {
      const x = precioAlDia()
      const foto = paso === 1 && vista === "3d" ? await fotoChica(captura.current?.()) : undefined
      return { muebles: nMuebles, costo: x.total, faltan: !!x.faltan, h: huellaDiseno(claveDiseno), ...(foto ? { foto } : {}) }
    },
  })
  const anotar = useRef(cuenta.anotar)
  anotar.current = cuenta.anotar
  const alPagarPaso2 = useCallback((incluidoEnPlan?: boolean) => {
    setPagadoClave(clavePaso2)
    const h = huellaDiseno(clavePaso2)
    recordarPagado(h)
    // con plan esto pasa al abrir el paso 2, todavía sin bajar nada
    if (!incluidoEnPlan) anotar.current({ arch: h })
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
          <button key={n} type="button" onClick={() => setPaso(n)} disabled={n === 2 && !nMuebles} aria-current={paso === n ? "step" : undefined} className={`whitespace-nowrap rounded-[8px] px-2.5 py-1.5 text-[13px] font-semibold sm:px-3 max-sm:min-h-[40px] ${paso === n || n === 2 ? "max-sm:hidden " : ""}${paso === n ? "bg-[#FF6A1A] text-black" : "text-[#C9D2E0] hover:bg-[#1C2431]"} disabled:opacity-40`}>
            <span className="xl:hidden">{n === 2 && paso === 1 ? <><span className="sm:hidden">{corto} →</span><span className="hidden sm:inline">{corto}</span></> : n === 1 && paso === 2 ? <><span className="sm:hidden">← {corto}</span><span className="hidden sm:inline">{corto}</span></> : corto}</span>
            <span className="hidden xl:inline">{t}</span>
          </button>
        ))}
      </nav>
      <button type="button" onClick={cotizar} disabled={!nMuebles} data-testid="ir-a-cotizar" className="whitespace-nowrap rounded-[8px] px-2 py-1.5 text-[13px] font-semibold text-[#C9D2E0] hover:bg-[#1C2431] disabled:opacity-40 max-sm:min-h-[40px]" title="Pon tu precio y manda la cotización a tu Cotizador: sale con folio y liga para tu cliente">
        Cotizar<span className="max-sm:hidden"> al cliente</span>
      </button>
      <button type="button" data-testid="descargar-render" onClick={descargarRender} disabled={!nMuebles || haciendoRender} className="hidden whitespace-nowrap rounded-[8px] px-2 py-1.5 text-[13px] font-semibold text-[#C9D2E0] hover:bg-[#1C2431] disabled:opacity-40 lg:block" title="Descarga una imagen PNG grande del 3D, limpia, para mostrar el diseño">
        {haciendoRender ? "Render…" : "Render ↓"}
      </button>
      <button type="button" onClick={descargarEtiquetas} disabled={!nMuebles || armandoArchivos} className="hidden whitespace-nowrap rounded-[8px] px-2 py-1.5 text-[13px] font-semibold text-[#C9D2E0] hover:bg-[#1C2431] disabled:opacity-40 lg:block" title="Lista de corte y una etiqueta con número y QR por pieza, para hojas de etiquetas carta (30 por hoja, 2 5/8 × 1 pulgada). Se activa al bajar los archivos del proyecto.">
        Etiquetas ↓
      </button>
      <Proyectos nombre={nombre} cambiarNombre={setNombre} doc={doc} proyectoId={proyectoId} marcar={setProyectoId} abrir={abrirProyecto} cuenta={cuenta} locale={locale || "mx"} />
      <input value={nombre} onChange={(e) => setNombre(e.target.value.slice(0, 60))} className="hidden w-40 min-w-0 rounded-[8px] border border-transparent bg-transparent px-2 py-1 text-[13px] text-white hover:border-[#2A3546] focus:border-[#FF6A1A] focus:outline-none xl:block" aria-label="Nombre del proyecto" />
      <div className="ml-auto flex items-center gap-3">
        {paso === 1 && (
          <div className="text-right leading-tight" title={LEYENDA_REFERENCIA}>
            <div className="hidden whitespace-nowrap text-[11px] font-semibold uppercase tracking-wide text-[#8A97AB] xl:block">Tableros y herrajes, aprox.</div>
            <PrecioBarra precio={precio} calculando={calculando} />
          </div>
        )}
        {avisoMaquila && <span className={`${paso === 1 ? "max-sm:hidden " : ""}max-w-[16rem] text-[11px] leading-tight text-[#FFCF9E]`} role="status">{avisoMaquila}</span>}
        {paso === 1 && (
          <button type="button" onClick={mandarAMaquilar} disabled={!nMuebles || m.errores.length > 0 || armandoArchivos} className="whitespace-nowrap max-sm:hidden rounded-[10px] border border-[#19B374] px-3 py-2 text-[13px] font-bold text-[#5FE0A6] hover:bg-[#0F2A1E] disabled:opacity-40" title={m.errores.length ? "Corrige los avisos del proyecto para mandarlo" : "Manda tu proyecto acomodado en hojas a los talleres de tu ciudad: te mandan su precio y eliges"}>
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

  const tarjeta = conTarjeta && sel && selModelo && efectivo && (
    <TarjetaMueble
      sel={sel}
      modelo={selModelo}
      efectivo={efectivo}
      editar={editar}
      colores={coloresGrosor}
      material={material}
      pieza={pzSel}
      ajustarPieza={ajustarPieza}
      soltarPieza={() => setPzSel(null)}
      eligiendoPieza={eligiendoPieza}
      elegirPieza={() => setEligiendoPieza((v) => !v)}
      puedeMover={puedeMover}
      mover={mover}
      deshacer={pasado.length ? deshacer : null}
      copiar={copiar}
      quitar={quitar}
      masOpciones={masOpciones}
      cerrar={() => elegir(null)}
    />
  )

  // en celular: qué está abierto debajo del 3D
  const conHoja = !!tarjeta && angosto && !atajo
  const atajoActivo: AtajoCel | null = atajo ?? (conHoja ? "mueble" : null)
  // al elegir un mueble el 3D se encoge y su tarjeta queda bajo el dedo: se espera a que termine el
  // toque, si no ese mismo toque aprieta un botón de la tarjeta (cambiaba las puertas solo)
  const trasElToque = (f: () => void) => (angosto ? void setTimeout(f, 120) : f())
  const tocarAtajo = (a: AtajoCel) => {
    setAmplio(false)
    if (atajoActivo === a) {
      setAtajo(null)
      if (conHoja) elegir(null)
      else setVerTarjeta(false)
    } else if (a === "mueble" && sel) {
      setAtajo(null)
      setVerTarjeta(true)
    } else setAtajo(a)
  }

  return (
    // dentro del CAM: toda la pantalla menos su barra de arriba (57 px). En celular esa barra trae los
    // modos del CAM en dos renglones (105 px), y debajo de md queda la barra del sitio abajo (~60 px).
    <div className={`relative flex min-h-[460px] sm:min-h-[480px] flex-col overflow-hidden ${sinBarras ? "h-[100dvh]" : "h-[calc(100dvh-166px)] sm:h-[calc(100dvh-120px)] md:h-[calc(100dvh-57px)]"}`}>
      {barra}
      {inicio && activa && <InicioFacil costoDe={costoDe} usar={usarInicio} unSolo={alUnMueble && (() => { cerrarInicio(); alUnMueble() })} cerrar={cerrarInicio} conDiseno={inicio === "pedido"} />}
      {inicialPaso2 && (
        <div className={paso === 2 ? "min-h-0 flex-1 overflow-auto [--tope-visor:0px]" : "hidden"}>
          <GeneradorTableros
            key={clavePaso2}
            alPagar={alPagarPaso2}
            claveAlias={huellaDiseno(clavePaso2)}
            alClave={setClaveCobroPaso2}
            enfoque="cocina"
            sinBiblioteca
            gruesoCanto={gruesoCanto}
            baseCobro={baseCobro}
            visible={paso === 2}
            inicial={inicialPaso2!}
            tramos={escena.colocacion}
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
        className="flex min-h-0 flex-1 flex-col overflow-hidden lg:grid lg:[grid-template-columns:var(--cols)]"
        /* un panel escondido sale de la cuadrícula: su columna también se quita */
        style={{ "--hoja": amplio ? 4 : atajo === "agregar" || atajo === "material" ? 1.8 : 1.4, "--cols": ["52px", paneles.verIzq && `min(${paneles.izq}px, 22vw)`, "minmax(0,1fr)", paneles.verDer && `min(${paneles.der}px, 26vw)`].filter(Boolean).join(" ") } as React.CSSProperties}
      >
        {/* herramientas */}
        <div className={`order-2 flex shrink-0 gap-1 overflow-x-auto ${atajoActivo ? "max-lg:hidden" : ""} border-[#1F2937] bg-[#0B0F15] p-1.5 lg:order-none lg:flex-col lg:overflow-visible lg:border-r`} role="toolbar" aria-label="Herramientas">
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
        <PanelBiblioteca {...{ empezar: () => setInicio("pedido"), paneles, setPaneles, estirar, estirarTecla, chipsPared, paredes, setParedActiva, cambiarDoc, locale, tab, setTab, buscar, setBuscar, filtroAcc, setFiltroAcc, paredAgregar, agregar, cambiar, setAjustar, usarPlantilla, reiniciarVista, verVisor, doc, costoDe, enCelular: atajo === "agregar" }} />

        {/* 3D y planos */}
        <div
          ref={visor}
          className={`relative order-1 min-h-[110px] max-lg:[flex:1_1_0px] [&_.cursor-grab]:!min-h-0 bg-[#0D1015] lg:order-none lg:h-auto ${arrastrando ? "outline outline-2 -outline-offset-2 outline-[#FF6A1A]" : ""}`}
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
            <div className={`flex gap-1 rounded-[10px] p-1 ${angosto && atajoActivo ? "" : "bg-[#0B0F15]/90"}`} role="tablist" aria-label="Vista">
              {VISTAS.map(([v, t]) => (
                <button key={v} type="button" role="tab" aria-selected={vista === v} onClick={() => setVista(v)} className={`rounded-[7px] px-2.5 py-1 text-[12px] font-semibold max-sm:min-h-[36px] ${vista === v ? "bg-[#1C2431] text-white" : `text-[#8A97AB] hover:text-white ${angosto && atajoActivo ? "bg-[#0B0F15]/90 [background-clip:content-box]" : ""}`}`}>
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
              ubicar={ubicar}
              alSeleccionar={(i) => trasElToque(() => {
                const p = i === null ? null : m.piezas.find((x) => x.indice === i)
                const id = p ? itemDeNombre(escena, p.nombre) : null
                const it = id ? itemPorId.get(id) : null
                // un toque: el mueble completo. La pieza, sólo si se pidió o si ya se estaba en una de ese mueble
                const aPieza = eligiendoPieza || (!!pzSel && id === selId)
                elegir(id)
                if (aPieza && it && p) setPzSel(nombreEnMueble(escena, it, p.nombre))
              })}
              arrastreMueble={arrastreMueble}
              alDobleClic={(i) => {
                const p = m.piezas.find((x) => x.indice === i)
                const id = p ? itemDeNombre(escena, p.nombre) : null
                const it = id ? itemPorId.get(id) : null
                elegir(id)
                if (it && p) setPzSel(nombreEnMueble(escena, it, p.nombre))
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
                alElegir={(id) => trasElToque(() => elegir(id))}
                alSeparar={(cambios) => cambiar((xs) => xs.map((x) => (x.id in cambios ? { ...x, separacion: cambios[x.id] || undefined } : x)))}
              />
            </div>
          )}
          {sel && selModelo && tarjeta && !angosto && lugarTarjeta && (
            <div data-testid="tarjeta-mueble" role="dialog" aria-label="Mueble elegido" className="absolute z-[3] max-h-[calc(100%-16px)] overflow-y-auto rounded-[14px] border border-[#2A3546] bg-[#0B0F15] p-3 shadow-lg" style={{ left: lugarTarjeta.x, top: lugarTarjeta.y, width: TARJETA.ancho }}>
              {tarjeta}
            </div>
          )}
          {atajoActivo && !conHoja && (
            <div className="absolute bottom-2 right-2 z-[2] flex gap-1 rounded-[10px] bg-[#0B0F15]/90 lg:hidden">
              <button type="button" onClick={deshacer} disabled={!pasado.length} aria-label="Deshacer" className="h-[44px] w-[44px] text-[18px] text-[#C9D2E0] disabled:opacity-35">↶</button>
              <button type="button" onClick={rehacer} disabled={!futuro.length} aria-label="Rehacer" className="h-[44px] w-[44px] text-[18px] text-[#C9D2E0] disabled:opacity-35">↷</button>
            </div>
          )}
          {sel && selModelo && !tarjeta && !atajo && (
            <div className="absolute left-1/2 top-12 z-[2] flex -translate-x-1/2 items-center gap-1 overflow-x-auto rounded-[12px] border border-[#2A3546] bg-[#0B0F15]/95 p-1 shadow-lg lg:top-2 [&>*]:shrink-0" role="toolbar" aria-label="Mueble elegido">
              <span className="px-2 text-[12px] font-semibold text-white">{selModelo.nombre}</span>
              <button type="button" onClick={() => mover(-1)} disabled={!puedeMover(-1)} className="rounded-[8px] px-2 py-1.5 text-[12px] text-[#C9D2E0] hover:bg-[#1C2431] disabled:opacity-35">◀ Mover</button>
              <button type="button" onClick={() => mover(1)} disabled={!puedeMover(1)} className="rounded-[8px] px-2 py-1.5 text-[12px] text-[#C9D2E0] hover:bg-[#1C2431] disabled:opacity-35">Mover ▶</button>
              <button type="button" onClick={copiar} className="rounded-[8px] px-2 py-1.5 text-[12px] text-[#C9D2E0] hover:bg-[#1C2431]">Copiar</button>
              <button type="button" onClick={quitar} className="rounded-[8px] px-2 py-1.5 text-[12px] text-[#FF8A80] hover:bg-[#1C2431]">Quitar</button>
            </div>
          )}
        </div>

        {atajo && <EncabezadoAtajo atajo={atajo} amplio={amplio} ampliar={() => setAmplio((v) => !v)} cerrar={() => tocarAtajo(atajo)} />}
        {conHoja && (
          <div data-testid="tarjeta-mueble" role="dialog" aria-label="Mueble elegido" className="order-4 min-h-0 shrink overflow-y-auto border-t border-[#2A3546] bg-[#0B0F15] p-3 [flex-basis:auto] max-h-[62%] lg:hidden">
            {tarjeta}
          </div>
        )}

        {/* propiedades */}
        <PanelPropiedades pestanaCel={angosto ? pestanaDe(atajo) : null} alCotizar={() => cuenta.anotar({ cot: huellaDiseno(claveDiseno) })} irACotizar={irACotizar} nombreProyecto={nombre} gruesoCanto={gruesoCanto} separacion={corte.separacion} sinCubierta={sinCubierta} precio={precio} precios={precios} calculando={calculando} ponerPrecio={ponerPrecio} nMuebles={nMuebles} baseCobro={baseCobro} alDescargar={() => setPaso(2)} {...{ paneles, setPaneles, estirar, estirarTecla, chipsPared, paredes, setParedActiva, cambiarDoc, locale, setParedFrente, doc, cuarto, cambiarCuarto, verReales, setVerReales, cambiarReal, agregarAbertura, editarAbertura, escena, m, avisosGrosor, sel, selModelo, efectivo, editar, alEditarSolo, pzSel, setPzSel, piezaSel, tableroSel, ajustarPieza, material, grosor, grosoresMat, coloresGrosor, tirador, disenoFrente, herrajeProyecto, herrajesDoc, herrajesLista, cubierta, alturaAltos, reglasTaller }} />
      </div>

      <BarraAtajos activo={atajoActivo} tocar={tocarAtajo} />
      {/* en el celular, lo principal a la mano: arriba no cabía y quedaba fuera de la pantalla.
          En pantallas muy bajas le deja su lugar a lo que se abrió */}
      <div className={`shrink-0 border-t border-[#1F2937] bg-[#0B0F15] px-3 py-2 sm:hidden ${atajoActivo ? "[@media(max-height:700px)]:hidden" : ""}`} data-testid="acciones-cuarto">
        {avisoMaquila && <p className="m-0 mb-1.5 text-[12px] leading-snug text-[#FFCF9E]" role="status">{avisoMaquila}</p>}
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={mandarAMaquilar} disabled={!nMuebles || m.errores.length > 0 || armandoArchivos} className="min-h-[44px] rounded-[10px] border border-[#19B374] px-2 text-[13px] font-bold text-[#5FE0A6] disabled:opacity-40">
            {armandoArchivos ? "Preparando…" : "Mandar a maquilar"}
          </button>
          <button type="button" onClick={() => setPaso(2)} disabled={!nMuebles} className="min-h-[44px] rounded-[10px] bg-[#FF6A1A] px-2 text-[13px] font-bold text-black disabled:opacity-40">
            Piezas y descarga →
          </button>
        </div>
      </div>

      {/* barra de estado (en celular y tableta esto está en Costo) */}
      <footer className="hidden h-8 shrink-0 items-center gap-4 overflow-x-auto whitespace-nowrap border-t border-[#1F2937] bg-[#0B0F15] px-3 text-[12px] text-[#8A97AB] lg:flex">
        <span><b className="text-white">{nMuebles}</b> muebles</span>
        <span><b className="text-white">{m.piezas.length}</b> piezas</span>
        <HojasBarra precio={precio} calculando={calculando} />
        {m.cantoMetros > 0 && <span title="Canto de PVC de las orillas marcadas (sin desperdicio). El enchapado lo cotiza el taller aparte."><b className="text-white">{m.cantoMetros} m</b> de canto</span>}
        {paredes.map((p) => (
          <span key={p}>{CORTO_PARED[p]} <b className="text-white">{(escena.largo[p] / 1000).toFixed(2)} m</b></span>
        ))}
        <FaltaBarra precio={precio} />
        <span className="ml-auto">{LEYENDA_REFERENCIA}</span>
      </footer>
      </>
      )}
    </div>
  )
}
