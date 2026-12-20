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
import dynamic from "next/dynamic"
import { ActivaCamCtx, useHerramientaActiva } from "@/components/hetna/cam/activa-cam"
import { cobrarSinTrabarse } from "@/lib/muebles/cobro-seguro"
import Link from "next/link"
import { useParams, useSearchParams } from "next/navigation"
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import type { VistaEstandar } from "@/components/hetna/generador/Mueble3D"
import { HOJAS_TABLERO } from "@/lib/generador/acomodoHojas"
import { mandarPaqueteACotizador } from "@/lib/generador/aCotizador"
import { mandarACam2D } from "@/lib/generador/aLaboratorio"
import { CAPAS_INICIO, capaFinal } from "@/lib/generador/capas"
import { DISENOS_FRENTE, MATERIALES, TIRADORES, materialDe } from "@/lib/generador/componentes"
import type { Frente } from "@/lib/generador/gabinete"
import { dibujo } from "@/lib/generador/geo2d"
import { claveDiseno } from "@/lib/generador/piezasTendidas"
import { abrirDocumento, abrirPestana, escribirDocumento, htmlEtiquetas, htmlPlanos, htmlPresupuesto, listaCorte, medidasPieza } from "@/lib/generador/planosTaller"
import { PRECIOS_GUARDADOS, PRESUPUESTO_GUARDADO, PRESUPUESTO_INICIO, datosPresupuestoMueble, leerGuardado } from "@/lib/generador/presupuestoMueble"
import { esAnotacion } from "@/lib/generador/rotulo"
import { dibujoDXF } from "@/lib/generador/vectores"
import { NOTA_EQUIVALENCIA, estadoDesdeItem, itemDesdeMueble, tieneEquivalenteEnCuarto } from "@/lib/generador/muebleACuarto"
import { creditosDescarga, textoCreditos } from "@/lib/hetna/precios-diseno"
import { precioCreditosTexto } from "@/lib/hetna/precio-credito"
import { cobrarDescargaMueble, disenarMuebleDesdeTexto, permisoPresupuesto } from "@/lib/muebles/acciones"
import { DISENOS } from "@/lib/muebles/disenos"
import { CATEGORIAS, type Categoria, ESTILOS, type EstadoMueble, NOMBRE_FRENTE, PLANTILLAS, type Param, acomodarMueble, catalogoParaIA, estadoDesdeIA, tablerosDe, arbol, areaM2, armar, estadoDe, estadoValido, llevaFrentes, paqueteMaquila, plantillaDe, tieneCajones } from "@/lib/muebles/estudio"
import { trackHerramienta } from "@/lib/analytics/events"

const ProgramaMuebles = dynamic(() => import("@/components/hetna/generador/programa/ProgramaMuebles").then((x) => x.ProgramaMuebles), { ssr: false })
import type { ItemEscena } from "@/lib/generador/escenaMuebles"
import type { EntradaMueble } from "@/components/hetna/generador/programa/ProgramaMuebles"
const MODOS = ["cuarto", "guiado", "avanzado", "foto"] as const
type Modo = (typeof MODOS)[number]
// En el menú solo hay 3 modos: «Editar pieza por pieza» (avanzado) es parte de Un mueble.
const MODOS_MENU = ["cuarto", "guiado", "foto"] as const satisfies readonly Modo[]
const enMenu = (x: Modo) => (x === "avanzado" ? "guiado" : x)
const Mueble3D = dynamic(() => import("@/components/hetna/generador/Mueble3D"), { ssr: false })
// Modo Avanzado: el editor pieza por pieza (cocinas en su cuarto, huecos, molduras de frente, planos, presupuesto)
const GeneradorTableros = dynamic(() => import("@/components/hetna/generador/GeneradorTableros").then((x) => x.GeneradorTableros), { ssr: false })

const LLAVE = "hetna_estudio_muebles_v1"
const NAR = "#F07A1A"
type Espacio = "diseno" | "despiece" | "hojas"
type Paso = { estado: EstadoMueble; etiqueta: string; tipo: "inicio" | "medida" | "opcion" }

const ESPACIOS: { id: Espacio; nombre: string }[] = [
  { id: "diseno", nombre: "Diseño" },
  { id: "despiece", nombre: "Despiece" },
  { id: "hojas", nombre: "Hojas" },
]
const UNIONES_MUEBLE = [
  { id: "minifix", nombre: "Minifix", nota: "Se arma y desarma" },
  { id: "confirmat", nombre: "Confirmat", nota: "Tornillo 7 × 50" },
  { id: "taquete", nombre: "Taquete", nota: "Fijo, con pegamento" },
  { id: "espiga", nombre: "Caja y espiga", nota: "Sin tornillos: se arma a presión (stands desarmables)" },
] as const
const MATERIALES_MUEBLE = MATERIALES.filter((m) => m.grosores.includes(18) && m.id !== "encino")


const mm = (n: number) => `${Math.round(n)}`

export function EstudioMuebles() {
  const activaRef = useRef(true)
  activaRef.current = useHerramientaActiva()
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
  const [espacio, setEspacio] = useState<Espacio>("diseno")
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
  useEffect(() => {
    if ((MODOS as readonly string[]).includes(modoLiga || "")) setModo(modoLiga as Modo)
  }, [modoLiga])
  const [categoria, setCategoria] = useState<Categoria>(() => plantillaDe(estado.plantilla).categoria)
  const [busca, setBusca] = useState("")
  const [pedido, setPedido] = useState("")
  const [pensando, setPensando] = useState(false)
  const [respuestaIA, setRespuestaIA] = useState<{ texto: string; error?: boolean; login?: boolean } | null>(null)
  const [sel, setSel] = useState<number | null>(null)
  const [explotar, setExplotar] = useState(0)
  const [rayosX, setRayosX] = useState(false)
  const [cotas, setCotas] = useState(true)
  const [vista, setVista] = useState<{ cual: VistaEstandar; n: number }>({ cual: "iso", n: 0 })
  const [ajustar, setAjustar] = useState(0)
  const [hojaId, setHojaId] = useState(HOJAS_TABLERO[0].id)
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
    setCategoria(plantillaDe(e.plantilla).categoria)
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
    setCategoria(plantillaDe(e.plantilla).categoria)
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
  useEffect(() => {
    try {
      const e = estadoValido(JSON.parse(localStorage.getItem(LLAVE) || "null"))
      // una liga con ?mueble= de otro mueble gana sobre el guardado
      const pedido = liga?.get("mueble")
      if (e && (!pedido || pedido !== inicial || e.plantilla === inicial)) {
        setEstado(e)
        setCategoria(plantillaDe(e.plantilla).categoria)
        setPasos([{ estado: e, etiqueta: e.nombre, tipo: "inicio" }])
        setPos(0)
      }
    } catch {
      // sin almacenamiento o dato viejo: se empieza con el ropero
    }
    cargado.current = true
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
  const calculado = useDeferredValue(estado)
  const plantilla = plantillaDe(estado.plantilla)
  const { mueble: m, avisos, escena } = useMemo(() => armar(calculado), [calculado])
  const ok = m.piezas.length > 0 && !m.errores.length
  const piezas3D = useMemo(() => m.piezas.map((p) => ({ ...p, color: materialDe(p.material).color, veta: materialDe(p.material).veta })), [m])
  const grupos = useMemo(() => arbol(m), [m])
  const filas = useMemo(() => (ok ? listaCorte(m) : []), [m, ok])
  const hoja = HOJAS_TABLERO.find((h) => h.id === hojaId) || HOJAS_TABLERO[0]
  const tieneVeta = materialDe(calculado.material).veta
  const conVeta = vetaElegida ?? tieneVeta
  const acomodo = useMemo(() => (ok ? acomodarMueble(m, { largo: hoja.largo, ancho: hoja.ancho, separacion: 8.35, margen: 10, conVeta, etiquetas: true }) : null), [m, ok, hoja.largo, hoja.ancho, conVeta])
  // número de cada pieza: el que el acomodo graba en la hoja (por material), no su lugar en la lista
  const numeroDe = useMemo(() => {
    const n = new Map<number, number>()
    for (const h of acomodo?.hojas || []) for (const c of h.colocadas) n.set(Number(c.id.slice(1)), c.n)
    return n
  }, [acomodo])
  const numero = (indice: number) => numeroDe.get(indice) ?? indice + 1
  const area = useMemo(() => (ok ? areaM2(m) : 0), [m, ok])
  const hojasTxt = acomodo ? acomodo.grupos.map((g) => `${g.hojas.length} ${g.hojas.length === 1 ? "hoja" : "hojas"} de ${g.nombre}`) : []
  const herrajes = m.compras.filter((c) => !/^Canto/.test(c.nombre))
  useEffect(() => {
    if (sel !== null && sel >= m.piezas.length) setSel(null)
  }, [m, sel])
  const piezaSel = sel !== null ? m.piezas[sel] : null
  const medSel = piezaSel ? medidasPieza(piezaSel) : null

  // ---------------- salidas ----------------
  const clave = claveDiseno(JSON.stringify({ ...calculado, nombre: "", hoja: hojaId, veta: conVeta }))
  const pagado = !!pagados[clave]
  const costo = creditosDescarga("mueble", m.piezas.length)
  const nombreArchivo = (estado.nombre || plantilla.nombre).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "mueble"
  // conRotulo: el material escrito al costado de cada hoja (en la descarga sí; al CAM no, ahí no se maquina)
  const dxfHojas = (conRotulo = true) => {
    if (!acomodo) return null
    const d = dibujo(conRotulo ? acomodo.trazos : acomodo.trazos.filter((t) => !esAnotacion(t.capa)))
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
        cobrarDescargaMueble(clave, `${estado.nombre} ${mm(m.medidas.ancho)} × ${mm(m.medidas.fondo)} × ${mm(m.medidas.alto)} mm, ${estado.grosor} mm`, "mueble", m.piezas.length)
      )
      setCobrando(false)
      if (!r.ok) return setAviso({ texto: r.mensaje, login: r.noAutenticado, creditos: r.saldoInsuficiente })
      setPagados((p) => ({ ...p, [clave]: true }))
      trackHerramienta("descarga")
    }
    const dxf = dxfHojas()
    if (dxf) bajar(`${nombreArchivo}-hojas.dxf`, dxf)
  }
  const alCam = async () => {
    const dxf = pagado ? dxfHojas(false) : null
    if (!dxf) return
    const bien = await mandarACam2D(`${nombreArchivo}-hojas.dxf`, dxf, locale, { espesor: estado.grosor })
    if (!bien) setAviso({ texto: "No se pudo pasar al CAM. Descarga el DXF y súbelo en el CAM 2D." })
  }
  // ---------------- PDF: presupuesto, planos y etiquetas (los mismos que en los otros modos) ----------------
  const [revisandoPresu, setRevisandoPresu] = useState(false)
  const nombreUnion = UNIONES_MUEBLE.find((u) => u.id === estado.union)?.nombre || estado.union
  const datosDoc = () => {
    const ajustes = leerGuardado(PRESUPUESTO_GUARDADO, PRESUPUESTO_INICIO)
    return { nombre: estado.nombre || plantilla.nombre, m, union: nombreUnion, taller: String(ajustes.taller || "") || undefined, vetaLarga: () => conVeta }
  }
  const abrirDoc = (html: string) => {
    setAviso(abrirDocumento(html) ? null : { texto: "Permite las ventanas emergentes para ver el documento." })
  }
  const verPresupuesto = async () => {
    if (!ok || revisandoPresu) return
    setAviso(null)
    // primero los precios: si faltan, no se gasta el presupuesto gratis del mes en un PDF incompleto
    const hojas = Object.fromEntries((acomodo?.grupos || []).map((g) => [g.nombre, g.hojas.length]))
    const p = datosPresupuestoMueble(m, hojas, m.cantoMetros || 0, leerGuardado<Record<string, unknown>>(PRECIOS_GUARDADOS, {}), leerGuardado(PRESUPUESTO_GUARDADO, PRESUPUESTO_INICIO))
    if (p.faltan) return setAviso({ texto: "Faltan precios (canto, herrajes o material) para armar el presupuesto. Ponlos una vez en «Editar pieza por pieza»: se guardan para todos tus muebles." })
    const w = abrirPestana()
    if (!w) return setAviso({ texto: "Permite las ventanas emergentes para ver el documento." })
    w.document.write("<p style='font-family:sans-serif;padding:20px'>Preparando tu presupuesto…</p>")
    setRevisandoPresu(true)
    try {
      const r = await permisoPresupuesto(clave)
      if (!r.ok) {
        w.close()
        return setAviso({ texto: r.noAutenticado ? "Inicia sesión para ver el presupuesto: con tu cuenta gratis tienes 1 al mes." : r.mensaje, login: r.noAutenticado, creditos: r.cupo })
      }
      escribirDocumento(w, htmlPresupuesto(datosDoc(), p))
    } catch {
      w.close()
      setAviso({ texto: "No se pudo armar el presupuesto. Intenta de nuevo." })
    } finally {
      setRevisandoPresu(false)
    }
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
    setCategoria(plantillaDe(e.plantilla).categoria)
    setSel(null)
    setExplotar(0)
    confirmar(e.nombre, "inicio", e)
    setAjustar((n) => n + 1)
    setEspacio("diseno")
    elegirModo("guiado")
  }
  const maquilar = () => {
    if (!ok) return
    const bien = mandarPaqueteACotizador(paqueteMaquila(m, estado.nombre || plantilla.nombre, hojasTxt), locale)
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
        cambiar={(v) => setEstado((e) => ({ ...e, [k]: v }))}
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
  const nombreModo = (x: Modo) => (x === "cuarto" ? "Cuarto completo" : x === "guiado" || x === "avanzado" ? "Un mueble" : "Desde una foto")

  // el cuarto completo trae su propia barra: el selector de modos va en ella (en lugar de la marca)
  const cuarto = cuartoMontado && (
    <div className={modo === "cuarto" ? "contents" : "hidden"}>
      <ActivaCamCtx.Provider value={activaRef.current && modo === "cuarto"}>
      <ProgramaMuebles
        entrada={entrada}
        alEditarSolo={editarSolo}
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
    {cuarto}
    {otrosMontado && (
    <div className={`hs flex min-h-[calc(100dvh-3.5rem)] flex-col bg-[#0B0E13] text-[#E6ECF5] lg:h-[calc(100dvh-3.5rem)] ${modo === "cuarto" ? "hidden" : ""}`}>
      {/* barra del estudio */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-white/[0.08] px-4 py-2.5">
        <div role="tablist" aria-label={t("Modo")} className="flex rounded-[10px] bg-white/[0.05] p-1">
          {MODOS_MENU.map((x) => (
            <button
              key={x}
              type="button"
              role="tab"
              aria-selected={enMenu(modo) === x}
              onClick={() => elegirModo(x)}
              className={`rounded-[7px] px-3 py-1.5 text-[12px] font-semibold transition ${enMenu(modo) === x ? "bg-[#F07A1A] text-[#0B0E13]" : "text-white/55 hover:text-white"}`}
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
          className="w-[190px] rounded-[6px] border border-transparent bg-transparent px-1.5 py-1 text-[14px] font-semibold tracking-wide text-white outline-none hover:border-white/15 focus:border-[#F07A1A]"
        />
        )}
        {modo === "guiado" && (
        <>
        <nav aria-label={t("Espacio de trabajo")} className="mx-auto flex items-center gap-1">
          {ESPACIOS.map((x) => (
            <button
              key={x.id}
              type="button"
              aria-pressed={espacio === x.id}
              onClick={() => setEspacio(x.id)}
              className={`relative px-4 py-1.5 text-[11.5px] font-semibold uppercase tracking-[0.28em] transition ${espacio === x.id ? "text-white" : "text-white/40 hover:text-white/75"}`}
            >
              <T>{x.nombre}</T>
              {espacio === x.id && <span className="absolute inset-x-4 -bottom-0.5 h-[2px] bg-[#F07A1A] shadow-[0_0_10px_#F07A1A] lg:-bottom-[11px]" />}
            </button>
          ))}
        </nav>
        <div className="flex items-center gap-3 font-mono text-[11.5px] tracking-wider text-white/55">
          <span title={m.medidas.fondo > estado.fondo ? t(`Fondo total con puertas y frentes. El cuerpo mide ${mm(estado.fondo)} mm de fondo.`) : undefined}>
            {mm(m.medidas.ancho)} × {mm(m.medidas.fondo)} × {mm(m.medidas.alto)} mm
          </span>
          <span className="h-3 w-px bg-white/15" />
          <span>
            {m.piezas.length} <T>piezas</T>
          </span>
        </div>
        </>
        )}
      </div>

      {modo === "foto" ? (
        // Foto, plano o catálogo de caja y espiga (antes vivía en el 2D Studio, /disenar/muebles-desde-imagen)
        <div className="min-h-0 flex-1 overflow-y-auto">
          <GeneradorTableros key="foto" enfoque="imagen" />
        </div>
      ) : modo === "avanzado" ? (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="flex flex-wrap items-center gap-3 border-b border-white/[0.08] px-4 py-2 text-[12.5px] text-white/65">
            <button type="button" onClick={() => setModo("guiado")} className="rounded-[8px] border border-white/15 px-2.5 py-1 font-semibold text-white/85 hover:border-white/40">
              ← <T>Volver al mueble</T>
            </button>
            <span>
              <T>Editando pieza por pieza: aquí ajustas costos, mano de obra y los datos de tu taller para el presupuesto. Los cambios de piezas no regresan al mueble.</T>
            </span>
          </div>
          <GeneradorTableros
            key={vueltaAvanzado}
            enfoque="cocina"
            inicial={{ nombre: estado.nombre, ...tablerosDe(estado), grosor: estado.grosor, union: estado.union, material: estado.material, tirador: estado.tirador, disenoFrente: estado.disenoFrente }}
          />
        </div>
      ) : (
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* izquierda: plantillas y componentes */}
        <aside className="flex w-full shrink-0 flex-col gap-5 border-b border-white/[0.08] p-4 lg:w-[248px] lg:overflow-y-auto lg:border-b-0 lg:border-r">
          <section>
            <Titulo>Diseña con IA</Titulo>
            <textarea
              value={pedido}
              onChange={(e) => setPedido(e.target.value.slice(0, 600))}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault()
                  disenarConIA()
                }
              }}
              rows={3}
              placeholder={t("Ej.: ropero de 1.20 m de ancho con 2 puertas, estilo colonial")}
              aria-label={t("Describe tu mueble")}
              className="w-full resize-none rounded-[10px] border border-white/10 bg-white/[0.04] px-2.5 py-2 text-[12.5px] leading-snug text-white outline-none placeholder:text-white/35 focus:border-[#F07A1A]"
            />
            <button type="button" onClick={disenarConIA} disabled={pensando || pedido.trim().length < 3} className="mt-1.5 w-full rounded-[8px] bg-white/[0.08] px-3 py-2 text-[12px] font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-[#F07A1A] hover:text-[#0B0E13] disabled:opacity-40">
              {pensando ? t("Diseñando…") : t("Crear mueble")}
            </button>
            {respuestaIA && (
              <p role="status" className={`m-0 mt-1.5 text-[11.5px] leading-snug ${respuestaIA.error ? "text-[#F6B8AE]" : "text-[#9FE0B5]"}`}>
                <T>{respuestaIA.texto}</T>{" "}
                {respuestaIA.login && (
                  <Link href={`/${locale}/login`} className="underline">
                    <T>Iniciar sesión</T>
                  </Link>
                )}
              </p>
            )}
          </section>

          <section>
            <Titulo>Mueble</Titulo>
            <div role="tablist" aria-label={t("Categorías")} className="mb-2.5 grid grid-cols-3 gap-1 rounded-[10px] bg-white/[0.04] p-1 lg:grid-cols-2">
              {CATEGORIAS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  role="tab"
                  aria-selected={categoria === c.id}
                  onClick={() => setCategoria(c.id)}
                  className={`rounded-[7px] px-1.5 py-1.5 text-[11px] font-semibold tracking-wide transition ${categoria === c.id ? "bg-white/[0.1] text-white" : "text-white/45 hover:text-white/80"}`}
                >
                  <T>{c.nombre}</T>
                </button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-1.5 lg:grid-cols-2">
              {PLANTILLAS.filter((p) => p.categoria === categoria).map((p) => {
                const activa = estado.plantilla === p.id
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={activa}
                    title={t(p.nota)}
                    onClick={() => elegirPlantilla(p.id)}
                    className={`group flex flex-col items-center gap-1.5 rounded-[10px] border px-2 py-2.5 transition ${activa ? "border-[#F07A1A] bg-[#F07A1A]/[0.08] text-white" : "border-white/[0.08] text-white/60 hover:border-white/25 hover:text-white"}`}
                  >
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={activa ? NAR : "currentColor"} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d={p.icono} />
                    </svg>
                    <span className="text-center text-[11.5px] font-medium leading-tight tracking-wide">
                      <T>{p.nombre}</T>
                    </span>
                  </button>
                )
              })}
            </div>
          </section>

          <section>
            <Titulo>{`Diseños listos · ${DISENOS.length}`}</Titulo>
            <input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder={t("Buscar: cocina, cama, mostrador…")}
              aria-label={t("Buscar diseños")}
              className="mb-2 w-full rounded-[8px] border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[12.5px] text-white outline-none placeholder:text-white/35 focus:border-[#F07A1A]"
            />
            <ul className="flex max-h-[260px] flex-col overflow-y-auto pr-1">
              {DISENOS.filter((d) => {
                const q = busca.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
                if (q) return d.nombre.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").includes(q)
                return plantillaDe(d.plantilla).categoria === categoria
              }).map((d) => (
                <li key={d.id}>
                  <button
                    type="button"
                    onClick={() => abrirDiseno(d.id)}
                    className={`flex w-full items-center gap-2 rounded-[6px] px-2 py-1.5 text-left text-[12.5px] transition hover:bg-white/[0.05] ${estado.nombre === d.nombre ? "text-[#F7A45C]" : "text-white/70"}`}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 opacity-70">
                      <path d={plantillaDe(d.plantilla).icono} />
                    </svg>
                    <span className="truncate">
                      <T>{d.nombre}</T>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="hidden min-h-0 lg:block">
            <Titulo>Componentes</Titulo>
            <ul className="flex flex-col gap-3">
              {grupos.map((g) => (
                <li key={g.id}>
                  <span className="mb-1 flex items-center justify-between text-[12px] font-semibold text-white/75">
                    <T>{g.nombre}</T>
                    <span className="font-mono text-[10.5px] text-white/35">{g.piezas.length}</span>
                  </span>
                  <ul className="ml-1 border-l border-white/10">
                    {g.piezas.map((p) => (
                      <li key={p.indice}>
                        <button
                          type="button"
                          aria-pressed={sel === p.indice}
                          onClick={() => {
                            setSel(sel === p.indice ? null : p.indice)
                            setEspacio("diseno")
                          }}
                          className={`flex w-full items-center gap-2 py-1 pl-3 text-left text-[12.5px] transition ${sel === p.indice ? "text-white" : "text-white/50 hover:text-white/85"}`}
                        >
                          <span className={`h-[7px] w-[7px] shrink-0 border ${sel === p.indice ? "border-[#F07A1A] bg-[#F07A1A]" : "border-white/35"}`} />
                          <span className="truncate">
                            <T>{p.nombre}</T>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </section>
        </aside>

        {/* centro */}
        <section className="relative flex min-h-[62vh] min-w-0 flex-1 flex-col lg:min-h-0">
          {espacio === "diseno" && (
            <div className="relative flex min-h-0 flex-1 flex-col bg-[#0F151E]">
              <div className="relative min-h-[320px] flex-1">
              {ok ? (
                <Mueble3D piezas={piezas3D} accesorios={m.accesorios} colocacion={escena?.colocacion} ambiente={escena?.ambiente} seleccion={sel} explotar={explotar} rayosX={rayosX} cotas={cotas} editable={false} ajustar={ajustar} vista={vista} alSeleccionar={(i) => setSel(i)} />
              ) : (
                <div className="grid h-full place-items-center px-6 text-center text-[14px] text-white/55">
                  <T>{m.errores[0] || "Elige un mueble."}</T>
                </div>
              )}
              {/* viñeta: funde la vista con el resto de la pantalla */}
              <div className="vineta-estudio pointer-events-none absolute inset-0" />

              {/* cubo de vistas */}
              <CuboVistas actual={vista.cual} elegir={(cual) => setVista((v) => ({ cual, n: v.n + 1 }))} />

              {/* pieza elegida */}
              {piezaSel && medSel && (
                <div className="absolute left-4 top-4 w-[220px] rounded-[12px] border border-[#F07A1A]/50 bg-[#0B0E13]/85 p-3 backdrop-blur">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.28em] text-[#F07A1A]">
                    <T>Pieza</T> {String(numero(sel!)).padStart(2, "0")}
                  </span>
                  <p className="m-0 mt-1 text-[14px] font-semibold text-white">
                    <T>{piezaSel.nombre}</T>
                  </p>
                  <dl className="m-0 mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[12px]">
                    <dt className="text-white/45"><T>Medida</T></dt>
                    <dd className="m-0 text-right font-mono text-white/90">
                      {medSel.largo} × {medSel.ancho} · {medSel.grosor} mm
                    </dd>
                    <dt className="text-white/45"><T>Material</T></dt>
                    <dd className="m-0 truncate text-right text-white/90"><T>{materialDe(piezaSel.material).nombre}</T></dd>
                    <dt className="text-white/45"><T>Canto</T></dt>
                    <dd className="m-0 text-right font-mono text-white/90">{medSel.canto}</dd>
                    <dt className="text-white/45"><T>Barrenos</T></dt>
                    <dd className="m-0 text-right font-mono text-white/90">{piezaSel.barrenos.length + piezaSel.cantos.length}</dd>
                  </dl>
                </div>
              )}

              </div>

              {/* controles de la vista: en su franja, debajo del mueble */}
              <div className="flex justify-center bg-[#0B0E13] px-3 pb-3 pt-1">
              <div className="flex max-w-full flex-wrap items-center justify-center gap-x-2 gap-y-2 rounded-[18px] border border-white/10 bg-white/[0.03] px-2.5 py-2 sm:gap-x-4 sm:rounded-full sm:px-4">
                <label className="flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-white/55 sm:gap-2.5 sm:tracking-[0.22em]">
                  <T>Explotar</T>
                  <input type="range" min={0} max={1} step={0.01} value={explotar} onChange={(e) => setExplotar(Number(e.target.value))} className="hs-rango w-[92px] sm:w-[130px]" style={{ ["--p" as string]: `${explotar * 100}%` }} aria-label={t("Separar las piezas")} />
                </label>
                <span className="hidden h-4 w-px bg-white/12 sm:block" />
                <Pastilla activo={rayosX} onClick={() => setRayosX(!rayosX)}>Rayos X</Pastilla>
                <Pastilla activo={cotas} onClick={() => setCotas(!cotas)}>Cotas</Pastilla>
                <Pastilla activo={false} onClick={() => setAjustar((n) => n + 1)}>Encuadrar</Pastilla>
              </div>
              </div>
            </div>
          )}

          {espacio === "despiece" && (
            <div className="min-h-0 flex-1 overflow-auto p-5">
              <Titulo>Lista de corte</Titulo>
              <table className="w-full min-w-[620px] border-collapse text-[13px]">
                <thead>
                  <tr className="text-left text-[10px] uppercase tracking-[0.2em] text-white/40">
                    {["#", "Pieza", "Largo", "Ancho", "Grosor", "Cant.", "Material", "Canto", "Barrenos"].map((h) => (
                      <th key={h} className="border-b border-white/10 px-2 py-2 font-semibold">
                        <T>{h}</T>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filas.map((f, i) => {
                    const elegida = sel !== null && f.nums.includes(sel + 1)
                    const nums = f.nums.map((n) => numero(n - 1)).sort((a, b) => a - b)
                    return (
                      <tr key={i} onClick={() => setSel(f.nums[0] - 1)} className={`cursor-pointer border-b border-white/[0.06] transition hover:bg-white/[0.04] ${elegida ? "bg-[#F07A1A]/[0.08]" : ""}`}>
                        <td className="whitespace-nowrap px-2 py-2 font-mono text-[11.5px] text-white/40" title={nums.join(" ")}>
                          {nums.slice(0, 3).join(" ")}
                          {nums.length > 3 ? " …" : ""}
                        </td>
                        <td className="px-2 py-2 text-white/90" title={f.nombres.join(", ")}>
                          <T>{f.nombres[0]}</T>
                          {f.nombres.length > 1 && <span className="text-white/45"> +{f.nombres.length - 1}</span>}
                        </td>
                        <td className="px-2 py-2 font-mono text-white">{f.largo}</td>
                        <td className="px-2 py-2 font-mono text-white">{f.ancho}</td>
                        <td className="px-2 py-2 font-mono text-white/70">{f.grosor}</td>
                        <td className="px-2 py-2 font-mono text-[#F7A45C]">×{f.nums.length}</td>
                        <td className="whitespace-nowrap px-2 py-2 text-white/70"><T>{f.material}</T></td>
                        <td className="px-2 py-2 font-mono text-white/70">{f.canto}</td>
                        <td className="px-2 py-2 font-mono text-white/70">{f.barrenos || "—"}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              <p className="mt-3 text-[12px] text-white/40">
                <T>Canto: L = orillas largas, C = orillas cortas. Medidas en mm. «+2» junto al nombre: hay otras piezas iguales (pasa el cursor para verlas).</T>
              </p>
              {m.medidas.fondo > estado.fondo && (
                <p className="mt-1.5 text-[12px] text-white/40">
                  <T>{`El fondo que eliges (${mm(estado.fondo)} mm) es el del cuerpo: costados y piso miden eso. Arriba dice ${mm(m.medidas.fondo)} mm porque las puertas y frentes suman su grueso al frente.`}</T>
                </p>
              )}
              {herrajes.length > 0 && (
                <>
                  <div className="mt-7" />
                  <Titulo>Herrajes y compras</Titulo>
                  <ul className="grid gap-x-8 gap-y-1.5 text-[13px] sm:grid-cols-2">
                    {herrajes.map((c, i) => (
                      <li key={i} className="flex items-baseline justify-between gap-3 border-b border-white/[0.06] py-1.5">
                        <span className="text-white/80"><T>{c.nombre}</T></span>
                        <span className="font-mono text-[#F7A45C]">×{c.cantidad}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          )}

          {espacio === "hojas" && (
            <div className="min-h-0 flex-1 overflow-auto p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-x-5 gap-y-2 [&>h2]:mb-0">
                <Titulo>Acomodo en hojas</Titulo>
                <label className="ml-auto flex cursor-pointer items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-white/45" title={t("Con veta, las piezas no se giran en la hoja: se ve pareja, pero puede usar más hojas.")}>
                  <input type="checkbox" checked={conVeta} onChange={(e) => setVetaElegida(e.target.checked)} className="h-3.5 w-3.5 accent-[#F07A1A]" />
                  <T>Respetar la veta</T>
                </label>
                <label className="flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-white/45">
                  <T>Hoja</T>
                  <select value={hojaId} onChange={(e) => setHojaId(e.target.value)} className="rounded-[8px] border border-white/12 bg-[#121822] px-2.5 py-1.5 text-[12.5px] normal-case tracking-normal text-white outline-none focus:border-[#F07A1A]">
                    {HOJAS_TABLERO.slice(0, 4).map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.nombre}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {acomodo?.noCaben.length ? <p className="mb-3 rounded-[8px] bg-[#3A1F12] px-3 py-2 text-[12.5px] text-[#FBD3B5]"><T>No caben en esta hoja:</T> {acomodo.noCaben.join(", ")}</p> : null}
              <div className="flex flex-col gap-7">
                {acomodo?.grupos.map((g) => (
                  <div key={g.nombre}>
                    <span className="mb-2 flex items-baseline justify-between text-[12.5px] text-white/75">
                      <T>{g.nombre}</T>
                      <span className="font-mono text-[11.5px] text-white/45">
                        {g.hojas.length} × {hoja.largo} × {hoja.ancho} · {Math.round(g.aprovechamiento * 100)}%
                      </span>
                    </span>
                    <div className="grid gap-4 xl:grid-cols-2">
                      {g.hojas.map((h, i) => (
                        <svg key={i} viewBox={`-6 -6 ${hoja.largo + 12} ${hoja.ancho + 12}`} className="w-full rounded-[6px] bg-[#0F151E]" role="img" aria-label={`${t("Hoja")} ${i + 1}`}>
                          <rect x={0} y={0} width={hoja.largo} height={hoja.ancho} fill="none" stroke="#E6ECF5" strokeOpacity={0.35} strokeWidth={3} />
                          {h.colocadas.map((c) => {
                            const elegida = sel !== null && c.id === `p${sel}`
                            return (
                              <g key={`${c.id}-${c.n}`} onClick={() => setSel(Number(c.id.slice(1)))} style={{ cursor: "pointer" }}>
                                <rect x={c.x} y={hoja.ancho - c.y - c.h} width={c.w} height={c.h} fill={elegida ? NAR : "#E6ECF5"} fillOpacity={elegida ? 0.3 : 0.07} stroke={elegida ? NAR : "#E6ECF5"} strokeOpacity={elegida ? 1 : 0.6} strokeWidth={3} />
                                {Math.min(c.w, c.h) > 90 && (
                                  <text x={c.x + c.w / 2} y={hoja.ancho - c.y - c.h / 2 + 16} textAnchor="middle" fontSize={46} fontFamily="ui-monospace, monospace" fill="#E6ECF5" fillOpacity={0.6}>
                                    {c.n}
                                  </text>
                                )}
                              </g>
                            )
                          })}
                        </svg>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-[12px] text-white/40">
                <T>El número de cada pieza es el de la lista de corte y va grabado en la hoja. Separación de 8 mm entre piezas (fresa de 1/4″) y 10 mm de margen.</T>
              </p>
            </div>
          )}

          {/* historial */}
          <div className="flex items-center gap-4 border-t border-white/[0.08] px-4 py-2.5">
            <span className="hidden text-[10px] font-semibold uppercase tracking-[0.28em] text-white/35 sm:block">
              <T>Historial</T>
            </span>
            <button type="button" onClick={() => irA(pos - 1)} disabled={pos === 0} title={t("Deshacer (Ctrl+Z)")} aria-label={t("Deshacer")} className="text-[16px] text-white/60 hover:text-white disabled:opacity-25">
              ↶
            </button>
            <button type="button" onClick={() => irA(pos + 1)} disabled={pos >= pasos.length - 1} title={t("Rehacer (Ctrl+Y)")} aria-label={t("Rehacer")} className="text-[16px] text-white/60 hover:text-white disabled:opacity-25">
              ↷
            </button>
            <ol className="flex min-w-0 flex-1 items-center overflow-x-auto py-1" aria-label={t("Pasos del diseño")}>
              {pasos.map((p, i) => {
                const actual = i === pos, futuro = i > pos
                return (
                  <li key={i} className="flex shrink-0 items-center">
                    {i > 0 && <span className={`h-px w-5 ${futuro ? "bg-white/10" : "bg-white/25"}`} />}
                    <button type="button" onClick={() => irA(i)} title={`${i + 1}. ${t(p.etiqueta)}`} aria-label={`${t("Paso")} ${i + 1}: ${t(p.etiqueta)}`} aria-current={actual ? "step" : undefined} className="group relative grid h-5 w-5 place-items-center">
                      <span
                        className={`block h-[9px] w-[9px] border transition group-hover:scale-125 ${p.tipo === "inicio" ? "" : p.tipo === "opcion" ? "rotate-45" : "rounded-full"} ${
                          actual ? "border-[#F07A1A] bg-[#F07A1A] shadow-[0_0_10px_#F07A1A]" : futuro ? "border-white/20" : "border-white/55"
                        }`}
                      />
                    </button>
                  </li>
                )
              })}
            </ol>
            <span className="shrink-0 font-mono text-[11px] tracking-wider text-white/45">
              <span className="hidden text-white/70 md:inline"><T>{pasos[pos]?.etiqueta || ""}</T> · </span>
              {String(pos + 1).padStart(2, "0")} / {String(pasos.length).padStart(2, "0")}
            </span>
          </div>
        </section>

        {/* derecha: parámetros y salida */}
        <aside className="flex w-full shrink-0 flex-col border-t border-white/[0.08] lg:w-[328px] lg:border-l lg:border-t-0">
          <div className="flex min-h-0 flex-1 flex-col gap-5 p-4 lg:overflow-y-auto">
            <section className="flex flex-col gap-3">
              <Titulo>Parámetros</Titulo>
              {deslizador("ancho")}
              {deslizador("fondo")}
              {deslizador("alto")}
              {conCajones ? deslizador("cajones") : deslizador("repisas")}
              {deslizador("zoclo")}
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
                      {TIRADORES.map((x) => (
                        <Opcion key={x.id} activo={estado.tirador === x.id} titulo={x.nota} onClick={() => cambiar({ tirador: x.id }, x.nombre)}>
                          {x.nombre}
                        </Opcion>
                      ))}
                    </div>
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

            <section className="flex flex-col gap-2">
              <Titulo>Material</Titulo>
              <div className="flex flex-wrap gap-2">
                {MATERIALES_MUEBLE.map((x) => (
                  <button
                    key={x.id}
                    type="button"
                    title={t(x.nombre)}
                    aria-label={t(x.nombre)}
                    aria-pressed={estado.material === x.id}
                    onClick={() => cambiar({ material: x.id }, x.nombre)}
                    className={`h-8 w-8 rounded-full border-2 transition ${estado.material === x.id ? "border-[#F07A1A] shadow-[0_0_0_3px_rgba(240,122,26,.2)]" : "border-white/15 hover:border-white/45"}`}
                    style={{ background: x.color }}
                  />
                ))}
              </div>
              <span className="text-[12.5px] text-white/65">
                <T>{materialDe(estado.material).nombre}</T> · {estado.grosor} mm
              </span>
              <div className="flex gap-1.5">
                {[15, 16, 18].map((g) => (
                  <Opcion key={g} activo={estado.grosor === g} onClick={() => cambiar({ grosor: g }, `Grosor ${g}`)}>
                    {`${g} mm`}
                  </Opcion>
                ))}
              </div>
            </section>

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
              <Titulo>Resumen</Titulo>
              <Dato nombre="Tablero" valor={`${area.toFixed(2)} m²`} />
              {acomodo?.grupos.map((g) => <Dato key={g.nombre} nombre={g.nombre} valor={`${g.hojas.length} ${g.hojas.length === 1 ? t("hoja") : t("hojas")}`} />)}
              {acomodo && <Dato nombre="Aprovechamiento" valor={`${Math.round(acomodo.aprovechamiento * 100)}%`} acento />}
              {m.cantoMetros > 0 && <Dato nombre="Canto" valor={`${m.cantoMetros} m`} />}
              {herrajes.slice(0, 4).map((c, i) => <Dato key={i} nombre={c.nombre} valor={`×${c.cantidad}`} />)}
              {avisos.slice(0, 2).map((a, i) => (
                <p key={i} className="m-0 mt-1 text-[11.5px] leading-snug text-[#F7B27A]">
                  <T>{a}</T>
                </p>
              ))}
            </section>
          </div>

          {/* salida */}
          <div className="flex flex-col gap-2 border-t border-white/[0.08] p-4">
            <button type="button" onClick={maquilar} disabled={!ok} className="rounded-[10px] bg-[#F07A1A] px-4 py-3 text-[13px] font-bold uppercase tracking-[0.18em] text-[#0B0E13] shadow-[0_0_24px_rgba(240,122,26,.35)] transition hover:bg-[#FF8B2E] disabled:opacity-40">
              <T>Mandar a maquilar</T>
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={descargar} disabled={!ok || cobrando} className="rounded-[10px] border border-white/15 px-3 py-2.5 text-[12px] font-semibold text-white/85 transition hover:border-white/40 disabled:opacity-40">
                {cobrando ? t("Cobrando…") : pagado ? t("Descargar DXF") : `${t("Archivos de corte")} · ${textoCreditos(costo)} (${precioCreditosTexto(costo)})`}
              </button>
              <button type="button" onClick={alCam} disabled={!pagado} title={pagado ? undefined : t("Se activa al descargar los archivos de corte.")} className="rounded-[10px] border border-white/15 px-3 py-2.5 text-[12px] font-semibold text-white/85 transition hover:border-white/40 disabled:opacity-35">
                <T>Abrir en el CAM</T> →
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button type="button" onClick={verPresupuesto} disabled={!ok || revisandoPresu} className="rounded-[10px] border border-white/15 px-2 py-2 text-[11.5px] font-semibold text-white/85 transition hover:border-white/40 disabled:opacity-40">
                {revisandoPresu ? t("Preparando…") : t("Presupuesto PDF")}
              </button>
              <button type="button" onClick={() => abrirDoc(htmlPlanos(datosDoc()))} disabled={!ok} className="rounded-[10px] border border-white/15 px-2 py-2 text-[11.5px] font-semibold text-white/85 transition hover:border-white/40 disabled:opacity-40">
                <T>Planos PDF</T>
              </button>
              <button type="button" onClick={() => abrirDoc(htmlEtiquetas(datosDoc(), 1))} disabled={!ok} className="rounded-[10px] border border-white/15 px-2 py-2 text-[11.5px] font-semibold text-white/85 transition hover:border-white/40 disabled:opacity-40">
                <T>Etiquetas PDF</T>
              </button>
            </div>
            {!pagado && !aviso && (
              // Se avisa antes de tocar, no hasta el error (prueba 2 con 20 celulares, dic 2026)
              <p className="m-0 text-[11.5px] leading-snug text-white/55">
                <T>Diseñar es libre. Los archivos de corte se descargan con tu cuenta gratis y créditos.</T>
              </p>
            )}
            {aviso && (
              <p role="status" className="m-0 text-[12px] leading-snug text-[#F6B8AE]">
                <T>{aviso.texto}</T>{" "}
                {aviso.login && <Link href={`/${locale}/login?volver=${encodeURIComponent(typeof window !== "undefined" ? window.location.pathname + window.location.search : `/${locale}/cam/muebles`)}`} className="underline"><T>Iniciar sesión</T></Link>}
                {aviso.creditos && <Link href={`/${locale}/user/creditos`} className="underline"><T>Comprar créditos</T></Link>}
              </p>
            )}
            {tieneEquivalenteEnCuarto(estado.plantilla) && (
              <button type="button" onClick={alCuarto} disabled={!ok} className="rounded-[10px] border border-white/15 px-3 py-2 text-[12px] font-semibold text-white/85 transition hover:border-white/40 disabled:opacity-40" title={t("Lo pasa al Cuarto completo con sus medidas, frente, repisas, cajones y color. Ahí lo mueves, le cambias piezas y lo juntas con otros muebles. El zoclo, el grosor y el diseño del frente son los del proyecto del cuarto.")}>
                <T>Meterlo al Cuarto completo</T> <span aria-hidden="true">→</span>
              </button>
            )}
            {tieneEquivalenteEnCuarto(estado.plantilla) && NOTA_EQUIVALENCIA[estado.plantilla] && (
              <p className="m-0 text-[11.5px] leading-snug text-white/50"><T>{NOTA_EQUIVALENCIA[estado.plantilla]}</T></p>
            )}
            <p className="m-0 text-[11.5px] leading-snug text-white/40">
              <T>Diseñar y cotizar con talleres es gratis.</T>{" "}
              <button type="button" onClick={() => { setVueltaAvanzado((n) => n + 1); setModo("avanzado") }} className="text-white/60 underline hover:text-white"><T>Editar pieza por pieza</T></button>
            </p>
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
    </>
  )
}

// ---------------------------------------------------------------------
// Piezas de la interfaz
// ---------------------------------------------------------------------

function Titulo({ children }: { children: string }) {
  return (
    <h2 className="m-0 mb-2.5 text-[10px] font-semibold uppercase tracking-[0.3em] text-white/40">
      <T>{children}</T>
    </h2>
  )
}

function Deslizador({ etiqueta, valor, limite, sufijo, cambiar, soltar }: { etiqueta: string; valor: number; limite: { min: number; max: number; paso: number }; sufijo: string; cambiar: (v: number) => void; soltar: () => void }) {
  const t = useT()
  const [texto, setTexto] = useState<string | null>(null)
  const p = ((valor - limite.min) / (limite.max - limite.min)) * 100
  const aplicarTexto = () => {
    if (texto === null) return
    const v = parseFloat(texto.replace(",", "."))
    if (Number.isFinite(v)) cambiar(Math.min(limite.max, Math.max(limite.min, Math.round(v))))
    setTexto(null)
    // el historial lee el estado ya actualizado
    setTimeout(soltar, 0)
  }
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between">
        <span className="text-[13px] text-white/70">
          <T>{etiqueta}</T>
        </span>
        <span className="flex items-baseline gap-1 font-mono text-[13px] text-white">
          <input
            type="text"
            inputMode="numeric"
            value={texto ?? String(valor)}
            onChange={(e) => setTexto(e.target.value)}
            onBlur={aplicarTexto}
            onKeyDown={(e) => {
              if (e.key === "Enter") (e.target as HTMLInputElement).blur()
            }}
            aria-label={`${t(etiqueta)} (${sufijo || t("cantidad")})`}
            className="w-[58px] rounded-[5px] border border-transparent bg-transparent px-1 py-0.5 text-right outline-none hover:border-white/15 focus:border-[#F07A1A]"
          />
          {sufijo && <span className="text-[11px] text-white/40">{sufijo}</span>}
        </span>
      </div>
      <input
        type="range"
        min={limite.min}
        max={limite.max}
        step={limite.paso}
        value={valor}
        onChange={(e) => cambiar(Number(e.target.value))}
        onPointerUp={soltar}
        onKeyUp={soltar}
        onBlur={soltar}
        className="hs-rango w-full"
        style={{ ["--p" as string]: `${p}%` }}
        aria-label={t(etiqueta)}
      />
      <div className="flex justify-between font-mono text-[9.5px] text-white/25">
        <span>{limite.min}</span>
        <span>{limite.max}</span>
      </div>
    </div>
  )
}

function Opcion({ activo, onClick, children, titulo }: { activo: boolean; onClick: () => void; children: string; titulo?: string }) {
  const t = useT()
  return (
    <button type="button" aria-pressed={activo} title={titulo ? t(titulo) : undefined} onClick={onClick} className={`rounded-[8px] border px-2.5 py-1.5 text-[12px] font-medium transition ${activo ? "border-[#F07A1A] bg-[#F07A1A]/[0.1] text-white" : "border-white/12 text-white/60 hover:border-white/35 hover:text-white"}`}>
      <T>{children}</T>
    </button>
  )
}

function Pastilla({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: string }) {
  return (
    <button type="button" aria-pressed={activo} onClick={onClick} className={`text-[10.5px] font-semibold uppercase py-1 tracking-[0.12em] transition sm:tracking-[0.22em] ${activo ? "text-[#F07A1A]" : "text-white/55 hover:text-white"}`}>
      <T>{children}</T>
    </button>
  )
}

function Dato({ nombre, valor, acento }: { nombre: string; valor: string; acento?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-[12.5px]">
      <span className="truncate text-white/55">
        <T>{nombre}</T>
      </span>
      <span className={`shrink-0 font-mono ${acento ? "text-[#F07A1A]" : "text-white/90"}`}>{valor}</span>
    </div>
  )
}

// Cubo de vistas: tres caras que se tocan (arriba, frente, derecha) y el regreso a la vista en ángulo
function CuboVistas({ actual, elegir }: { actual: VistaEstandar; elegir: (v: VistaEstandar) => void }) {
  const t = useT()
  const c = 0.866 * 30, s = 0.5 * 30, cx = 44, cy = 42, h = 30
  const P = (x: number, y: number, z: number) => `${cx + (x - y) * c},${cy + (x + y) * s - z * h}`
  const caras: { id: VistaEstandar; pts: string; nombre: string; tx: number; ty: number; letra: string }[] = [
    { id: "arriba", pts: [P(-0.5, -0.5, 0.5), P(0.5, -0.5, 0.5), P(0.5, 0.5, 0.5), P(-0.5, 0.5, 0.5)].join(" "), nombre: "Arriba", tx: cx, ty: cy - h / 2 + 3, letra: "A" },
    { id: "frente", pts: [P(-0.5, 0.5, -0.5), P(0.5, 0.5, -0.5), P(0.5, 0.5, 0.5), P(-0.5, 0.5, 0.5)].join(" "), nombre: "Frente", tx: cx - c / 2, ty: cy + s / 2 + 5, letra: "F" },
    { id: "derecha", pts: [P(0.5, -0.5, -0.5), P(0.5, 0.5, -0.5), P(0.5, 0.5, 0.5), P(0.5, -0.5, 0.5)].join(" "), nombre: "Derecha", tx: cx + c / 2, ty: cy + s / 2 + 5, letra: "D" },
  ]
  return (
    <div className="absolute right-4 top-4 flex flex-col items-center gap-1">
      <svg width="88" height="86" viewBox="0 0 88 86" role="group" aria-label={t("Vistas")}>
        {caras.map((k) => (
          <g key={k.id} onClick={() => elegir(k.id)} style={{ cursor: "pointer" }} role="button" aria-label={t(k.nombre)}>
            <title>{t(k.nombre)}</title>
            <polygon points={k.pts} fill={actual === k.id ? NAR : "#1A2230"} fillOpacity={actual === k.id ? 0.35 : 0.85} stroke={actual === k.id ? NAR : "#E6ECF5"} strokeOpacity={actual === k.id ? 1 : 0.45} strokeLinejoin="round" />
            <text x={k.tx} y={k.ty} textAnchor="middle" fontSize="9" fontFamily="ui-monospace, monospace" fill="#E6ECF5" fillOpacity={0.7} pointerEvents="none">
              {k.letra}
            </text>
          </g>
        ))}
      </svg>
      <button type="button" onClick={() => elegir("iso")} aria-pressed={actual === "iso"} className={`text-[9.5px] font-semibold uppercase tracking-[0.28em] ${actual === "iso" ? "text-[#F07A1A]" : "text-white/45 hover:text-white"}`}>
        <T>Ángulo</T>
      </button>
    </div>
  )
}
