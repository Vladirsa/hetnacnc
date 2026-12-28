"use client"

// Estado y operaciones del editor de muebles pieza por pieza. La pantalla está en
// PanelElegir, PanelEditar, PanelCorte y VisorEditor; las arma GeneradorTableros.tsx.
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { vieneDeRegreso } from "@/lib/muebles/regreso"
import { useHerramientaActiva } from "@/components/hetna/cam/activa-cam"
import { useParams } from "next/navigation"
import { Seccion, numero } from "@/components/hetna/estudio3d/Controles"
import type { Herramienta } from "@/lib/generador/ensamble"
import { HOJAS_TABLERO, type Veta, listaCorteCSV } from "@/lib/generador/acomodoHojas"
import { dibujo } from "@/lib/generador/geo2d"
import { TABLEROS_INICIO, type Tablero, type TipoUnion, UNIONES } from "@/lib/generador/tableros"
import { type DefHerraje, HERRAJE_DE_UNION, HERRAJES_BASE } from "@/lib/generador/herrajes"
import { CAPAS_INICIO, type PlantillasCapas, capaFinal } from "@/lib/generador/capas"
import { dibujoDXF } from "@/lib/generador/vectores"
import { hacerZip } from "@/lib/generador/zip"
import { mandarArchivosAFabricar, mandarVariosAFabricar, MAX_ARCHIVOS_FABRICAR } from "@/lib/generador/aCotizador"
import { avisarUso } from "@/lib/generador/uso"
import { avisosHojas, hojasParaFabricar, textoHojas } from "@/lib/generador/hojasFabricar"
import { listaCorte } from "@/lib/generador/planosTaller"
import { type DatosPresupuesto, abrirDocumento, partidasPresupuesto } from "@/lib/generador/planosTaller"
import { metrosDe, partidasCobros, sumarCobros } from "@/lib/muebles/cobros"
import { MODELOS_COCINA, opcionesModelo } from "@/lib/generador/bibliotecaCocina"
import { CATALOGO, miniaturaSVG } from "@/lib/generador/catalogoMuebles"
import { type Abertura, COCINA_INICIO, HABITACION_INICIO, type Modulo, type OpcionesHabitacion, proponerModulos } from "@/lib/generador/cocina"
import { GABINETE_INICIO, type OpcionesGabinete, gabinete } from "@/lib/generador/gabinete"
import { type DisenoFrente, type Tirador, type TableroC, type TipoComponente, agregarComponente, esEstructura, ladosPieza, materialDe, muebleCompleto } from "@/lib/generador/componentes"
import { disenarTablerosDesdeImagen, mandarAlCotizador } from "@/lib/muebles/acciones"
import { type Eje, type TipoNuevo, agregar, duplicar, ejeDelgado, mover, quitar } from "@/lib/generador/editorTableros"
import { type Jalon, deltaDeMedida, despuesDeJalar, medidaJalada } from "@/lib/generador/jalon"
import { lugarDeGrupo, tiposDePiezas } from "@/lib/generador/tiposModelo"
import { pegar, textoPegado } from "@/lib/generador/imanes"
import { muebleSinCanto } from "@/lib/generador/descuentoCanto"
import { acomodarConVeta, bloquesDeVeta } from "@/lib/muebles/vetaContinua"
import { cuantasSiguen, empujarConVecinas, limitar, vecinas } from "@/lib/generador/vecinas"
import { claveDiseno, piezasTendidas, reducirImagen } from "../GeneradorEnsamble"
import { useHerrajes } from "../BibliotecaHerrajes"
import { MisDisenos, PanelCreditos } from "../PanelCuenta"
import { TEXTO_PRECIO_DESCARGA_MUEBLES, creditosDescarga } from "@/lib/hetna/precios-diseno"
import { alCambiarPrecios } from "@/components/hetna/cam/muebles/usePreciosCuenta"
import { CADA_TABLERO, hojasDeCompra, leerGuardado, marcasDeHoja, medidasDeHoja } from "@/lib/generador/presupuestoMueble"
import { renglonesConReferencia } from "@/lib/muebles/precioCuarto"
import { partesDeMueble } from "@/lib/cotizador/partes-proyecto"
import type { AmbienteVista, ColocacionVista, VistaEstandar } from "../Mueble3D"
import { useFresas } from "../SelectorFresa"

import type { PestanaCel } from "./Celular"
import { type DisenoInicial, EJEMPLO, type Pt, TABLERO, bajarArchivo, nombreArchivo, useGuardado } from "./base"

// sinBiblioteca: lo abre el Estudio de Muebles con su cocina ya armada; la biblioteca de
// aquí la cambiaría por un solo gabinete, así que no se muestra (se diseña en el estudio).
// alPagar: avisa a quien lo contiene (el Cuarto completo) que este diseño ya se pagó, para soltar sus etiquetas
// claveAlias / alClave: el Cuarto completo y este paso 2 comparten el cupo del presupuesto con sus dos claves
export type PropsEditor = { cabecera?: React.ReactNode; enfoque?: "imagen" | "cocina"; inicial?: DisenoInicial; vistaInicial?: "3d" | "2d"; sinBiblioteca?: boolean; bibliotecaPrimero?: boolean; alPagar?: (incluidoEnPlan?: boolean) => void; claveAlias?: string; alClave?: (clave: string) => void; /** regla del taller: mm que descuenta en cada orilla con canto (0: no descuenta) */ gruesoCanto?: number }

export function useEditorMueble({ cabecera, enfoque = "imagen", inicial, vistaInicial, sinBiblioteca = false, bibliotecaPrimero = false, alPagar, claveAlias, alClave, gruesoCanto = 0 }: PropsEditor) {
  const inicioCocina = enfoque === "cocina" ? gabinete(opcionesModelo(MODELOS_COCINA[1], MODELOS_COCINA[1].medidas, 18)).tableros : null
  const { locale } = useParams<{ locale: string }>()
  const [nombre, setNombre] = useState(inicial?.nombre || (enfoque === "cocina" ? MODELOS_COCINA[1].nombre : EJEMPLO.nombre))
  const [tableros, setTableros] = useState<TableroC[]>(inicial?.tableros || inicioCocina || EJEMPLO.tableros)
  const [esEjemplo, setEsEjemplo] = useState(!inicial && enfoque !== "cocina")
  const [foto, setFoto] = useState<string | null>(null)
  const [leyendo, setLeyendo] = useState(false)
  const [lectura, setLectura] = useState<{ texto: string; tipo: "ok" | "aviso" | "error"; login?: boolean; creditos?: boolean } | null>(null)
  const [abierto, setAbierto] = useState<number | null>(null)
  const [textos, setTextos] = useState<Record<string, string>>({}) // lo que el cliente escribe en las medidas de cada tablero
  const [v, setV] = useState<Record<string, string>>({ ancho: "", fondo: "", alto: "", grosor: String(inicial?.grosor || EJEMPLO.grosor), holgura: "0.3", saliente: "0" })
  const [laser, setLaser] = useState(false)
  const [herr, setHerr] = useState("base-r635") // fresa de corte (id de la base)
  const [herrRanura, setHerrRanura] = useState("base-r3")
  const [herrV, setHerrV] = useState("base-v60")
  const { todas: fresas, agregar: agregarFresa } = useFresas()
  // acomodo de espigas y esquinas
  const [alivio, setAlivio] = useState<"hueso" | "t" | "ninguno">("hueso")
  const [numEspigas, setNumEspigas] = useState(0)
  const [anchoEspiga, setAnchoEspiga] = useState("")
  const [esquinas, setEsquinas] = useState<{ tipo: "recta" | "redonda" | "chaflan"; medida: string }>({ tipo: "recta", medida: "10" })
  const [union, setUnion] = useState<TipoUnion>(inicial?.union || (enfoque === "cocina" ? "confirmat" : "espiga"))
  const herrajes = useHerrajes()
  const [herraje, setHerraje] = useState<DefHerraje>(inicial?.herraje || HERRAJES_BASE[0])
  // al escoger Confirmat, Minifix o Taquete se usa ese herraje (con las medidas que el cliente le haya puesto)
  useEffect(() => {
    const id = HERRAJE_DE_UNION[union]
    if (id) setHerraje(herrajes.todos.find((h) => h.id === id) || HERRAJES_BASE[0])
  }, [union, herrajes.todos.length]) // eslint-disable-line react-hooks/exhaustive-deps
  const [movibles, setMovibles] = useState(false) // repisas sobre pines
  const [vista, setVista] = useState<{ cual: VistaEstandar; n: number } | undefined>(undefined)
  const nombreUnion = union === "biblioteca" ? herraje.nombre : UNIONES.find((x) => x.id === union)?.nombre || ""
  const [sel, setSel] = useState<number | null>(null) // pieza seleccionada en el 3D (índice de tablerosFinales)
  const [punto, setPunto] = useState<Pt | null>(null) // donde tocó el cliente
  const [explotar, setExplotar] = useState(0)
  // en el celular los controles empiezan ocultos (tapan el mueble)
  const [controles, setControles] = useState(true)
  useEffect(() => {
    if (window.innerWidth < 768) setControles(false)
  }, [])
  const [rayosX, setRayosX] = useState(false)
  const [verCotas, setVerCotas] = useState(true)
  const [ajustar, setAjustar] = useState(0)
  const [pasado, setPasado] = useState<TableroC[][]>([])
  const [futuro, setFuturo] = useState<TableroC[][]>([])
  // Resultados: «diseñó» es que la persona ya cambió algo (hay qué deshacer)
  const yaCambio = pasado.length > 0
  useEffect(() => {
    if (yaCambio) avisarUso("diseno")
  }, [yaCambio])
  const [material, setMaterial] = useState(inicial?.material || "melamina-blanca")
  const [patas, setPatas] = useState("0")
  const [cantoPropio, setCantoG] = useState<number | null>(null)
  // ¿se cortan las piezas sin el canto? null: lo que diga la regla del taller
  const [descontar, setDescontar] = useState<boolean | null>(null)
  const cantoG = cantoPropio ?? (gruesoCanto || 1)
  const cantoCorte = (descontar ?? gruesoCanto > 0) ? cantoG : 0
  const [tirador, setTirador] = useState<Tirador>(inicial?.tirador || "jaladera")
  const [disenoFrente, setDisenoFrente] = useState<DisenoFrente>(inicial?.disenoFrente || "liso")
  // cocina completa en una pared
  const [varios, setVarios] = useState(!!inicial?.varios)
  const [pared, setPared] = useState("3000")
  const [conColumna, setConColumna] = useState(true)
  const [modulos, setModulos] = useState<Modulo[]>(() => proponerModulos(3000, true))
  const [conAltos, setConAltos] = useState(true)
  const [conCubierta, setConCubierta] = useState(true)
  const [alturaAltos, setAlturaAltos] = useState(String(COCINA_INICIO.alturaAltos))
  const sumaModulos = modulos.reduce((t, x) => t + (x.ancho || 0), 0)
  // cocina en una habitación (L o U, ventanas, puertas, isla)
  const [hab, setHab] = useState<Omit<OpcionesHabitacion, "grosor" | "isla"> & { conIsla: boolean; islaLargo: number; islaPasillo: number }>({ ...HABITACION_INICIO, conIsla: false, islaLargo: 1800, islaPasillo: 1000 })
  const [habTxt, setHabTxt] = useState<Record<string, string>>({})
  // firma: nombre del primer tablero del diseño (mientras siga ahí, se muestra la escena)
  const [habVista, setHabVista] = useState<{ firma: string; colocacion: ColocacionVista[]; ambiente: AmbienteVista } | null>(null)
  const [verHab, setVerHab] = useState(true)
  const numHab = (k: string, inicial: number, poner: (n: number) => void) => ({
    valor: habTxt[k] ?? String(inicial),
    cambiar: (x: string) => {
      setHabTxt((t) => ({ ...t, [k]: x }))
      if (x.trim() !== "" && Number.isFinite(numero(x))) poner(numero(x))
    },
  })
  const setAb = (i: number, c: Partial<Abertura>) => setHab((h) => ({ ...h, aberturas: h.aberturas.map((a, j) => (j === i ? { ...a, ...c } : a)) }))
  // biblioteca de cocina: modelo elegido y sus medidas
  const [modeloSel, setModeloSel] = useState<string | null>(null)
  // Filtros de la biblioteca (dic 2026, Vlado: "ese costado está muy extenso"):
  // un grupo a la vez (o todos) y búsqueda por nombre
  const [grupoBib, setGrupoBib] = useState<string>("cocina")
  const [buscarBib, setBuscarBib] = useState("")
  const [medModelo, setMedModelo] = useState({ ancho: "", alto: "", fondo: "" })
  const modelos = useMemo(() => (enfoque === "cocina" ? MODELOS_COCINA.map((x) => ({ ...x, svg: miniaturaSVG(gabinete(opcionesModelo(x, x.medidas, 18)).tableros, 120, 64).replace(/width="\d+" height="\d+"/, 'width="100%" height="100%"') })) : []), [enfoque])
  const modeloActual = MODELOS_COCINA.find((x) => x.id === modeloSel) || null
  // miniaturas del catálogo (una vez)
  const catalogo = useMemo(() => CATALOGO.filter((c) => c.categoria !== "Cocina").map((c) => ({ ...c, tipos: tiposDePiezas(c.generar(18)), svg: miniaturaSVG(c.generar(18), 120, 64).replace(/width="\d+" height="\d+"/, 'width="100%" height="100%"') })), [])
  const [gab, setGab] = useState<Omit<OpcionesGabinete, "grosor" | "gFrente">>(GABINETE_INICIO.bajo)
  const [gabTxt, setGabTxt] = useState<Record<string, string>>({})
  const campoGab = (k: "ancho" | "alto" | "fondo" | "zoclo" | "zocloRemetido" | "repisas" | "cajones") => ({
    valor: gabTxt[k] ?? String(gab[k]),
    cambiar: (x: string) => {
      setGabTxt((s) => ({ ...s, [k]: x }))
      if (x.trim() !== "" && Number.isFinite(numero(x))) setGab((g) => ({ ...g, [k]: numero(x) }))
    },
  })
  const [hueco, setHueco] = useState({ ancho: "160", alto: "60" })
  const [pagados, setPagados] = useState<Record<string, boolean>>({})
  const [cobrando, setCobrando] = useState(false)
  const [avisoCobro, setAvisoCobro] = useState<{ texto: string; login?: boolean; creditos?: boolean } | null>(null)
  const cambiar = (k: string) => (x: string) => setV((s) => ({ ...s, [k]: x }))

  const fresaCorte = fresas.find((f) => f.id === herr)
  const herramienta: Herramienta = laser ? { tipo: "laser" } : { tipo: "fresa", diametro: fresaCorte?.diametro || 6.35 }
  const opciones = {
    union,
    herraje,
    // los que piden los muebles del Cuarto completo por su id
    herrajes: [...(inicial?.herrajes || []), ...herrajes.todos],
    tirador,
    disenoFrente,
    material,
    patas: Math.max(0, numero(patas) || 0),
    varios,
    ancho: numero(v.ancho) || undefined,
    fondo: numero(v.fondo) || undefined,
    alto: numero(v.alto) || undefined,
    grosor: numero(v.grosor) || TABLEROS_INICIO.grosor,
    holgura: numero(v.holgura) >= 0 ? numero(v.holgura) : TABLEROS_INICIO.holgura,
    saliente: numero(v.saliente) >= 0 ? numero(v.saliente) : 0,
    herramienta,
    alivio,
    numEspigas,
    anchoEspiga: numero(anchoEspiga) || 0,
    esquinas: { tipo: esquinas.tipo, medida: numero(esquinas.medida) || 0 },
  }
  const clave = JSON.stringify({ tableros, opciones })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const m = useMemo(() => muebleCompleto(tableros, opciones), [clave])
  // lo que se corta: las piezas a su medida de corte (el 3D, los planos y el costo del canto usan la final)
  const mCorte = useMemo(() => muebleSinCanto(m, cantoCorte), [m, cantoCorte])
  // ---- acomodo en hojas ----
  // Ronda 8 (Héctor): el costo contaba 2 hojas cuando cabían en 1. El acomodo real se calcula
  // siempre para el costo; el interruptor sólo decide si se dibuja y descarga acomodado. Se recuerda.
  const [acomodarG, setAcomodarG] = useGuardado<{ on: boolean }>("hetna-muebles-acomodar", { on: false })
  const acomodar = acomodarG.on === true
  const setAcomodar = (v: boolean) => setAcomodarG(() => ({ on: v }))
  // la hoja: de entrada la de compra de cada tablero (Mis materiales); o una misma medida para todo
  const [hojaId, setHojaId] = useState<string>(CADA_TABLERO)
  const cadaTablero = hojaId === CADA_TABLERO
  const [hojaPropia, setHojaPropia] = useState({ largo: "2440", ancho: "1220" })
  const [precios, setPrecios] = useGuardado<Record<string, string>>("hetna-precios", {})
  // otra pantalla de esta pestaña cambió un precio o una hoja de compra («Diseñar», Mis materiales): se leen otra vez
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => alCambiarPrecios(() => setPrecios(() => leerGuardado<Record<string, string>>("hetna-precios", {}))), [])
  const marcas = marcasDeHoja(precios)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- de los precios sólo cuentan las hojas de compra
  const compra = useMemo(() => hojasDeCompra(precios), [marcas])
  const [ah, setAh] = useState({ separacion: "", margen: "10", copias: "1" })
  const [vetaElegida, setConVeta] = useState<boolean | null>(null)
  // sin escoger: se respeta en los materiales que traen veta (encino, nogal…)
  const conVeta = vetaElegida ?? m.piezas.some((p) => materialDe(p.material).veta)
  const conVetaEn = (material: string) => vetaElegida ?? materialDe(material).veta
  const [etiquetas, setEtiquetas] = useState(true)
  const [vetas, setVetas] = useState<Record<string, Veta>>({}) // por nombre de pieza
  const hoja = hojaId === "propia" ? { largo: numero(hojaPropia.largo) || 2440, ancho: numero(hojaPropia.ancho) || 1220 } : HOJAS_TABLERO.find((h) => h.id === hojaId) || HOJAS_TABLERO[0]
  const sepAuto = herramienta.tipo === "fresa" ? herramienta.diametro + 2 : 3
  const separacion = ah.separacion.trim() === "" ? sepAuto : Math.max(0, numero(ah.separacion) || 0)
  const copias = Math.max(1, Math.min(50, Math.round(numero(ah.copias) || 1)))
  const vetaDe = (nombre: string): Veta => vetas[nombre] ?? "largo"
  // piezas de distinto material o grosor van en hojas distintas: un acomodo por grupo
  const acomodoReal = useMemo(() => {
    if (!m.piezas.length || m.errores.length) return null
    const grupos = new Map<string, { nombre: string; material: string; grosor: number; idx: number[] }>()
    m.piezas.forEach((p, i) => {
      const g = Math.round(p.grosor * 10) / 10
      const k = `${p.material}|${g}`
      if (!grupos.has(k)) grupos.set(k, { material: p.material, grosor: g, nombre: `${materialDe(p.material).nombre} ${g} mm`, idx: [] })
      grupos.get(k)!.idx.push(i)
    })
    const res: { nombre: string; k: string; largo: number; ancho: number; r: ReturnType<typeof acomodarConVeta>["r"] }[] = []
    const trazos: ReturnType<typeof acomodarConVeta>["r"]["trazos"] = []
    let dy = 0
    let n0 = 0
    let vetaContinua = 0
    const margen = Math.max(0, numero(ah.margen) || 0)
    const veces = acomodar ? copias : 1
    for (const [k, g] of grupos) {
      const vetaG = conVetaEn(g.material)
      // cada tablero en su hoja de compra, o todos en la medida elegida
      const hg = cadaTablero ? compra(g.material, g.grosor) : hoja
      // puertas y cajones vecinos, juntos en la hoja: el dibujo de la madera sigue de uno al otro
      const bloques = vetaG && veces === 1 ? bloquesDeVeta(mCorte, separacion, vetaDe, { largo: hg.largo - 2 * margen, ancho: hg.ancho - 2 * margen }) : []
      const { r, juntas } = acomodarConVeta(
        g.idx.map((i) => ({ id: `p${i}`, nombre: m.piezas[i].nombre, trazos: piezasTendidas([mCorte.piezas[i]]), veta: vetaDe(m.piezas[i].nombre), cantidad: veces })),
        bloques,
        { largo: hg.largo, ancho: hg.ancho, separacion, margen, conVeta: vetaG, etiquetas: acomodar && etiquetas, desde: n0, rotulo: g.nombre },
      )
      vetaContinua += juntas
      n0 += r.piezas
      for (const t of r.trazos) trazos.push({ ...t, pts: t.pts.map(([x, y]) => [x, y + dy] as [number, number]) })
      dy -= r.hojas.length * (hg.ancho + 150) + (r.hojas.length ? 250 : 0)
      res.push({ nombre: g.nombre, k, largo: hg.largo, ancho: hg.ancho, r })
    }
    const hojasTot = res.reduce((t, x) => t + x.r.hojas.length, 0)
    const area = res.reduce((t, x) => t + x.r.aprovechamiento * x.r.hojas.length, 0)
    return {
      grupos: res,
      hojas: res.flatMap((x) => x.r.hojas),
      piezas: res.reduce((t, x) => t + x.r.piezas, 0),
      noCaben: res.flatMap((x) => x.r.noCaben),
      aprovechamiento: hojasTot ? area / hojasTot : 0,
      trazos,
      vetaContinua,
    }
  }, [acomodar, m, mCorte, hoja.largo, hoja.ancho, cadaTablero, compra, separacion, ah.margen, vetaElegida, etiquetas, copias, vetas]) // eslint-disable-line react-hooks/exhaustive-deps
  // "2440 × 1220" si todas las hojas son de esa medida; si cada tablero lleva la suya, se dice
  const medidaHojas = acomodoReal && new Set(acomodoReal.grupos.map((g) => `${g.largo} × ${g.ancho}`)).size > 1 ? "la medida de cada tablero" : `${acomodoReal?.grupos[0]?.largo ?? hoja.largo} × ${acomodoReal?.grupos[0]?.ancho ?? hoja.ancho}`
  const acomodo = acomodar ? acomodoReal : null
  const d = useMemo(() => {
    if (!m.piezas.length || m.errores.length) return null
    if (acomodo && acomodo.hojas.length) return dibujo(acomodo.trazos)
    return dibujo(piezasTendidas(mCorte.piezas))
  }, [m, mCorte, acomodo])
  const bajarLista = () => {
    if (!acomodo) return
    const numeros = new Map<string, number[]>()
    for (const h of acomodo.hojas) for (const c of h.colocadas) numeros.set(c.id, [...(numeros.get(c.id) || []), c.n])
    // orillas con canto: las de la pieza (automáticas o escogidas a mano), las mismas que se descuentan en los archivos
    const filas = m.piezas.map((p, i) => {
      let l1 = false, l2 = false, a1 = false, a2 = false
      const { a: ladoU, b: ladoV } = ladosPieza(p)
      for (const l of p.cantoLados || []) {
        // una orilla «u» mide lo que la pieza en v
        const larga = l[0] === "u" ? ladoV >= ladoU : ladoU >= ladoV
        if (larga) l1 ? (l2 = true) : (l1 = true)
        else a1 ? (a2 = true) : (a1 = true)
      }
      const us = p.contorno.map((q) => q[0]), vs = p.contorno.map((q) => q[1])
      const a = Math.max(...us) - Math.min(...us), b = Math.max(...vs) - Math.min(...vs)
      return { canto: { l1, l2, a1, a2, grosor: cantoG, descontar: cantoCorte }, nombre: p.nombre, material: materialDe(p.material).nombre, largo: Math.max(a, b), ancho: Math.min(a, b), grosor: p.grosor, cantidad: copias, veta: conVetaEn(p.material) ? vetaDe(p.nombre) : ("libre" as Veta), numeros: (numeros.get(`p${i}`) || []).sort((x, y) => x - y) }
    })
    const url = URL.createObjectURL(new Blob(["\ufeff" + listaCorteCSV(filas)], { type: "text/csv;charset=utf-8" }))
    const a = document.createElement("a")
    a.href = url
    a.download = `lista-de-corte-${m.medidas.ancho}x${m.medidas.alto}.csv`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  // ---- editor: cada cambio se hace sobre el mueble ya armado (lo que se ve) ----
  const base = useCallback((): TableroC[] => (m.piezas.length ? [...m.tablerosFinales, ...m.sueltos] : tableros), [m, tableros])
  const aplicar = useCallback(
    (cambio: (ts: TableroC[]) => TableroC[], nuevaSel?: number | null, juntar = false) => {
      const antes = base()
      const despues = cambio(antes)
      if (despues === antes) return
      // juntar: la tecla sostenida es un solo paso de «Deshacer» (no borra el historial)
      if (!juntar) setPasado((h) => [...h.slice(-49), tableros])
      setFuturo([])
      setTableros(despues)
      setTextos({})
      setEsEjemplo(false)
      // el mueble ya armado trae sus medidas: las totales quedan libres
      setV((x) => ({ ...x, ancho: "", fondo: "", alto: "" }))
      if (nuevaSel !== undefined) setSel(nuevaSel)
    },
    [base, tableros],
  )
  const deshacer = useCallback(() => {
    if (!pasado.length) return
    setFuturo((f) => [tableros, ...f])
    setTableros(pasado[pasado.length - 1])
    setPasado((h) => h.slice(0, -1))
    setSel(null)
  }, [pasado, tableros])
  const rehacer = useCallback(() => {
    if (!futuro.length) return
    setPasado((h) => [...h, tableros])
    setTableros(futuro[0])
    setFuturo((f) => f.slice(1))
    setSel(null)
  }, [futuro, tableros])
  // mover la pieza elegida sobre un eje (0 = izq/der, 1 = frente/atrás, 2 = arriba/abajo)
  // la pieza se sigue por su nombre: si al moverla queda suelta, la lista cambia de orden
  const nombreMovido = useRef<string | null>(null)
  // celular: qué pestaña se ve debajo del 3D (Celular.tsx)
  const [pestanaCel, setPestanaCel] = useState<PestanaCel>(sinBiblioteca ? "fabricar" : enfoque === "imagen" && !inicial ? "muebles" : "editar")
  // computadora: se empieza por escoger el mueble (en el celular, por editar el que ya está a la vista)
  useEffect(() => {
    if (!sinBiblioteca && (bibliotecaPrimero || !inicial) && window.matchMedia("(min-width: 1024px)").matches) setPestanaCel("muebles")
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const [siguenG, setSiguenG] = useGuardado<{ on: boolean }>("hetna-muebles-vecinas", { on: true })
  const siguen = siguenG.on !== false
  const setSiguen = (v: boolean) => setSiguenG(() => ({ on: v }))
  const moverSel = useCallback(
    (eje: number, d: number, juntar = false) => {
      if (sel === null) return
      nombreMovido.current = m.tablerosFinales[sel]?.nombre ?? null
      const t = m.tablerosFinales[sel]
      if (siguen && t && ejeDelgado(t) === eje) aplicar((ts) => empujarConVecinas(ts, sel, d), undefined, juntar)
      else aplicar((ts) => mover(ts, sel, [eje === 0 ? d : 0, eje === 1 ? d : 0, eje === 2 ? d : 0]), undefined, juntar)
    },
    [sel, aplicar, m, siguen],
  )
  const [jalon, setJalon] = useState<(Jalon & { tras: TableroC[]; vez: number }) | null>(null)
  // jalar una cara en el 3D: la cara grande mueve el tablero (con lo que le llega), la orilla lo estira
  const jalar = (i: number, eje: Eje, lado: 0 | 1, delta: number) => {
    const t = m.tablerosFinales[i]
    if (!t) return
    nombreMovido.current = t.nombre
    const j: Jalon = { antes: base(), i, eje, lado, completa: ejeDelgado(t) === eje, siguen }
    const tras = despuesDeJalar(j, delta)
    aplicar(() => tras)
    setJalon(tras === j.antes ? null : { ...j, tras, vez: (jalon?.vez || 0) + 1 })
  }
  // recién jalada, se puede escribir la medida exacta: se rehace desde antes del jalón, en el mismo
  // paso de «Deshacer». Si ya cambió otra cosa, el cuadro se quita.
  const jalado = jalon && jalon.tras === tableros ? { ...medidaJalada(jalon, jalon.tras), completa: jalon.completa, eje: jalon.eje, vez: jalon.vez } : null
  const corregirJalon = (texto: string): boolean => {
    if (!jalon || jalon.tras !== tableros) return false
    const delta = deltaDeMedida(jalon, texto)
    if (delta === null) return false
    const tras = despuesDeJalar(jalon, delta)
    if (tras === jalon.antes) return false
    nombreMovido.current = tras[jalon.i]?.nombre ?? null
    aplicar(() => tras, undefined, true)
    setJalon({ ...jalon, tras, vez: jalon.vez + 1 })
    return true
  }
  const cerrarJalon = () => setJalon(null)
  const cuadroMedida = useRef<HTMLInputElement>(null)
  // mientras se jala: si queda casi pegada, al ras o al centro se acomoda sola (iman = mm de alcance,
  // 0 sin imán); luego, cuánto se puede de verdad y cuántas piezas van con ella
  const alJalar = (i: number, eje: Eje, lado: 0 | 1, delta: number, iman: number) => {
    const ts = m.tablerosFinales, t = ts[i]
    const lleva = siguen && !!t && ejeDelgado(t) === eje
    const v = lleva ? vecinas(ts, i) : []
    const p = pegar(ts, i, eje, lado, delta, iman, v.map((x) => x.i))
    const d = p ? p.delta : delta
    const real = lleva ? limitar(ts, i, d, v) : d
    return { delta: real, siguen: cuantasSiguen(ts, i, v), pegada: p && real === d ? textoPegado(p) : undefined }
  }
  useEffect(() => {
    const n = nombreMovido.current
    if (n === null) return
    nombreMovido.current = null
    const i = m.tablerosFinales.findIndex((t) => t.nombre === n)
    setSel((s) => (i < 0 ? null : i === s ? s : i))
  }, [m])
  // marca dentro del visor 3D: las teclas de edición sólo valen con el 3D a la vista y editable
  const marca3D = useRef<HTMLSpanElement>(null)
  // el editor puede quedar montado pero oculto (paso 1 del Estudio, otra herramienta del CAM):
  // entonces no escucha el teclado. "centinela" va junto al editor; si su contenedor no se ve, está oculto.
  const centinela = useRef<HTMLSpanElement>(null)
  const activa = useHerramientaActiva()
  // barra de atajos sobre el dibujo: el menú «Agregar» abierto
  const [menuAgregar, setMenuAgregar] = useState(false)
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (!activa) return
      const contenedor = centinela.current?.parentElement
      if (contenedor && !contenedor.getClientRects().length) return
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return
      // con otra pestaña (Piezas 2D, plano) o la vista de la habitación, el visor editable no está:
      // las flechas vuelven a mover la página. Y sólo si el foco está en el visor (o en ningún lado).
      const visor = marca3D.current?.parentElement
      const enVisor = !!visor && (!t || t === document.body || visor.contains(t))
      // recién jalada una pieza: escribir un número va directo al cuadro de medida
      if (/^[\d.-]$/.test(e.key) && enVisor && cuadroMedida.current && !e.ctrlKey && !e.metaKey && !e.altKey) {
        cuadroMedida.current.focus()
        cuadroMedida.current.select()
        return // la tecla cae en el cuadro, que ya tiene el foco
      }
      // flechas: mover la pieza elegida 10 mm (Shift = 1 mm); Alt + ↑/↓ = hacia atrás / al frente
      const flecha = ({ ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [e.altKey ? 1 : 2, 1], ArrowDown: [e.altKey ? 1 : 2, -1] } as Record<string, number[]>)[e.key]
      const altLado = e.altKey && (e.key === "ArrowLeft" || e.key === "ArrowRight") // Alt+← es «atrás» del navegador
      if (flecha && enVisor && sel !== null && !e.ctrlKey && !e.metaKey && !altLado) {
        e.preventDefault()
        moverSel(flecha[0], flecha[1] * (e.shiftKey ? 1 : 10), e.repeat)
        return
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d" && enVisor && sel !== null) {
        e.preventDefault()
        aplicar((ts) => duplicar(ts, sel), base().length)
        return
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault()
        if (e.shiftKey) rehacer()
        else deshacer()
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault()
        rehacer()
      } else if ((e.key === "Delete" || e.key === "Backspace") && enVisor && sel !== null) {
        e.preventDefault()
        aplicar((ts) => quitar(ts, sel), null)
      } else if (e.key === "Escape" && (sel !== null || menuAgregar)) {
        // Esc hizo algo aquí: que no saque también de la pantalla completa
        e.preventDefault()
        setSel(null)
        setMenuAgregar(false)
      }
    }
    // en captura: corre antes que el Esc del estudio que sale de la pantalla completa
    window.addEventListener("keydown", tecla, true)
    return () => window.removeEventListener("keydown", tecla, true)
  }, [deshacer, rehacer, aplicar, sel, base, moverSel, menuAgregar, activa])
  const selT = sel !== null ? m.tablerosFinales[sel] : null
  // piezas para el 3D con el color de su material (memo: el visor rehace las mallas si cambia la lista)
  const piezas3D = useMemo(() => m.piezas.map((p) => ({ ...p, color: materialDe(p.material).color, veta: materialDe(p.material).veta })), [m])
  const agregarTablero = (tipo: TipoNuevo) => {
    // los tableros nuevos de estructura se ajustan sólo a la estructura
    const todos = base()
    const est = todos.filter(esEstructura)
    const r = agregar(est, tipo, punto, opciones.grosor)
    const nuevo = r.tableros[r.tableros.length - 1]
    aplicar(() => [...todos, nuevo], todos.length)
  }
  const agregarComp = (tipo: TipoComponente) => {
    const r = agregarComponente(base(), tipo, punto, opciones.grosor)
    aplicar(() => r.tableros, r.indice)
  }
  // cambiar el grosor de un componente: crece hacia afuera del mueble (la cara que toca la estructura no se mueve)
  const cambiarGrosor = (i: number, g: number) =>
    aplicar((ts) =>
      ts.map((t, j) => {
        if (j !== i) return t
        const ext = [t.x1 - t.x0, t.y1 - t.y0, t.z1 - t.z0]
        const k = ext.indexOf(Math.min(...ext))
        const lo = (["x0", "y0", "z0"] as const)[k], hi = (["x1", "y1", "z1"] as const)[k]
        const haciaAbajo = t.rol === "puerta" || t.rol === "frente" // el frente crece hacia adelante (Y menor)
        return haciaAbajo ? { ...t, [lo]: t[hi] - g } : { ...t, [hi]: t[lo] + g }
      }),
    )

  const areaM2 = useMemo(() => {
    let a = 0
    for (const p of m.piezas) {
      let s = 0
      const c = p.contorno
      for (let i = 0, j = c.length - 1; i < c.length; j = i++) s += (c[j][0] - c[i][0]) * (c[j][1] + c[i][1])
      a += Math.abs(s / 2)
    }
    return a / 1e6
  }, [m])
  const hojasEstimadas = Math.max(1, Math.ceil(areaM2 / ((TABLERO.ancho * TABLERO.largo) / 1e6) / 0.8))

  // ---- capas para el CAM del cliente ----
  const [capas, setCapas] = useGuardado<PlantillasCapas>("hetna-capas", CAPAS_INICIO)
  const capasPropias = (Object.keys(CAPAS_INICIO) as (keyof PlantillasCapas)[]).some((k) => capas[k] !== CAPAS_INICIO[k])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const renombrarCapa = useCallback((c: string) => capaFinal(c, capas), [JSON.stringify(capas)])
  const bajarZip = () => {
    const usados = new Set<string>()
    const archivos = mCorte.piezas.map((p, i) => {
      let base = `${String(i + 1).padStart(2, "0")}-${nombreArchivo(p.nombre)}`
      while (usados.has(base)) base += "b"
      usados.add(base)
      const dib = dibujo(piezasTendidas([p]))
      return { nombre: `${base}.dxf`, texto: dibujoDXF({ ...dib, trazos: dib.trazos.map((t) => ({ ...t, capa: renombrarCapa(t.capa) })) }) }
    })
    bajarArchivo(`mueble-${m.medidas.ancho}x${m.medidas.alto}-piezas.zip`, hacerZip(archivos) as BlobPart, "application/zip")
  }

  // ---- costo: tablero por hoja (por material, grosor y medida de hoja), canto por metro y herrajes ----
  const costo = useMemo(() => {
    const grupos = new Map<string, { nombre: string; area: number }>()
    for (const p of m.piezas) {
      const g = Math.round(p.grosor * 10) / 10
      const k = `${p.material}|${g}`
      if (!grupos.has(k)) grupos.set(k, { nombre: `${materialDe(p.material).nombre} ${g} mm`, area: 0 })
      let a = 0
      const c = p.contorno
      for (let i = 0, j = c.length - 1; i < c.length; j = i++) a += (c[j][0] - c[i][0]) * (c[j][1] + c[i][1])
      grupos.get(k)!.area += Math.abs(a / 2) / 1e6
    }
    const veces = acomodo ? copias : 1
    const hojaM2 = (acomodoReal ? hoja.largo * hoja.ancho : TABLERO.ancho * TABLERO.largo) / 1e6 || 2.98
    // las hojas de cada grupo: las del acomodo real (si el mueble tiene errores no hay acomodo: por superficie)
    const hojasDe: Record<string, number> = {}
    for (const [k, g] of grupos) hojasDe[g.nombre] = acomodoReal?.grupos.find((x) => x.k === k)?.r.hojas.length ?? Math.max(1, Math.ceil((g.area * veces) / hojaM2 / 0.8))
    // una medida propia (escrita a mano) no tiene precio aparte: usa el de la hoja de 1.22 × 2.44
    const medidaDe = (k: string) => (cadaTablero ? compra.deGrupo(k) : hojaId === "propia" ? undefined : hojaId)
    // los mismos renglones y los mismos precios que Cuarto completo en «Diseñar» (lib/muebles/precioCuarto.ts)
    const rs = renglonesConReferencia({ piezas: m.piezas, compras: m.compras.map((c) => ({ ...c, cantidad: c.cantidad * veces })) }, hojasDe, 0, precios, medidaDe)
    const filas = rs.filter((r) => r.unidad === "hoja").map((r) => {
      const h = medidasDeHoja(r.k.split("|")[2] ?? "")
      return { k: r.k, nombre: r.nombre, hojas: r.cantidad, exacto: !!acomodoReal, precio: r.precio, total: r.importe, inicio: r.origen === "inicio" ? String(r.precio) : undefined, m2: (h.largo * h.ancho) / 1e6 }
    })
    // el canto: un renglón general y, si el taller le puso precio al canto de un tablero, el suyo aparte
    const cantos = rs.filter((r) => r.unidad === "m").map((r) => ({ k: r.k, nombre: r.nombre, metros: r.cantidad, precio: r.precio, total: r.importe, inicio: r.origen === "inicio" ? String(r.precio) : undefined }))
    const piezas = rs.filter((r) => r.unidad === "pieza")
    const herr = piezas.filter((r) => r.origen === "herraje").map((r) => ({ nombre: r.nombre, cantidad: r.cantidad, total: r.importe }))
    // Ronda 7 (Héctor): bisagras, jaladeras y demás compras sin precio quedaban fuera del costo.
    // Ahora cada una lleva su precio unitario editable; sin precio cuenta como "falta precio".
    const otras = piezas.filter((r) => r.origen !== "herraje").map((r) => ({ k: r.k, nombre: r.nombre, cantidad: r.cantidad, unit: r.precio, total: r.importe, inicio: r.origen === "inicio" ? String(r.precio) : undefined }))
    const total = rs.reduce((t, r) => t + r.importe, 0)
    const faltan = rs.some((r) => r.origen === "falta")
    return { filas, cantos, herr, otras, total, faltan, veces }
  }, [m, acomodo, acomodoReal, copias, hoja.largo, hoja.ancho, precios, cadaTablero, compra, hojaId])
  const pesos = (n: number) => `$${n.toLocaleString("es-MX", { maximumFractionDigits: 2 })}`

  // ---- cotizador: mandar el mueble acomodado en hojas (área y metros de corte reales) con su resumen ----
  const [avisoCotiz, setAvisoCotiz] = useState("")
  const cotizarMueble = (fabricar = false) => {
    if (!m.piezas.length || m.errores.length) return
    // piezas iguales juntas: cada una va con su DXF (sólo el corte) y su cantidad
    const filas = listaCorte(m)
    const herr = m.compras.filter((c) => !/^Canto/.test(c.nombre)).slice(0, 6).map((c) => `${c.cantidad} ${c.nombre}`)
    // el proyecto acomodado en hojas: un DXF por hoja y el estimado de referencia
    const hp = hojasParaFabricar(m.piezas, { proyecto: nombre, copias, ...(cadaTablero ? { hojaDe: compra } : { largo: hoja.largo, ancho: hoja.ancho }), separacion, margen: Math.max(0, numero(ah.margen) || 0), conVeta: conVetaEn, vetaDe, canto: cantoCorte, numeros: etiquetas })
    const nota = [`${nombre}: ${m.piezas.length} piezas, ${Math.round(m.medidas.ancho)} × ${Math.round(m.medidas.fondo)} × ${Math.round(m.medidas.alto)} mm.`, `Material: ${textoHojas(hp)}.`, m.cantoMetros ? `Canto: ${m.cantoMetros} m por mueble${copias > 1 ? ` (${Math.round(m.cantoMetros * copias * 10) / 10} m en total)` : ""}.` : "", herr.length ? `Herrajes por mueble: ${herr.join(", ")}.` : "", avisosHojas(hp), fabricar ? "Quiero que me lo corten." : "Quiero el precio del corte."].filter(Boolean).join(" ")
    // Precio de cliente: la solicitud de /cotizar con el mueble, su material
    // (melamina tal cual, como texto) y sus piezas; ya no la app del taller.
    const datos = { pieza: `${nombre} (${m.piezas.length} piezas)`, medidas: medidasTxt, material: materialTexto, proceso: "Corte CNC", cantidad: `${copias} ${copias === 1 ? "mueble" : "muebles"} (${m.piezas.length} piezas cada uno)`, nota: nota.slice(0, 1400), ...(hp.estimado ? { estimado: hp.estimado } : {}), partes: partesDeMueble(m, copias, copias) }
    let ok: boolean
    if (filas.length <= MAX_ARCHIVOS_FABRICAR) {
      const piezasPaq = filas.map((f) => {
        const p = mCorte.piezas[f.nums[0] - 1]
        const dib = dibujo(piezasTendidas([p]).filter((t) => t.capa === "corte"))
        return { nombre: `${nombreArchivo(f.nombres[0])}-${f.largo}x${f.ancho}x${f.grosor}.dxf`, contenido: dibujoDXF({ ...dib, trazos: dib.trazos.map((t) => ({ ...t, capa: "corte" })) }) }
      })
      ok = mandarArchivosAFabricar(piezasPaq, locale, datos)
    } else {
      // muchas piezas: un DXF por hoja (antes iba una tira de 28 m que la revisión marcaba como "enorme")
      if (!hp.archivos.length) return setAvisoCotiz("No se pudieron acomodar las piezas en hojas: revisa la medida de la hoja.")
      ok = mandarVariosAFabricar(hp.archivos, locale, { ...datos, medidas: `${medidasTxt} · ${hp.hojas} ${hp.hojas === 1 ? "hoja" : "hojas"}`.slice(0, 120) }, `${nombreArchivo(nombre)}-hojas.zip`)
    }
    if (!ok) setAvisoCotiz("El proyecto es muy grande para mandarlo así. Descarga los archivos y súbelos en la solicitud.")
  }
  // ---- precios: los del cotizador del taller llenan el costo del mueble ----
  const [avisoPrecios, setAvisoPrecios] = useState("")
  const traerPreciosCotizador = async () => {
    setAvisoCotiz("")
    setAvisoPrecios("")
    // Precios del cotizador rápido de este navegador (el esquema viejo
    // taller.* que los guardaba por cuenta se retiró)
    let mats: Record<string, number | null> = {}
    try {
      mats = (JSON.parse(localStorage.getItem("hetna-cotizador") || "null")?.materiales || {}) as Record<string, number | null>
    } catch {
      mats = {}
    }
    const grupoDe = (id: string) => (id.startsWith("melamina") ? "Melamina" : id.startsWith("mdf") || id === "hdf" ? "MDF" : id.startsWith("triplay") ? "Triplay" : id === "encino" ? "Madera sólida" : "")
    const nuevos: Record<string, string> = {}
    for (const f of costo.filas) {
      const precioM2 = Number(mats[grupoDe(f.k.split("|")[0])]) || 0
      if (precioM2 > 0) nuevos[f.k] = String(Math.round(precioM2 * f.m2))
    }
    // Ronda 7: el aviso salía lejos (junto a Cotizar) y parecía que el botón no hacía nada.
    if (!Object.keys(nuevos).length) return setAvisoPrecios("No hay precios guardados en tu cotizador de este navegador (MDF, melamina, triplay o madera por m²). Ponlos en Cotizador → Precios de materiales, o escríbelos aquí arriba.")
    setPrecios((x) => ({ ...x, ...nuevos }))
    setAvisoPrecios(`Traje ${Object.keys(nuevos).length === 1 ? "1 precio" : `${Object.keys(nuevos).length} precios`}: ${costo.filas.filter((f) => nuevos[f.k]).map((f) => `${f.nombre} $${nuevos[f.k]}/hoja`).join(", ")}.`)
    setAvisoCotiz(`Listo: ${Object.keys(nuevos).length} ${Object.keys(nuevos).length === 1 ? "precio" : "precios"} por hoja desde tu cotizador (precio por m² × lo que mide cada hoja).`)
  }

  // ---- planos de taller, etiquetas y presupuesto ----
  const [presu, setPresu] = useGuardado<Omit<DatosPresupuesto, "material" | "partidas" | "cliente" | "nota"> & { manoObraTxt: string; margenTxt: string }>("hetna-presupuesto", {
    taller: "",
    telefono: "",
    manoObra: 0,
    manoObraTxt: "",
    margen: 30,
    margenTxt: "30",
    iva: true,
    vigencia: 15,
    anticipo: 50,
    entrega: "10 días hábiles",
    desglose: false,
  })
  const [cliente, setCliente] = useState("")
  const [avisoDoc, setAvisoDoc] = useState("")
  const datosDoc = () => ({ nombre, m, union: nombreUnion, taller: presu.taller || undefined, vetaLarga: (n: string) => vetaDe(n) !== "ancho", gruesoCanto: cantoCorte })
  const abrir = (html: string) => setAvisoDoc(abrirDocumento(html) ? "" : "Permite las ventanas emergentes para ver el documento.")
  const partidasMateriales = () => [
      ...costo.filas.filter((f) => f.precio).map((f) => ({ concepto: `${f.nombre} (${f.hojas} ${f.hojas === 1 ? "hoja" : "hojas"})`, importe: f.total })),
      ...costo.cantos.filter((c) => c.precio).map((c) => ({ concepto: `${c.nombre} (${c.metros} m)`, importe: c.total })),
      ...(costo.herr.length || costo.otras.some((o) => o.unit) ? [{ concepto: "Herrajes", importe: costo.herr.reduce((t, h) => t + h.total, 0) + costo.otras.reduce((t, o) => t + o.total, 0) }] : []),
  ]
  // los mismos cobros que Cuarto completo y Un mueble (mano de obra por mueble o por metro, instalación y flete)
  const cobros = sumarCobros(presu, { muebles: 1, metros: metrosDe(m.medidas.ancho), metrosCubierta: 0 })
  const datosPresupuesto = (): DatosPresupuesto => ({ ...presu, manoObra: cobros.manoObra, cliente, nota: "", material: costo.total, partidas: partidasMateriales() })
  // Ya no hay PDF de presupuesto propio: la cotización se crea en el Cotizador y de ahí sale su PDF.
  // Registrar el presupuesto como cotización formal en el Cotizador (app) vinculado
  const [whatsCliente, setWhatsCliente] = useState("")
  const [enviandoCotiz, setEnviandoCotiz] = useState(false)
  const [registro, setRegistro] = useState<{ folio: string | null; liga: string; whatsapp: string | null } | null>(null)
  const [avisoRegistro, setAvisoRegistro] = useState<{ texto: string; login?: boolean; vincular?: boolean } | null>(null)
  const registrarEnCotizador = async () => {
    if (enviandoCotiz) return
    setAvisoRegistro(null)
    setRegistro(null)
    if (!cliente.trim()) return setAvisoRegistro({ texto: "Escribe el nombre del cliente." })
    const sinTarifa = cobros.lineas.filter((l) => l.falta).map((l) => l.nombre.toLowerCase())
    if (sinTarifa.length) return setAvisoRegistro({ texto: `Pon tu precio de ${sinTarifa.join(", ")}, o apaga ese cobro.` })
    setEnviandoCotiz(true)
    const r = await mandarAlCotizador({
      cliente: { nombre: cliente.trim(), ...(whatsCliente.trim() ? { whatsapp: whatsCliente.trim() } : {}) },
      partidas: [...partidasPresupuesto(nombre, datosPresupuesto()), ...partidasCobros(cobros, presu.margen)],
      iva: presu.iva,
      anticipo_pct: presu.anticipo,
      vigencia_dias: Math.min(365, Math.max(1, Math.round(presu.vigencia || 15))),
      notas: [`${nombre}: ${Math.round(m.medidas.ancho)} × ${Math.round(m.medidas.fondo)} × ${Math.round(m.medidas.alto)} mm, ${m.piezas.length} piezas.`, presu.entrega ? `Entrega: ${presu.entrega} a partir del anticipo.` : ""].filter(Boolean).join(" "),
    })
    setEnviandoCotiz(false)
    if (!r.ok) return setAvisoRegistro({ texto: r.mensaje, login: r.noAutenticado, vincular: r.sinVinculo })
    setRegistro({ folio: r.folio, liga: r.liga, whatsapp: r.whatsapp })
    avisarUso("cotizar")
  }

  const subirImagen = async (archivo?: File | null) => {
    if (!archivo) return
    setLectura(null)
    setLeyendo(true)
    try {
      const datos = await reducirImagen(archivo)
      setFoto(`data:image/jpeg;base64,${datos}`)
      const r = await disenarTablerosDesdeImagen(datos, "image/jpeg")
      if (!r.ok) setLectura({ texto: r.mensaje, tipo: "error", login: r.noAutenticado, creditos: r.saldoInsuficiente })
      else if (r.lectura.tipo !== "tableros")
        setLectura({ texto: `${r.lectura.notas || "La imagen no parece un mueble de tablero."} ${r.cobrado === 0 ? "No se te cobró." : "No pudimos regresarte los créditos solos: escríbenos y te los devolvemos."}`, tipo: "aviso" })
      else {
        avisarUso("diseno") // subió su foto y ya tiene su mueble
        setTableros(r.lectura.tableros)
        setVarios(false)
        setPasado([])
        setFuturo([])
        setSel(null)
        setPunto(null)
        setAjustar((n) => n + 1)
        setTextos({})
        setNombre(r.lectura.nombre)
        setEsEjemplo(false)
        setAbierto(null)
        // la lectura trae sus medidas: los campos de medidas totales quedan vacíos (= las de la imagen)
        setV((s) => ({ ...s, ancho: "", fondo: "", alto: "", grosor: String(r.lectura.grosor) }))
        const conf = r.lectura.confianza === "alta" ? "" : r.lectura.confianza === "media" ? " Revisa las medidas: algunas son estimadas." : " Revisa todas las medidas: la imagen no tenía cotas claras."
        setLectura({ texto: `${r.lectura.notas}${conf}`, tipo: "ok" })
      }
    } catch {
      setLectura({ texto: "No se pudo abrir la imagen. Prueba con un JPG o PNG.", tipo: "error" })
    } finally {
      setLeyendo(false)
    }
  }

  const editar = (i: number, cambio: Partial<Tablero>) => setTableros((ts) => ts.map((t, j) => (j === i ? { ...t, ...cambio } : t)))
  // Ronda 9 (Héctor): escribió fondo 560 y el resumen decía 578 sin explicar: el fondo del armado
  // suma puertas/frentes. Se dice cuál es cuál.
  const fondoEscrito = numero(v.fondo) || numero(gabTxt.fondo ?? "") || 0
  const fondoDistinto = fondoEscrito > 0 && Math.abs(fondoEscrito - m.medidas.fondo) > 1
  const medidasTxt = `${m.medidas.ancho} × ${m.medidas.fondo} × ${m.medidas.alto} mm${fondoDistinto ? ` (fondo total con puertas; el cuerpo mide ${fondoEscrito})` : ""}`
  // Material real de las piezas como texto (p. ej. "Melamina blanca 16 mm"), no "Triplay o MDF"
  const materialTexto = [...new Set(m.piezas.map((p) => `${materialDe(p.material).nombre} ${Math.round(p.grosor * 10) / 10} mm`))].slice(0, 3).join(", ") || `Melamina de ${opciones.grosor} mm`
  const avisos = [...m.errores, ...m.avisos]

  // ---- créditos: cuánto cuesta bajar este diseño (según sus piezas) ----
  // proyecto ($50) = varios muebles (Cuarto completo, cocinas del catálogo); un solo mueble, $50 también
  const herramientaCobro: "cocina" | "mueble" = varios ? "cocina" : "mueble"
  const costoCreditos = creditosDescarga(herramientaCobro, m.piezas.length)
  const pagadoEste = !!pagados[claveDiseno(clave)]
  const claveCobroActual = claveDiseno(clave)
  useEffect(() => {
    alClave?.(claveCobroActual)
  }, [claveCobroActual, alClave])
  const [recargaSaldo, setRecargaSaldo] = useState(0)
  // su plan de taller (Taller, Pro o Industrial) incluye la descarga: no gasta créditos
  const [incluidoPlan, setIncluidoPlan] = useState(false)
  useEffect(() => {
    if (incluidoPlan) alPagar?.(true)
  }, [incluidoPlan, alPagar])

  // ---- el diseño completo, para guardarlo en la cuenta o en el navegador ----
  const datosDiseno = () => ({
    v: 1,
    nombre,
    tableros,
    union,
    herraje,
    material,
    patas,
    medidas: v,
    tirador,
    disenoFrente,
    varios,
    cantoG,
    ...(descontar === null ? {} : { descontar }),
    movibles,
    esquinas,
    alivio,
    numEspigas,
    anchoEspiga,
    laser,
    herr,
    habVista,
  })
  const aplicarDatos = (d: Record<string, unknown>, nombreD?: string) => {
    if (!Array.isArray(d.tableros) || !d.tableros.length) return false
    const ts = (d.tableros as TableroC[]).filter((t) => t && typeof t.nombre === "string" && [t.x0, t.x1, t.y0, t.y1, t.z0, t.z1].every((n) => Number.isFinite(n)))
    if (!ts.length) return false
    setPasado((p) => [...p.slice(-30), tableros])
    setFuturo([])
    setTableros(ts)
    setEsEjemplo(false)
    setNombre(typeof d.nombre === "string" ? d.nombre : nombreD || "Mi diseño")
    if (typeof d.union === "string" && UNIONES.some((x) => x.id === d.union)) setUnion(d.union as TipoUnion)
    if (d.herraje && typeof d.herraje === "object" && typeof (d.herraje as DefHerraje).id === "string") setHerraje(d.herraje as DefHerraje)
    if (typeof d.material === "string") setMaterial(d.material)
    if (typeof d.patas === "string") setPatas(d.patas)
    if (d.medidas && typeof d.medidas === "object") setV((x) => ({ ...x, ...(d.medidas as Record<string, string>) }))
    if (typeof d.tirador === "string") setTirador(d.tirador as Tirador)
    if (typeof d.disenoFrente === "string") setDisenoFrente(d.disenoFrente as DisenoFrente)
    setVarios(!!d.varios)
    if (typeof d.cantoG === "number") {
      setCantoG(d.cantoG)
      setDescontar(typeof d.descontar === "boolean" ? d.descontar : null)
    }
    setMovibles(!!d.movibles)
    if (d.esquinas && typeof d.esquinas === "object") setEsquinas(d.esquinas as typeof esquinas)
    if (d.alivio === "hueso" || d.alivio === "t" || d.alivio === "ninguno") setAlivio(d.alivio)
    if (typeof d.numEspigas === "number") setNumEspigas(d.numEspigas)
    if (typeof d.anchoEspiga === "string") setAnchoEspiga(d.anchoEspiga)
    setLaser(!!d.laser)
    if (typeof d.herr === "string") setHerr(d.herr)
    setHabVista(d.habVista && typeof d.habVista === "object" ? (d.habVista as typeof habVista) : null)
    setSel(null)
    setPunto(null)
    setVista(undefined)
    setAjustar((n) => n + 1)
    return true
  }
  // borrador en el navegador: se guarda solo y se recupera al volver (p. ej. después de pagar créditos)
  // el Estudio de Muebles guarda aparte: su cocina no debe pisar el borrador de esta página
  const claveBorrador = `hetna-borrador-${sinBiblioteca ? "programa" : enfoque}`
  // de qué mueble salió el borrador: sólo se recupera sobre ese mismo
  const [baseBorrador] = useState(() => (inicial ? claveDiseno(JSON.stringify(inicial)) : ""))
  const guardarBorrador = () => {
    if (esEjemplo) return
    try {
      localStorage.setItem(claveBorrador, JSON.stringify({ t: Date.now(), base: baseBorrador, datos: datosDiseno() }))
    } catch {
      // sin espacio: no pasa nada
    }
  }
  useEffect(() => {
    // con un diseño dado (el del Estudio de Muebles) manda ése, no un borrador viejo; salvo de vuelta de
    // entrar a la cuenta o de pagar: ahí se recuperan los cambios de piezas hechos sobre ese mismo mueble
    if (inicial && !vieneDeRegreso()) return
    try {
      const b = JSON.parse(localStorage.getItem(claveBorrador) || "null") as { t: number; base?: string; datos: Record<string, unknown> } | null
      if (b && (!inicial || b.base === baseBorrador) && Date.now() - b.t < 14 * 24 * 3600 * 1000 && aplicarDatos(b.datos)) setLectura({ texto: "Recuperamos el diseño en el que estabas trabajando.", tipo: "ok" })
    } catch {
      // borrador dañado
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const t = setTimeout(guardarBorrador, 1200)
    return () => clearTimeout(t)
  }, [clave, nombre]) // eslint-disable-line react-hooks/exhaustive-deps

  const interruptorMovibles = (
    <label className="flex items-center justify-between gap-2 text-[12.5px] text-[#C9D2E0]">
      <span>
        Repisas movibles <span className="text-[11.5px] text-[#8A97AB]">(sobre pines, barrenos Ø5 cada 32 mm en los costados)</span>
      </span>
      <input type="checkbox" checked={movibles} onChange={(e) => setMovibles(e.target.checked)} className="h-4 w-4 accent-[#C2560A]" />
    </label>
  )

  const panelCuenta = (
    <Seccion titulo="Créditos y mis diseños">
      <PanelCreditos costo={costoCreditos} pagado={pagadoEste} antesDePagar={guardarBorrador} recarga={recargaSaldo} alSaberPlan={setIncluidoPlan} />
      <MisDisenos
        herramienta={herramientaCobro}
        tipos={["mueble", "cocina"]}
        actual={() => ({ nombre, resumen: `${m.piezas.length} piezas · ${Math.round(m.medidas.ancho)} × ${Math.round(m.medidas.alto)} mm`, datos: datosDiseno() })}
        abrir={(d, n) => {
          if (!aplicarDatos(d, n)) setLectura({ texto: "Ese diseño no se pudo abrir.", tipo: "error" })
        }}
      />
      <span className="text-[11.5px] text-[#8A97AB]">{TEXTO_PRECIO_DESCARGA_MUEBLES}</span>
    </Seccion>
  )

  // la cocina en habitación se ve en el cuarto mientras el diseño sea el de la habitación
  const conEscena = !!habVista && tableros.some((t) => t.nombre === habVista.firma)
  const esHabitacion = conEscena && habVista!.colocacion.length > 0
  const enHabitacion = esHabitacion && verHab

  // Abre un modelo de la biblioteca en el editor (botón "Abrir en el editor" y
  // liga ?modelo=<id> desde los ejemplos de /disenar/despiece-muebles)
  const abrirModelo = (m: (typeof MODELOS_COCINA)[number], med: { ancho: number; alto: number; fondo: number }) => {
    const g = gabinete({ ...opcionesModelo(m, med, opciones.grosor), repisasMovibles: movibles })
    aplicar(() => g.tableros, null)
    setVarios(false)
    setNombre(`${m.nombre} ${Math.round(med.ancho)} mm`)
    if (union === "espiga" || union === "dedos") setUnion("confirmat")
    setPunto(null)
    setAjustar((k) => k + 1)
    setLectura(
      g.avisos.length
        ? { texto: g.avisos.join(" "), tipo: "aviso" }
        : { texto: `Listo: «${m.nombre}» ya está en el editor 3D. Cambia material, puertas o repisas, o baja a ver las piezas.`, tipo: "ok" },
    )
  }
  const modeloDeLiga = useRef(false)
  useEffect(() => {
    if (enfoque !== "cocina" || sinBiblioteca || modeloDeLiga.current) return
    modeloDeLiga.current = true
    const id = new URLSearchParams(window.location.search).get("modelo")
    const m = MODELOS_COCINA.find((x) => x.id === id)
    if (!m) return
    setModeloSel(m.id)
    setGrupoBib(lugarDeGrupo(m.grupo))
    setMedModelo({ ancho: String(m.medidas.ancho), alto: String(m.medidas.alto), fondo: String(m.medidas.fondo) })
    abrirModelo(m, m.medidas)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enfoque])

  return { cobros, medidaHojas, cantoCorte, setDescontar, pestanaCel, setPestanaCel, jalado, corregirJalon, cerrarJalon, cuadroMedida, alJalar, jalar, siguen, setSiguen, abierto, abrir, abrirModelo, acomodar, acomodo, acomodoReal, agregarComp, agregarFresa, agregarTablero, ah, ajustar, alPagar, alivio, alturaAltos, anchoEspiga, aplicar, areaM2, avisoCobro, avisoCotiz, avisoDoc, avisoPrecios, avisoRegistro, avisos, bajarLista, bajarZip, base, buscarBib, cabecera, cambiar, cambiarGrosor, campoGab, cantoG, capas, capasPropias, catalogo, centinela, clave, cliente, cobrando, conAltos, conColumna, conCubierta, conEscena, conVeta, controles, copias, costo, costoCreditos, cotizarMueble, d, datosDoc, deshacer, disenoFrente, editar, enHabitacion, enfoque, enviandoCotiz, esEjemplo, esHabitacion, esquinas, etiquetas, explotar, fondoEscrito, foto, fresaCorte, fresas, futuro, gab, grupoBib, hab, habTxt, habVista, herr, herrRanura, herrV, herraje, herrajes, herramienta, herramientaCobro, hoja, hojaId, hojaPropia, hojasEstimadas, hueco, incluidoPlan, interruptorMovibles, laser, lectura, leyendo, locale, m, marca3D, material, materialTexto, medModelo, medidasTxt, menuAgregar, modeloActual, modeloSel, modelos, modulos, moverSel, movibles, nombre, nombreUnion, numEspigas, numHab, opciones, pagadoEste, pagados, panelCuenta, pared, pasado, patas, pesos, piezas3D, precios, presu, punto, rayosX, registrarEnCotizador, registro, rehacer, renombrarCapa, sel, selT, sepAuto, setAb, setAbierto, setAcomodar, setAh, setAjustar, setAlivio, setAlturaAltos, setAnchoEspiga, setAvisoCobro, setBuscarBib, setCantoG, setCapas, setCliente, setCobrando, setConAltos, setConColumna, setConCubierta, setConVeta, setControles, setDisenoFrente, setEsquinas, setEtiquetas, setExplotar, setGab, setGabTxt, setGrupoBib, setHab, setHabTxt, setHabVista, setHerr, setHerrRanura, setHerrV, setHerraje, setHojaId, setHojaPropia, setHueco, setLaser, setLectura, setMaterial, setMedModelo, setMenuAgregar, setModeloSel, setModulos, setNombre, setNumEspigas, setPagados, setPared, setPatas, setPrecios, setPresu, setPunto, setRayosX, setRecargaSaldo, setSel, setTableros, setTextos, setTirador, setUnion, setV, setVarios, setVerCotas, setVerHab, setVetas, setVista, setWhatsCliente, sinBiblioteca, subirImagen, sumaModulos, tableros, textos, tirador, traerPreciosCotizador, union, v, verCotas, verHab, vetaDe, vista, vistaInicial, whatsCliente }
}
export type EditorMueble = ReturnType<typeof useEditorMueble>
