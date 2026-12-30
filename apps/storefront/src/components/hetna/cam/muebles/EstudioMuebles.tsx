"use client"

// HETNA Studio · Muebles: diseñador de muebles paramétrico a pantalla completa.
//
//   ┌ plantillas ──┐┌ DISEÑO · DESPIECE · HOJAS ───────────────┐┌ parámetros ───┐
//   │ ropero…      ││                                          ││ ancho ──●──   │
//   │ componentes  ││   el mueble en 3D (explotar, rayos X,    ││ alto  ───●─   │
//   │  estructura  ││   vistas) · la lista de corte · las      ││ frente, color │
//   │  repisas…    ││   hojas acomodadas                       ││ resumen       │
//   └──────────────┘└──────────────────────────────────────────┘│ maquilar · CAM│
//   └ historial: cada cambio es un paso al que se puede volver ─┴───────────────┘
//
// Todo sale del estado (lib/muebles/estudio.ts): cambiar una medida vuelve a
// calcular piezas, barrenos, canto, hojas y herrajes con los motores del sitio.
// Ver y medir es gratis; los archivos de corte y el paso al CAM se cobran igual
// que en /disenar/despiece-muebles (créditos); mandar a maquilar no cuesta.
import type { DatosExcel } from "@/lib/muebles/excelMueble"
import { usePantallaCompleta } from "@/components/hetna/cam/PantallaCompletaCam"
import dynamic from "next/dynamic"
import { ActivaCamCtx, useHerramientaActiva } from "@/components/hetna/cam/activa-cam"
import { ContarUsoHerramienta } from "@/components/hetna/estudio/ContarUsoHerramienta"
import { cobrarSinTrabarse } from "@/lib/muebles/cobro-seguro"
import Link from "next/link"
import { useParams, useSearchParams } from "next/navigation"
import { marcarModo, marcarPaso, pasoPedido } from "@/lib/muebles/regreso"
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import type { VistaEstandar } from "@/components/hetna/generador/Mueble3D"
import { HOJAS_TABLERO } from "@/lib/generador/acomodoHojas"
import { mandarPaqueteACotizador } from "@/lib/generador/aCotizador"
import { CAPAS_INICIO, capaFinal } from "@/lib/generador/capas"
import { DISENOS_FRENTE, TIRADORES, esAvisoCajas, materialDe } from "@/lib/generador/componentes"
import type { Frente } from "@/lib/generador/gabinete"
import { dibujo } from "@/lib/generador/geo2d"
import { claveDiseno } from "@/lib/generador/piezasTendidas"
import { abrirDocumento, htmlEtiquetas, htmlPlanos, listaCorte, medidasPieza } from "@/lib/generador/planosTaller"
import { muebleSinCanto, piezaSinCanto } from "@/lib/generador/descuentoCanto"
import { HOJA_BASE, PRESUPUESTO_GUARDADO, PRESUPUESTO_INICIO, basesDePrecio, hojasDeCompra, leerGuardado, marcasDeHoja, renglonesCosto } from "@/lib/generador/presupuestoMueble"
import { dibujoDXF } from "@/lib/generador/vectores"
import { estadoDesdeItem, itemDesdeMueble } from "@/lib/generador/muebleACuarto"
import { creditosDescarga } from "@/lib/hetna/precios-diseno"
import { cobrarDescargaMueble, disenarMuebleDesdeTexto } from "@/lib/muebles/acciones"
import { metrosDe } from "@/lib/muebles/cobros"
import { DISENOS } from "@/lib/muebles/disenos"
import { ESTILOS, type EstadoMueble, NOMBRE_FRENTE, PLANTILLAS, type Param, acomodarMueble, catalogoParaIA, estadoDesdeIA, tablerosDe, grosorDe, numerosDePiezas, divisionesDe, maxDivisiones, areaM2, armar, estadoDe, estadoValido, llevaFrentes, paqueteMaquila, plantillaDe, tieneCajones } from "@/lib/muebles/estudio"
import { trackHerramienta } from "@/lib/analytics/events"
import { avisarUso } from "@/lib/generador/uso"
import { RevisorDiseno } from "./RevisorDiseno"
import { BarraPasos, type PasoMueble, SiguientePaso, espacioDePaso, pasoDeEspacio } from "./BarraPasos"
import { ExcelMueble } from "./ExcelMueble"
import { ModeloSketchUp } from "./ModeloSketchUp"
import { ConQueCortas } from "./PlanSierra"
import { SalidasMueble } from "./SalidasMueble"
import { UnionDivision } from "./UnionDivision"
import { RecortePiezas } from "./RecortePiezas"
import { TarjetaPieza } from "./TarjetaPieza"
import { operacionesDePieza } from "@/lib/muebles/operaciones"
import { aperturasDeMueble } from "@/lib/muebles/aperturas"
import { RetazosTrabajo } from "./RetazosTrabajo"
import { HojasAcomodadas } from "./HojasAcomodadas"
import { useRetazos } from "./useRetazos"
import { retazosDeAcomodo } from "@/lib/muebles/retazos"
import { mandarHojaAlCam } from "@/lib/muebles/hojaAlCam"
import { hojasParaCam, piezaParaCam } from "@/lib/muebles/hojasCam"
import { fresaDeSeparacion } from "@/lib/muebles/trabajoCam"
import { CatalogoMuebles } from "./CatalogoMuebles"
import { irADondeCotizar } from "./QueFalta"
import { CostoMueble, pesos, sinPrecio, totalCosto, usePrecios } from "./CostoMueble"
import { ControlesVista } from "./ControlesVista"
import { CADA_TABLERO, NotaHoja, SelectorHoja } from "./HojaDeCorte"
import { MaterialMueble } from "./MaterialMueble"
import { VentanaMisMateriales } from "./MisMateriales"
import { usarHojaDeCompra, useVersionMateriales } from "./useMisMateriales"
import { type Debajo, FilaCelular } from "./FilaCelular"
import { HistorialMueble } from "./HistorialMueble"
import { PedirConIA } from "./PedirConIA"
import { RecorteZoclo } from "./RecorteZoclo"
import { useInterior } from "./useInterior"
import { ListaCorte } from "./ListaCorte"
import { ligaPieza } from "@/lib/muebles/ligaPieza"
import { ReglasDelTaller, useReglasTaller } from "./ReglasTaller"
import { reglasDeInicio, reglasValidas } from "@/lib/generador/reglasTaller"
import { ArbolEstructura } from "./ArbolEstructura"
import { arbolEstructura, nodoDe } from "@/lib/muebles/arbolEstructura"
import { CuboVistas, Dato, Deslizador, Opcion, Titulo, BotonesPaneles } from "./PiezasUi"
import { type Accion, type Sugerencia, buscarAhorroHoja, revisarRapido } from "@/lib/muebles/revisor"

const ProgramaMuebles = dynamic(() => import("@/components/hetna/generador/programa/ProgramaMuebles").then((x) => x.ProgramaMuebles), { ssr: false })
import type { ItemEscena } from "@/lib/generador/escenaMuebles"
import type { EntradaMueble } from "@/components/hetna/generador/programa/ProgramaMuebles"
const MODOS = ["cuarto", "guiado", "avanzado", "libre", "foto"] as const
type Modo = (typeof MODOS)[number]
// En el menú solo hay 3 modos: «Editar pieza por pieza» (avanzado) es parte de Un mueble.
const MODOS_MENU = ["cuarto", "guiado", "libre", "foto"] as const satisfies readonly Modo[]
// Diseño libre: se empieza con un cajón sencillo (dos costados, piso y techo) y se arma tablero por tablero
const CAJON_LIBRE = (() => {
  const ancho = 800, fondo = 400, alto = 720, e = 18
  const tableros = [
    { nombre: "Costado izquierdo", plano: "lateral" as const, x0: 0, x1: e, y0: 0, y1: fondo, z0: 0, z1: alto },
    { nombre: "Costado derecho", plano: "lateral" as const, x0: ancho - e, x1: ancho, y0: 0, y1: fondo, z0: 0, z1: alto },
    { nombre: "Piso", plano: "horizontal" as const, x0: e, x1: ancho - e, y0: 0, y1: fondo, z0: 0, z1: e },
    { nombre: "Techo", plano: "horizontal" as const, x0: e, x1: ancho - e, y0: 0, y1: fondo, z0: alto - e, z1: alto },
  ]
  return { nombre: "Mi diseño", tableros, grosor: e, union: "confirmat" as const, material: "melamina-blanca", tirador: "jaladera" as const, disenoFrente: "liso" as const }
})()
const enMenu = (x: Modo) => (x === "avanzado" ? "guiado" : x)
const Mueble3D = dynamic(() => import("@/components/hetna/generador/Mueble3D"), { ssr: false })
// Modo Avanzado: el editor pieza por pieza (cocinas en su cuarto, huecos, molduras de frente, planos, presupuesto)
const GeneradorTableros = dynamic(() => import("@/components/hetna/generador/GeneradorConPrecios").then((x) => x.GeneradorConPrecios), { ssr: false })

// el editor: en computadora rueda por dentro; en celular rueda la página, si no el 3D no se queda fijo
const RUEDA_LIBRE = "min-h-0 flex-1 [--tope-visor:104px] sm:[--tope-visor:3.5rem] lg:overflow-y-auto"
const LLAVE = "hetna_estudio_muebles_v1"
const NAR = "#F07A1A"
type Espacio = "diseno" | "despiece" | "hojas"
type Paso = { estado: EstadoMueble; etiqueta: string; tipo: "inicio" | "medida" | "opcion" }

const UNIONES_MUEBLE = [
  { id: "minifix", nombre: "Minifix", nota: "Se arma y desarma" },
  { id: "confirmat", nombre: "Confirmat", nota: "Tornillo 7 × 50" },
  { id: "taquete", nombre: "Taquete", nota: "Fijo, con pegamento" },
  { id: "espiga", nombre: "Caja y espiga", nota: "Sin tornillos: se arma a presión (stands desarmables)" },
] as const


const mm = (n: number) => `${Math.round(n)}`

export function EstudioMuebles() {
  const sinBarras = usePantallaCompleta() // pantalla completa del CAM: sin barra arriba, todo el alto
  const activaRef = useRef(true)
  const activa = useHerramientaActiva()
  activaRef.current = activa
  const t = useT()
  const params = useParams() as { locale?: string }
  const locale = params?.locale || "mx"

  const liga = useSearchParams()
  // ?mueble=<plantilla> abre ese mueble en "Un mueble" (no ?modelo, que es de la biblioteca del Avanzado)
  const [inicial] = useState(() => {
    const id = liga?.get("mueble")
    return id && PLANTILLAS.some((p) => p.id === id) ? id : "ropero"
  })
  const [estado, setEstado] = useState<EstadoMueble>(() => estadoDe(inicial))
  const [pasos, setPasos] = useState<Paso[]>(() => [{ estado: estadoDe(inicial), etiqueta: plantillaDe(inicial).nombre, tipo: "inicio" }])
  const [pos, setPos] = useState(0)
  // los 4 pasos (Diseño, Herrajes, Despiece y hojas, Corte y cotizar) y lo que se ve en el centro
  const [paso, setPaso] = useState<PasoMueble>(1)
  const [espacio, setEspacioSolo] = useState<Espacio>("diseno")
  // la vista 3D como la dejó el usuario, para la propuesta del cliente (el 3D se desmonta al salir de Diseño)
  const refClave = useRef("")
  const captura = useRef<((o?: { ancho: number }) => string | null) | null>(null)
  const foto = useRef<{ de: string; img: string } | null>(null)
  const tomarFoto = (de: string) => {
    const img = captura.current?.({ ancho: 1400 })
    if (img) foto.current = { de, img }
  }
  const setEspacio = (e: Espacio) => {
    if (e !== "diseno") tomarFoto(refClave.current)
    setEspacioSolo(e)
    setPaso((p) => pasoDeEspacio(e, p))
  }
  const irAPaso = (n: PasoMueble) => {
    if (n > 2) tomarFoto(refClave.current)
    setPaso(n)
    setEspacioSolo((e) => espacioDePaso(n, e))
    // en el celular la página es larga: cada paso empieza desde arriba
    window.scrollTo({ top: 0 })
  }
  // Cuarto completo (el Estudio de Muebles: varias paredes, plantillas, proyectos y PDF),
  // Un mueble (plantillas y parámetros), Avanzado (el editor pieza por pieza con el mueble de aquí) o Desde una foto
  // ?modo=guiado, avanzado o foto: se abre directo en ese modo (sin montar antes el cuarto completo); el
  // programa del CAM deja la herramienta abierta, así que también se escucha cada cambio de la liga
  const modoLiga = liga?.get("modo")
  const [modo, setModo] = useState<Modo>(() => ((MODOS as readonly string[]).includes(modoLiga || "") ? (modoLiga as Modo) : "cuarto"))
  const modoRef = useRef<Modo>(modo)
  modoRef.current = modo
  // el cuarto completo, una vez abierto, se queda montado (oculto en los otros modos): así no se pierde
  // su deshacer, el paso 2 ni un guardado pendiente al cambiar de modo
  // y los otros modos no se montan (ni su 3D) hasta que se usan
  // (se deriva en el render: con un efecto habría un cuadro en blanco al primer cambio)
  const [cuartoAbierto, setCuartoAbierto] = useState(modo === "cuarto")
  const [otrosAbiertos, setOtrosAbiertos] = useState(modo !== "cuarto")
  const cuartoMontado = cuartoAbierto || modo === "cuarto"
  const otrosMontado = otrosAbiertos || modo !== "cuarto"
  useEffect(() => {
    if (modo === "cuarto") setCuartoAbierto(true)
    else setOtrosAbiertos(true)
  }, [modo])
  const [vueltaAvanzado, setVueltaAvanzado] = useState(0)
  // para que entrar a la cuenta o comprar créditos regrese a esta misma pantalla
  useEffect(() => marcarModo(modo), [modo])
  useEffect(() => marcarPaso("guiado", paso), [paso])
  useEffect(() => {
    if ((MODOS as readonly string[]).includes(modoLiga || "")) setModo(modoLiga as Modo)
  }, [modoLiga])
  // en el celular, debajo del 3D se ve una cosa a la vez: el catálogo o las medidas
  const [debajo, setDebajo] = useState<Debajo>("muebles")
  const [pedido, setPedido] = useState("")
  const [pensando, setPensando] = useState(false)
  const [respuestaIA, setRespuestaIA] = useState<{ texto: string; error?: boolean; login?: boolean } | null>(null)
  const [sel, setSel] = useState<number | null>(null)
  const [explotar, setExplotar] = useState(0)
  const [rayosX, setRayosX] = useState(false)
  const [abierto, setAbierto] = useState(false)
  const [realista, setRealista] = useState(false)
  // paneles: el centro partido en dos (3D + despiece u hojas) y los laterales escondidos, en pantalla grande
  const [dividir, setDividir] = useState(false)
  const [sinIzq, setSinIzq] = useState(false)
  const [sinDer, setSinDer] = useState(false)
  const partido = dividir && espacio !== "diseno"
  const [cotas, setCotas] = useState(true)
  const [vista, setVista] = useState<{ cual: VistaEstandar; n: number }>({ cual: "iso", n: 0 })
  const [ajustar, setAjustar] = useState(0)
  // la hoja del acomodo: la de compra de cada tablero o, para probar, una misma medida para todo
  const [hojaId, setHojaId] = useState(CADA_TABLERO)
  // null = lo que pida el material (la melamina con veta no se gira en la hoja)
  const [vetaElegida, setVetaElegida] = useState<boolean | null>(null)
  const [aviso, setAviso] = useState<{ texto: string; login?: boolean; creditos?: boolean } | null>(null)
  const [pagados, setPagados] = useState<Record<string, boolean>>({})
  const [cobrando, setCobrando] = useState(false)

  // ---------------- estado e historial ----------------
  const vivo = useRef(estado)
  vivo.current = estado
  const refPasos = useRef({ pasos, pos })
  refPasos.current = { pasos, pos }

  // un paso por cambio terminado (al soltar el control), no por cada milímetro
  const confirmar = useCallback((etiqueta: string, tipo: Paso["tipo"] = "medida", e: EstadoMueble = vivo.current) => {
    const { pasos: l, pos: p } = refPasos.current
    if (JSON.stringify(l[p]?.estado) === JSON.stringify(e)) return
    avisarUso("diseno") // Resultados: la persona ya cambió algo del mueble
    const nuevos = [...l.slice(0, p + 1), { estado: e, etiqueta, tipo }].slice(-60)
    setPasos(nuevos)
    setPos(nuevos.length - 1)
  }, [])
  const cambiar = (parcial: Partial<EstadoMueble>, etiqueta: string) => {
    const e = { ...vivo.current, ...parcial }
    setEstado(e)
    confirmar(etiqueta, "opcion", e)
  }
  const irA = (i: number) => {
    const p = refPasos.current.pasos[i]
    if (!p) return
    setPos(i)
    setEstado(p.estado)
    setSel(null)
  }
  const abrirDiseno = (id: string) => {
    const d = DISENOS.find((x) => x.id === id)
    const e = d ? estadoValido({ ...estadoDe(d.plantilla), ...d.cambios, nombre: d.nombre }) : null
    if (!e) return
    setEstado(e)
    setSel(null)
    setExplotar(0)
    confirmar(d!.nombre, "inicio", e)
    setAjustar((n) => n + 1)
  }
  const disenarConIA = async () => {
    if (pensando) return
    setPensando(true)
    setRespuestaIA(null)
    trackHerramienta("ia")
    const r = await disenarMuebleDesdeTexto(pedido, catalogoParaIA())
    setPensando(false)
    if (!r.ok) return setRespuestaIA({ texto: r.mensaje, error: true, login: r.noAutenticado })
    const e = estadoDesdeIA(r.mueble)
    if (!e) return setRespuestaIA({ texto: "No encontré un mueble del catálogo para eso. Prueba con otras palabras.", error: true })
    setEstado(e)
    setSel(null)
    setExplotar(0)
    confirmar(e.nombre, "inicio", e)
    setAjustar((n) => n + 1)
    setEspacio("diseno")
    setRespuestaIA({ texto: r.mueble.nota || `Listo: ${e.nombre}.` })
  }
  const elegirPlantilla = (id: string) => {
    const e = estadoDe(id)
    setEstado(e)
    setSel(null)
    setExplotar(0)
    confirmar(plantillaDe(id).nombre, "inicio", e)
    setAjustar((n) => n + 1)
  }

  // guardado en el navegador
  const cargado = useRef(false)
  // «pieza por pieza» espera a esto: con el mueble de fábrica, su borrador pisaría el del usuario
  const [yaCargo, setYaCargo] = useState(false)
  useEffect(() => {
    try {
      const e = estadoValido(JSON.parse(localStorage.getItem(LLAVE) || "null"))
      // una liga con ?mueble= de otro mueble gana sobre el guardado
      const pedido = liga?.get("mueble")
      if (e && (!pedido || pedido !== inicial || e.plantilla === inicial)) {
        setEstado(e)
        setPasos([{ estado: e, etiqueta: e.nombre, tipo: "inicio" }])
        setPos(0)
      }
    } catch {
      // sin almacenamiento o dato viejo: se empieza con el ropero
    }
    const vuelve = pasoPedido("guiado")
    if (vuelve) irAPaso(vuelve as PasoMueble)
    cargado.current = true
    setYaCargo(true)
  }, [])
  useEffect(() => {
    if (!cargado.current) return
    const id = setTimeout(() => {
      try {
        localStorage.setItem(LLAVE, JSON.stringify(estado))
      } catch {
        // sin permiso: se sigue trabajando, sólo no se guarda
      }
    }, 500)
    return () => clearTimeout(id)
  }, [estado])

  // teclado: deshacer y rehacer
  useEffect(() => {
    const tecla = (ev: KeyboardEvent) => {
      if (!activaRef.current) return // oculto detrás de otra herramienta del CAM
      if (modoRef.current !== "guiado") return // los otros modos tienen su propio deshacer
      const el = ev.target as HTMLElement
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT")) return
      if (!(ev.ctrlKey || ev.metaKey)) return
      const k = ev.key.toLowerCase()
      if (k === "z" && !ev.shiftKey) {
        ev.preventDefault()
        irA(refPasos.current.pos - 1)
      } else if (k === "y" || (k === "z" && ev.shiftKey)) {
        ev.preventDefault()
        irA(refPasos.current.pos + 1)
      }
    }
    window.addEventListener("keydown", tecla)
    return () => window.removeEventListener("keydown", tecla)
  }, [])

  // ---------------- el mueble ----------------
  // las reglas del taller (de este navegador o de su cuenta) entran al armar; el diseño guardado no las lleva
  const taller = useReglasTaller()
  const diferido = useDeferredValue(estado)
  const calculado = useMemo(() => (reglasDeInicio(taller.reglas) ? diferido : { ...diferido, reglas: reglasValidas(taller.reglas) }), [diferido, taller.reglas])
  const plantilla = plantillaDe(estado.plantilla)
  // los tableros propios («Mis materiales») dan nombre, color y veta: si cambian, se arma de nuevo
  const versionMateriales = useVersionMateriales()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const { mueble: m, avisos, escena } = useMemo(() => armar(calculado), [calculado, versionMateriales])
  const ok = m.piezas.length > 0 && !m.errores.length
  // abrir puertas y cajones en el 3D (sólo si el mueble trae alguno y va derecho, sin tramos girados)
  const aperturas = useMemo(() => { const a = aperturasDeMueble(m); return a.piezas.some(Boolean) && !escena?.colocacion?.length ? a : undefined }, [m, escena])
  const interior = useInterior({ estado: calculado, m, sel, setSel, cambiar, alPoner: () => { setRama(null); setExplotar(0); if (aperturas) setAbierto(true) } })
  const piezas3D = useMemo(() => m.piezas.map((p) => ({ ...p, color: materialDe(p.material).color, veta: materialDe(p.material).veta })), [m])
  // árbol de estructura: tocar una rama (una sección, las repisas, un cajón…) la pinta completa en el 3D
  const raizArbol = useMemo(() => arbolEstructura(calculado.nombre, m.piezas), [m, calculado.nombre])
  const [rama, setRama] = useState<string | null>(null)
  const resaltadas = useMemo(() => (rama && sel === null ? nodoDe(raizArbol, rama)?.piezas : undefined), [rama, sel, raizArbol])
  useEffect(() => {
    if (rama && !nodoDe(raizArbol, rama)) setRama(null)
  }, [raizArbol, rama])
  const filas = useMemo(() => (ok ? listaCorte(m) : []), [m, ok])
  const cadaTablero = hojaId === CADA_TABLERO
  const hoja = HOJAS_TABLERO.find((h) => h.id === hojaId) || HOJAS_TABLERO[0]
  const tieneVeta = materialDe(calculado.material).veta
  const conVeta = vetaElegida ?? tieneVeta
  // retazos guardados: si se pide, el acomodo los llena primero
  const misRetazos = useRetazos()
  const [usarRetazos, setUsarRetazos] = useState(false)
  // los precios del taller; de ahí sale también la hoja de compra de cada tablero (sólo sus marcas mueven el acomodo)
  const { precios, poner: ponerPrecio } = usePrecios(modo)
  const marcas = marcasDeHoja(precios)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const compra = useMemo(() => hojasDeCompra(precios, calculado.grosor), [marcas, calculado.grosor])
  const opHojas = useMemo(() => ({ largo: hoja.largo, ancho: hoja.ancho, separacion: taller.reglas.separacionCorte, margen: 10, conVeta, etiquetas: true, canto: taller.reglas.gruesoCanto, ...(cadaTablero ? { hojaDe: compra } : {}) }), [hoja.largo, hoja.ancho, conVeta, taller.reglas.separacionCorte, taller.reglas.gruesoCanto, cadaTablero, compra])
  const hojaCosto = cadaTablero ? compra.deGrupo : hojaId
  const acomodoBase = useMemo(() => (ok ? acomodarMueble(m, opHojas) : null), [m, ok, opHojas])
  // los recién guardados de este trabajo no cuentan: aún no existen
  const retazosListos = useMemo(() => misRetazos.inventario.filter((r) => !misRetazos.recientes.includes(r.id)), [misRetazos.inventario, misRetazos.recientes])
  const olvidarRecientes = misRetazos.olvidarRecientes
  useEffect(() => olvidarRecientes(), [estado.plantilla, olvidarRecientes])
  // número de cada pieza: el del acomodo en hojas nuevas (igual con o sin retazos y en un recorte)
  const numero = useMemo(() => numerosDePiezas(m, acomodoBase), [m, acomodoBase])
  const acomodo = useMemo(() => (ok && usarRetazos && retazosListos.length ? acomodarMueble(m, { ...opHojas, retazos: retazosListos, numero }) : acomodoBase), [m, ok, opHojas, usarRetazos, retazosListos, acomodoBase, numero])
  // piezas dañadas: se vuelven a cortar sólo ellas, con su número y en retazos libres
  const [danadas, setDanadas] = useState<number[]>([])
  const disenoCorte = useMemo(() => JSON.stringify({ ...calculado, nombre: "", divisiones: divisionesDe(calculado) }), [calculado])
  useEffect(() => setDanadas([]), [disenoCorte])
  const marcarDanada = (i: number) => setDanadas((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i]))
  const recorte = useMemo(() => (ok && danadas.length ? acomodarMueble(m, { ...opHojas, solo: danadas, numero, retazos: misRetazos.inventario.filter((r) => !acomodo?.enRetazos.some((u) => u.id === r.id)) }) : null), [m, ok, danadas, opHojas, numero, misRetazos.inventario, acomodo])
  // costo del material: las hojas nuevas que pide el mueble (sin contar retazos), como en el presupuesto
  const [verPrecios, setVerPrecios] = useState(false)
  const verCosto = () => {
    setVerPrecios(true)
    setTimeout(() => document.getElementById("costo-material")?.scrollIntoView({ block: "start", behavior: "smooth" }), 80)
  }
  const cambiarPrecio = (k: string, v: string) => {
    ponerPrecio(k, v)
    setAviso(null)
  }
  const costos = useMemo(() => (acomodoBase ? renglonesCosto(m, Object.fromEntries(acomodoBase.grupos.map((g) => [g.nombre, g.hojas.length])), m.cantoMetros || 0, precios, calculado.grosor, hojaCosto) : []), [m, acomodoBase, precios, calculado.grosor, hojaCosto])
  /** lo que llevan el Excel y el plan de sierra: las mismas piezas, números y medidas de corte */
  const datosExcel = (): Omit<DatosExcel, "cobros" | "margen" | "iva"> => ({ nombre: estado.nombre || plantilla.nombre, medidas: `${mm(m.medidas.ancho)} × ${mm(m.medidas.fondo)} × ${mm(m.medidas.alto)} mm`, piezas: m.piezas, canto: opHojas.canto, notas: m.compras, hojas: acomodoBase?.grupos, noCaben: acomodoBase?.noCaben, numeros: (i) => [numero(i)], veta: () => (conVeta ? "largo" : "libre"), renglones: costos })
  // los tableros del mueble, para «En este proyecto» de Mis materiales
  const tablerosEnUso = useMemo(() => basesDePrecio(m, calculado.grosor), [m, calculado.grosor])
  const fichaPieza = (i: number) => ({ indice: i, numero: numero(i), nombre: m.piezas[i].nombre, medida: `${medidasPieza(m.piezas[i]).largo} × ${medidasPieza(m.piezas[i]).ancho}` })
  const area = useMemo(() => (ok ? areaM2(m) : 0), [m, ok])
  const retazos = useMemo(() => (acomodo ? retazosDeAcomodo(acomodo.grupos, { largo: hoja.largo, ancho: hoja.ancho, separacion: opHojas.separacion }) : []), [acomodo, hoja.largo, hoja.ancho, opHojas.separacion])
  const hojasTxt = acomodoBase ? acomodoBase.grupos.filter((g) => g.hojas.length).map((g) => `${g.hojas.length} ${g.hojas.length === 1 ? "hoja" : "hojas"} de ${g.nombre} (${g.largo} × ${g.ancho})`) : []

  // (el revisor mira el acomodo sin retazos)
  // ---------------- revisor del diseño ----------------
  // Lo rápido (avisos, piezas que no caben, repisas que se pandean) sale al momento;
  // «ahorrar una hoja» prueba varias medidas, así que se calcula aparte y sin trabar la pantalla.
  const entradaRevisor = useMemo(() => (ok && modo === "guiado" ? { estado: calculado, mueble: m, avisos, acomodo: acomodoBase, hoja: { id: hoja.id, largo: hoja.largo, ancho: hoja.ancho }, conVeta, hojaDe: opHojas.hojaDe } : null), [ok, modo, calculado, m, avisos, acomodoBase, hoja.id, hoja.largo, hoja.ancho, conVeta, opHojas.hojaDe])
  const sugerenciasRapidas = useMemo(() => (entradaRevisor ? revisarRapido(entradaRevisor) : []), [entradaRevisor])
  const [ahorroHoja, setAhorroHoja] = useState<Sugerencia | null>(null)
  const [buscandoAhorro, setBuscandoAhorro] = useState(false)
  useEffect(() => {
    // al cambiar el diseño se borra la sugerencia vieja: no se puede aplicar una medida calculada para otro diseño
    setAhorroHoja(null)
    if (!entradaRevisor || !acomodoBase || acomodoBase.noCaben.length) {
      setBuscandoAhorro(false)
      return
    }
    let vigente = true
    setBuscandoAhorro(true)
    const espera = setTimeout(async () => {
      const r = await buscarAhorroHoja({ estado: entradaRevisor.estado, hoja: entradaRevisor.hoja, hojaDe: entradaRevisor.hojaDe, conVeta: entradaRevisor.conVeta, hojasActuales: acomodoBase.hojas.length, separacion: opHojas.separacion }, { cede: () => new Promise((f) => setTimeout(f, 0)), cancelado: () => !vigente })
      if (!vigente) return
      setAhorroHoja(r)
      setBuscandoAhorro(false)
    }, 500)
    return () => {
      vigente = false
      clearTimeout(espera)
    }
  }, [entradaRevisor, acomodoBase])
  const sugerencias = useMemo(() => (ahorroHoja ? [...sugerenciasRapidas.filter((x) => x.nivel !== "info"), ahorroHoja, ...sugerenciasRapidas.filter((x) => x.nivel === "info")] : sugerenciasRapidas), [sugerenciasRapidas, ahorroHoja])
  const aplicarSugerencia = (a: Accion) => {
    if (a.tipo === "estado") cambiar(a.cambio, a.etiqueta)
    // con la hoja de cada tablero, la sugerencia cambia la hoja de compra de los que no cabían
    else if (a.bases) a.bases.forEach((b) => usarHojaDeCompra(b, a.id))
    else setHojaId(a.id)
  }
  const revisarSugerencia = (r: NonNullable<Sugerencia["revisar"]>) => {
    setEspacio(r.espacio)
    if (r.pieza !== undefined) setSel(r.pieza)
  }
  const herrajes = m.compras.filter((c) => !/^Canto/.test(c.nombre))
  useEffect(() => {
    if (sel !== null && sel >= m.piezas.length) setSel(null)
  }, [m, sel])
  const piezaSel = sel !== null ? m.piezas[sel] : null
  const medSel = piezaSel ? medidasPieza(piezaSel) : null

  // ---------------- salidas ----------------
  // en la clave del diseño entra la hoja: si todos los tableros van en la de 1.22 × 2.44, queda como siempre
  const hojasUsadas = cadaTablero ? [...new Set((acomodoBase?.grupos || []).map((g) => `${g.clave}=${g.hojaId}`).filter((x) => !x.endsWith(`=${HOJA_BASE}`)))].sort().join(",") : ""
  const hojaClave = cadaTablero ? hojasUsadas || HOJA_BASE : hojaId
  const clave = claveDiseno(JSON.stringify({ ...calculado, nombre: "", divisiones: undefined, hoja: hojaClave, veta: conVeta, ...(divisionesDe(calculado) ? { div: divisionesDe(calculado) } : {}) }))
  refClave.current = clave
  const pagado = !!pagados[clave]
  const costo = creditosDescarga("mueble", m.piezas.length)
  const nombreArchivo = (estado.nombre || plantilla.nombre).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "mueble"
  const dxfHojas = (a = acomodo) => {
    if (!a) return null
    const d = dibujo(a.trazos)
    return dibujoDXF({ ...d, trazos: d.trazos.map((x) => ({ ...x, capa: capaFinal(x.capa, CAPAS_INICIO) })) })
  }
  const bajar = (nombre: string, contenido: string) => {
    const url = URL.createObjectURL(new Blob([contenido], { type: "application/dxf" }))
    const a = document.createElement("a")
    a.href = url
    a.download = nombre
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
  }
  const descargar = async () => {
    if (!ok || !acomodo) return
    if (!pagado) {
      setCobrando(true)
      setAviso(null)
      // Nunca se queda en "Cobrando…": cualquier falla regresa un aviso (ronda 4)
      const r = await cobrarSinTrabarse(() =>
        cobrarDescargaMueble(clave, `${estado.nombre} ${mm(m.medidas.ancho)} × ${mm(m.medidas.fondo)} × ${mm(m.medidas.alto)} mm, ${grosorDe(estado)} mm`, "mueble", m.piezas.length)
      )
      setCobrando(false)
      if (!r.ok) return setAviso({ texto: r.mensaje, login: r.noAutenticado, creditos: r.saldoInsuficiente })
      setPagados((p) => ({ ...p, [clave]: true }))
      trackHerramienta("descarga")
      avisarUso("descarga")
    }
    const dxf = dxfHojas()
    if (dxf) bajar(`${nombreArchivo}-hojas.dxf`, dxf)
  }
  // las hojas una por una para el CAM (ya con los archivos de corte): cada una es un programa
  const hojasCam = useMemo(() => (pagado && acomodo ? hojasParaCam(m, acomodo) : []), [pagado, m, acomodo])
  const hojasRecorte = useMemo(() => (pagado && recorte ? hojasParaCam(m, recorte) : []), [pagado, m, recorte])
  const fresa = fresaDeSeparacion(taller.reglas.separacionCorte)
  /** Una sola pieza al CAM 2D, con sus operaciones */
  const alCam = async (pieza: number) => {
    if (!pagado) return
    const bien = await mandarHojaAlCam(piezaParaCam(muebleSinCanto(m, opHojas.canto), pieza, numero(pieza)), { nombre: nombreArchivo, fresa, parada: false })
    if (!bien) setAviso({ texto: "No se pudo pasar al CAM. Descarga el DXF y súbelo en el CAM 2D." })
  }
  // ---------------- PDF: presupuesto, planos y etiquetas (los mismos que en los otros modos) ----------------
  const nombreUnion = UNIONES_MUEBLE.find((u) => u.id === estado.union)?.nombre || estado.union
  const datosDoc = () => {
    const ajustes = leerGuardado(PRESUPUESTO_GUARDADO, PRESUPUESTO_INICIO)
    return { nombre: estado.nombre || plantilla.nombre, m, union: nombreUnion, taller: String(ajustes.taller || "") || undefined, vetaLarga: () => conVeta, numero, caraArriba: true, gruesoCanto: opHojas.canto, ligaPieza: (i: number) => ligaPieza(window.location.origin, locale, calculado, i, numero(i)) }
  }
  const abrirDoc = (html: string) => {
    setAviso(abrirDocumento(html) ? null : { texto: "Permite las ventanas emergentes para ver el documento." })
  }
  // Cotizar: ya no hay PDF de presupuesto propio; la cotización se crea en el Cotizador del taller
  // desde «Precio al cliente» (CotizarEnCotizador), que está en el costo del material.
  const irACotizar = () => {
    setAviso(null)
    setTimeout(() => irADondeCotizar(document.querySelector("[data-testid=costo-mueble]")), 80)
  }
  // «Un mueble» y «Cuarto completo» son el mismo mueble: se mete al cuarto y se sigue editando ahí
  const [entrada, setEntrada] = useState<EntradaMueble | null>(null)
  const alCuarto = () => {
    const item = ok ? itemDesdeMueble(estado) : null
    if (!item) return
    setEntrada((e) => ({ n: (e?.n || 0) + 1, item }))
    elegirModo("cuarto")
  }
  // el camino de vuelta: una pieza del cuarto se sigue editando sola en «Un mueble»
  const editarSolo = (item: ItemEscena, materialDoc: string) => {
    const e = estadoDesdeItem(item, materialDoc)
    if (!e) return
    setEstado(e)
    setSel(null)
    setExplotar(0)
    confirmar(e.nombre, "inicio", e)
    setAjustar((n) => n + 1)
    setEspacio("diseno")
    elegirModo("guiado")
  }
  const maquilar = () => {
    if (!ok) return
    const bien = mandarPaqueteACotizador(paqueteMaquila(m, estado.nombre || plantilla.nombre, hojasTxt, calculado.grosor), locale)
    if (!bien) setAviso({ texto: "El mueble es muy grande para mandarlo así. Descarga los archivos y súbelos en el cotizador." })
  }

  // ---------------- interfaz ----------------
  const NOMBRE_PARAM: Record<Param, string> = { ancho: "Ancho", alto: "Alto", fondo: "Fondo", repisas: "Repisas", cajones: "Cajones", zoclo: "Zoclo" }
  const deslizador = (k: Param) => {
    const limite = plantilla.limites[k]
    if (!limite) return null
    const nombre = plantilla.etiquetas?.[k] || NOMBRE_PARAM[k]
    const sufijo = k === "repisas" || k === "cajones" ? "" : "mm"
    return (
      <Deslizador
        key={`${plantilla.id}-${k}`}
        etiqueta={nombre}
        valor={estado[k]}
        limite={limite}
        sufijo={sufijo}
        cambiar={(v) => setEstado((e) => ({ ...e, [k]: v, ...(k === "repisas" ? { repisasEn: undefined } : {}) }))}
        soltar={() => confirmar(`${nombre} ${mm(vivo.current[k])}`)}
      />
    )
  }
  const conCajones = !!plantilla.limites.cajones && (!plantilla.frentes.length || tieneCajones(estado.frente))
  const frentes = llevaFrentes(estado)

  const elegirModo = (x: Modo) => {
    if (x === "avanzado" && modo !== "avanzado") setVueltaAvanzado((n) => n + 1)
    setModo(x)
  }
  const nombreModo = (x: Modo) => (x === "cuarto" ? "Cuarto completo" : x === "guiado" || x === "avanzado" ? "Un mueble" : x === "libre" ? "Diseño libre 3D" : "Desde una foto")

  // el cuarto completo trae su propia barra: el selector de modos va en ella (en lugar de la marca)
  const cuarto = cuartoMontado && (
    <div className={modo === "cuarto" ? "contents" : "hidden"}>
      <ActivaCamCtx.Provider value={activaRef.current && modo === "cuarto"}>
      <ProgramaMuebles
        reglasTaller={taller.reglas}
        gruesoCanto={taller.reglas.gruesoCanto}
        entrada={entrada}
        alEditarSolo={editarSolo}
        alUnMueble={() => elegirModo("guiado")}
        modos={
          <select
            value={enMenu(modo)}
            onChange={(e) => elegirModo(e.target.value as Modo)}
            aria-label={t("Modo")}
            className="w-[96px] shrink-0 cursor-pointer rounded-[8px] border border-[#FF6A1A]/60 bg-[#1C2431] px-1.5 py-1.5 text-[12px] font-semibold sm:w-auto sm:px-2 sm:text-[13px] text-white outline-none focus:border-[#FF6A1A]"
          >
            {MODOS_MENU.map((x) => (
              <option key={x} value={x}>
                {t(nombreModo(x))}
              </option>
            ))}
          </select>
        }
      />
      </ActivaCamCtx.Provider>
    </div>
  )

  return (
    <>
    {/* Resultados del panel: cuenta abrir, diseñar, ver el precio, descargar, cotizar y maquilar; sólo mientras Muebles es lo que se ve */}
    {activa && <ContarUsoHerramienta herramienta={modo === "foto" ? "muebles-desde-imagen" : "despiece-muebles"} soloAvisos />}
    {cuarto}
    {otrosMontado && (
    <div className={`hs flex flex-col bg-[#0B0E13] text-[#E6ECF5] ${sinBarras ? "min-h-[100dvh] lg:h-[100dvh]" : "min-h-[calc(100dvh-3.5rem)] lg:h-[calc(100dvh-3.5rem)]"} ${modo === "cuarto" ? "hidden" : ""}`}>
      {/* barra del estudio */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-white/[0.08] px-3 py-2 sm:gap-x-6 sm:gap-y-2 sm:px-4 sm:py-2.5 lg:gap-x-3 2xl:gap-x-6">
        <select value={enMenu(modo)} onChange={(e) => elegirModo(e.target.value as Modo)} aria-label={t("Modo")} className="min-h-[40px] min-w-0 flex-[1_1_104px] cursor-pointer rounded-[9px] border border-[#F07A1A]/60 bg-[#121822] px-2 text-[13px] font-semibold text-white outline-none focus:border-[#F07A1A] sm:hidden">
          {MODOS_MENU.map((x) => (
            <option key={x} value={x}>
              {t(nombreModo(x))}
            </option>
          ))}
        </select>
        <div role="tablist" aria-label={t("Modo")} className="hidden rounded-[10px] bg-white/[0.05] p-1 sm:flex">
          {MODOS_MENU.map((x) => (
            <button
              key={x}
              type="button"
              role="tab"
              aria-selected={enMenu(modo) === x}
              onClick={() => elegirModo(x)}
              className={`rounded-[7px] px-3 py-2 text-[12.5px] font-semibold transition ${enMenu(modo) === x ? "bg-[#F07A1A] text-[#0B0E13]" : "text-white/55 hover:text-white"}`}
            >
              <T>{nombreModo(x)}</T>
            </button>
          ))}
        </div>
        {modo === "guiado" && (
        <input
          value={estado.nombre}
          onChange={(e) => setEstado((s) => ({ ...s, nombre: e.target.value.slice(0, 60) }))}
          onBlur={() => confirmar("Nombre", "opcion")}
          aria-label={t("Nombre del mueble")}
          className="order-3 min-h-[36px] w-0 min-w-0 flex-[1_1_30%] rounded-[6px] border border-transparent bg-transparent px-1.5 py-1 text-[14px] font-semibold sm:order-none sm:w-[190px] sm:flex-none lg:w-[120px] 2xl:w-[190px] text-white outline-none hover:border-white/15 focus:border-[#F07A1A]"
        />
        )}
        {modo === "guiado" && (
        <>
        <BarraPasos paso={paso} alIr={irAPaso} espacio={espacio} alEspacio={setEspacio} avisos={sugerencias.filter((x) => x.nivel !== "info").length} />
        <div className="order-4 flex shrink-0 items-center gap-2 font-mono text-[11.5px] sm:order-none text-white/60 sm:gap-3 sm:tracking-wider">
          <span className={paso === 3 ? "lg:hidden 2xl:inline" : ""} title={m.medidas.fondo > estado.fondo ? t(`Fondo total con puertas y frentes. El cuerpo mide ${mm(estado.fondo)} mm de fondo.`) : undefined}>
            {mm(m.medidas.ancho)} × {mm(m.medidas.fondo)} × {mm(m.medidas.alto)} mm
          </span>
          <span className="h-3 w-px bg-white/15 lg:hidden 2xl:block" />
          <span className="lg:hidden 2xl:inline">
            {m.piezas.length} <T>piezas</T>
          </span>
          {costos.length > 0 && (
            <button type="button" onClick={() => { irAPaso(4); verCosto() }} title={t("Costo aproximado del material. Toca para ver y cambiar los precios.")} className="min-h-[36px] whitespace-nowrap rounded-[8px] border border-white/15 px-2.5 font-bold text-[#F07A1A] transition hover:border-[#F07A1A]" data-testid="costo-barra">
              ≈ {pesos(totalCosto(costos))}{sinPrecio(costos) > 0 && "+"}
            </button>
          )}
        </div>
        </>
        )}
      </div>

      {modo === "foto" ? (
        // Foto, plano o catálogo de caja y espiga (antes vivía en el 2D Studio, /disenar/muebles-desde-imagen)
        <div className={RUEDA_LIBRE}>
          <GeneradorTableros key="foto" enfoque="imagen" gruesoCanto={taller.reglas.gruesoCanto} />
        </div>
      ) : modo === "libre" ? (
        <div className={RUEDA_LIBRE}>
          <div className="hidden border-b border-white/[0.08] px-4 py-2 text-[12.5px] text-white/70 lg:block" data-testid="guia-libre">
            <T>Diseño libre: arrastra para girar el mueble. Toca una pieza y jala sus caras para cambiarle la medida, o usa «+ Agregar» para poner repisas, divisiones, puertas y cajones. El despiece de cada tablero está en «Piezas 2D».</T>
          </div>
          <GeneradorTableros key="libre" enfoque="cocina" inicial={CAJON_LIBRE} bibliotecaPrimero gruesoCanto={taller.reglas.gruesoCanto} />
        </div>
      ) : modo === "avanzado" ? (
        <div className={RUEDA_LIBRE}>
          <div className="flex flex-wrap items-center gap-3 border-b border-white/[0.08] px-4 py-2 text-[12.5px] text-white/65">
            <button type="button" onClick={() => setModo("guiado")} className="rounded-[8px] border border-white/15 px-2.5 py-1 font-semibold text-white/85 hover:border-white/40">
              ← <T>Volver al mueble</T>
            </button>
            <span>
              <T>Editando pieza por pieza: aquí ajustas costos, mano de obra y los datos de tu taller para el presupuesto. Los cambios de piezas no regresan al mueble.</T>
            </span>
          </div>
          {yaCargo && <GeneradorTableros
            key={vueltaAvanzado}
            gruesoCanto={taller.reglas.gruesoCanto}
            enfoque="cocina"
            inicial={{ nombre: estado.nombre, ...tablerosDe(estado), grosor: grosorDe(estado), union: estado.union, material: estado.material, tirador: estado.tirador, disenoFrente: estado.disenoFrente }}
          />}
        </div>
      ) : (
      // en el celular: arriba el 3D (fijo mientras se diseña), abajo el catálogo o las medidas
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* izquierda: plantillas y componentes */}
        <aside className={`order-3 w-full shrink-0 flex-col gap-5 p-4 lg:order-none lg:w-[248px] lg:overflow-y-auto border-white/[0.08] lg:border-r ${paso === 1 && debajo === "muebles" ? "flex" : "hidden lg:flex"} ${sinIzq ? "lg:!hidden" : ""}`}>
          {/* el catálogo es del paso 1; después estorba: ahí van las piezas del mueble */}
          {paso === 1 ? (
            <>
              <PedirConIA pedido={pedido} alEscribir={setPedido} pensando={pensando} respuesta={respuestaIA} crear={disenarConIA} locale={locale} />
              <CatalogoMuebles plantilla={estado.plantilla} nombre={estado.nombre} alBlanco={elegirPlantilla} alDiseno={abrirDiseno} />
            </>
          ) : (
            <button type="button" onClick={() => irAPaso(1)} className="min-h-[38px] rounded-[9px] border border-white/15 px-3 text-left text-[12.5px] font-semibold text-white/85 transition hover:border-[#F07A1A]">
              ← <T>Cambiar de mueble</T>
            </button>
          )}

          <section className="min-h-0">
            <Titulo>Estructura del mueble</Titulo>
            <ArbolEstructura
              raiz={raizArbol}
              pieza={sel}
              rama={sel === null ? rama : null}
              alTocarPieza={(i) => {
                setRama(null)
                setSel(sel === i ? null : i)
                // en la lista y en las hojas la pieza se marca ahí mismo, sin regresar al diseño
                if (paso <= 2) setEspacio("diseno")
              }}
              alTocarRama={(id) => {
                setSel(null)
                setRama(rama === id && sel === null ? null : id)
                setEspacio("diseno")
              }}
            />
          </section>
        </aside>

        {/* centro */}
        <section className={`order-1 flex min-w-0 flex-col lg:relative lg:order-none lg:min-h-0 lg:flex-1 ${espacio === "diseno" ? "sticky top-[104px] z-20 border-b border-white/[0.08] bg-[#0B0E13] sm:top-14 lg:top-auto lg:z-auto lg:border-b-0" : ""}`}>
          <div className={partido ? "flex min-h-0 flex-1 flex-col lg:flex-row" : "contents"}>
          {(espacio === "diseno" || dividir) && (
            <div className={`relative flex min-h-0 flex-1 flex-col bg-[#0F151E] ${partido ? "hidden min-w-0 overflow-hidden lg:flex lg:w-1/2 lg:flex-none lg:border-r lg:border-white/[0.08]" : ""}`}>
              <div className="relative h-[34svh] min-h-[190px] [&_.cursor-grab]:!min-h-0 lg:h-auto lg:min-h-[320px] lg:flex-1">
              {ok ? (
                <Mueble3D piezas={piezas3D} accesorios={m.accesorios} colocacion={escena?.colocacion} ambiente={escena?.ambiente} seleccion={sel} resaltar={resaltadas} explotar={explotar} abrir={abierto ? 1 : 0} aperturas={aperturas} capturar={captura} rayosX={rayosX} realista={realista} cotas={cotas && !realista && !abierto} editable={false} ajustar={ajustar} vista={vista} punto={interior.punto} tirable={interior.tirable} alSeleccionar={(i, p) => { setRama(null); setSel(i); interior.alTocar(i, p) }} />
              ) : (
                <div className="grid h-full place-items-center px-6 text-center text-[14px] text-white/55">
                  <T>{m.errores[0] || "Elige un mueble."}</T>
                </div>
              )}
              {/* viñeta: funde la vista con el resto de la pantalla */}
              <div className="vineta-estudio pointer-events-none absolute inset-0" />

              {(interior.aviso || interior.punto) && <p role="status" className="absolute left-3 right-[104px] top-3 m-0 w-fit max-w-[420px] lg:inset-x-4 lg:bottom-3 lg:top-auto lg:mx-auto rounded-[10px] bg-[#0B0E13]/90 px-3.5 py-2 text-center text-[12.5px] text-white/90"><T>{interior.aviso || "Toca «+ Repisa» para ponerla en este punto."}</T></p>}

              {/* cubo de vistas */}
              <CuboVistas actual={vista.cual} elegir={(cual) => setVista((v) => ({ cual, n: v.n + 1 }))} />

              {/* pieza elegida */}
              {piezaSel && medSel && <TarjetaPieza numero={numero(sel!)} nombre={piezaSel.nombre} medida={`${medSel.largo} × ${medSel.ancho} · ${medSel.grosor} mm`} material={materialDe(piezaSel.material).nombre} canto={medSel.canto} operaciones={operacionesDePieza(piezaSel)} alCam={pagado ? () => alCam(sel!) : undefined} lugar={interior.lugar} danada={danadas.includes(sel!)} alMarcarDanada={() => marcarDanada(sel!)} />}

              </div>

              <ControlesVista explotar={explotar} alExplotar={setExplotar} deshacer={pos > 0 ? () => irA(pos - 1) : null} rehacer={pos < pasos.length - 1 ? () => irA(pos + 1) : null} botones={[
                ...(interior.puedePoner ? [{ nombre: "+ Repisa", activo: !!interior.punto, tocar: interior.ponerRepisa }] : []),
                ...(aperturas ? [{ nombre: "Abrir", activo: abierto, tocar: () => setAbierto(!abierto) }] : []),
                { nombre: "Realista", activo: realista, tocar: () => setRealista(!realista) },
                { nombre: "Rayos X", activo: rayosX, tocar: () => setRayosX(!rayosX) },
                { nombre: "Cotas", activo: cotas, tocar: () => setCotas(!cotas) },
                { nombre: "Encuadrar", activo: false, tocar: () => setAjustar((n) => n + 1) },
              ]} />
            </div>
          )}

          {espacio === "despiece" && (
            <div className="min-h-0 min-w-0 flex-1 overflow-auto p-5">
              <ListaCorte corte={opHojas.canto ? (i) => medidasPieza(piezaSinCanto(m.piezas[i], opHojas.canto)) : null} gruesoCanto={opHojas.canto} filas={filas} sel={sel} setSel={setSel} numero={numero} herrajes={herrajes} notaFondo={m.medidas.fondo > estado.fondo ? `El fondo que eliges (${mm(estado.fondo)} mm) es el del cuerpo: costados y piso miden eso. Arriba dice ${mm(m.medidas.fondo)} mm porque las puertas y frentes suman su grueso al frente.` : null} />
            </div>
          )}

          {espacio === "hojas" && (
            <div className="min-h-0 min-w-0 flex-1 overflow-auto p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-x-5 gap-y-2 [&>h2]:mb-0">
                <Titulo>Acomodo en hojas</Titulo>
                <label className="ml-auto flex cursor-pointer items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-white/45" title={t("Con veta, las piezas no se giran en la hoja: se ve pareja, pero puede usar más hojas.")}>
                  <input type="checkbox" checked={conVeta} onChange={(e) => setVetaElegida(e.target.checked)} className="h-3.5 w-3.5 accent-[#F07A1A]" />
                  <T>Respetar la veta</T>
                </label>
                <SelectorHoja valor={hojaId} cambiar={setHojaId} />
              </div>
              {ok && <div className="mb-3"><ConQueCortas datos={datosExcel} pagado={pagado} /></div>}
              <NotaHoja valor={hojaId} cambiar={setHojaId} enProyecto={tablerosEnUso} volver={`/${locale}/cam/muebles?modo=guiado`} />
              {acomodo?.noCaben.length ? <p className="mb-3 rounded-[8px] bg-[#3A1F12] px-3 py-2 text-[12.5px] text-[#FBD3B5]"><T>No caben en esta hoja:</T> {acomodo.noCaben.join(", ")}</p> : null}
              {acomodo && <HojasAcomodadas acomodo={acomodo} retazos={retazos} sel={sel} alElegir={setSel} tablero={(i) => materialDe(m.piezas[i]?.material || "")} />}
              <p className="mt-4 text-[12px] text-white/40">
                <T>El número de cada pieza es el de la lista de corte y va grabado en la hoja, con 10 mm de margen.</T> <T>Separación entre piezas</T>: {taller.reglas.separacionCorte} mm. {opHojas.canto > 0 && <T>{`Ya se descontaron ${opHojas.canto} mm en cada orilla con canto.`}</T>}
              </p>
              {ok && acomodo && <RecortePiezas marcadas={danadas.filter((i) => i < m.piezas.length).map(fichaPieza)} elegida={sel !== null && sel < m.piezas.length && !danadas.includes(sel) ? fichaPieza(sel) : null} alMarcar={marcarDanada} alQuitar={marcarDanada} alLimpiar={() => setDanadas([])} recorte={recorte} sel={sel} alElegir={setSel} pagado={pagado} dxf={() => (pagado ? dxfHojas(recorte) : null)} hojasCam={hojasRecorte} fresa={fresa} nombreArchivo={nombreArchivo} />}
              {ok && acomodo && <RetazosTrabajo retazos={retazos} origen={estado.nombre || plantilla.nombre} inventario={misRetazos.inventario} cambiar={misRetazos.cambiar} fallo={misRetazos.fallo} cuenta={misRetazos.cuenta} locale={locale} recientes={misRetazos.recientes} usar={usarRetazos && retazosListos.length > 0} alUsar={setUsarRetazos} usados={[...acomodo.enRetazos, ...(recorte?.enRetazos || [])].map((r) => r.id)} hojasAhorradas={Math.max(0, (acomodoBase?.hojas.length || 0) - acomodo.hojas.length)} />}
            </div>
          )}
          </div>

          <FilaCelular paso={paso} debajo={debajo} alDebajo={setDebajo} alIr={irAPaso} />

          <HistorialMueble pasos={pasos} pos={pos} irA={irA}>
            <BotonesPaneles sinIzq={sinIzq} sinDer={sinDer} dividir={dividir} puedeDividir={espacio !== "diseno"} alIzq={() => setSinIzq(!sinIzq)} alDer={() => setSinDer(!sinDer)} alDividir={() => setDividir(!dividir)} />
          </HistorialMueble>
        </section>

        {/* derecha: parámetros y salida */}
        <aside className={`contents lg:flex lg:w-[328px] lg:shrink-0 lg:flex-col border-white/[0.08] lg:border-l ${paso === 4 ? "lg:overflow-y-auto" : ""} ${sinDer ? "lg:!hidden" : ""}`}>
          <div className={`order-4 min-h-0 flex-col gap-5 p-4 lg:order-none lg:flex ${paso === 4 ? "" : "lg:flex-1 lg:overflow-y-auto"} ${paso === 1 && debajo === "muebles" ? "hidden" : "flex"}`}>
            {paso === 1 && (
            <>
            <section className="flex flex-col gap-3">
              <Titulo>Parámetros</Titulo>
              {deslizador("ancho")}
              {deslizador("fondo")}
              {deslizador("alto")}
              {conCajones ? deslizador("cajones") : deslizador("repisas")}
              {maxDivisiones(estado) > 0 && <Deslizador key={`${plantilla.id}-div`} etiqueta="Divisiones" valor={divisionesDe(estado)} limite={{ min: 0, max: maxDivisiones(estado), paso: 1 }} sufijo="" cambiar={(v) => setEstado((e) => ({ ...e, divisiones: v || undefined, divisionesEn: undefined }))} soltar={() => confirmar(`Divisiones ${divisionesDe(vivo.current)}`)} />}
              <UnionDivision estado={estado} cambiar={cambiar} mover={(v) => setEstado((e) => ({ ...e, peine: v }))} />
              {deslizador("zoclo")}
              <RecorteZoclo estado={estado} cambiar={cambiar} />
              {plantilla.cocina && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <Opcion activo={estado.conAltos} onClick={() => cambiar({ conAltos: !estado.conAltos }, estado.conAltos ? "Sin altos" : "Con altos")}>
                    Gabinetes altos
                  </Opcion>
                  <Opcion activo={estado.conRefri} onClick={() => cambiar({ conRefri: !estado.conRefri }, estado.conRefri ? "Sin refri" : "Con refri")}>
                    Refrigerador
                  </Opcion>
                  <Opcion activo={estado.conColumna} onClick={() => cambiar({ conColumna: !estado.conColumna }, estado.conColumna ? "Sin alacena" : "Con alacena")}>
                    Alacena
                  </Opcion>
                </div>
              )}
            </section>

            {frentes && (
              <section className="flex flex-col gap-2">
                <Titulo>Estilo</Titulo>
                <div className="grid grid-cols-3 gap-1.5">
                  {ESTILOS.map((x) => {
                    const activo = estado.material === x.material && estado.tirador === x.tirador && estado.disenoFrente === x.disenoFrente
                    return (
                      <button
                        key={x.id}
                        type="button"
                        aria-pressed={activo}
                        title={t(x.nota)}
                        onClick={() => cambiar({ material: x.material, tirador: x.tirador, disenoFrente: x.disenoFrente }, x.nombre)}
                        className={`flex flex-col items-center gap-1 rounded-[10px] border px-1.5 py-2 transition ${activo ? "border-[#F07A1A] bg-[#F07A1A]/[0.08] text-white" : "border-white/[0.08] text-white/60 hover:border-white/25 hover:text-white"}`}
                      >
                        <span className="h-4 w-8 rounded-[4px] border border-white/20" style={{ background: materialDe(x.material).color }} />
                        <span className="text-[11px] font-medium">
                          <T>{x.nombre}</T>
                        </span>
                      </button>
                    )
                  })}
                </div>
              </section>
            )}

            {(plantilla.frentes.length > 0 || frentes) && (
              <section className="flex flex-col gap-2">
                <Titulo>Frente</Titulo>
                {plantilla.frentes.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {plantilla.frentes.map((f: Frente) => (
                      <Opcion key={f} activo={estado.frente === f} onClick={() => cambiar({ frente: f }, NOMBRE_FRENTE[f])}>
                        {NOMBRE_FRENTE[f]}
                      </Opcion>
                    ))}
                  </div>
                )}
                {frentes && (
                  <>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {DISENOS_FRENTE.map((x) => (
                        <Opcion key={x.id} activo={estado.disenoFrente === x.id} titulo={x.nota} onClick={() => cambiar({ disenoFrente: x.id }, x.nombre)}>
                          {x.nombre}
                        </Opcion>
                      ))}
                    </div>
                  </>
                )}
              </section>
            )}

            <MaterialMueble estado={estado} cambiar={cambiar} enProyecto={tablerosEnUso} volver={`/${locale}/cam/muebles?modo=guiado`} aviso={avisos.find(esAvisoCajas)} />

            </>
            )}

            {paso === 2 && (
            <>
            <ReglasDelTaller reglas={taller.reglas} guardar={taller.guardar} cuenta={taller.cuenta} locale={locale} />
            {frentes && (
              <section className="flex flex-col gap-2">
                <Titulo>Jaladera</Titulo>
                <div className="flex flex-wrap gap-1.5">
                  {TIRADORES.map((x) => (
                    <Opcion key={x.id} activo={estado.tirador === x.id} titulo={x.nota} onClick={() => cambiar({ tirador: x.id }, x.nombre)}>
                      {x.nombre}
                    </Opcion>
                  ))}
                </div>
              </section>
            )}
            <section className="flex flex-col gap-2">
              <Titulo>Unión</Titulo>
              <div className="flex flex-wrap gap-1.5">
                {UNIONES_MUEBLE.map((x) => (
                  <Opcion key={x.id} activo={estado.union === x.id} titulo={x.nota} onClick={() => cambiar({ union: x.id }, x.nombre)}>
                    {x.nombre}
                  </Opcion>
                ))}
              </div>
              {(plantilla.cocina || (!!plantilla.limites.repisas && plantilla.categoria !== "negocio" && !conCajones && estado.repisas > 0)) && (
                <Opcion activo={estado.repisasMovibles} onClick={() => cambiar({ repisasMovibles: !estado.repisasMovibles }, estado.repisasMovibles ? "Repisas fijas" : "Sistema 32")}>
                  Repisas movibles (sistema 32)
                </Opcion>
              )}
            </section>

            <section className="flex flex-col gap-1.5">
              <Titulo>Herrajes y compras</Titulo>
              {herrajes.length ? herrajes.map((c, i) => <Dato key={i} nombre={c.nombre} valor={`×${c.cantidad}`} />) : <p className="m-0 text-[12.5px] text-white/50"><T>Este mueble no lleva herrajes.</T></p>}
              {m.cantoMetros > 0 && <Dato nombre="Canto" valor={`${m.cantoMetros} m`} />}
            </section>
            </>
            )}

            {paso >= 3 && (
            <>
            <section className="flex flex-col gap-1.5">
              <Titulo>Resumen</Titulo>
              <Dato nombre="Tablero" valor={`${area.toFixed(2)} m²`} />
              {acomodo?.grupos.filter((g) => g.hojas.length).map((g) => <Dato key={g.nombre} nombre={g.nombre} valor={`${g.hojas.length} ${g.hojas.length === 1 ? t("hoja") : t("hojas")}`} />)}
              {acomodo && acomodo.hojas.length > 0 && <Dato nombre="Aprovechamiento" valor={`${Math.round(acomodo.aprovechamiento * 100)}%`} acento />}
              {m.cantoMetros > 0 && <Dato nombre="Canto" valor={`${m.cantoMetros} m`} />}
              {herrajes.slice(0, 4).map((c, i) => <Dato key={i} nombre={c.nombre} valor={`×${c.cantidad}`} />)}
            </section>

            <CostoMueble metros={metrosDe(m.medidas.ancho)} renglones={costos} poner={cambiarPrecio} abierto={verPrecios} alAbrir={setVerPrecios} enProyecto={tablerosEnUso} cotizar={{ nombre: estado.nombre || plantilla.nombre, detalle: `${mm(m.medidas.ancho)} × ${mm(m.medidas.fondo)} × ${mm(m.medidas.alto)} mm, ${m.piezas.length} piezas.`, pendiente: ok ? undefined : "Corrige los avisos del mueble antes de cotizar." }} />

            <RevisorDiseno sugerencias={sugerencias} buscando={buscandoAhorro} alAplicar={aplicarSugerencia} alRevisar={revisarSugerencia} />
            </>
            )}
          </div>

          {/* salida: en el paso 4 va completa y primero (es a lo que se vino); antes, el botón que lleva al paso que sigue */}
          <div className={paso === 4 ? "order-first" : "order-5 lg:order-none"}>
          {paso === 4 ? (
            <SalidasMueble modelo={<>
              <ExcelMueble base={{ muebles: 1, metros: metrosDe(m.medidas.ancho), metrosCubierta: 0 }} archivo={nombreArchivo} pagado={ok && pagado} datos={datosExcel} />
              <ModeloSketchUp mueble={m} tramos={escena?.colocacion} nombre={estado.nombre || plantilla.nombre} archivo={`${nombreArchivo}-3d`} pagado={ok && pagado} />
            </>} ok={ok} plantilla={estado.plantilla} locale={locale} cobrando={cobrando} pagado={pagado} costo={costo} aviso={aviso} maquilar={maquilar} descargar={descargar} hojasCam={hojasCam} nombreArchivo={nombreArchivo} fresa={fresa} alCotizar={irACotizar} alPlanos={() => abrirDoc(htmlPlanos(datosDoc()))} alEtiquetas={() => abrirDoc(htmlEtiquetas(datosDoc(), 1))} alCuarto={alCuarto} alAvanzado={() => { setVueltaAvanzado((n) => n + 1); setModo("avanzado") }} />
          ) : (
            <SiguientePaso paso={paso} alIr={irAPaso} />
          )}
          </div>
        </aside>
      </div>

      )}

      <style>{`
        .vineta-estudio{background:radial-gradient(ellipse at 50% 45%,transparent 58%,#0B0E13 100%)}
        .hs-rango{-webkit-appearance:none;appearance:none;height:2px;border-radius:2px;outline:none;cursor:pointer;background:linear-gradient(90deg,#F07A1A var(--p,0%),rgba(255,255,255,.16) var(--p,0%))}
        .hs-rango::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:14px;height:14px;border-radius:50%;background:#0B0E13;border:2px solid #F07A1A;box-shadow:0 0 0 0 rgba(240,122,26,.35);transition:box-shadow .15s}
        .hs-rango::-moz-range-thumb{width:10px;height:10px;border-radius:50%;background:#0B0E13;border:2px solid #F07A1A}
        .hs-rango:hover::-webkit-slider-thumb,.hs-rango:focus-visible::-webkit-slider-thumb{box-shadow:0 0 0 6px rgba(240,122,26,.18)}
        .hs ::-webkit-scrollbar{width:8px;height:8px}.hs ::-webkit-scrollbar-thumb{background:rgba(255,255,255,.12);border-radius:8px}
      `}</style>
    </div>
    )}
    <VentanaMisMateriales />
    </>
  )
}
