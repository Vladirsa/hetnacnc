"use client"

// Laboratorio CAM > Torno 4 ejes (HETNA TURN STUDIO).
//
// El cliente arma la pieza por segmentos (cilindro, cono, bola, cintura), ve
// el perfil al momento y pide el G-code a /api/cam/torno, donde vive el motor
// (lib/torno/gcode.ts). El perfil y la vista 3D usan el MISMO lib/torno/pieza.ts
// que el generador, así que lo que se ve es lo que se corta.
//
// Etapa 2: vista 3D, estrías, espiral (salomónica) y "Mis diseños", que se
// guardan en este navegador y se pueden bajar / subir como archivo .json.

import { useProyectoCam } from "@/components/hetna/cam/proyecto-cam"
import { T as Tr } from "@/components/hetna/i18n/Idioma"
import { T, useIdioma, useT } from "@/components/hetna/i18n/Idioma"
import dynamic from "next/dynamic"
import { useEffect, useMemo, useState } from "react"

import DinamicaMaquina, { useDinamica } from "@/components/hetna/cam/DinamicaMaquina"
import { soloCambioAjuste } from "@/lib/cam/tiempo-real"

import { BarraEstadoCam, EsqueletoCam } from "@/components/hetna/cam/BarraEstadoCam"
import { CandadoCam, type NegadoCam, textoCupo, useCupoCam } from "@/components/hetna/cam/CandadoCam"
import { ProbadoCam } from "@/components/hetna/cam/ProbadoCam"
import { ProyectosCam } from "@/components/hetna/cam/ProyectosCam"
import type { FresaCam } from "@/lib/data/cam-maquinas"
import { FRESAS_BASE, leerBase, porGrupo } from "@/lib/hetna/base-herramientas"

import { aplanar, documentoValido } from "@/lib/disenador/geometria"
import { CONTROLES_TORNO, RITMOS, controlTornoDe, type ControlTorno, type RitmoTorno } from "@/lib/torno/controles"
import { abrirDocumento } from "@/lib/generador/planosTaller"
import { htmlHojaTorno } from "@/lib/torno/hoja-taller"
import { estadoPista, type PistaTorno } from "@/lib/torno/pista"
import { elegirSilueta, siluetaASegmentos, type PuntoSilueta } from "@/lib/torno/silueta"
import type { VerificacionTorno } from "@/lib/torno/verificar"
import { GrabadoTorno } from "./GrabadoTorno"
import {
  ESPIRAL_INICIAL,
  ESTRIAS_INICIALES,
  GRABADO_INICIAL,
  MATERIAL_PRESETS,
  RELIEVE_INICIAL,
  longitudTotal,
  radioEn,
  radioMaximo,
  type Espiral,
  type Estrias,
  type Grabado,
  type Relieve,
  type Segmento,
  type TipoSegmento,
} from "@/lib/torno/pieza"

// three.js sólo en el navegador, y sólo cuando se abre la pestaña 3D
const Visor3DTorno = dynamic(() => import("./Visor3DTorno"), {
  ssr: false,
  loading: () => <EsqueletoCam alto="h-[260px] sm:h-[320px]" texto="Cargando la vista 3D…" />,
})

const TIPOS: { valor: TipoSegmento; etiqueta: string }[] = [
  { valor: "cilindro", etiqueta: "Cilindro (recto)" },
  { valor: "cono", etiqueta: "Cono (ahusado)" },
  { valor: "esfera", etiqueta: "Bola / perilla" },
  { valor: "cova", etiqueta: "Cintura (cóncava)" },
]

const MATERIALES = [
  { valor: "pino", etiqueta: "Pino" },
  { valor: "dura", etiqueta: "Madera dura" },
  { valor: "mdf", etiqueta: "MDF" },
  { valor: "generico", etiqueta: "Genérico" },
]

let contador = 0
const nuevoId = () => `seg-${Date.now()}-${contador++}`

const seg = (tipo: TipoSegmento, inicioY: number, finY: number, radioInicio: number, radioFin: number): Segmento => ({
  id: nuevoId(),
  tipo,
  inicioY,
  finY,
  radioInicio,
  radioFin,
})

// Puntos de partida para no empezar en blanco. Medidas en mm.
type Ejemplo = {
  nombre: string
  bloque: number
  segmentos: () => Segmento[]
  estrias?: Partial<Estrias>
  espiral?: Partial<Espiral>
}

const EJEMPLOS: Ejemplo[] = [
  {
    nombre: "Balaustre",
    bloque: 60,
    segmentos: () => [
      seg("cilindro", 0, 60, 28, 28),
      seg("cova", 60, 90, 28, 18),
      seg("esfera", 90, 150, 20, 27),
      seg("cono", 150, 330, 20, 14),
      seg("cova", 330, 360, 22, 13),
      seg("cilindro", 360, 420, 28, 28),
    ],
  },
  {
    nombre: "Pata de mesa",
    bloque: 75,
    segmentos: () => [
      seg("cilindro", 0, 120, 35, 35),
      seg("cova", 120, 150, 35, 26),
      seg("cono", 150, 650, 30, 17),
      seg("esfera", 650, 700, 17, 22),
    ],
  },
  {
    nombre: "Columna",
    bloque: 100,
    segmentos: () => [
      seg("cilindro", 0, 40, 48, 48),
      seg("cova", 40, 70, 48, 38),
      seg("cono", 70, 500, 40, 35),
      seg("cova", 500, 530, 46, 36),
      seg("cilindro", 530, 570, 48, 48),
    ],
  },
  {
    nombre: "Pata con estrías",
    bloque: 75,
    segmentos: () => [
      seg("cilindro", 0, 120, 35, 35),
      seg("cova", 120, 150, 35, 27),
      seg("cono", 150, 650, 30, 20),
      seg("esfera", 650, 700, 20, 24),
    ],
    estrias: { activo: true, cantidad: 8, yDesde: 190, yHasta: 600, profundidad: 3 },
  },
  {
    nombre: "Columna salomónica",
    bloque: 80,
    segmentos: () => [
      seg("cilindro", 0, 60, 38, 38),
      seg("cova", 60, 85, 38, 30),
      seg("cilindro", 85, 515, 34, 34),
      seg("cova", 515, 540, 38, 30),
      seg("cilindro", 540, 600, 38, 38),
    ],
    espiral: { activo: true, entradas: 2, paso: 140, yDesde: 105, yHasta: 495, profundidad: 6, sentido: "derecha" },
  },
]

// ── Mis diseños (en este navegador) ──
type Diseno = {
  nombre: string
  guardado: string
  datos: Record<string, unknown>
}
const LLAVE = "hetna-torno-disenos"
function leerDisenos(): Diseno[] {
  try {
    const t = window.localStorage.getItem(LLAVE)
    const lista = t ? (JSON.parse(t) as Diseno[]) : []
    return Array.isArray(lista) ? lista : []
  } catch {
    return []
  }
}
function escribirDisenos(lista: Diseno[]): boolean {
  try {
    window.localStorage.setItem(LLAVE, JSON.stringify(lista))
    return true
  } catch {
    return false
  }
}

const caja = "rounded-[14px] border border-[#E7E4DC] bg-white p-4 lg:p-5"
const etiqueta = "block text-[12px] font-semibold text-[#6B6A63]"
const campo =
  "mt-1 w-full rounded-[8px] border border-[#E7E4DC] bg-white px-2.5 py-2 text-[14px] text-[#1B1B18] focus:border-[#C2560A] focus:outline-none"

function Numero({
  texto,
  valor,
  onChange,
  min,
  paso,
}: {
  texto: string
  valor: number
  onChange: (n: number) => void
  min?: number
  paso?: number
}) {
  return (
    <label className={etiqueta}>
      <T>{texto}</T>
      <input
        type="number"
        inputMode="decimal"
        className={campo}
        value={Number.isFinite(valor) ? valor : ""}
        min={min}
        step={paso ?? "any"}
        onChange={(e) => onChange(e.target.value === "" ? NaN : Number(e.target.value))}
      />
    </label>
  )
}

// Silueta de la pieza (vista lateral) dentro del bloque cuadrado.
function Perfil({ segmentos, bloque }: { segmentos: Segmento[]; bloque: number }) {
  const datos = useMemo(() => {
    const validos = segmentos.filter(
      (s) => [s.inicioY, s.finY, s.radioInicio, s.radioFin].every(Number.isFinite) && s.finY > s.inicioY
    )
    const largo = longitudTotal(validos)
    if (!validos.length || largo <= 0) return null
    const rMax = radioMaximo(validos)
    const medio = Math.max(rMax, bloque / 2)
    const paso = Math.max(0.5, largo / 400)
    const arriba: string[] = []
    const abajo: string[] = []
    for (let y = 0; y <= largo + 1e-6; y += paso) {
      const r = radioEn(y, validos)
      arriba.push(`${y.toFixed(1)},${(medio - r).toFixed(2)}`)
      abajo.unshift(`${y.toFixed(1)},${(medio + r).toFixed(2)}`)
    }
    return { largo, rMax, medio, d: `M${arriba.join(" L")} L${abajo.join(" L")} Z` }
  }, [segmentos, bloque])

  if (!datos) {
    return (
      <div className="flex h-[180px] items-center justify-center rounded-[10px] bg-[#FFFFFF] text-[13px] text-[#6B6A63]">
        <T>Agrega segmentos con medidas válidas para ver la pieza.</T>
      </div>
    )
  }

  const { largo, rMax, medio, d } = datos
  const alto = medio * 2
  const margen = Math.max(largo, alto) * 0.04
  return (
    <figure>
      <svg
        viewBox={`${-margen} ${-margen} ${largo + margen * 2} ${alto + margen * 2}`}
        className="h-[200px] w-full rounded-[10px] bg-[#FFFFFF]"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label="Vista lateral de la pieza"
      >
        <rect
          x={0}
          y={medio - bloque / 2}
          width={largo}
          height={bloque}
          fill="none"
          stroke="#A5A29A"
          strokeDasharray={`${margen / 2} ${margen / 3}`}
          strokeWidth={Math.max(0.6, largo / 600)}
        />
        <path d={d} fill="#E9C9A4" stroke="#B34D07" strokeWidth={Math.max(0.6, largo / 500)} />
        <line x1={-margen / 2} x2={largo + margen / 2} y1={medio} y2={medio} stroke="#6B6A63" strokeDasharray={`${margen / 3} ${margen / 4}`} strokeWidth={Math.max(0.4, largo / 900)} />
      </svg>
      <figcaption className="mt-2 text-[12px] text-[#6B6A63]">
        {largo.toFixed(0)} <T>mm de largo · Ø máximo</T> {(rMax * 2).toFixed(1)} <T>mm · bloque de</T> {bloque || 0} <T>mm (línea punteada)</T>
      </figcaption>
    </figure>
  )
}

export function EstudioTorno() {
  const [segmentos, setSegmentos] = useState<Segmento[]>(() => EJEMPLOS[0].segmentos())
  const [material, setMaterial] = useState("pino")
  const [origenPunto, setOrigenPunto] = useState<"mandril" | "contrapunto">("mandril")
  // X: el eje A va paralelo a X (lo usual en routers). Y: el rotativo va atravesado.
  const [ejeLargo, setEjeLargo] = useState<"X" | "Y">("X")
  // +A gira al revés en esta máquina: el programa sale con el giro invertido
  const [invertirGiro, setInvertirGiro] = useState(false)
  const proyectoCam = useProyectoCam() // «Mi proyecto» del CAM: en Giratorio trae eje, cero y material
  // G94 es lo que corre Mach3/Mach4 sin problema; G93 (tiempo inverso) es para LinuxCNC.
  const t = useT()
  // El control decide el avance: Mach3 → G94; LinuxCNC, grblHAL y Syntec → tiempo inverso (G93)
  const [control, setControl] = useState<ControlTorno>("mach3")
  const avance = CONTROLES_TORNO.find((c) => c.id === control)!.avance
  // Mach3 con «Use Radius for Feedrate» encendido (así trabaja el taller): el programa se calcula con el
  // «Rotation Radius» que esté puesto en Mach3. Campo vacío = el radio máximo de la pieza.
  const [usarRadioMach3, setUsarRadioMach3] = useState(true)
  const [radioMach3Txt, setRadioMach3Txt] = useState("")

  const [stockWidthMm, setStockWidthMm] = useState(EJEMPLOS[0].bloque)
  const [startOffsetMm, setStartOffsetMm] = useState(20)
  const [endOffsetMm, setEndOffsetMm] = useState(20)
  const [safeZClearanceMm, setSafeZClearanceMm] = useState(10)

  const [toolDiameterMm, setToolDiameterMm] = useState(6)
  const [tipoFresa, setTipoFresa] = useState<"plana" | "bola">("plana")
  // la misma base de herramientas del CAM 2D y 3D (sin fresas en V ni brocas: aquí no sirven)
  const [fresasBase, setFresasBase] = useState<FresaCam[]>([])
  useEffect(() => {
    leerBase().then((r) => setFresasBase([...r.datos.fresas, ...FRESAS_BASE].filter((f) => f.tipo !== "v" && f.tipo !== "broca")))
  }, [])
  const [feed, setFeed] = useState(1200)

  const [rpmCilindrado, setRpmCilindrado] = useState(30)
  const [rpmDesbaste, setRpmDesbaste] = useState(40)
  const [rpmAcabado, setRpmAcabado] = useState(65)
  // Velocidad de trabajo: cuánto se quita por pasada, si el desbaste salta lo que ya está a su medida y si la pieza
  // gira más rápido donde es más delgada (hasta el tope del eje A)
  const [ritmo, setRitmo] = useState<RitmoTorno>("cuidadoso")
  const [porNiveles, setPorNiveles] = useState(true)
  const [giroAuto, setGiroAuto] = useState(true)
  const [rpmTope, setRpmTope] = useState(120)

  // Al calcular llegan los datos y las primeras líneas; el programa completo se pide al descargar
  const [gcode, setGcode] = useState<string | null>(null)
  // Ronda 18 (irene): el ejemplo elegido no se veía marcado
  const [ejemploElegido, setEjemploElegido] = useState<number | null>(0)
  const [lineasOcultas, setLineasOcultas] = useState(0)
  const [negado, setNegado] = useState<NegadoCam | null>(null)
  const [bajando, setBajando] = useState(false)
  const [bajado, setBajado] = useState(false)
  const [versionCupo, setVersionCupo] = useState(0)
  const cupo = useCupoCam(versionCupo)
  const [info, setInfo] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [generando, setGenerando] = useState(false)
  const [avisos, setAvisos] = useState<string[]>([])
  // números del último programa generado (para la hoja de taller) y el nombre del taller que la imprime
  const [resumen, setResumen] = useState<{ largo: number; radioMax: number; lineas: number; minutos: number; real?: number; realSinAjuste?: number; etapas?: { cilindrado: number; desbaste: number; acabado: number; tallados: number }; rpmPico?: { cilindrado: number; desbaste: number; acabado: number } } | null>(null)
  const [dinamica, setDinamica] = useDinamica()
  const [taller, setTaller] = useState("")
  const [avisoHoja, setAvisoHoja] = useState("")
  const idioma = useIdioma()
  useEffect(() => {
    try {
      setTaller(localStorage.getItem("hetna_cam_taller") || "")
    } catch {}
  }, [])
  // Verificación del programa: el servidor lo corre completo sobre el bloque y devuelve sólo los números
  const [verif, setVerif] = useState<VerificacionTorno | null>(null)
  // Simulación del corte: la pista llega con la vista previa; `avance` va de 0 a 1
  const [pista, setPista] = useState<PistaTorno | null>(null)
  const [avanceSim, setAvanceSim] = useState<number | null>(null) // null = se ve la pieza terminada
  const [corriendo, setCorriendo] = useState(false)
  const [velSim, setVelSim] = useState(1)
  useEffect(() => {
    if (!corriendo) return
    let id = 0, antes = performance.now()
    const paso = (ahora: number) => {
      const dt = (ahora - antes) / 1000
      antes = ahora
      setAvanceSim((v) => {
        const n = Math.min(1, (v ?? 0) + (dt * velSim) / 24) // 24 s a velocidad normal
        if (n >= 1) setCorriendo(false)
        return n
      })
      id = requestAnimationFrame(paso)
    }
    id = requestAnimationFrame(paso)
    return () => cancelAnimationFrame(id)
  }, [corriendo, velSim])
  const simVisor = useMemo(() => (pista && avanceSim !== null ? { pista, avance: avanceSim } : null), [pista, avanceSim])

  const [estrias, setEstrias] = useState<Estrias>(ESTRIAS_INICIALES)
  const [espiral, setEspiral] = useState<Espiral>(ESPIRAL_INICIAL)
  // Grabado 2D y relieve 3D sobre la pieza terminada (no se dibujan en la vista 3D)
  const [grabado, setGrabado] = useState<Grabado>(GRABADO_INICIAL)
  const [relieve, setRelieve] = useState<Relieve>(RELIEVE_INICIAL)
  const [vista, setVista] = useState<"3d" | "perfil">("3d")
  const [encuadre, setEncuadre] = useState(0)
  // resultado de «Usar la silueta dibujada en Diseñar» y la altura del eje de giro en ese dibujo (mm)
  const [silueta, setSilueta] = useState<{ error: string } | { tramos: number; largo: number; diametro: number; avisos: string[] } | null>(null)
  const [ejeSilueta, setEjeSilueta] = useState(0)

  const [disenos, setDisenos] = useState<Diseno[]>([])
  const [nombreDiseno, setNombreDiseno] = useState("")
  const [avisoDiseno, setAvisoDiseno] = useState<string | null>(null)
  useEffect(() => setDisenos(leerDisenos()), [])

  const tallados = useMemo(() => ({ estrias, espiral }), [estrias, espiral])
  const largoPieza = useMemo(() => {
    const v = segmentos.filter((x) => Number.isFinite(x.finY))
    return v.length ? longitudTotal(v) : 0
  }, [segmentos])

  const radioMaxPieza = useMemo(() => {
    const v = segmentos.filter((x) => Number.isFinite(x.inicioY) && Number.isFinite(x.finY) && Number.isFinite(x.radioInicio) && Number.isFinite(x.radioFin) && x.finY > x.inicioY)
    return v.length ? radioMaximo(v) : 0
  }, [segmentos])

  const radioMach3 = control === "mach3" && usarRadioMach3 ? (Number(radioMach3Txt) > 0 ? Number(radioMach3Txt) : Math.round(radioMaxPieza * 100) / 100) : 0

  // Al encender un tallado sin tramo, se propone del 15 % al 85 % de la pieza
  const tramoInicial = () => ({
    yDesde: Math.round(largoPieza * 0.15),
    yHasta: Math.round(largoPieza * 0.85),
  })
  const cambiarEstrias = (c: Partial<Estrias>) => {
    setEstrias((e) => {
      const nuevo = { ...e, ...c }
      if (c.activo && nuevo.yHasta <= nuevo.yDesde) Object.assign(nuevo, tramoInicial())
      return nuevo
    })
    limpiarResultado()
  }
  const cambiarEspiral = (c: Partial<Espiral>) => {
    setEspiral((e) => {
      const nuevo = { ...e, ...c }
      if (c.activo && nuevo.yHasta <= nuevo.yDesde) Object.assign(nuevo, tramoInicial())
      return nuevo
    })
    limpiarResultado()
  }

  // Al encender un grabado o relieve sin zona, se propone al centro de la pieza
  const zonaInicial = (v: { yDesde: number; largo: number }) =>
    v.yDesde === 0 && largoPieza > 0 ? { yDesde: Math.round(largoPieza * 0.35), largo: Math.max(10, Math.round(largoPieza * 0.3)) } : {}
  const cambiarGrabado = (c: Partial<Grabado>) => {
    setGrabado((g) => ({ ...g, ...c, ...(c.activo ? zonaInicial(g) : {}) }))
    limpiarResultado()
  }
  const cambiarRelieve = (c: Partial<Relieve>) => {
    setRelieve((r) => ({ ...r, ...c, ...(c.activo ? zonaInicial(r) : {}) }))
    limpiarResultado()
  }

  // Todo el diseño en un objeto (para guardar, bajar y subir)
  const disenoActual = () => ({
    version: 1,
    segmentos: segmentos.map(({ id: _id, ...resto }) => resto),
    material,
    origenPunto,
    ejeLargo,
    invertirGiro,
    avance,
    control,
    usarRadioMach3,
    radioMach3Txt,
    maquina: { stockWidthMm, startOffsetMm, endOffsetMm, safeZClearanceMm },
    herramienta: { toolDiameterMm, feed, tipo: tipoFresa },
    rpm: { rpmCilindrado, rpmDesbaste, rpmAcabado },
    velocidad: { ritmo, porNiveles, giroAuto, rpmTope },
    tallados: { estrias, espiral },
  })

  function aplicarDiseno(d: Record<string, any>): boolean {
    if (!d || !Array.isArray(d.segmentos) || !d.segmentos.length) return false
    const n = (v: unknown, def: number) => (Number.isFinite(Number(v)) ? Number(v) : def)
    setSegmentos(
      d.segmentos.slice(0, 60).map((x: any) =>
        seg(
          TIPOS.some((t) => t.valor === x?.tipo) ? x.tipo : "cilindro",
          n(x?.inicioY, 0),
          n(x?.finY, 50),
          n(x?.radioInicio, 20),
          n(x?.radioFin, 20)
        )
      )
    )
    if (typeof d.material === "string") setMaterial(d.material)
    setOrigenPunto(d.origenPunto === "contrapunto" ? "contrapunto" : "mandril")
    setEjeLargo(d.ejeLargo === "Y" ? "Y" : "X")
    setInvertirGiro(d.invertirGiro === true)
    setControl(controlTornoDe(d.control, d.avance))
    if (typeof d.usarRadioMach3 === "boolean") setUsarRadioMach3(d.usarRadioMach3)
    if (typeof d.radioMach3Txt === "string") setRadioMach3Txt(d.radioMach3Txt.slice(0, 8))
    setStockWidthMm(n(d.maquina?.stockWidthMm, 60))
    setStartOffsetMm(n(d.maquina?.startOffsetMm, 20))
    setEndOffsetMm(n(d.maquina?.endOffsetMm, 20))
    setSafeZClearanceMm(n(d.maquina?.safeZClearanceMm, 10))
    setToolDiameterMm(n(d.herramienta?.toolDiameterMm, 6))
    setTipoFresa(d.herramienta?.tipo === "bola" ? "bola" : "plana")
    setFeed(n(d.herramienta?.feed, 1200))
    setRpmCilindrado(n(d.rpm?.rpmCilindrado, 30))
    setRpmDesbaste(n(d.rpm?.rpmDesbaste, 40))
    setRpmAcabado(n(d.rpm?.rpmAcabado, 65))
    setRitmo(typeof d.velocidad?.ritmo === "string" && d.velocidad.ritmo in RITMOS ? d.velocidad.ritmo : "cuidadoso")
    setPorNiveles(d.velocidad?.porNiveles !== false)
    setGiroAuto(d.velocidad?.giroAuto !== false)
    setRpmTope(n(d.velocidad?.rpmTope, 120))
    setEstrias({ ...ESTRIAS_INICIALES, ...(d.tallados?.estrias ?? {}) })
    setEspiral({ ...ESPIRAL_INICIAL, ...(d.tallados?.espiral ?? {}) })
    // grabado y relieve sólo vienen en los proyectos guardados en la cuenta; el servidor los vuelve a revisar al generar
    const g = d.tallados?.grabado
    setGrabado(g && Array.isArray(g.trazos) ? { ...GRABADO_INICIAL, ...g } : GRABADO_INICIAL)
    const rl = d.tallados?.relieve
    setRelieve(rl && Array.isArray(rl.alturas) ? { ...RELIEVE_INICIAL, ...rl } : RELIEVE_INICIAL)
    setEncuadre((n) => n + 1)
    limpiarResultado()
    return true
  }

  function guardarDiseno() {
    const nombre = nombreDiseno.trim() || `Pieza ${new Date().toLocaleDateString("es-MX")}`
    const lista = [
      { nombre, guardado: new Date().toISOString(), datos: disenoActual() },
      ...disenos.filter((d) => d.nombre !== nombre),
    ].slice(0, 30)
    if (escribirDisenos(lista)) {
      setDisenos(lista)
      setAvisoDiseno(`Guardado: ${nombre}`)
    } else {
      setAvisoDiseno("Este navegador no deja guardar. Usa “Bajar archivo” para conservarlo.")
    }
  }

  function abrirDiseno(d: Diseno) {
    if (aplicarDiseno(d.datos)) {
      setNombreDiseno(d.nombre)
      setAvisoDiseno(`Abierto: ${d.nombre}`)
    }
  }

  function borrarDiseno(nombre: string) {
    const lista = disenos.filter((d) => d.nombre !== nombre)
    escribirDisenos(lista)
    setDisenos(lista)
  }

  function bajarDiseno() {
    const nombre = (nombreDiseno.trim() || "pieza-torno").replace(/[^\w\-áéíóúñÁÉÍÓÚÑ ]+/g, "").replace(/\s+/g, "-")
    const blob = new Blob([JSON.stringify(disenoActual(), null, 2)], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `${nombre}.hetna-torno.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  async function subirDiseno(archivo: File | undefined) {
    if (!archivo) return
    if (archivo.size > 200_000) {
      setAvisoDiseno("Ese archivo es demasiado grande para ser un diseño.")
      return
    }
    try {
      const d = JSON.parse(await archivo.text())
      if (aplicarDiseno(d)) {
        setNombreDiseno(archivo.name.replace(/\.hetna-torno\.json$|\.json$/i, ""))
        setAvisoDiseno(`Abierto: ${archivo.name}`)
      } else {
        setAvisoDiseno("Ese archivo no trae un diseño de torno.")
      }
    } catch {
      setAvisoDiseno("No se pudo leer el archivo.")
    }
  }

  const limpiarResultado = () => {
    setResumen(null)
    setGcode(null)
    setInfo(null)
    setAvisos([])
    setVerif(null)
    setPista(null)
    setAvanceSim(null)
    setCorriendo(false)
  }

  function cargarEjemplo(i: number) {
    const e = EJEMPLOS[i]
    setEjemploElegido(i)
    setSegmentos(e.segmentos())
    setStockWidthMm(e.bloque)
    setEstrias({ ...ESTRIAS_INICIALES, ...(e.estrias ?? {}) })
    setEspiral({ ...ESPIRAL_INICIAL, ...(e.espiral ?? {}) })
    setGrabado(GRABADO_INICIAL)
    setRelieve(RELIEVE_INICIAL)
    setNombreDiseno(e.nombre)
    setEncuadre((n) => n + 1)
    limpiarResultado()
  }

  // Silueta dibujada en Diseñar → tramos del torno. X del dibujo = largo; altura sobre el eje = radio.
  function usarSilueta() {
    let lineas: { pts: PuntoSilueta[]; cerrada: boolean }[] = []
    try {
      const d = documentoValido(JSON.parse(localStorage.getItem("hetna_disenador_v1") || "null"))
      lineas = (d?.formas ?? []).map((f) => ({ pts: aplanar(f) as PuntoSilueta[], cerrada: !!f.cerrada }))
    } catch {
      lineas = []
    }
    const pts = elegirSilueta(lineas)
    if (!pts) return setSilueta({ error: "No encontré una línea abierta en Diseñar. Dibuja ahí media silueta con la herramienta Línea o Curva (sin cerrarla), acostada: de izquierda a derecha es el largo de la pieza." })
    const r = siluetaASegmentos(pts, Number(ejeSilueta) || 0)
    if (!r.ok) return setSilueta({ error: r.error })
    setSegmentos(r.segmentos)
    if (stockWidthMm < r.radioMax * 2) setStockWidthMm(Math.ceil(r.radioMax * 2))
    setEstrias(ESTRIAS_INICIALES)
    setEspiral(ESPIRAL_INICIAL)
    setGrabado(GRABADO_INICIAL)
    setRelieve(RELIEVE_INICIAL)
    setNombreDiseno("Silueta dibujada")
    setEncuadre((n) => n + 1)
    limpiarResultado()
    setSilueta({ tramos: r.segmentos.length, largo: r.largo, diametro: r.radioMax * 2, avisos: r.avisos })
  }

  function agregarSegmento() {
    const ultimo = segmentos[segmentos.length - 1]
    const inicio = ultimo && Number.isFinite(ultimo.finY) ? ultimo.finY : 0
    const r = ultimo && Number.isFinite(ultimo.radioFin) ? ultimo.radioFin : 20
    setSegmentos([...segmentos, seg("cilindro", inicio, inicio + 50, r, r)])
    limpiarResultado()
  }

  function quitarSegmento(id: string) {
    setSegmentos(segmentos.filter((s) => s.id !== id))
    limpiarResultado()
  }

  function actualizarSegmento(id: string, cambios: Partial<Segmento>) {
    setSegmentos(segmentos.map((s) => (s.id === id ? { ...s, ...cambios } : s)))
    limpiarResultado()
  }

  const pedidoTorno = () => ({
    segmentos,
    material,
    origenPunto,
    ejeLargo,
    invertirGiro,
    avance,
    control,
    radioMach3: radioMach3 || undefined,
    maquina: { stockWidthMm, startOffsetMm, endOffsetMm, safeZClearanceMm },
    herramienta: { toolDiameterMm, feed, tipo: tipoFresa },
    rpm: { rpmCilindrado, rpmDesbaste, rpmAcabado },
    ritmo,
    desbaste: porNiveles ? "niveles" : undefined,
    giro: giroAuto ? { rpmTope } : undefined,
    tallados: { ...tallados, ...(grabado.activo ? { grabado } : {}), ...(relieve.activo ? { relieve } : {}) },
  })

  async function generar() {
    setError(null)
    setNegado(null)
    limpiarResultado()
    setGenerando(true)
    try {
      const resp = await fetch("/api/cam/torno", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...pedidoTorno(), dinamica: dinamica ?? undefined }),
      })
      const data = await resp.json().catch(() => ({}))
      if (!resp.ok) {
        setError(data.error ?? "No se pudo generar el G-code.")
        return
      }
      setGcode(data.vista ?? "")
      setLineasOcultas(data.lineasOcultas ?? 0)
      setAvisos(data.avisos ?? [])
      setVerif(data.verificacion?.revisado ? data.verificacion : null)
      setPista(data.simulacion?.etapas?.length ? data.simulacion : null)
      setResumen({ largo: data.longitudTotalMm, radioMax: data.radioMaximoMm, lineas: data.totalLineas, minutos: data.minutosEstimados, real: data.tiempoReal?.minutos, realSinAjuste: data.tiempoReal?.minutosSinAjuste, etapas: data.minutosPorEtapa, rpmPico: data.rpmPico })
      setInfo(
        `${data.longitudTotalMm.toFixed(0)} mm de largo · Ø máximo ${(data.radioMaximoMm * 2).toFixed(1)} mm · ` +
          `${data.totalLineas.toLocaleString("es-MX")} líneas · ` + (data.tiempoReal?.minutos > 0 ? `unos ${Math.max(1, Math.round(data.tiempoReal.minutos))} min reales (${Math.max(1, Math.round(data.minutosEstimados))} min si sólo se divide distancia entre avance)` : `unos ${Math.max(1, Math.round(data.minutosEstimados))} min de corte`)
      )
    } catch {
      setError("No se pudo conectar con el servidor. Intenta de nuevo.")
    } finally {
      setGenerando(false)
      // Ronda 18 (irene): en el celular el resultado queda arriba del botón y
      // no se veía; lo llevamos a la vista.
      window.setTimeout(() => document.getElementById("resultado-torno")?.scrollIntoView({ behavior: "smooth", block: "start" }), 80)
    }
  }

  // Hoja de taller: una página para imprimir con el montaje, los ceros, el radio exacto y los grados por minuto del eje A
  function hojaDeTaller() {
    if (!resumen) return
    try {
      localStorage.setItem("hetna_cam_taller", taller.trim())
    } catch {}
    const largo = longitudTotal(segmentos)
    const pasos = 240
    const perfil = Array.from({ length: pasos + 1 }, (_, i) => [(largo * i) / pasos, radioEn((largo * i) / pasos, segmentos)] as [number, number])
    const html = htmlHojaTorno(
      {
        nombre: nombreDiseno.trim() || "Pieza de torno",
        taller: taller.trim() || undefined,
        logo: `${window.location.origin}/Logo.png`,
        fecha: new Date().toLocaleString(idioma === "en" ? "en-US" : "es-MX"),
        largo: resumen.largo,
        radioMax: resumen.radioMax,
        radioMin: Math.min(...perfil.map((q) => q[1])),
        lineas: resumen.lineas,
        minutos: resumen.real ?? resumen.minutos,
        bloque: stockWidthMm,
        margenInicio: startOffsetMm,
        margenFin: endOffsetMm,
        retiroZ: safeZClearanceMm,
        material: MATERIAL_PRESETS[material]?.nombre ?? material,
        fresa: `${tipoFresa === "bola" ? "Fresa de bola" : "Fresa plana"} Ø${toolDiameterMm} mm`,
        rpm: giroAuto && resumen.rpmPico ? { cilindrado: Math.round(resumen.rpmPico.cilindrado * 10) / 10, desbaste: Math.round(resumen.rpmPico.desbaste * 10) / 10, acabado: Math.round(resumen.rpmPico.acabado * 10) / 10 } : { cilindrado: rpmCilindrado, desbaste: rpmDesbaste, acabado: rpmAcabado },
        giroAuto,
        ejeLargo,
        origen: origenPunto,
        invertirGiro,
        control,
        radioMach3: radioMach3 || undefined,
        avisos,
        perfil,
      },
      t,
      idioma === "en"
    )
    setAvisoHoja(abrirDocumento(html) ? "" : "Permite las ventanas emergentes para ver la hoja de taller.")
  }

  async function descargar() {
    if (gcode === null || bajando) return
    setBajando(true)
    setNegado(null)
    let texto = ""
    try {
      const resp = await fetch("/api/cam/torno", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...pedidoTorno(), descargar: true }),
      })
      const data = await resp.json().catch(() => ({}))
      if (data.candado) setNegado(data)
      else if (!resp.ok || !data.gcode) setError(data.error ?? "No se pudo preparar la descarga.")
      else texto = data.gcode
    } catch {
      setError("No se pudo conectar con el servidor. Intenta de nuevo.")
    }
    setBajando(false)
    setVersionCupo((v) => v + 1)
    if (!texto) return
    const blob = new Blob([texto], { type: "text/plain" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = "pieza_torno_hetna.nc"
    a.click()
    setBajado(true)
    URL.revokeObjectURL(url)
  }

  const vistaPrevia = useMemo(() => {
    if (!gcode) return ""
    return lineasOcultas > 0 ? `${gcode}\n(… ${lineasOcultas.toLocaleString("es-MX")} líneas más en el archivo …)` : gcode
  }, [gcode, lineasOcultas])

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,55fr)_minmax(0,45fr)]">
      {/* Izquierda: la pieza siempre a la vista mientras se editan los controles de la derecha */}
      <div data-testid="visor-fijo" className="min-w-0 lg:sticky lg:top-3 lg:max-h-[calc(100dvh-5rem)] lg:self-start lg:overflow-y-auto">
        <section id="pieza-torno" className={`${caja} scroll-mt-[120px]`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[17px] font-bold text-[#1B1B18]"><T>Tu pieza</T></h2>
            <div className="flex flex-wrap gap-1.5">
              {EJEMPLOS.map((e, i) => (
                <button
                  key={e.nombre}
                  type="button"
                  onClick={() => cargarEjemplo(i)}
                  aria-pressed={ejemploElegido === i}
                  className={`min-h-[36px] rounded-full border px-3 py-1 text-[12px] font-semibold hover:border-[#C2560A] hover:text-[#B34D07] ${ejemploElegido === i ? "border-[#C2560A] bg-[#FDEEE1] text-[#B34D07]" : "border-[#E7E4DC] text-[#4A4943]"}`}
                >
                  <Tr>{e.nombre}</Tr>
                </button>
              ))}
            </div>
          </div>
          <div className="mt-3 inline-flex rounded-[10px] border border-[#E7E4DC] p-0.5 text-[13px] font-semibold">
            {(["3d", "perfil"] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setVista(v)}
                className={`rounded-[8px] px-3 py-1.5 ${vista === v ? "bg-[#1B1B18] text-white" : "text-[#4A4943]"}`}
              >
                <Tr>{v === "3d" ? "Vista 3D" : "Perfil"}</Tr>
              </button>
            ))}
          </div>
          <div className="mt-3">
            {vista === "3d" ? (
              <>
                <Visor3DTorno segmentos={segmentos} tallados={tallados} anchoFresa={toolDiameterMm} bloque={stockWidthMm} encuadre={encuadre} sim={simVisor} />
                <p className="mt-2 text-[12px] text-[#6B6A63]"><T>Arrastra para girar, pellizca o usa la rueda para acercar.</T></p>
                {pista && (
                  <div className="mt-3 rounded-[10px] border border-[#E7E4DC] bg-[#FAF9F6] p-3" data-testid="simulacion-torno">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (corriendo) return setCorriendo(false)
                          if (avanceSim === null || avanceSim >= 1) setAvanceSim(0)
                          setCorriendo(true)
                        }}
                        className="rounded-[8px] bg-[#C2560A] px-3 py-1.5 text-[13.5px] font-bold text-white hover:brightness-110"
                      >
                        <Tr>{corriendo ? "⏸ Pausa" : avanceSim === null ? "▶ Ver el corte" : avanceSim >= 1 ? "↺ Repetir" : "▶ Seguir"}</Tr>
                      </button>
                      <input
                        type="range"
                        min={0}
                        max={1000}
                        value={Math.round((avanceSim ?? 0) * 1000)}
                        onChange={(ev) => {
                          setCorriendo(false)
                          setAvanceSim(Number(ev.target.value) / 1000)
                        }}
                        aria-label="Avance de la simulación"
                        className="min-w-[120px] flex-1 accent-[#C2560A]"
                      />
                      <select value={velSim} onChange={(ev) => setVelSim(Number(ev.target.value))} aria-label="Velocidad de la simulación" className="rounded-[8px] border border-[#D9D4C8] bg-white px-2 py-1.5 text-[13px] text-[#1B1B18]">
                        <option value={0.5}>×0.5</option>
                        <option value={1}>×1</option>
                        <option value={3}>×3</option>
                        <option value={8}>×8</option>
                      </select>
                      {avanceSim !== null && (
                        <button type="button" onClick={() => { setCorriendo(false); setAvanceSim(null) }} className="rounded-[8px] border border-[#D9D4C8] bg-white px-3 py-1.5 text-[13px] font-semibold text-[#1B1B18]">
                          <T>Ver pieza terminada</T>
                        </button>
                      )}
                    </div>
                    <p className="m-0 mt-2 text-[12.5px] text-[#4A4943]">
                      {avanceSim === null ? (
                        <T>Mira cómo la fresa va redondeando y bajando el bloque, pasada por pasada.</T>
                      ) : (
                        <Tr>{`Pasada ${estadoPista(pista, avanceSim, 8).etapa + 1} de ${pista.etapas.length}: ${estadoPista(pista, avanceSim, 8).titulo}`}</Tr>
                      )}
                    </p>
                    <p className="m-0 mt-1 text-[12px] text-[#6B6A63]">
                      <Tr>{pista.tallados ? "Es una vista para entender el orden del corte, no el tiempo real. Las estrías, espirales, grabados y relieves no se animan: se ven en la pieza terminada." : "Es una vista para entender el orden del corte, no el tiempo real de máquina."}</Tr>
                    </p>
                  </div>
                )}
              </>
            ) : (
              <Perfil segmentos={segmentos} bloque={stockWidthMm} />
            )}
          </div>
        </section>
      </div>

      <div data-testid="controles-torno" className="flex min-w-0 flex-col gap-5">

        <section className={caja}>
          <h2 className="text-[17px] font-bold text-[#1B1B18]"><T>Segmentos</T></h2>
          <p className="mt-1 text-[13px] text-[#6B6A63]">
            <T>De un extremo al otro, en milímetros. El radio es la mitad del diámetro.</T>
          </p>
          <div className="mt-3 flex flex-col gap-2.5">
            {segmentos.map((s, i) => (
              <div
                key={s.id}
                className="grid grid-cols-2 items-end gap-2 rounded-[10px] border border-[#E7E4DC] p-3 sm:grid-cols-[1.4fr_repeat(4,1fr)_auto]"
              >
                <label className={`${etiqueta} col-span-2 sm:col-span-1`}>
                  {i + 1}<T>. Forma</T>
                  <select
                    className={campo}
                    value={s.tipo}
                    onChange={(e) => actualizarSegmento(s.id, { tipo: e.target.value as TipoSegmento })}
                  >
                    {TIPOS.map((t) => (
                      <option key={t.valor} value={t.valor}>
                        {t.etiqueta}
                      </option>
                    ))}
                  </select>
                </label>
                <Numero texto="Empieza" valor={s.inicioY} min={0} onChange={(n) => actualizarSegmento(s.id, { inicioY: n })} />
                <Numero texto="Termina" valor={s.finY} min={0} onChange={(n) => actualizarSegmento(s.id, { finY: n })} />
                <Numero
                  texto={s.tipo === "cilindro" ? "Radio" : "Radio inicio"}
                  valor={s.radioInicio}
                  min={0}
                  onChange={(n) =>
                    actualizarSegmento(s.id, s.tipo === "cilindro" ? { radioInicio: n, radioFin: n } : { radioInicio: n })
                  }
                />
                <Numero
                  texto={s.tipo === "esfera" ? "Radio de la bola" : s.tipo === "cova" ? "Radio cintura" : "Radio fin"}
                  valor={s.radioFin}
                  min={0}
                  onChange={(n) => actualizarSegmento(s.id, { radioFin: n })}
                />
                <button
                  type="button"
                  onClick={() => quitarSegmento(s.id)}
                  title="Quitar segmento"
                  aria-label={`Quitar segmento ${i + 1}`}
                  className="col-span-2 h-[38px] rounded-[8px] border border-[#E7E4DC] px-3 text-[14px] text-[#9B1C1C] hover:bg-[#FDECEC] sm:col-span-1"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={agregarSegmento}
            className="mt-3 rounded-[10px] border border-dashed border-[#C2560A] px-4 py-2 text-[14px] font-semibold text-[#B34D07] hover:bg-[#FFF8EC]"
          >
            <T>+ Agregar segmento</T>
          </button>
          <div data-testid="silueta-torno" className="mt-3 flex flex-col gap-2 rounded-[10px] border border-[#E7E4DC] bg-[#FBFAF7] p-3">
            <b className="text-[14px] text-[#1B1B18]"><T>O tornea una silueta dibujada</T></b>
            <span className="text-[12.5px] leading-snug text-[#6B6A63]">
              <T>Dibuja en Diseñar media silueta de la pieza con una línea abierta, acostada: de izquierda a derecha es el largo, y la altura sobre el eje es el radio. El eje de giro es la orilla de abajo de la hoja, o la altura que pongas aquí.</T>
            </span>
            <div className="grid grid-cols-1 items-end gap-2 sm:grid-cols-[180px_1fr]">
              <Numero texto="Altura del eje en el dibujo (mm)" valor={ejeSilueta} min={0} onChange={setEjeSilueta} />
              <button type="button" data-testid="usar-silueta" onClick={usarSilueta} className="h-[42px] rounded-[10px] bg-[#C2560A] px-4 text-[14px] font-semibold text-white hover:bg-[#A84A08]">
                <T>Usar la silueta dibujada en Diseñar</T>
              </button>
            </div>
            {silueta && "error" in silueta && <p data-testid="silueta-error" className="m-0 rounded-[8px] bg-[#FDECEC] px-3 py-2 text-[13px] leading-snug text-[#9B1C1C]"><T>{silueta.error}</T></p>}
            {silueta && !("error" in silueta) && (
              <div data-testid="silueta-lista" className="flex flex-col gap-1 rounded-[8px] bg-[#EEF7EE] px-3 py-2 text-[13px] leading-snug text-[#1F5C2E]">
                <span><T>Silueta cargada</T>: {silueta.tramos} <T>tramos</T> · {silueta.largo.toFixed(0)} mm <T>de largo</T> · Ø {silueta.diametro.toFixed(1)} mm <T>en lo más grueso</T>. <T>Reemplazó los segmentos de arriba; revisa la vista 3D antes de generar.</T></span>
                {silueta.avisos.map((a) => <span key={a} className="text-[#8A5A00]"><T>{a}</T></span>)}
              </div>
            )}
          </div>
        </section>

        <section className={caja}>
          <h2 className="text-[17px] font-bold text-[#1B1B18]"><T>Tallados</T></h2>
          <p className="mt-1 text-[13px] text-[#6B6A63]">
            <T>Se cortan al final, con la misma fresa. Para canales redondos usa fresa de punta de bola.</T>
          </p>

          <div className="mt-3 rounded-[10px] border border-[#E7E4DC] p-3">
            <label className="flex items-center gap-2 text-[14px] font-semibold text-[#1B1B18]">
              <input
                type="checkbox"
                checked={estrias.activo}
                onChange={(e) => cambiarEstrias({ activo: e.target.checked })}
                className="h-4 w-4 accent-[#C2560A]"
              />
              <T>Estrías (canales a lo largo)</T>
            </label>
            {estrias.activo && (
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Numero texto="Cuántas" valor={estrias.cantidad} min={1} paso={1} onChange={(n) => cambiarEstrias({ cantidad: n })} />
                <Numero texto="Profundidad (mm)" valor={estrias.profundidad} min={0.2} onChange={(n) => cambiarEstrias({ profundidad: n })} />
                <Numero texto="Desde (mm)" valor={estrias.yDesde} min={0} onChange={(n) => cambiarEstrias({ yDesde: n })} />
                <Numero texto="Hasta (mm)" valor={estrias.yHasta} min={0} onChange={(n) => cambiarEstrias({ yHasta: n })} />
              </div>
            )}
          </div>

          <div className="mt-3 rounded-[10px] border border-[#E7E4DC] p-3">
            <label className="flex items-center gap-2 text-[14px] font-semibold text-[#1B1B18]">
              <input
                type="checkbox"
                checked={espiral.activo}
                onChange={(e) => cambiarEspiral({ activo: e.target.checked })}
                className="h-4 w-4 accent-[#C2560A]"
              />
              <T>Espiral (salomónica)</T>
            </label>
            {espiral.activo && (
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                <Numero texto="Hilos" valor={espiral.entradas} min={1} paso={1} onChange={(n) => cambiarEspiral({ entradas: n })} />
                <Numero texto="Paso por vuelta (mm)" valor={espiral.paso} min={5} onChange={(n) => cambiarEspiral({ paso: n })} />
                <Numero texto="Profundidad (mm)" valor={espiral.profundidad} min={0.2} onChange={(n) => cambiarEspiral({ profundidad: n })} />
                <Numero texto="Desde (mm)" valor={espiral.yDesde} min={0} onChange={(n) => cambiarEspiral({ yDesde: n })} />
                <Numero texto="Hasta (mm)" valor={espiral.yHasta} min={0} onChange={(n) => cambiarEspiral({ yHasta: n })} />
                <label className={etiqueta}>
                  <T>Sentido</T>
                  <select
                    className={campo}
                    value={espiral.sentido}
                    onChange={(e) => cambiarEspiral({ sentido: e.target.value as Espiral["sentido"] })}
                  >
                    <option value="derecha">A la derecha</option>
                    <option value="izquierda">A la izquierda</option>
                  </select>
                </label>
              </div>
            )}
          </div>

          <GrabadoTorno
            grabado={grabado}
            relieve={relieve}
            cambiarGrabado={cambiarGrabado}
            cambiarRelieve={cambiarRelieve}
            largoPieza={largoPieza}
            radioEnY={(y) => radioEn(y, segmentos.filter((x) => Number.isFinite(x.finY) && Number.isFinite(x.radioInicio) && Number.isFinite(x.radioFin)))}
          />
        </section>

        {(gcode !== null || error || avisos.length > 0) && (
          <section id="resultado-torno" className={`${caja} scroll-mt-[120px]`}>
            <h2 className="text-[17px] font-bold text-[#1B1B18]"><T>Resultado</T></h2>
            {error && (
              <p className="mt-3 rounded-[10px] bg-[#FDECEC] px-3 py-2 text-[14px] text-[#9B1C1C]"><Tr>{error}</Tr></p>
            )}
            {info && <p className="mt-3 text-[14px] font-semibold text-[#16794F]"><Tr>{info}</Tr></p>}
            {resumen?.etapas && (
              <p data-testid="torno-etapas" className="mt-1 text-[12.5px] text-[#6B6A63]">
                <T>En qué se va el tiempo de corte:</T>{" "}
                {([["Escuadrar", resumen.etapas.cilindrado], ["Desbastar", resumen.etapas.desbaste], ["Acabar", resumen.etapas.acabado], ["Tallados", resumen.etapas.tallados]] as [string, number][])
                  .filter(([, m]) => m > 0.05)
                  .map(([nombre, m]) => `${t(nombre)} ${Math.floor(m)}:${String(Math.floor((m % 1) * 60)).padStart(2, "0")}`)
                  .join(" · ")}
              </p>
            )}
            {pista && (
              <button
                type="button"
                onClick={() => {
                  setVista("3d")
                  setAvanceSim(0)
                  setCorriendo(true)
                  document.getElementById("pieza-torno")?.scrollIntoView({ behavior: "smooth", block: "start" })
                }}
                className="mt-3 rounded-[8px] border border-[#C2560A] bg-white px-3 py-1.5 text-[13.5px] font-bold text-[#B34D07] hover:bg-[#FFF1E6]"
              >
                <T>▶ Ver el corte en 3D</T>
              </button>
            )}
            {verif && (
              <div className="mt-3" data-testid="verificacion-torno">
                <p className="m-0 text-[13px] font-bold text-[#1B1B18]"><T>Revisión del programa</T> <span className="font-normal text-[#6B6A63]"><T>(lo corrimos completo sobre tu bloque)</T></span></p>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {([
                    ["Cortó de más", verif.cortoDeMas > 0 ? `${verif.cortoDeMas.toFixed(1)} mm` : "No", verif.cortoDeMas > 0],
                    ["Rápidos contra material", verif.rapidos > 0 ? String(verif.rapidos) : "Libre", verif.rapidos > 0],
                    ["Sobrante (95 %)", `${verif.sobrante95.toFixed(2)} mm`, false],
                  ] as [string, string, boolean][]).map(([nombre, valor, mal]) => (
                    <div key={nombre} className={`rounded-[10px] border px-3 py-2 ${mal ? "border-[#E5484D] bg-[#FDECEC]" : "border-[#E7E4DC] bg-[#FAF9F6]"}`}>
                      <p className="m-0 text-[11.5px] uppercase tracking-[0.06em] text-[#6B6A63]"><Tr>{nombre}</Tr></p>
                      <p className={`m-0 text-[17px] font-bold ${mal ? "text-[#9B1C1C]" : "text-[#16794F]"}`}><Tr>{valor}</Tr></p>
                    </div>
                  ))}
                </div>
                {verif.cortoDeMas > 0 && (
                  <p className="mt-2 rounded-[10px] bg-[#FDECEC] px-3 py-2 text-[13px] text-[#9B1C1C]">
                    <Tr>{`El programa se mete ${verif.cortoDeMas.toFixed(1)} mm por debajo de tu pieza${verif.cortoDeMasEn ? `, cerca de los ${verif.cortoDeMasEn[0]} mm a lo largo` : ""}. No lo cortes así: revisa los radios de ese tramo y la profundidad de los tallados.`}</Tr>
                  </p>
                )}
                {verif.rapidos > 0 && (
                  <p className="mt-2 rounded-[10px] bg-[#FDECEC] px-3 py-2 text-[13px] text-[#9B1C1C]">
                    <Tr>{`${verif.rapidos} movimientos rápidos entran hasta ${verif.rapidoHondo.toFixed(1)} mm en material sin cortar (el primero, en la línea ${verif.rapidoLinea.toLocaleString("es-MX")} del archivo). Sube la altura segura o revisa el ancho del bloque.`}</Tr>
                  </p>
                )}
                {verif.sobranteMax > 1 && verif.cortoDeMas === 0 && (
                  <p className="mt-2 text-[12.5px] text-[#6B6A63]">
                    <Tr>{`Junto a los escalones queda material de hasta ${verif.sobranteMax.toFixed(1)} mm: es donde la fresa no cabe.`}</Tr>
                  </p>
                )}
                {verif.motivo && <p className="mt-1 text-[12px] text-[#6B6A63]"><Tr>{verif.motivo}</Tr></p>}
              </div>
            )}
            {avisos.map((a, i) => (
              <p key={i} className="mt-2 rounded-[10px] bg-[#FFF8EC] px-3 py-2 text-[13px] text-[#7A4A06]">
                ⚠ <Tr>{a}</Tr>
              </p>
            ))}
            {gcode !== null && (
              <>
                <button
                  type="button"
                  onClick={descargar}
                  className="mt-4 rounded-[10px] bg-[#C2560A] px-5 py-2.5 text-[15px] font-semibold text-white hover:bg-[#A84A08]"
                >
                  <Tr>{bajando ? "Preparando…" : "⬇ Descargar archivo .nc"}</Tr>
                </button>
                {resumen && (
                  <div data-testid="hoja-taller-torno" className="mt-3 flex flex-col gap-2 rounded-[10px] border border-[#E7E4DC] bg-[#FBFAF7] p-3 sm:flex-row sm:items-end">
                    <label className="flex min-w-0 flex-1 flex-col gap-1 text-[13px] text-[#3D3C37]">
                      <T>Nombre de tu taller (sale en la hoja)</T>
                      <input value={taller} onChange={(e) => setTaller(e.target.value)} maxLength={60} placeholder="HetNa CnC" className="h-[40px] rounded-[8px] border border-[#D9D5CB] bg-white px-3 text-[14px] text-[#1B1B18]" />
                    </label>
                    <button type="button" data-testid="imprimir-hoja-torno" onClick={hojaDeTaller} className="h-[40px] rounded-[10px] border border-[#C2560A] px-4 text-[14px] font-semibold text-[#B34D07] hover:bg-[#FDEEE1]">
                      <T>🖨 Hoja de taller</T>
                    </button>
                  </div>
                )}
                {avisoHoja && <p className="mt-1 text-[12.5px] text-[#9B1C1C]"><T>{avisoHoja}</T></p>}
                <div className="mt-2">
                  {negado ? (
                    <CandadoCam negado={negado} regreso="/mx/cam/torno" />
                  ) : (
                    cupo?.estado && <p className="text-[12.5px] text-[#6B6A63]">{textoCupo(cupo.sesion, cupo.estado.torno, cupo.estado.plan_nombre, "El torno CNC")}</p>
                  )}
                </div>
                <div className="mt-3">
                  <ProbadoCam herramienta="torno" controlador={control} nombreControl={control === "linuxcnc" ? "LinuxCNC (G93)" : control === "grblhal" ? "grblHAL / FluidNC (G93)" : control === "syntec" ? "Syntec (G93)" : "Mach3 / Mach4 (G94)"} maquina="Torno CNC con eje A" bajado={bajado} />
                </div>
                <pre className="mt-3 max-h-[320px] overflow-auto rounded-[10px] bg-[#1B1B18] p-3 text-[12px] leading-relaxed text-[#E7E4DC]">
                  {vistaPrevia}
                </pre>
              </>
            )}
          </section>
        )}
      <aside className="flex flex-col gap-5">
        {/* En la cuenta: se retoman en cualquier equipo y se comparten con una liga */}
        <ProyectosCam
          herramienta="torno"
          obtener={() => ({ ...disenoActual(), tallados: { estrias, espiral, ...(grabado.activo ? { grabado } : {}), ...(relieve.activo ? { relieve } : {}) } })}
          aplicar={aplicarDiseno}
        />
        <section className={caja}>
          <h2 className="text-[17px] font-bold text-[#1B1B18]"><T>Mis diseños en este navegador</T></h2>
          <div className="mt-3 flex gap-2">
            <input
              className="w-full rounded-[8px] border border-[#E7E4DC] bg-white px-2.5 py-2 text-[14px] text-[#1B1B18] focus:border-[#C2560A] focus:outline-none"
              placeholder="Nombre del diseño"
              value={nombreDiseno}
              maxLength={60}
              onChange={(e) => setNombreDiseno(e.target.value)}
            />
            <button
              type="button"
              onClick={guardarDiseno}
              className="shrink-0 rounded-[8px] bg-[#1B1B18] px-3 text-[13px] font-semibold text-white hover:bg-black"
            >
              <T>Guardar</T>
            </button>
          </div>
          {avisoDiseno && <p className="mt-2 text-[12px] text-[#16794F]"><Tr>{avisoDiseno}</Tr></p>}
          {disenos.length > 0 && (
            <ul className="mt-3 flex max-h-[180px] flex-col gap-1 overflow-auto">
              {disenos.map((d) => (
                <li key={d.nombre} className="flex items-center justify-between gap-2 rounded-[8px] px-2 py-1 hover:bg-[#F3F2EE]">
                  <button type="button" onClick={() => abrirDiseno(d)} className="min-w-0 flex-1 truncate text-left text-[13px] text-[#1B1B18]">
                    <Tr>{d.nombre}</Tr>
                  </button>
                  <button
                    type="button"
                    onClick={() => borrarDiseno(d.nombre)}
                    aria-label={`Borrar ${d.nombre}`}
                    className="text-[12px] text-[#9B1C1C]"
                  >
                    <T>Borrar</T>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-3 flex flex-wrap gap-2 text-[13px]">
            <button type="button" onClick={bajarDiseno} className="rounded-[8px] border border-[#E7E4DC] px-3 py-1.5 font-semibold text-[#4A4943] hover:border-[#C2560A]">
              <T>Bajar archivo</T>
            </button>
            <label className="cursor-pointer rounded-[8px] border border-[#E7E4DC] px-3 py-1.5 font-semibold text-[#4A4943] hover:border-[#C2560A]">
              <T>Abrir archivo</T>
              <input
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  void subirDiseno(e.target.files?.[0])
                  e.target.value = ""
                }}
              />
            </label>
          </div>
          <p className="mt-2 text-[11.5px] leading-snug text-[#6B6A63]">
            <T>Se guardan en este navegador. Para usarlos en otra computadora, baja el archivo y ábrelo allá.</T>
          </p>
        </section>

        <section className={caja}>
          <h2 className="text-[17px] font-bold text-[#1B1B18]"><T>Material y máquina</T></h2>
          <div className="mt-3 flex flex-col gap-3">
            <label className={etiqueta}>
              <T>Material</T>
              <select className={campo} value={material} onChange={(e) => setMaterial(e.target.value)}>
                {MATERIALES.map((m) => (
                  <option key={m.valor} value={m.valor}>
                    {m.etiqueta}
                  </option>
                ))}
              </select>
            </label>
            <Numero texto="Ancho del bloque cuadrado (mm)" valor={stockWidthMm} min={1} onChange={setStockWidthMm} />
            <div className="grid grid-cols-2 gap-2">
              <Numero texto="Margen inicio (mm)" valor={startOffsetMm} min={0} onChange={setStartOffsetMm} />
              <Numero texto="Margen fin (mm)" valor={endOffsetMm} min={0} onChange={setEndOffsetMm} />
            </div>
            <Numero texto="Retiro seguro en Z (mm)" valor={safeZClearanceMm} min={1} onChange={setSafeZClearanceMm} />
            {proyectoCam.tipoTrabajo === "giratorio" && (
              <button
                type="button"
                data-testid="usar-proyecto-torno"
                onClick={() => {
                  const q = proyectoCam
                  setEjeLargo(q.ejeGiro === "X" ? "X" : "Y")
                  if (q.ceroLargo === "mandril" || q.ceroLargo === "contrapunto") setOrigenPunto(q.ceroLargo)
                  const bloque = (q.tocho ?? "redondo") === "redondo" ? Number(q.diametro) : Math.max(Number(q.tochoLado) || 0, Number(q.tochoLado2) || 0)
                  if (bloque > 0) setStockWidthMm(bloque)
                  limpiarResultado()
                }}
                className="rounded-[10px] border border-[#C2560A] px-3 py-2 text-left text-[13px] font-semibold text-[#B34D07] hover:bg-[#FDEEE1]"
              >
                <T>Usar las medidas de Mi proyecto</T>
                <span className="block text-[11.5px] font-normal text-[#6B6A63]"><T>Toma el eje, el cero y el ancho del material que capturaste en «Configuración del material» (Giratorio).</T></span>
              </button>
            )}
            <label className={etiqueta}>
              <T>Origen del recorrido</T>
              <select
                className={campo}
                value={origenPunto}
                onChange={(e) => setOrigenPunto(e.target.value as "mandril" | "contrapunto")}
              >
                <option value="mandril">Desde el mandril</option>
                <option value="contrapunto">Desde el contrapunto</option>
              </select>
            </label>
            <label className={etiqueta}>
              <T>Eje a lo largo de la pieza</T>
              <select
                className={campo}
                value={ejeLargo}
                onChange={(e) => {
                  setEjeLargo(e.target.value as "X" | "Y")
                  limpiarResultado()
                }}
              >
                <option value="X">X: el eje A va paralelo a X (lo usual)</option>
                <option value="Y">Y: el eje A va paralelo a Y</option>
              </select>
            </label>
            <label className="flex items-start gap-2 text-[13px] text-[#1B1B18]">
              <input type="checkbox" data-testid="invertir-giro" className="mt-0.5 h-4 w-4 accent-[#C2560A]" checked={invertirGiro} onChange={(e) => { setInvertirGiro(e.target.checked); limpiarResultado() }} />
              <span>
                <b><T>Invertir el giro del eje A</T></b>
                <span className="block text-[12px] leading-snug text-[#6B6A63]"><T>Enciéndelo sólo si en tu máquina la espiral sale hacia el otro lado o el grabado sale en espejo. Compruébalo con una prueba corta en un retazo. No lo inviertas aquí y en Mach3 a la vez.</T></span>
              </span>
            </label>
            <label className={etiqueta}>
              <T>Control y avance</T>
              <select
                className={campo}
                data-testid="control-torno"
                value={control}
                onChange={(e) => {
                  setControl(e.target.value as ControlTorno)
                  limpiarResultado()
                }}
              >
                {CONTROLES_TORNO.map((c) => (
                  <option key={c.id} value={c.id}>{t(c.nombre)}</option>
                ))}
              </select>
              <span data-testid="nota-control" className="mt-1 block text-[12px] font-normal leading-snug text-[#6B6A63]"><T>{control === "mach3" && usarRadioMach3 ? "El avance se calcula para Mach3 con «Use Radius for Feedrate» encendido." : CONTROLES_TORNO.find((c) => c.id === control)!.nota}</T></span>
              {control === "mach3" && (
                <span data-testid="radio-mach3" className="mt-2 flex flex-col gap-1.5 rounded-[8px] bg-[#FBFAF7] p-2.5 font-normal">
                  <span className="flex items-center gap-2 text-[13px] text-[#1B1B18]">
                    <input type="checkbox" className="h-4 w-4 accent-[#C2560A]" checked={usarRadioMach3} onChange={(e) => { setUsarRadioMach3(e.target.checked); limpiarResultado() }} />
                    <T>Mi Mach3 tiene encendido «Use Radius for Feedrate»</T>
                  </span>
                  {usarRadioMach3 && (
                    <>
                      <span className="flex items-center gap-2 text-[13px]">
                        <T>Rotation Radius del eje A en Mach3</T>
                        <input inputMode="decimal" value={radioMach3Txt} placeholder={String(Math.round(radioMaxPieza * 100) / 100)} onChange={(e) => { setRadioMach3Txt(e.target.value.replace(/[^0-9.]/g, "").slice(0, 8)); limpiarResultado() }} className="h-[34px] w-[90px] rounded-[8px] border border-[#D9D5CB] bg-white px-2 text-[14px]" />
                        mm
                      </span>
                      <span className="text-[12px] leading-snug text-[#6B6A63]">
                        <T>Escribe aquí el mismo número que tienes en Mach3 (Config → Toolpath → Rotation Radius). Vacío = el radio máximo de esta pieza:</T> <b data-testid="radio-mach3-valor">{radioMach3} mm</b>. <T>El programa se calcula con ese radio; si en Mach3 hay otro, el avance sale distinto.</T>
                      </span>
                    </>
                  )}
                </span>
              )}
            </label>
            <DinamicaMaquina din={dinamica} onCambio={(d) => { const soloK = soloCambioAjuste(dinamica, d); setDinamica(d); if (soloK && resumen?.realSinAjuste) setResumen({ ...resumen, real: resumen.realSinAjuste * d.k }); else limpiarResultado() }} minutosSinAjuste={resumen?.realSinAjuste} />
          </div>
        </section>

        <section className={caja}>
          <h2 className="text-[17px] font-bold text-[#1B1B18]"><T>Fresa y RPM</T></h2>
          <div className="mt-3 flex flex-col gap-3">
            {fresasBase.length > 0 && (
              <label className={etiqueta}>
                <T>Tomar de mi base de herramientas</T>
                <select
                  className={campo}
                  value=""
                  onChange={(e) => {
                    const f = fresasBase.find((x) => x.id === e.target.value)
                    if (!f) return
                    setToolDiameterMm(f.diametro)
                    setTipoFresa(f.tipo === "bola" || f.tipo === "conica_bola" ? "bola" : "plana")
                    if (f.avance && f.avance > 0) setFeed(f.avance)
                    limpiarResultado()
                  }}
                >
                  <option value="">Elegir una fresa…</option>
                  {porGrupo(fresasBase).map(([g, lista]) => (
                    <optgroup key={g} label={g || "Sin grupo"}>
                      {lista.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.nombre} · Ø{x.diametro}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>
            )}
            <Numero texto="Diámetro de la fresa (mm)" valor={toolDiameterMm} min={1} onChange={setToolDiameterMm} />
            <label className={etiqueta}>
              <T>Punta de la fresa</T>
              <select className={campo} value={tipoFresa} onChange={(e) => setTipoFresa(e.target.value === "bola" ? "bola" : "plana")}>
                <option value="plana">Plana (recta)</option>
                <option value="bola">De bola (punta redonda)</option>
              </select>
            </label>
            <p className="text-[12px] leading-snug text-[#6B6A63]">
              <T>El programa separa la fresa de los escalones según su ancho y su punta, para no cortar de más.</T>
            </p>
            <Numero texto="Avance de referencia (mm/min)" valor={feed} min={0} onChange={setFeed} />
            <p className="text-[12px] leading-snug text-[#6B6A63]">
              <T>RPM de la</T> <strong><T>pieza</T></strong> <T>(el eje A), no de la fresa:</T>
            </p>
            <div className="grid grid-cols-3 gap-2">
              <Numero texto="Escuadrado" valor={rpmCilindrado} min={1} onChange={setRpmCilindrado} />
              <Numero texto="Desbaste" valor={rpmDesbaste} min={1} onChange={setRpmDesbaste} />
              <Numero texto="Acabado" valor={rpmAcabado} min={1} onChange={setRpmAcabado} />
            </div>
          </div>
        </section>

        <section className={caja} data-testid="velocidad-torno">
          <h2 className="text-[17px] font-bold text-[#1B1B18]"><T>Velocidad de trabajo</T></h2>
          <div className="mt-3 flex flex-col gap-3">
            <label className={etiqueta}>
              <T>Ritmo del escuadrado y del desbaste</T>
              <select data-testid="torno-ritmo" className={campo} value={ritmo} onChange={(e) => { setRitmo(e.target.value as RitmoTorno); limpiarResultado() }}>
                {(Object.keys(RITMOS) as RitmoTorno[]).map((k) => (
                  <option key={k} value={k}>
                    {`${t(RITMOS[k].nombre)} · ${t("capas de")} ${Math.max(0.5, toolDiameterMm * RITMOS[k].prof).toFixed(1)} mm, ${(toolDiameterMm * RITMOS[k].lead).toFixed(1)} ${t("mm por vuelta")}`}
                  </option>
                ))}
              </select>
            </label>
            <p className="text-[12px] leading-snug text-[#6B6A63]">
              <T>«Cuidadoso» es el de siempre. «Normal» quita el doble de material por vuelta y «Rápido» casi el cuádruple: úsalos en pino o MDF, con la pieza bien apretada entre el mandril y el contrapunto. El acabado y los tallados no cambian.</T>
            </p>
            <label className="flex items-start gap-2 text-[13px] text-[#1B1B18]">
              <input data-testid="torno-niveles" type="checkbox" className="mt-[3px]" checked={porNiveles} onChange={(e) => { setPorNiveles(e.target.checked); limpiarResultado() }} />
              <span><T>Desbastar sólo donde falta quitar material</T><span className="block text-[12px] text-[#6B6A63]"><T>Baja por capas y salta en rápido los tramos que ya están a su medida. También deja parejo el material junto a los escalones.</T></span></span>
            </label>
            <label className="flex items-start gap-2 text-[13px] text-[#1B1B18]">
              <input data-testid="torno-giro-auto" type="checkbox" className="mt-[3px]" checked={giroAuto} onChange={(e) => { setGiroAuto(e.target.checked); limpiarResultado() }} />
              <span><T>Giro automático: más vueltas donde la pieza es más delgada</T><span className="block text-[12px] text-[#6B6A63]"><T>Las RPM de arriba valen para lo más grueso; en lo delgado la pieza gira más rápido para que la fresa corte a la misma velocidad. Nunca gira más lento que antes.</T></span></span>
            </label>
            {giroAuto && (
              <>
                <Numero texto="Tope de giro de tu eje A (RPM)" valor={rpmTope} min={1} onChange={setRpmTope} />
                <p className="text-[12px] leading-snug text-[#6B6A63]">
                  <T>Es lo más que el programa le pide a la pieza. Si tu eje A no llega, tu control lo frena solo, sin dañar nada, y el trabajo tarda más: el «tiempo real» lo calcula con la velocidad del eje giratorio que tengas capturada en «Velocidad y aceleración de tu máquina».</T>
                  {dinamica ? <> <T>Hoy tienes capturado:</T> <strong>{(dinamica.va / 360).toFixed(1)} RPM</strong> ({Math.round(dinamica.va).toLocaleString("es-MX")} °/min).</> : null}
                </p>
              </>
            )}
          </div>
        </section>

        <button
          type="button"
          onClick={generar}
          disabled={generando}
          className="rounded-[10px] bg-[#C2560A] px-5 py-3 text-[15px] font-semibold text-white hover:bg-[#A84A08] disabled:opacity-60"
        >
          <Tr>{generando ? "Generando…" : "Generar G-code"}</Tr>
        </button>

        <p className="rounded-[10px] border border-[#F0D9B5] bg-[#FFF8EC] px-3 py-2.5 text-[12px] leading-relaxed text-[#7A4A06]">
          <T>{invertirGiro ? "Ejes: A gira la pieza (giro invertido)," : "Ejes: A gira la pieza,"}</T> <Tr>{ejeLargo}</Tr> <T>recorre el largo y Z es el radio de corte, con Z0 en el centro
          del eje rotativo. En Mach3 revisa que el eje A esté habilitado, sin límites de giro y con
          &quot;Rot 360 rollover&quot; apagado. Prueba el programa primero en aire o con material de descarte.</T>
        </p>
      </aside>
      </div>
      {/* barra de estado: los números de la pieza siempre a la vista, abajo, como en las demás herramientas */}
      <div className="sticky bottom-0 z-20 lg:col-span-2">
        <BarraEstadoCam
          testid="estado-torno"
          datos={[
            { rotulo: "Largo", valor: `${largoPieza.toFixed(0)} mm` },
            { rotulo: "Ø máximo", valor: `${(radioMaxPieza * 2).toFixed(1)} mm`, alerta: radioMaxPieza * 2 > stockWidthMm + 0.01 },
            { rotulo: "Bloque", valor: `${stockWidthMm} mm`, alerta: radioMaxPieza * 2 > stockWidthMm + 0.01 },
            { rotulo: "Eje del largo", valor: ejeLargo },
            { rotulo: "Control", valor: control === "mach3" ? "Mach3 · G94" : control === "linuxcnc" ? "LinuxCNC · G93" : control === "grblhal" ? "grblHAL · G93" : "Syntec · G93" },
            { rotulo: resumen?.real ? "Tiempo real" : "Tiempo", valor: resumen ? `${Math.max(1, Math.round(resumen.real ?? resumen.minutos))} min` : "" },
            { rotulo: "Líneas", valor: resumen ? resumen.lineas.toLocaleString("es-MX") : "" },
          ]}
          nota={generando ? "Generando…" : resumen ? "" : radioMaxPieza * 2 > stockWidthMm + 0.01 ? "La pieza no cabe en el bloque" : "Sin programa: toca «Generar G-code»"}
        />
      </div>
    </div>
  )
}
