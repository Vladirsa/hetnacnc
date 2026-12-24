"use client"

// CAM Studio · 2D (router y láser): de un DXF o SVG al G-code, a pantalla
// completa, con varias operaciones por pieza.
//
//   ┌ ajustes ──────┐┌ vista: pieza · trayectoria ────────────┐┌ resultado ┐
//   │ archivo       ││   el dibujo por capas y, ya calculado,   ││ tiempo    │
//   │ máquina       ││   el recorrido de la herramienta         ││ costo     │
//   │ material      ││ ▶ ─────────────●──────── 06:12 / 09:58   ││ por op.   │
//   │ operaciones   ││                                          ││ avisos    │
//   └───────────────┘└ barra: medidas · capas · unidades ───────┘└ G-code ───┘
//
// El cálculo vive en el servidor (POST /api/cam/gcode con "config" → motor
// infra/cam/bridges/cam2d.py). Las máquinas y fresas se guardan en la cuenta
// del cliente (lib/data/cam-maquinas) o, sin sesión, en este navegador.
import { AL_TERMINAR, alturaSeguridad, alturaTransicion, alturasYFinParaMotor } from "@/lib/cam/alturas-fin"
import { useParams } from "next/navigation"
import { useTipoCambio } from "@/lib/moneda/useTipoCambio"
import { soloUsd } from "@/lib/moneda/formato"
import { conPais, usePais } from "@/lib/hetna/con-pais"
import { T, useT } from "@/components/hetna/i18n/Idioma"
import { useEffect, useMemo, useRef, useState } from "react"

import { tomarPiezaParaCam2D } from "@/lib/generador/aLaboratorio"
import { Aviso, Boton, CampoNum, Datos, Interruptor, Opciones, Seccion, numero } from "@/components/hetna/estudio3d/Controles"
import type { DatosCam, FresaCam, MaquinaCam } from "@/lib/data/cam-maquinas"
import { CandadoCam, type NegadoCam, textoCupo, textoCupoPlasma, useCupoCam } from "@/components/hetna/cam/CandadoCam"
import { FichaFresa } from "@/components/hetna/cam/FichaFresa"
import DinamicaMaquina, { useDinamica } from "@/components/hetna/cam/DinamicaMaquina"
import { FichaMaquina } from "@/components/hetna/cam/FichaMaquina"
import { soloCambioAjuste } from "@/lib/cam/tiempo-real"
import { FichaMaterial } from "@/components/hetna/cam/FichaMaterial"
import { PREFIJO_PROPIO, esMaterialPropio, idPropio, paraElMotor, resumenMaterial } from "@/lib/cam/materiales-cam"
import { catalogoPorGrupo, yaEsta } from "@/lib/cam/catalogo-fresas"
import { resumenMaquina } from "@/lib/cam/maquinas-ejes"
import { nombreDelPrograma, revisarContraMaquina } from "@/lib/cam/hoja-preparacion"
import { ProbadoCam } from "@/components/hetna/cam/ProbadoCam"
import { ProyectosCam } from "@/components/hetna/cam/ProyectosCam"
import { acomodarPiezas } from "@/lib/cam/acomodar"
import { guardarEnvioAlSimulador, programaParaSimulador } from "@/lib/cam/a-simulador"
import { irAHerramientaCam } from "@/components/hetna/cam/activa-cam"
import { anidar, separarPiezas, verificarAnidado } from "@/lib/generador/anidado"
import type { Movimiento } from "@/lib/cam/leer-gcode"
import { FRESAS_BASE, guardarBase, leerBase, porGrupo } from "@/lib/hetna/base-herramientas"
import { type Dibujo, dibujoDXF, dibujoSVG, leerDXF, leerSVG } from "@/lib/generador/vectores"
import { esAnotacion } from "@/lib/generador/rotulo"
import { abrirDocumento } from "@/lib/generador/planosTaller"
import { mandarPaqueteACotizador, materialRouterMDF } from "@/lib/generador/aCotizador"
import { useTinta } from "@/lib/hetna/tema-estudio"
import { type HojaLote, limpiarHojas, nombrePrograma, opsDeHoja } from "@/lib/cam/lote-hojas"
import { guardarInicio, leerInicio, maquinaDeInicio } from "@/lib/cam/inicio-cam2d"
import { leerProyecto, useCampoProyecto, useProyectoCam } from "@/components/hetna/cam/proyecto-cam"
import { ResumenProyecto } from "@/components/hetna/cam/BarraProyecto"
import { usePantallaCompleta } from "@/components/hetna/cam/PantallaCompletaCam"
import { useHerramientaActiva } from "@/components/hetna/cam/activa-cam"
import { avisosDobleCara, cajaDe, ceroZDeCara, opsDeCara, proyectoDeCaraB, reflejarDibujo, NOMBRE_VOLTEO, avisosRegistro, barrenosDeRegistro, conRegistro, CAPA_REGISTRO, type Cara } from "@/lib/cam/doble-cara"
import { avisosTablero, mideSobreTablero, referenciaAbsoluta } from "@/lib/cam/origen-tablero"
import { NOMBRE_ORIGEN_XY, NOMBRE_TIPO_TRABAJO, fraccionOrigen, resumenMedidas } from "@/lib/cam/proyecto-campos"

const MATERIALES = [
  { id: "mdf", nombre: "MDF" },
  { id: "pino", nombre: "Pino" },
  { id: "encino", nombre: "Encino" },
  { id: "acrilico", nombre: "Acrílico" },
  { id: "aluminio", nombre: "Aluminio" },
] as const
const MATERIALES_PLASMA = [
  { id: "acero", nombre: "Acero al carbón" },
  { id: "inoxidable", nombre: "Acero inoxidable" },
  { id: "aluminio_placa", nombre: "Aluminio" },
] as const
type Material = (typeof MATERIALES)[number]["id"] | (typeof MATERIALES_PLASMA)[number]["id"] | `propio:${string}`
const ES_MATERIAL = (v: string) => MATERIALES.some((m) => m.id === v) || MATERIALES_PLASMA.some((m) => m.id === v) || esMaterialPropio(v)

const MAQUINAS_BASE: MaquinaCam[] = [
  { id: "base-mach3", nombre: "Router · Mach3", tipo: "router", post: "mach3", tarifa: 300, smax: 1000 },
  { id: "base-grbl", nombre: "Router · GRBL", tipo: "router", post: "grbl", tarifa: 250, smax: 1000 },
  { id: "base-linuxcnc", nombre: "Router · LinuxCNC", tipo: "router", post: "linuxcnc", tarifa: 300, smax: 1000 },
  { id: "base-ncstudio", nombre: "Router · NcStudio (Weihong)", tipo: "router", post: "ncstudio", tarifa: 300, smax: 1000 },
  { id: "base-richauto", nombre: "Router · Richauto DSP", tipo: "router", post: "richauto", tarifa: 300, smax: 1000 },
  { id: "base-syntec", nombre: "Router · Syntec", tipo: "router", post: "syntec", tarifa: 300, smax: 1000 },
  { id: "base-fanuc", nombre: "Router · Fanuc", tipo: "router", post: "fanuc", tarifa: 300, smax: 1000 },
  { id: "base-haas", nombre: "Router · Haas", tipo: "router", post: "haas", tarifa: 300, smax: 1000 },
  { id: "base-centroid", nombre: "Router · Centroid", tipo: "router", post: "centroid", tarifa: 300, smax: 1000 },
  { id: "base-siemens", nombre: "Router · Siemens Sinumerik", tipo: "router", post: "siemens", tarifa: 300, smax: 1000 },
  { id: "base-laser", nombre: "Láser · GRBL", tipo: "laser", post: "laser_grbl", tarifa: 200, smax: 1000 },
  { id: "base-plasma-mach3", nombre: "Plasma · Mach3", tipo: "plasma", post: "mach3", tarifa: 350, smax: 1000 },
  { id: "base-plasma-linuxcnc", nombre: "Plasma · LinuxCNC", tipo: "plasma", post: "linuxcnc", tarifa: 350, smax: 1000 },
  { id: "base-plasma-grbl", nombre: "Plasma · GRBL", tipo: "plasma", post: "grbl", tarifa: 350, smax: 1000 },
  { id: "base-plasma-m", nombre: "Plasma · StarCAM / Starfire (M07 · M08)", tipo: "plasma", post: "plasma_codigos_m", tarifa: 350, smax: 1000 },
]
const EXTENSION: Record<MaquinaCam["post"], string> = { mach3: "tap", grbl: "nc", linuxcnc: "ngc", laser_grbl: "nc", ncstudio: "nc", richauto: "nc", syntec: "nc", fanuc: "nc", haas: "nc", centroid: "nc", siemens: "mpf", mach3_pulg: "tap", fanuc_pulg: "nc", haas_pulg: "nc", centroid_pulg: "nc", plasma_codigos_m: "nc", shopbot: "sbp", shopbot_pulg: "sbp", hpgl: "plt" }
const POSTS: { id: MaquinaCam["post"]; nombre: string }[] = [
  { id: "mach3", nombre: "Mach3" },
  { id: "grbl", nombre: "GRBL" },
  { id: "linuxcnc", nombre: "LinuxCNC" },
  { id: "ncstudio", nombre: "NcStudio (Weihong)" },
  { id: "richauto", nombre: "Richauto DSP (A11/A18)" },
  { id: "syntec", nombre: "Syntec" },
  { id: "fanuc", nombre: "Fanuc" },
  { id: "haas", nombre: "Haas" },
  { id: "centroid", nombre: "Centroid" },
  { id: "siemens", nombre: "Siemens Sinumerik" },
  { id: "mach3_pulg", nombre: "Mach3 (pulgadas)" },
  { id: "fanuc_pulg", nombre: "Fanuc (pulgadas)" },
  { id: "haas_pulg", nombre: "Haas (pulgadas)" },
  { id: "centroid_pulg", nombre: "Centroid (pulgadas)" },
  { id: "shopbot", nombre: "ShopBot (.sbp, mm)" },
  { id: "shopbot_pulg", nombre: "ShopBot (.sbp, pulgadas)" },
  { id: "hpgl", nombre: "HPGL (plotter / cortador de vinil, .plt)" },
  { id: "plasma_codigos_m", nombre: "Plasma StarCAM / Starfire (M07 · M08)" },
  { id: "laser_grbl", nombre: "Láser GRBL" },
]
/** Qué controladores sirven para cada tipo de máquina (el motor aplica la misma regla). */
const POSTS_PLASMA: MaquinaCam["post"][] = ["mach3", "linuxcnc", "grbl", "mach3_pulg", "plasma_codigos_m"]
const postValido = (tipo: MaquinaCam["tipo"], post: MaquinaCam["post"]) =>
  tipo === "laser" ? post === "laser_grbl" || post === "grbl" || post === "hpgl" : tipo === "plasma" ? POSTS_PLASMA.includes(post) : post !== "laser_grbl" && post !== "plasma_codigos_m"

type TipoOp = "corte" | "fuera" | "dentro" | "linea" | "cajeado" | "grabado_v" | "barrenado" | "roscado" | "acanalado" | "textura" | "incrustacion_hembra" | "incrustacion_macho" | "planeado" | "chaflan" | "v_fondo" | "prisma" | "puntos_v" | "foto_v" | "laser_corte" | "laser_linea" | "laser_relleno" | "plasma_corte"
const OPS_ROUTER: { id: TipoOp; nombre: string; nota: string }[] = [
  { id: "corte", nombre: "Corte de pieza", nota: "Barrenos por dentro y borde por fuera, con pestañas" },
  { id: "fuera", nombre: "Perfilado por fuera", nota: "La fresa va por fuera de la línea" },
  { id: "dentro", nombre: "Perfilado por dentro", nota: "La fresa va por dentro de la línea" },
  { id: "linea", nombre: "Perfilado sobre la línea", nota: "Sigue la línea; sirve con trazos abiertos" },
  { id: "cajeado", nombre: "Cajeado (desbaste de área)", nota: "Vacía el área a una profundidad" },
  { id: "grabado_v", nombre: "Grabado en V", nota: "Letras y figuras con fresa en V" },
  { id: "barrenado", nombre: "Barrenado", nota: "Barrenos en el centro de cada círculo" },
  { id: "roscado", nombre: "Roscado (fresado de rosca)", nota: "Rosca interior en cada círculo, con fresa de roscar" },
  { id: "acanalado", nombre: "Acanalado", nota: "Canal sobre la línea que entra y sale en rampa" },
  { id: "textura", nombre: "Textura", nota: "Surcos en ondas, como tallado a mano; mejor con fresa de bola" },
  { id: "incrustacion_hembra", nombre: "Incrustación: caja", nota: "Vacía la figura donde va a embonar la pieza" },
  { id: "incrustacion_macho", nombre: "Incrustación: pieza", nota: "Corta la pieza que embona en la caja, con holgura" },
  { id: "planeado", nombre: "Planeado (rectificar la cara)", nota: "Pasadas paralelas sobre toda el área: cama de sacrificio o tablón" },
  { id: "chaflan", nombre: "Chaflán", nota: "Bisel en la orilla con fresa en V, del ancho que pidas" },
  { id: "prisma", nombre: "Prisma (letras con lomo)", nota: "Letras y figuras en relieve con lomo afilado, talladas con fresa en V" },
  { id: "puntos_v", nombre: "Semitono: puntos con V", nota: "Un piquete de fresa en V por cada círculo; baja lo que pide su diámetro" },
  { id: "foto_v", nombre: "Foto en V: líneas de ancho variable", nota: "La V sigue el centro de cada línea y baja más donde es ancha" },
]
const OPS_LASER: { id: TipoOp; nombre: string; nota: string }[] = [
  { id: "laser_corte", nombre: "Corte", nota: "Corta los contornos cerrados" },
  { id: "laser_linea", nombre: "Línea", nota: "Marca las líneas con poca potencia" },
  { id: "laser_relleno", nombre: "Relleno", nota: "Graba el área con líneas" },
]
const OPS_PLASMA: { id: TipoOp; nombre: string; nota: string }[] = [
  { id: "plasma_corte", nombre: "Plasma: corte", nota: "Agujeros primero y contorno al final, con entrada en arco y ancho de corte compensado" },
]
const NOMBRE_OP = Object.fromEntries([...OPS_ROUTER, ...OPS_LASER, ...OPS_PLASMA].map((o) => [o.id, o.nombre])) as Record<TipoOp, string>

type Op = {
  id: string
  tipo: TipoOp
  capa: string // "" = todas
  diametro: string
  angulo: string
  profundidad: string
  pestanas: boolean
  // pestañas (puentes): cuántas, cuánto material queda en cada una (mm) y qué alto (mm)
  numPestanas: string
  /** piel de cebolla en piezas chicas (mm; vacío o 0 = apagada) */
  piel?: string
  largoPestana: string
  altoPestana: string
  potencia: string
  velocidad: string
  pasadas: string
  separacion: string
  // desbaste separado de la línea + una pasada de acabado sobre ella
  acabado: boolean
  sobre: string
  // parámetros de corte de la herramienta; vacío = los del material
  pasada: string
  traslape: string
  rpm: string
  avance: string
  penetracion: string
  // de la ficha de la fresa elegida
  fresa: string
  largoCorte: number
  // acanalado, textura e incrustación
  rampa: string
  sepTextura: string
  onda: string
  anguloTextura: string
  holgura: string
  // planeado: ángulo de las pasadas y si el centro de la fresa llega hasta la orilla
  anguloPasadas?: string
  pasarBorde?: boolean
  // chaflán: ancho del bisel y cuánto va la punta de la V fuera de la línea
  anchoChaflan?: string
  puntaAfuera?: string
  // doble cara: en cuál se hace (sin dato = cara A)
  cara?: "A" | "B"
  // barrenos de registro de la doble cara: los pone el programa y pueden entrar en la cama
  registro?: boolean
  // grabado en V: vaciar antes el fondo plano con una fresa recta de este diámetro
  vFondo?: boolean
  diamFondo?: string
  // prisma: bajar lo justo para que el lomo cierre afilado (apagado = la profundidad capturada)
  prismaCompleto?: boolean
  // roscado
  paso: string
  roscaIzq: boolean
  roscaExt: boolean
  // esquinas interiores que la fresa no alcanza: sin alivio, cabeza de fémur o en T
  alivio?: "ninguno" | "hueso" | "t"
  // posición T de la fresa en el cambiador (de la ficha de la fresa)
  numero?: number
  refrigerante?: string
  ajuste?: number
  // plasma (vacío = automático según el espesor)
  kerf?: string
  alturaPerf?: string
  alturaCorte?: string
  retardo?: string
  largoEntrada?: string
  entrada?: "arco" | "recta" | "ninguna"
  salida?: "arco" | "sobrecorte" | "ninguna"
  ladoBueno?: "derecha" | "izquierda"
}
// Capas del diseñador de vectores → operación (en este orden: el corte al final)
const OPS_POR_CAPA: [string, TipoOp][] = [
  ["barrenos", "barrenado"],
  ["semitono", "puntos_v"],
  ["foto", "foto_v"],
  ["grabado", "grabado_v"],
  ["cajeado", "cajeado"],
  ["corte", "corte"],
]
const CON_ACABADO: TipoOp[] = ["corte", "fuera", "dentro", "cajeado", "incrustacion_hembra", "incrustacion_macho"]
const CON_PESTANAS: TipoOp[] = ["corte", "fuera", "incrustacion_macho"]
const CON_ALIVIO: TipoOp[] = ["corte", "fuera", "dentro", "cajeado", "incrustacion_hembra"]
/** Operaciones que trabajan con fresa en V */
const esV = (t: TipoOp) => t === "grabado_v" || t === "chaflan" || t === "prisma" || t === "puntos_v" || t === "foto_v"
const sinCero = (v?: number) => (v && v > 0 ? String(v) : "")

/** Quita el rótulo de material (se lee, no se maquina). Devuelve el mismo dibujo si no lo trae. */
const sinRotulo = (d: Dibujo): Dibujo => (d.trazos.some((t) => esAnotacion(t.capa)) ? { ...d, trazos: d.trazos.filter((t) => !esAnotacion(t.capa)) } : d)

let contador = 0
const nuevaOp = (tipo: TipoOp, espesor: string): Op => ({
  id: `op${++contador}`,
  tipo,
  capa: "",
  diametro: tipo === "prisma" ? "20" : esV(tipo) ? "12" : tipo === "planeado" ? "25" : "6",
  angulo: "90",
  profundidad: tipo === "cajeado" || tipo === "acanalado" || tipo === "incrustacion_hembra" ? "3" : tipo === "grabado_v" || tipo === "prisma" || tipo === "puntos_v" || tipo === "foto_v" ? "4" : tipo === "linea" || tipo === "planeado" ? "1" : tipo === "textura" ? "2" : espesor,
  pestanas: CON_PESTANAS.includes(tipo),
  numPestanas: "4",
  piel: "",
  largoPestana: "6",
  altoPestana: "1.5",
  potencia: tipo === "laser_corte" ? "90" : tipo === "laser_linea" ? "25" : "40",
  velocidad: tipo === "laser_corte" ? "600" : tipo === "plasma_corte" ? "2000" : "2500",
  pasadas: "1",
  separacion: "0.15",
  acabado: false,
  sobre: "0.3",
  pasada: "",
  traslape: "",
  rpm: "",
  avance: "",
  penetracion: "",
  fresa: "",
  largoCorte: 0,
  rampa: "10",
  kerf: "1.5",
  alturaPerf: "3.5",
  alturaCorte: "1.5",
  retardo: "",
  largoEntrada: "",
  entrada: "arco",
  salida: "arco",
  ladoBueno: "derecha",
  sepTextura: "5",
  onda: "30",
  anguloTextura: "0",
  holgura: "0.1",
  paso: "1.5",
  roscaIzq: false,
  roscaExt: false,
  anguloPasadas: "0",
  pasarBorde: true,
  anchoChaflan: "2",
  puntaAfuera: "0",
  cara: "A",
  vFondo: false,
  diamFondo: "6",
  prismaCompleto: true,
})

type OpPlan = { tipo: TipoOp; nombre: string; capa: string | null; figuras: number; largo_mm: number; minutos: number; prisma?: { profundidad: number; trazo_mm: number } }
type Plan = {
  operaciones: OpPlan[]
  largo_corte_mm: number
  recorrido_rapido_mm: number
  tiempo_estimado_min: number
  lineas: number
  capas: string[]
  medidas: [number, number]
  post: string
  advertencias: string[]
}


const f2 = (x: number) => String(Math.round(x * 100) / 100)
const COLORES_CAPA = ["#5FA8F5", "#9BE3B8", "#F2D29B", "#C79BF2", "#F6B8AE", "#7FD6E0", "#E6EBF2"]
const nuevoId = () => Math.random().toString(36).slice(2, 9)

function Select({ valor, cambiar, children, etiqueta }: { valor: string; cambiar: (v: string) => void; children: React.ReactNode; etiqueta?: string }) {
  return (
    <label className="flex min-w-0 flex-col gap-1">
      {etiqueta && <span className="text-[12px] text-[#C9D2E0]"><T>{etiqueta}</T></span>}
      <select value={valor} onChange={(e) => cambiar(e.target.value)} className="w-full rounded-[8px] bg-[#1C2431] px-2 py-2 text-[13px] text-white outline-none focus:ring-1 focus:ring-[#C2560A]">
        {children}
      </select>
    </label>
  )
}

// Placa de 200 × 120 mm con esquinas redondas, 4 barrenos y una ranura: para
// probar el CAM sin archivo propio.
const PIEZA_EJEMPLO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="200mm" height="120mm" viewBox="0 0 200 120">
<rect x="0" y="0" width="200" height="120" rx="10" ry="10" fill="none" stroke="#000"/>
<circle cx="15" cy="15" r="4" fill="none" stroke="#000"/>
<circle cx="185" cy="15" r="4" fill="none" stroke="#000"/>
<circle cx="15" cy="105" r="4" fill="none" stroke="#000"/>
<circle cx="185" cy="105" r="4" fill="none" stroke="#000"/>
<rect x="60" y="50" width="80" height="20" rx="10" ry="10" fill="none" stroke="#000"/>
</svg>`

export function EstudioCam2D() {
  // Ronda 5 (Sam, /us): las opciones de los menús y los aria-label no pasaban por <T>.
  const tr = useT()
  const enIngles = tr("Hoja de trabajo") !== "Hoja de trabajo"
  const pais = usePais()
  const [archivo, setArchivo] = useState<File | null>(null)
  // La pieza tal como viene en el archivo, y lo que se corta: sus copias acomodadas en la hoja
  const [pieza, setDibujo] = useState<Dibujo | null>(null)
  // Las demás hojas del diseño (llegan de Diseñar): se baja un programa por hoja con esta misma configuración
  const [lote, setLote] = useState<HojaLote[]>([])
  const [filasLote, setFilasLote] = useState<{ archivo: string; nota: string; minutos?: number; avisos: string[] }[]>([])
  const [avisoLote, setAvisoLote] = useState("")
  // Otras piezas distintas que se cortan en la misma hoja
  const [extras, setExtras] = useState<{ id: string; nombre: string; dibujo: Dibujo; copias: string }[]>([])
  const [hoja, setHoja] = useState({ copias: "1", ancho: "1220", largo: "2440", separacion: "8" })
  const acomodo = useMemo(
    () =>
      pieza
        ? acomodarPiezas(
            [{ dibujo: pieza, copias: numero(hoja.copias) || 1 }, ...extras.map((x) => ({ dibujo: x.dibujo, copias: numero(x.copias) || 1 }))],
            { copias: 1, ancho: numero(hoja.ancho) || 1220, largo: numero(hoja.largo) || 2440, separacion: numero(hoja.separacion) || 0 }
          )
        : null,
    [pieza, hoja, extras]
  )
  // Anidar: separa las piezas del archivo, junta las demás piezas y las
  // copias, y las reparte en todas las hojas que hagan falta (motor de la
  // herramienta Anidado). El G-code se calcula para la hoja que se elija.
  const [anidarHojas, setAnidarHojas] = useState(false)
  const [hojaVer, setHojaVer] = useState(0)
  const anidado = useMemo(() => {
    if (!anidarHojas || !pieza) return null
    const partes = separarPiezas(pieza)
    const copias = numero(hoja.copias) || 1
    return anidar(
      [
        ...partes.map((d, i) => ({ id: `a${i}`, nombre: partes.length > 1 ? `Pieza ${i + 1} del archivo` : "Pieza del archivo", dibujo: d, cantidad: copias })),
        ...extras.map((x, i) => ({ id: `e${i}`, nombre: x.nombre, dibujo: x.dibujo, cantidad: numero(x.copias) || 1 })),
      ],
      { hoja: { ancho: numero(hoja.ancho) || 1220, alto: numero(hoja.largo) || 2440 }, separacion: numero(hoja.separacion) || 0, margen: 0, girar: true, conservarCapas: true }
    )
  }, [anidarHojas, pieza, hoja, extras])
  const hojaActual = anidado && anidado.hojas.length ? Math.min(hojaVer, anidado.hojas.length - 1) : 0
  const dibujoAnidado = useMemo<Dibujo | null>(() => {
    if (!anidado || !anidado.hojas.length || !pieza) return null
    return { ...pieza, trazos: anidado.hojas[hojaActual].trazos.filter((t) => t.capa !== "HOJA") }
  }, [anidado, hojaActual, pieza])
  const dibujoCaraA = dibujoAnidado ?? acomodo?.dibujo ?? null // tal como se dibujó: visto desde la cara A
  const variasCopias = Boolean(dibujoAnidado) || (acomodo?.puestas ?? 1) > 1
  const [origen, setOrigen] = useState(true)
  const [material, setMaterial] = useState<Material>("mdf")
  const [espesor, setEspesor] = useState("18")
  const [grosorPorConfirmar, setGrosorPorConfirmar] = useState(false)
  // Material y espesor del proyecto compartido del CAM (los mismos en Diseñar y Relieve)
  useCampoProyecto("espesor", numero(espesor) > 0 ? numero(espesor) : undefined, (v) => setEspesor(String(v)))
  useCampoProyecto("material", material, (v) => ES_MATERIAL(v) && setMaterial(v as Material))
  // Origen X/Y (9 puntos) y cero Z del proyecto («Configuración del material»)
  // Pantalla completa del CAM: sin barra arriba; «Sólo la vista» (F9) esconde además los dos paneles
  const completa = usePantallaCompleta()
  const activaCam = useHerramientaActiva()
  const [soloVista, setSoloVista] = useState(false)
  useEffect(() => {
    if (!completa) setSoloVista(false)
  }, [completa])
  useEffect(() => {
    if (!completa || !activaCam) return
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key !== "F9" || e.ctrlKey || e.metaKey || e.altKey) return
      e.preventDefault()
      setSoloVista((v) => !v)
    }
    window.addEventListener("keydown", alTeclear)
    return () => window.removeEventListener("keydown", alTeclear)
  }, [completa, activaCam])
  const sinPaneles = completa && soloVista
  const proyectoBase = useProyectoCam()
  // Doble cara: se elige qué cara se va a maquinar. En la B el dibujo sale reflejado según el volteo, la
  // pieza cambia de orilla sobre el tablero y sólo entran las operaciones anotadas para esa cara.
  const dobleCara = proyectoBase.tipoTrabajo === "doble_cara"
  const [caraElegida, setCara] = useState<Cara>("A")
  const cara: Cara = dobleCara ? caraElegida : "A"
  const volteo = proyectoBase.volteo ?? "horizontal"
  // Barrenos de registro: dos agujeros sobre el eje de volteo que entran en la cama; con pernos ahí el
  // tablero volteado queda en su lugar y NO se vuelve a poner el cero X/Y (la pieza no cambia de orilla).
  const [registro, setRegistro] = useState({ on: false, diametro: "6", margen: "15", cama: "10" })
  const registroOn = dobleCara && registro.on
  const cajaPieza = useMemo(() => (dibujoCaraA ? cajaDe(dibujoCaraA) : null), [dibujoCaraA])
  const diamRegistro = Math.min(20, Math.max(2, numero(registro.diametro) || 6))
  const centrosRegistro = useMemo(
    () => (registroOn && cajaPieza ? barrenosDeRegistro(cajaPieza, volteo, { margen: Math.min(300, Math.max(diamRegistro, numero(registro.margen) || 15)), asimetria: 10 }) : []),
    [registroOn, cajaPieza, volteo, registro.margen, diamRegistro]
  )
  const dibujo = useMemo(() => {
    const d = cara === "B" && dibujoCaraA ? reflejarDibujo(dibujoCaraA, volteo) : dibujoCaraA
    return d && centrosRegistro.length ? conRegistro(d, centrosRegistro, diamRegistro) : d
  }, [cara, dibujoCaraA, volteo, centrosRegistro, diamRegistro])
  const proyecto = useMemo(() => {
    const c = cara === "B" && !registroOn && dibujoCaraA ? cajaDe(dibujoCaraA) : null
    return c ? proyectoDeCaraB(proyectoBase, c, volteo) : proyectoBase
  }, [cara, dibujoCaraA, proyectoBase, volteo, registroOn])
  const origenXY = proyecto.origenXY ?? "ai"
  const ceroZ = ceroZDeCara(proyecto, cara)
  const [mias, setMias] = useState<DatosCam>({ maquinas: [], fresas: [], materiales: [] })
  const [sesion, setSesion] = useState(false)
  const [sesionLista, setSesionLista] = useState(false)
  const [maquinaId, setMaquinaId] = useState("base-mach3")
  const [ops, setOps] = useState<Op[]>(() => [nuevaOp("corte", "18")])
  const [trabajando, setTrabajando] = useState(false)
  // Al volver de entrar, se recalcula solo la trayectoria (ronda 7: se perdía)
  const [recalcular, setRecalcular] = useState(false)
  const [ejemploListo, setEjemploListo] = useState(false)
  const [plan, setPlan] = useState<Plan | null>(null)
  const [tiempoReal, setTiempoReal] = useState<{ minutos: number; minutosSinAjuste: number; minutosPapel: number } | null>(null)
  const [dinamica, setDinamica] = useDinamica()
  // Al calcular llega el dibujo de la trayectoria; el programa se pide al descargar
  const [movimientos, setMovimientos] = useState<Movimiento[]>([])
  const gcode = movimientos.length > 0 // "ya hay un programa calculado"
  const setGcode = (_: null) => setMovimientos([])
  const pedido = useRef<FormData | null>(null)
  const [negado, setNegado] = useState<NegadoCam | null>(null)
  const [bajando, setBajando] = useState(false)
  const [bajado, setBajado] = useState(false)
  // Último programa descargado (para "Guardar en HetNa Cloud" sin volver a gastar cupo)
  const ultimoGcode = useRef<{ texto: string; nombre: string } | null>(null)
  const [nube, setNube] = useState<{ estado: "" | "guardando" | "ok" | "error"; texto: string; sinTaller?: boolean }>({ estado: "", texto: "" })
  const [versionCupo, setVersionCupo] = useState(0)
  const cupo = useCupoCam(versionCupo)
  const [error, setError] = useState<{ mensaje: string; remedio: string } | null>(null)
  const [vista, setVista] = useState<"pieza" | "trayectoria" | "material">("pieza")
  // Entrada en rampa: la fresa baja avanzando por el contorno (o en hélice) en
  // vez de entrar de punta. El motor usa 3 × el diámetro (rampa_entrada: -1).
  const [rampa, setRampa] = useState(true)
  // Curvas con arcos G2/G3 en vez de tramos rectos cortos. Apagado de fábrica: cada control lee los arcos a su
  // manera (en Mach3 depende de «IJ Mode»), así que el dueño lo enciende cuando ya lo probó en el aire.
  const [arcos, setArcos] = useState(false)
  // Orden de corte: por defecto el más corto (menos recorrido en vacío); en láser, lo de adentro primero
  const [ordenOptimo, setOrdenOptimo] = useState(true)
  // cambiador automático de herramientas (M6 con el número T de cada fresa)
  const [atc, setAtc] = useState(false)
  // plantillas de operaciones por material, guardadas en este navegador
  type Plantilla = { nombre: string; material: Material; espesor: string; ops: Omit<Op, "id">[] }
  const [plantillas, setPlantillas] = useState<Plantilla[]>([])
  const [nombrePlantilla, setNombrePlantilla] = useState("")
  useEffect(() => {
    try {
      const x = JSON.parse(localStorage.getItem("hetna-cam-plantillas") || "[]")
      if (Array.isArray(x)) setPlantillas(x.filter((t) => t && typeof t.nombre === "string" && Array.isArray(t.ops)).slice(0, 30))
    } catch {
      // sin plantillas guardadas
    }
  }, [])
  const guardarPlantillas = (lista: Plantilla[]) => {
    setPlantillas(lista)
    try {
      localStorage.setItem("hetna-cam-plantillas", JSON.stringify(lista.slice(0, 30)))
    } catch {
      // sin espacio
    }
  }
  const [avance, setAvance] = useState(1)
  const [corriendo, setCorriendo] = useState(false)
  const [editar, setEditar] = useState(false)
  const [guardado, setGuardado] = useState("")
  const anim = useRef<number | null>(null)

  const maquinas = useMemo(() => [...mias.maquinas, ...MAQUINAS_BASE], [mias])
  const fresas = useMemo(() => [...mias.fresas, ...FRESAS_BASE], [mias])
  const maquina = maquinas.find((m) => m.id === maquinaId) || MAQUINAS_BASE[0]
  // una máquina con cambiador automático en su ficha lo trae prendido
  useEffect(() => {
    if (maquina.tipo === "router") setAtc(!!maquina.atc)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maquina.id])
  const laser = maquina.tipo === "laser"
  const plasma = maquina.tipo === "plasma"
  // materiales de fábrica (o de lámina, con plasma) y, en router, los de tu biblioteca
  const materiales: { id: Material; nombre: string }[] = plasma
    ? [...MATERIALES_PLASMA]
    : [...MATERIALES, ...(maquina.tipo === "router" ? mias.materiales.map((m) => ({ id: `${PREFIJO_PROPIO}${m.id}` as Material, nombre: m.nombre })) : [])]
  const nombreDeMaterial = (id: string) => [...materiales, ...MATERIALES, ...MATERIALES_PLASMA].find((m) => m.id === id)?.nombre || mias.materiales.find((m) => `${PREFIJO_PROPIO}${m.id}` === id)?.nombre || id
  // si se borró de la biblioteca el material elegido, se vuelve a MDF
  useEffect(() => {
    if (sesionLista && esMaterialPropio(material) && !mias.materiales.some((m) => m.id === idPropio(material))) setMaterial("mdf")
  }, [sesionLista, mias.materiales, material])
  const esSVG = !!archivo?.name.toLowerCase().endsWith(".svg")
  // el origen de 9 puntos sólo se aplica cuando el dibujo se mueve al origen (o es SVG, que siempre se mueve)
  const referencia: [number, number] = origen || esSVG ? fraccionOrigen(origenXY) : [0, 0]
  // Origen medido sobre el tablero completo (en vez de sobre la pieza): punto del dibujo que queda en (0,0)
  const sobreTablero = (origen || esSVG) && mideSobreTablero(proyecto)
  const cajaDibujo = useMemo(() => {
    if (!dibujo) return null
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    // la caja es la de la pieza: los barrenos de registro no cuentan para el origen
    for (const t of dibujo.trazos) if (t.capa !== CAPA_REGISTRO) for (const [x, y] of t.pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
    return Number.isFinite(x0) ? { x0, y0, ancho: x1 - x0, alto: y1 - y0 } : null
  }, [dibujo])
  // Punto del dibujo que queda en (0,0). Sin «mover al origen», una cara B o un dibujo con registro se
  // mandan ya armados y conservan sus coordenadas ([0,0] = no mover nada).
  const absoluta: [number, number] | undefined = !cajaDibujo
    ? undefined
    : !(origen || esSVG)
      ? (cara === "B" || registroOn ? [0, 0] : undefined)
      : sobreTablero || registroOn
        ? referenciaAbsoluta(cajaDibujo, proyecto)
        : undefined
  const avisosDelTablero = sobreTablero && cajaDibujo ? avisosTablero(cajaDibujo, proyecto) : []

  // Máquinas y fresas guardadas: de la cuenta o, sin sesión, del navegador
  useEffect(() => {
    leerBase().then((r) => {
      setSesion(r.sesion)
      setSesionLista(true)
      setMias(r.datos)
      // abre con la máquina que usó la última vez (si aún existe); si no, con la primera de su cuenta
      const recordado = leerInicio(typeof localStorage === "undefined" ? null : localStorage)
      if (recordado) {
        setRampa(recordado.rampa)
        setArcos(recordado.arcos)
        setOrdenOptimo(recordado.ordenOptimo)
      }
      // (si un trabajo a medias ya trajo su máquina, por ejemplo al volver de iniciar sesión, esa se respeta)
      setMaquinaId((actual) => (actual !== "base-mach3" && [...r.datos.maquinas, ...MAQUINAS_BASE].some((m) => m.id === actual) ? actual : maquinaDeInicio(recordado?.maquinaId, r.datos.maquinas, MAQUINAS_BASE)))
      inicioListo.current = true
    })
  }, [])
  // …y recuerda en este navegador la máquina y los interruptores con los que trabaja
  const inicioListo = useRef(false)
  useEffect(() => {
    if (!inicioListo.current) return
    guardarInicio(localStorage, { maquinaId, rampa, arcos, ordenOptimo })
  }, [maquinaId, rampa, arcos, ordenOptimo])

  const guardarMias = async (d: DatosCam) => {
    setMias(d)
    setGuardado("")
    setGuardado(await guardarBase(d, sesion))
  }

  // Al cambiar entre router y láser, las operaciones cambian de tipo
  const tipoAnterior = useRef(maquina.tipo)
  useEffect(() => {
    if (tipoAnterior.current === maquina.tipo) return
    const veniaDePlasma = tipoAnterior.current === "plasma"
    tipoAnterior.current = maquina.tipo
    // el plasma corta lámina de metal: material y espesor de partida propios
    if (maquina.tipo === "plasma") {
      setMaterial("acero")
      setEspesor("3")
      setOps([nuevaOp("plasma_corte", "3")])
    } else {
      if (veniaDePlasma) {
        setMaterial("mdf")
        setEspesor("18")
      }
      setOps([nuevaOp(maquina.tipo === "laser" ? "laser_corte" : "corte", veniaDePlasma ? "18" : espesor)])
    }
    setPlan(null)
    setGcode(null)
  }, [maquina.tipo, espesor])

  const capas = useMemo(() => {
    if (!dibujo) return []
    // con varias hojas, la lista de capas junta las de todas
    const trazos = [...dibujo.trazos, ...lote.flatMap((h) => leerDXF(h.dxf).trazos)]
    return [...new Set(trazos.filter((t) => t.capa !== CAPA_REGISTRO).map((t) => t.capa || "0"))].sort()
  }, [dibujo, lote])

  const abrir = async (f?: File | null) => {
    if (!f) return
    setArchivo(f)
    setLote([])
    setFilasLote([])
    setAvisoLote("")
    setPlan(null)
    setGcode(null)
    setError(null)
    setVista("pieza")
    const ext = f.name.split(".").pop()?.toLowerCase()
    try {
      const texto = await f.text()
      const leido = ext === "svg" ? leerSVG(texto) : leerDXF(texto)
      const d = sinRotulo(leido)
      // el rótulo de material de las hojas es para leerse: no se maquina (ni con "todas las capas")
      if (d !== leido) setArchivo(new File([dibujoDXF(d)], f.name, { type: "application/dxf" }))
      setDibujo(d.trazos.length ? d : null)
      if (!d.trazos.length) setError({ mensaje: "No encontré líneas en el archivo.", remedio: d.avisos[0] || "Revisa que tenga contornos y no sólo texto o imágenes." })
    } catch {
      setDibujo(null)
      setError({ mensaje: "No pude leer el archivo.", remedio: "Sube un DXF o un SVG." })
    }
  }

  const agregarPieza = async (f?: File | null) => {
    if (!f) return
    try {
      const texto = await f.text()
      const d = sinRotulo(f.name.toLowerCase().endsWith(".svg") ? leerSVG(texto) : leerDXF(texto))
      if (!d.trazos.length) return setError({ mensaje: `No encontré líneas en ${f.name}.`, remedio: "Revisa que tenga contornos y no sólo texto o imágenes." })
      setExtras((l) => [...l, { id: `px${Date.now()}`, nombre: f.name.slice(0, 60), dibujo: d, copias: "1" }].slice(0, 12))
      setPlan(null)
      setGcode(null)
    } catch {
      setError({ mensaje: `No pude leer ${f.name}.`, remedio: "Sube un DXF o un SVG." })
    }
  }

  // Proyecto guardado en la cuenta: el dibujo (como DXF) y cómo se va a cortar
  const proyectoActual = () => {
    if (!pieza) return "Sube primero tu DXF o SVG: el proyecto guarda el dibujo y sus operaciones."
    return { version: 1, archivo: (archivo?.name || "pieza").replace(/\.svg$/i, ".dxf"), dxf: dibujoDXF(pieza), material, espesor, maquinaId, origen, ops, hoja, anidar: anidarHojas, extras: extras.map((x) => ({ nombre: x.nombre, dxf: dibujoDXF(x.dibujo), copias: x.copias })) }
  }
  // un generador del sitio dejó su DXF para maquinarlo aquí
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has("pieza")) return
    tomarPiezaParaCam2D().then((p) => {
      if (!p) return
      abrir(new File([p.dxf], p.nombre.replace(/[^\w.\- ]/g, "").slice(0, 80) || "pieza.dxf", { type: "application/dxf" }))
      // Del diseñador de vectores: espesor de su hoja y una operación por capa
      const esp = p.extra?.espesor ? String(Math.round(p.extra.espesor * 100) / 100) : espesor
      if (p.extra?.espesor) setEspesor(esp)
      else setGrosorPorConfirmar(true)
      if (p.extra?.porCapas && maquina.tipo === "router") {
        const enDibujo = new Set([p.dxf, ...(p.extra.hojas ?? []).map((h) => h.dxf)].flatMap((d) => leerDXF(d).trazos.map((t) => t.capa)))
        const sugeridas = OPS_POR_CAPA.filter(([capa]) => enDibujo.has(capa)).map(([capa, tipo]) => ({ ...nuevaOp(tipo, esp), capa }))
        if (sugeridas.length) setOps(sugeridas)
      }
      setLote(p.extra?.hojas ?? [])
    })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const aplicarProyecto = (d: any): boolean => {
    if (!d || typeof d.dxf !== "string" || !Array.isArray(d.ops)) return false
    let leido: Dibujo
    try {
      leido = leerDXF(d.dxf)
    } catch {
      return false
    }
    const limpio = sinRotulo(leido)
    if (!limpio.trazos.length) return false
    const nombre = typeof d.archivo === "string" ? d.archivo.replace(/[^\w.\- ]/g, "").slice(0, 80) || "pieza.dxf" : "pieza.dxf"
    setArchivo(new File([limpio === leido ? d.dxf : dibujoDXF(limpio)], nombre, { type: "application/dxf" }))
    leido = limpio
    setDibujo(leido)
    if (ES_MATERIAL(d.material)) setMaterial(d.material as Material)
    if (typeof d.espesor === "string" && numero(d.espesor) > 0) setEspesor(d.espesor)
    if (typeof d.maquinaId === "string" && maquinas.some((m) => m.id === d.maquinaId)) setMaquinaId(d.maquinaId)
    setOrigen(d.origen !== false)
    const hj = d.hoja && typeof d.hoja === "object" ? d.hoja : {}
    const txt = (v: unknown, def: string) => (typeof v === "string" && numero(v) >= 0 ? v.slice(0, 8) : def)
    setHoja({ copias: txt(hj.copias, "1"), ancho: txt(hj.ancho, "1220"), largo: txt(hj.largo, "2440"), separacion: txt(hj.separacion, "8") })
    setAnidarHojas(Boolean(d.anidar))
    setHojaVer(0)
    const otras: typeof extras = []
    for (const x of Array.isArray(d.extras) ? d.extras.slice(0, 12) : []) {
      try {
        const dib = sinRotulo(leerDXF(String(x?.dxf ?? "")))
        if (dib.trazos.length) otras.push({ id: `px${otras.length}`, nombre: String(x?.nombre ?? "pieza").replace(/[^\w.\- ]/g, "").slice(0, 60) || "pieza", dibujo: dib, copias: txt(x?.copias, "1") })
      } catch {
        // una pieza que no se puede leer se salta; el resto del proyecto abre igual
      }
    }
    setExtras(otras)
    setLote(limpiarHojas(d.lote))
    setFilasLote([])
    setAvisoLote("")
    // cada operación parte de la de fábrica de su tipo: lo que falte o venga raro no rompe la pantalla
    const tipos = [...OPS_ROUTER, ...OPS_LASER].map((o) => o.id)
    setOps(
      d.ops
        .filter((o: any) => o && tipos.includes(o.tipo))
        .slice(0, 12)
        .map((o: any) => {
          const base = nuevaOp(o.tipo, typeof d.espesor === "string" ? d.espesor : espesor)
          const limpia: Record<string, unknown> = {}
          for (const k of Object.keys(base) as (keyof Op)[]) if (k !== "id" && typeof o[k] === typeof base[k]) limpia[k] = o[k]
          return { ...base, ...limpia } as Op
        })
    )
    setPlan(null)
    setGcode(null)
    setError(null)
    setVista("pieza")
    return true
  }

  // en doble cara sólo se calculan las operaciones de la cara elegida; el resultado se lee contra esta lista
  // con registro, el programa de la cara A empieza barrenando los dos agujeros (antes de soltar nada)
  const opRegistro: Op | null = registroOn && cara === "A"
    ? { ...nuevaOp("barrenado", espesor), id: "registro", capa: CAPA_REGISTRO, diametro: String(diamRegistro), profundidad: String((numero(espesor) || 0) + Math.min(25, Math.max(3, numero(registro.cama) || 10))), registro: true }
    : null
  // un grabado en V con «vaciar el fondo» son dos trabajos: primero la fresa recta, luego la V
  const conFondoV = (lista: Op[]): Op[] =>
    lista.flatMap((o) =>
      o.tipo === "grabado_v" && o.vFondo
        ? [{ ...nuevaOp("cajeado", espesor), tipo: "v_fondo" as TipoOp, id: `${o.id}-fondo`, capa: o.capa, cara: o.cara, diametro: String(Math.min(30, Math.max(1, numero(o.diamFondo ?? "6") || 6))), angulo: o.angulo, profundidad: o.profundidad }, o]
        : [o]
    )
  const opsCara = conFondoV(dobleCara ? [...(opRegistro ? [opRegistro] : []), ...opsDeCara(ops, cara)] : ops)
  const cambiarOp = (i: number, cambio: Partial<Op>) => setOps((l) => l.map((o, j) => (j === i ? { ...o, ...cambio } : o)))
  const moverOp = (i: number, d: number) =>
    setOps((l) => {
      const j = i + d
      if (j < 0 || j >= l.length) return l
      const c = [...l]
      ;[c[i], c[j]] = [c[j], c[i]]
      return c
    })

  // lo que se le pide al motor: la misma configuración para la pieza en pantalla y para cada hoja del lote
  const configMotor = (propio: (typeof mias.materiales)[number] | undefined, lista: Op[], abs: [number, number] | undefined) => {
    return {
      ...(propio ? { material_propio: paraElMotor(propio) } : {}),
      cero_z: ceroZ,
      origen_xy: !abs && referencia[0] === 0 && referencia[1] === 0 ? "bi" : origenXY,
      maquina: {
        tipo: maquina.tipo, post: maquina.post, smax: maquina.smax, atc: maquina.tipo === "router" && atc,
        // alturas de traslado y qué hace la máquina al terminar (ficha de la máquina)
        ...alturasYFinParaMotor(maquina),
        // ficha de la máquina: el motor avisa si la pieza no cabe o si pide más de lo que da
        ejes: maquina.ejes || 3, mesa_x: maquina.mesaX || 0, mesa_y: maquina.mesaY || 0, mesa_z: maquina.mesaZ || 0,
        rpm_max: maquina.rpmMax || 0, avance_max: maquina.avanceMax || 0,
        // segundos de espera tras encender el husillo (sin dato en la ficha, los 3 de fábrica)
        espera_husillo: maquina.esperaHusillo ?? 3,
      },
      rampa_entrada: maquina.tipo === "router" && rampa ? -1 : 0,
      arcos,
      orden_corte: ordenOptimo ? "optimo" : "archivo",
      operaciones: lista.map((o) => ({
        tipo: o.tipo,
        capa: o.capa || null,
        diametro: numero(o.diametro) || 6,
        angulo: numero(o.angulo) || 90,
        profundidad: numero(o.profundidad) || numero(espesor),
        pestanas: o.pestanas ? Math.min(12, Math.max(1, Math.round(numero(o.numPestanas) || 4))) : 0,
        largo_pestana: Math.min(50, Math.max(1, numero(o.largoPestana) || 6)),
        alto_pestana: Math.max(0.2, numero(o.altoPestana) || 1.5),
        con_pestanas: o.pestanas,
        ...(CON_PESTANAS.includes(o.tipo) && numero(o.piel ?? "") > 0 ? { piel: Math.min(2, numero(o.piel ?? "")) } : {}),
        potencia: numero(o.potencia) || 50,
        velocidad: numero(o.velocidad) || 1000,
        pasadas: Math.max(1, Math.round(numero(o.pasadas) || 1)),
        separacion: numero(o.separacion) || 0.15,
        sobrematerial: o.acabado && CON_ACABADO.includes(o.tipo) ? Math.min(5, Math.max(0, numero(o.sobre) || 0)) : 0,
        ...(numero(o.pasada) > 0 ? { pasada: numero(o.pasada) } : {}),
        ...(numero(o.traslape) > 0 ? { traslape: Math.min(95, numero(o.traslape)) / 100 } : {}),
        ...(numero(o.rpm) > 0 ? { rpm: numero(o.rpm) } : {}),
        ...(numero(o.avance) > 0 ? { avance: numero(o.avance) } : {}),
        ...(numero(o.penetracion) > 0 ? { penetracion: numero(o.penetracion) } : {}),
        ...(o.fresa ? { herramienta: o.fresa, largo_corte: o.largoCorte } : {}),
        ...(o.tipo === "acanalado" ? { rampa: Math.max(0, numero(o.rampa) || 0) } : {}),
        ...(o.tipo === "textura" ? { separacion_textura: numero(o.sepTextura) || 5, onda: numero(o.onda) || 30, angulo_textura: numero(o.anguloTextura) || 0 } : {}),
        ...(o.tipo === "planeado" ? { angulo_pasadas: numero(o.anguloPasadas ?? "0") || 0, pasar_borde: o.pasarBorde !== false } : {}),
        ...(o.tipo === "chaflan" ? { ancho_chaflan: numero(o.anchoChaflan ?? "2") || 2, punta_afuera: Math.max(0, numero(o.puntaAfuera ?? "0") || 0) } : {}),
        ...(o.registro ? { registro: true } : {}),
        ...(o.tipo === "prisma" ? { prisma_completo: o.prismaCompleto !== false } : {}),
        ...(o.tipo === "grabado_v" && o.vFondo ? { fresa_desbaste: Math.min(30, Math.max(1, numero(o.diamFondo ?? "6") || 6)) } : {}),
        ...(o.tipo === "roscado" ? { paso: numero(o.paso) || 0, rosca_izquierda: o.roscaIzq, rosca_exterior: o.roscaExt } : {}),
        ...(o.tipo === "incrustacion_macho" ? { holgura: Math.max(0, numero(o.holgura) || 0) } : {}),
        ...(CON_ALIVIO.includes(o.tipo) && o.alivio && o.alivio !== "ninguno" ? { alivio: o.alivio } : {}),
        ...(o.numero && o.numero > 0 ? { numero: o.numero } : {}),
        ...(o.refrigerante ? { refrigerante: o.refrigerante } : {}),
        ...(o.ajuste && o.ajuste > 0 ? { ajuste: o.ajuste } : {}),
        ...(o.tipo === "plasma_corte"
          ? {
              velocidad: numero(o.velocidad) || 2000,
              kerf: o.kerf === "" || o.kerf === undefined ? 1.5 : Math.max(0, numero(o.kerf)),
              altura_perforacion: numero(o.alturaPerf ?? "") || 3.5,
              altura_corte: numero(o.alturaCorte ?? "") || 1.5,
              ...(numero(o.retardo ?? "") > 0 ? { retardo: numero(o.retardo ?? "") } : {}),
              ...(numero(o.largoEntrada ?? "") > 0 ? { largo_entrada: numero(o.largoEntrada ?? "") } : {}),
              entrada: o.entrada || "arco",
              salida: o.salida || "arco",
              lado_bueno: o.ladoBueno || "derecha",
            }
          : {}),
      })),
    }
  }

  const generar = async () => {
    if (!archivo || !dibujo) return setError({ mensaje: "Falta el archivo.", remedio: "Sube el DXF o SVG que quieres cortar." })
    if (!opsCara.length) return setError(dobleCara && ops.length ? { mensaje: `No hay operaciones para la cara ${cara}.`, remedio: "En cada operación elige en qué cara va, o cambia de cara arriba de la lista." } : { mensaje: "No hay operaciones.", remedio: "Agrega al menos una." })
    if (grosorPorConfirmar) return setError({ mensaje: `Confirma el grosor del material (${espesor} mm).`, remedio: "El archivo llegó de un generador sin grosor: si no coincide con tu hoja, el G-code cortaría a otra profundidad." })
    setTrabajando(true)
    setError(null)
    setPlan(null)
    setGcode(null)
    // deja pintar «Calculando…» antes del trabajo síncrono del DXF (en celular parecía que no hacía nada)
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)))
    // con varias copias siempre se manda el dibujo ya acomodado, no el archivo original
    const cuerpo = esSVG || origen || variasCopias || cara === "B" || registroOn ? new Blob([dibujoDXF(dibujo, undefined, referencia, absoluta)], { type: "application/dxf" }) : archivo
    // material de tu biblioteca: su tabla de corte viaja con la petición
    const propio = esMaterialPropio(material) ? mias.materiales.find((m) => m.id === idPropio(material)) : undefined
    if (esMaterialPropio(material) && !propio) {
      setTrabajando(false)
      return setError({ mensaje: "No encuentro ese material en tu biblioteca.", remedio: "Elige otro material o vuelve a darlo de alta." })
    }
    const config = configMotor(propio, opsCara, absoluta)
    const form = new FormData()
    form.append("dxf", cuerpo, "pieza.dxf")
    form.append("material", propio ? "propio" : material)
    form.append("espesor", espesor)
    form.append("config", JSON.stringify(config))
    if (dinamica) form.append("dinamica", JSON.stringify(dinamica))
    if (window.location.pathname.startsWith("/us")) form.append("idioma", "en")
    pedido.current = form
    setNegado(null)
    try {
      const res = await fetch("/api/cam/gcode", { method: "POST", body: form })
      const r = await res.json()
      if (!r.ok) setError({ mensaje: r.mensaje || "No se pudo generar el G-code.", remedio: r.remedio || "" })
      else {
        setPlan(r.plan)
        setTiempoReal(r.tiempoReal && r.tiempoReal.minutos > 0 ? r.tiempoReal : null)
        // en celular el resultado queda ~2000 px abajo: llevar la vista ahí (ronda 15, Irene)
        if (window.innerWidth < 1024) requestAnimationFrame(() => document.getElementById("cam2d-vista")?.scrollIntoView({ behavior: "smooth", block: "start" }))
        setVistaG(typeof r.vista === "string" ? { texto: r.vista, total: Number(r.lineas) || 0 } : null)
        setMovimientos(r.trayectoria || [])
        setVista("trayectoria")
        setAvance(1)
        // En el celular la vista queda muy abajo del botón: se lleva ahí al terminar (ronda 12: Gaby, Sam)
        if (window.matchMedia("(max-width: 1023px)").matches) {
          window.setTimeout(() => document.getElementById("cam2d-vista")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50)
        }
      }
    } catch {
      setError({ mensaje: "Se cortó la conexión.", remedio: "Vuelve a intentarlo." })
    }
    setTrabajando(false)
  }

  // Sin sesión: el dibujo y su configuración se guardan en esta pestaña
  // (sessionStorage, máx. 1 MB) para que al volver de entrar no se pierdan.
  const CLAVE_TEMPORAL = "hetna-cam2d-temporal"
  const CLAVE_RECALCULAR = "hetna-cam2d-recalcular"
  const guardarTemporal = () => {
    try {
      const p = proyectoActual()
      if (typeof p === "string") return
      const txt = JSON.stringify(lote.length ? { ...p, lote } : p)
      if (txt.length < 1_000_000) sessionStorage.setItem(CLAVE_TEMPORAL, txt)
      else sessionStorage.removeItem(CLAVE_TEMPORAL)
    } catch {}
  }
  const restaurado = useRef(false)
  useEffect(() => {
    if (restaurado.current || !sesionLista) return
    restaurado.current = true
    if (new URLSearchParams(window.location.search).has("pieza") || pieza) return
    try {
      const txt = sessionStorage.getItem(CLAVE_TEMPORAL)
      if (txt && aplicarProyecto(JSON.parse(txt)) !== false && sessionStorage.getItem(CLAVE_RECALCULAR)) setRecalcular(true)
      sessionStorage.removeItem(CLAVE_RECALCULAR)
    } catch {}
  }, [sesionLista]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!recalcular || !archivo || !dibujo || trabajando) return
    setRecalcular(false)
    generar()
  }, [recalcular, archivo, dibujo, trabajando]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!restaurado.current || !pieza) return
    const t = setTimeout(guardarTemporal, 800)
    return () => clearTimeout(t)
  }, [pieza, material, espesor, maquinaId, origen, ops, hoja, anidarHojas, extras, lote, origenXY, ceroZ]) // eslint-disable-line react-hooks/exhaustive-deps

  const descargar = async () => {
    if (!pedido.current || bajando) return
    setBajando(true)
    setNegado(null)
    let texto = ""
    try {
      const form = new FormData()
      pedido.current.forEach((v, k) => form.append(k, v))
      form.append("descargar", "1")
      const res = await fetch("/api/cam/gcode", { method: "POST", body: form })
      const r = await res.json()
      if (r.candado) setNegado(r)
      else if (!r.ok || !r.gcode) setError({ mensaje: r.mensaje || "No se pudo preparar la descarga.", remedio: r.remedio || "Vuelve a calcular." })
      else texto = r.gcode
    } catch {
      setError({ mensaje: "Se cortó la conexión.", remedio: "Vuelve a intentarlo." })
    }
    setBajando(false)
    setVersionCupo((v) => v + 1)
    if (!texto) return
    const nombre = (archivo?.name || "pieza").replace(/\.(dxf|svg)$/i, "") + (dobleCara ? `_cara${cara}` : "") + "." + EXTENSION[maquina.post]
    ultimoGcode.current = { texto, nombre }
    setNube({ estado: "", texto: "" })
    const url = URL.createObjectURL(new Blob([texto], { type: "text/plain" }))
    const a = document.createElement("a")
    a.href = url
    a.download = nombre
    document.body.appendChild(a)
    a.click()
    setBajado(true)
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  // Un programa por hoja, en un .zip. Las fresas, la máquina y el material son los de esta pantalla.
  const bajarLote = async () => {
    if (bajando) return
    setBajando(true)
    setNegado(null)
    setAvisoLote("")
    setFilasLote([])
    const filas: typeof filasLote = []
    const programas: Record<string, Uint8Array> = {}
    try {
      const { strToU8, zipSync } = await import("fflate")
      const propio = esMaterialPropio(material) ? mias.materiales.find((m) => m.id === idPropio(material)) : undefined
      if (esMaterialPropio(material) && !propio) throw new Error("No encuentro ese material en tu biblioteca.")
      const hojasListas = lote.map((h) => {
        const d = sinRotulo(leerDXF(h.dxf))
        const { ops: deLaHoja, sinOperacion } = opsDeHoja(ops, [...new Set(d.trazos.map((t) => t.capa || "0"))])
        return { nombre: h.nombre, d, deLaHoja, sinOperacion }
      })
      // antes de bajar nada: ninguna hoja puede salir a medio maquinar
      const incompleta = hojasListas.find((h) => h.d.trazos.length && h.sinOperacion.length)
      if (incompleta) throw new Error(`${incompleta.nombre}: la capa ${incompleta.sinOperacion.join(", ")} no tiene operación. Agrégala en la lista de operaciones.`)
      for (let k = 0; k < hojasListas.length; k++) {
        const { nombre: nombreHoja, d, deLaHoja } = hojasListas[k]
        if (!d.trazos.length) {
          filas.push({ archivo: nombreHoja, nota: "Vacía: no lleva programa", avisos: [] })
          continue
        }
        const caja = cajaDe(d)
        const abs: [number, number] | undefined = sobreTablero && caja ? referenciaAbsoluta(caja, proyecto) : undefined
        const form = new FormData()
        form.append("dxf", new Blob([origen ? dibujoDXF(d, undefined, referencia, abs) : lote[k].dxf], { type: "application/dxf" }), "pieza.dxf")
        form.append("material", propio ? "propio" : material)
        form.append("espesor", espesor)
        form.append("config", JSON.stringify(configMotor(propio, conFondoV(deLaHoja), abs)))
        if (window.location.pathname.startsWith("/us")) form.append("idioma", "en")
        form.append("descargar", "1")
        const r = await (await fetch("/api/cam/gcode", { method: "POST", body: form })).json()
        if (r.candado) {
          setNegado(r)
          throw new Error("No se bajó el .zip. Las hojas que ya se contaron no vuelven a gastar cupo si las bajas igual.")
        }
        if (!r.ok || !r.gcode) throw new Error(`${nombreHoja}: ${[r.mensaje, r.remedio].filter(Boolean).join(" ") || "no se pudo generar."}`)
        const archivoHoja = nombrePrograma(k, nombreHoja, EXTENSION[maquina.post])
        programas[archivoHoja] = strToU8(r.gcode)
        filas.push({ archivo: archivoHoja, nota: "", minutos: Number(r.plan?.tiempo_estimado_min) || 0, avisos: Array.isArray(r.plan?.advertencias) ? r.plan.advertencias : [] })
        setFilasLote([...filas])
      }
      if (!Object.keys(programas).length) throw new Error("Todas las hojas están vacías.")
      const leeme = filas.map((f) => [`${f.archivo}${f.minutos === undefined ? ` - ${f.nota}` : ` - ${f.minutos.toFixed(1)} min`}`, ...f.avisos.map((a) => `   AVISO: ${a}`)].join("\r\n")).join("\r\n")
      programas["LEEME.txt"] = strToU8(`${nombreDeMaterial(material)} de ${espesor} mm - ${maquina.nombre}\r\nPon el cero en el mismo punto en cada tablero y prueba primero en el aire.\r\n\r\n${leeme}\r\n`)
      const url = URL.createObjectURL(new Blob([zipSync(programas) as BlobPart], { type: "application/zip" }))
      const a = document.createElement("a")
      a.href = url
      a.download = `${(archivo?.name || "trabajo").replace(/\.(dxf|svg)$/i, "")}_hojas.zip`
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      setFilasLote([...filas])
    } catch (e) {
      setFilasLote([...filas])
      setAvisoLote(e instanceof Error && e.message ? e.message : "Se cortó la conexión. Vuelve a intentarlo.")
    }
    setBajando(false)
    setVersionCupo((v) => v + 1)
  }

  // Guarda el dibujo y el programa en la HetNa Cloud del taller (si el cliente tiene taller)
  const guardarEnNube = async () => {
    const g = ultimoGcode.current
    if (!g || !dibujo || nube.estado === "guardando") return
    setNube({ estado: "guardando", texto: "" })
    try {
      const form = new FormData()
      const base = g.nombre.replace(/\.[^.]+$/, "")
      form.append("gcode", new Blob([g.texto], { type: "text/plain" }), g.nombre)
      form.append("dxf", new Blob([dibujoDXF(dibujo)], { type: "application/dxf" }), `${base}.dxf`)
      form.append("nombre", base)
      const r = await fetch("/api/app/cam-nube", { method: "POST", body: form })
      const d = await r.json().catch(() => ({}))
      if (r.ok) setNube({ estado: "ok", texto: `Guardado en tu HetNa Cloud como "${d.proyecto?.nombre || base}".` })
      else setNube({ estado: "error", texto: d.message || "No se pudo guardar.", sinTaller: !!d.sin_taller })
    } catch {
      setNube({ estado: "error", texto: "Se cortó la conexión. Vuelve a intentarlo." })
    }
  }

  const zMin = useMemo(() => Math.min(-0.1, ...movimientos.filter((m) => m.corte).map((m) => m.z)), [movimientos])

  // Simulación: recorre los movimientos en ~10 segundos
  useEffect(() => {
    if (!corriendo) return
    const inicio = performance.now() - avance * 10000
    const paso = (t: number) => {
      const p = Math.min(1, (t - inicio) / 10000)
      setAvance(p)
      if (p < 1) anim.current = requestAnimationFrame(paso)
      else setCorriendo(false)
    }
    anim.current = requestAnimationFrame(paso)
    return () => {
      if (anim.current) cancelAnimationFrame(anim.current)
    }
  }, [corriendo]) // eslint-disable-line react-hooks/exhaustive-deps

  // Lo que se dibuja: la pieza por capas, o la trayectoria sobre la pieza
  // trazos más oscuros si el fondo es blanco (botón ☀️/🌙 de la barra)
  const tinta = useTinta()
  const [vistaG, setVistaG] = useState<{ texto: string; total: number } | null>(null)
  const lienzo = useMemo(() => {
    // real: el ancho va en mm (el de la fresa), no en píxeles; relleno: polígono
    type Linea = { pts: [number, number][]; color: string; ancho: number; dash?: string; real?: boolean; relleno?: string }
    const lineas: Linea[] = []
    if (dibujo) {
      // con "mover al origen" el G-code empieza en (0,0): la pieza se dibuja igual
      let dx = 0, dy = 0
      if (origen || esSVG) {
        let x0 = Infinity, y0 = Infinity
        for (const t of dibujo.trazos)
          for (const [x, y] of t.pts) {
            if (x < x0) x0 = x
            if (y < y0) y0 = y
          }
        let x1 = -Infinity, y1 = -Infinity
        for (const t of dibujo.trazos)
          for (const [x, y] of t.pts) {
            if (x > x1) x1 = x
            if (y > y1) y1 = y
          }
        dx = absoluta ? -absoluta[0] : -(x0 + referencia[0] * (x1 - x0))
        dy = absoluta ? -absoluta[1] : -(y0 + referencia[1] * (y1 - y0))
      }
      for (const t of dibujo.trazos) {
        const i = capas.indexOf(t.capa || "0")
        const pts = (t.cerrado ? [...t.pts, t.pts[0]] : t.pts).map(([x, y]) => [x + dx, y + dy] as [number, number])
        lineas.push({ pts, color: vista === "pieza" ? COLORES_CAPA[i % COLORES_CAPA.length] : "#2C4A6E", ancho: vista === "pieza" ? 1.3 : 1 })
      }
    }
    // Ronda 9 (Gaby): la medida cambiaba por pestaña (200×120, 206×126, 212×132).
    // La pieza se mide siempre sobre el dibujo; aparte se dice el área de corte.
    let pz: [number, number] | null = null
    if (lineas.length) {
      let p0 = Infinity, q0 = Infinity, p1 = -Infinity, q1 = -Infinity
      for (const c of lineas) for (const [x, y] of c.pts) { if (x < p0) p0 = x; if (x > p1) p1 = x; if (y < q0) q0 = y; if (y > q1) q1 = y }
      pz = [p1 - p0, q1 - q0]
    }
    if (vista === "material" && lineas.length) {
      // La hoja (el rectángulo de la pieza con margen de una fresa) y, encima,
      // lo que la fresa ya quitó hasta este punto de la simulación: más oscuro
      // mientras más hondo; lo que atraviesa la hoja se ve como hueco.
      const hasta = Math.floor(movimientos.length * avance)
      const dMax = Math.max(6, ...movimientos.map((m) => m.d || 0))
      let a0 = Infinity, b0 = Infinity, a1 = -Infinity, b1 = -Infinity
      for (const c of lineas) for (const [x, y] of c.pts) { if (x < a0) a0 = x; if (x > a1) a1 = x; if (y < b0) b0 = y; if (y > b1) b1 = y }
      const m = dMax
      lineas.length = 0
      lineas.push({ pts: [[a0 - m, b0 - m], [a1 + m, b0 - m], [a1 + m, b1 + m], [a0 - m, b1 + m], [a0 - m, b0 - m]], color: "#8C6A3F", ancho: 1, relleno: "#C9A06A" })
      const esp = numero(espesor) || 18
      movimientos.forEach((mv, i) => {
        if (i >= hasta || !mv.corte || mv.z > -0.01) return
        const pasa = -mv.z >= esp - 0.01
        const k = Math.max(0.25, Math.min(0.85, -mv.z / esp))
        lineas.push({ pts: mv.pts, color: pasa ? "#0B0F15" : `rgba(70,42,18,${k.toFixed(2)})`, ancho: mv.d || 6, real: true })
      })
    }
    if (vista === "trayectoria") {
      const hasta = Math.floor(movimientos.length * avance)
      movimientos.forEach((m, i) => {
        if (!m.corte) lineas.push({ pts: m.pts, color: "#3A4658", ancho: 1, dash: "4 4" })
        else {
          // más hondo, más intenso
          const k = Math.max(0.35, Math.min(1, m.z / zMin))
          lineas.push({ pts: m.pts, color: i < hasta ? `rgba(255,122,46,${k.toFixed(2)})` : `rgba(122,74,38,${k.toFixed(2)})`, ancho: i < hasta ? 1.6 : 1.2 })
        }
      })
    }
    const todos = lineas.flatMap((c) => c.pts)
    if (!todos.length) return null
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (const [x, y] of todos) {
      if (x < x0) x0 = x
      if (x > x1) x1 = x
      if (y < y0) y0 = y
      if (y > y1) y1 = y
    }
    const mar = Math.max(x1 - x0, y1 - y0) * 0.06 + 2
    const W = x1 - x0 + 2 * mar
    const H = y1 - y0 + 2 * mar
    const ult = vista !== "pieza" && movimientos.length ? movimientos[Math.max(0, Math.min(movimientos.length - 1, Math.floor(movimientos.length * avance) - 1))] : null
    return { lineas, x0, y0, W, H, mar, ancho: x1 - x0, alto: y1 - y0, pieza: pz, punta: ult ? ult.pts[ult.pts.length - 1] : null }
  }, [vista, dibujo, movimientos, avance, capas, origen, esSVG, zMin, espesor, referencia[0], referencia[1], absoluta?.[0], absoluta?.[1]])

  const X = (x: number) => f2(x - (lienzo?.x0 || 0) + (lienzo?.mar || 0))
  const Y = (y: number) => f2((lienzo?.H || 0) - (lienzo?.mar || 0) - (y - (lienzo?.y0 || 0)))
  // tiempo real (con la aceleración y los topes de la máquina del usuario) cuando el servidor lo pudo calcular
  const minutos = plan ? (tiempoReal?.minutos ?? plan.tiempo_estimado_min) : 0
  // "248:00 min" no se lee: arriba de una hora va en horas y minutos (ronda 15, Irene)
  const reloj = (min: number) => {
    if (min >= 60) {
      const h = Math.floor(min / 60)
      const m = Math.round(min - h * 60)
      return m >= 60 ? `${h + 1} h 0` : `${h} h ${m}`
    }
    return `${Math.floor(min)}:${String(Math.round((min % 1) * 60) % 60).padStart(2, "0")}`
  }
  const [avisoDoc, setAvisoDoc] = useState("")
  // hoja de trabajo para el operador: lo que necesita saber antes de arrancar la máquina
  // Revisión del acomodo: lo que el motor no debió hacer (nunca debería salir nada) y la separación contra la fresa
  const avisosAnidado = useMemo(() => {
    if (!anidado) return [] as string[]
    const sep = numero(hoja.separacion) || 0
    const mal = verificarAnidado(anidado, { hoja: { ancho: numero(hoja.ancho) || 1220, alto: numero(hoja.largo) || 2440 }, separacion: sep, margen: 0, girar: true })
    const fresa = !laser && !plasma ? Math.max(0, ...ops.map((o) => numero(o.diametro) || 0)) : 0
    if (fresa > 0 && sep < fresa) mal.push(`${tr("La separación entre piezas")} (${sep} mm) ${tr("es menor que la fresa")} (Ø${fresa} mm): ${tr("los cortes de piezas vecinas se pisarían.")}`)
    return mal
  }, [anidado, hoja, ops, laser, plasma, tr])
  // Manda la trayectoria calculada al Simulador (sólo router: la fresa es lo que se simula).
  // Lo que se manda es una copia del recorrido que ya se ve aquí, no el G-code de la máquina.
  const probarEnSimulador = () => {
    const p = programaParaSimulador(movimientos, numero(espesor))
    if (!p) return setAvisoDoc("No hay cortes que simular todavía. Calcula el G-code primero.")
    if (!guardarEnvioAlSimulador(p)) return setAvisoDoc("Tu navegador no deja pasar el programa al simulador. Descarga el G-code y pégalo allá.")
    setAvisoDoc(p.recortado ? `El simulador acepta hasta 55 m de recorrido: se mandaron los primeros ${p.tramos.usados} de ${p.tramos.total} tramos.` : "")
    if (!irAHerramientaCam("simulador")) window.location.href = `/${window.location.pathname.split("/")[1] || "mx"}/cam/simulador`
  }

  const hojaDeTrabajo = () => {
    if (!plan || !dibujo) return
    const esc = (v: unknown) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!)
    const proy = leerProyecto()
    const medidasProyecto = proy.ancho && proy.alto ? resumenMedidas({ ancho: proy.ancho, alto: proy.alto, espesor: numero(espesor) || proy.espesor }) : ""
    const tipoTrabajoProyecto = proy.tipoTrabajo ?? "un_lado"
    const nombreMat = nombreDeMaterial(material)
    const filas = plan.operaciones.map((po, i) => {
      const o = opsCara[i]
      const herr = o ? (o.fresa || (esV(o.tipo) ? `V ${o.angulo}° · Ø${o.diametro}` : laser ? tr("Láser") : plasma ? tr("Plasma") : `${tr("Fresa")} Ø${o.diametro} mm`)) : ""
      const t = o?.numero && atc ? ` (T${o.numero})` : ""
      const datos = o && plasma ? [`${o.velocidad} mm/min`, `kerf ${o.kerf || "1.5"} mm`, `${tr("perforar a")} ${o.alturaPerf || "3.5"} mm`, `${tr("cortar a")} ${o.alturaCorte || "1.5"} mm`].join(" · ") : o && !laser ? [`${tr("prof.")} ${o.profundidad || espesor} mm`, o.rpm ? `${o.rpm} rpm` : "", o.avance ? `${o.avance} mm/min` : "", o.alivio && o.alivio !== "ninguno" ? `${tr(o.alivio === "t" ? "alivio en T" : "alivio hueso")}` : "", o.pestanas && CON_PESTANAS.includes(o.tipo) ? tr("con pestañas") : ""].filter(Boolean).join(" · ") : o ? `${o.potencia}% · ${o.velocidad} mm/min · ${o.pasadas} ${tr("pasada(s)")}` : ""
      return `<tr><td>${i + 1}</td><td>${esc(tr(NOMBRE_OP[po.tipo] || po.nombre))}</td><td>${esc(po.capa || tr("todas"))}</td><td>${esc(tr(herr) + t)}</td><td>${esc(datos)}</td><td class="n">${po.figuras}</td><td class="n">${reloj(po.minutos)}</td></tr>`
    }).join("")
    const revisiones = revisarContraMaquina(plan.medidas as [number, number], maquina, ops.map((o) => ({ rpm: o.rpm, avance: o.avance })), enIngles)
    const avisosHoja = [...plan.advertencias.map((a) => tr(a)), ...avisosDelTablero.map((a) => tr(a)), ...revisiones, ...(anidarHojas ? avisosAnidado : [])]
    const seguridadHoja = alturaSeguridad(maquina)
    const transicionHoja = alturaTransicion(maquina)
    const finHoja = AL_TERMINAR.find((o) => o.id === (maquina.alTerminar ?? "origen"))?.nombre ?? ""
    const hojaAnidada = anidarHojas && anidado ? `${anidado.totalPiezas} ${tr("piezas en")} ${anidado.hojas.length} ${tr(anidado.hojas.length === 1 ? "hoja" : "hojas")} ${tr("de")} ${numero(hoja.ancho) || 1220} × ${numero(hoja.largo) || 2440} mm · ${tr("aprovechamiento")} ${Math.round(anidado.aprovechamiento * 100)}%${Math.abs(anidado.aprovechamientoReal - anidado.aprovechamiento) >= 0.01 ? ` · ${tr("material real")} ${Math.round(anidado.aprovechamientoReal * 100)}%` : ""}${anidado.hojas.length > 1 ? ` · ${tr("hoja")} ${hojaActual + 1}` : ""}` : ""
    // cambios de herramienta en orden
    const cambios: string[] = []
    ops.forEach((o) => {
      const h = laser ? tr("Láser") : plasma ? tr("Plasma") : tr(o.fresa || "") || (esV(o.tipo) ? `V ${o.angulo}° Ø${o.diametro}` : `${tr("Fresa")} Ø${o.diametro} mm`)
      if (cambios[cambios.length - 1] !== h) cambios.push(h)
    })
    const html = `<!doctype html><html lang="${enIngles ? "en" : "es"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${tr("Hoja de trabajo")} · ${esc(archivo?.name || "pieza")}</title><style>
@page{size:A4;margin:10mm}body{font:12px/1.4 Arial,sans-serif;color:#111;margin:0}h1{font-size:19px;margin:0 0 4px}h2{font-size:13px;margin:14px 0 6px;border-bottom:2px solid #C2560A}
table{border-collapse:collapse;width:100%}th,td{border:1px solid #bbb;padding:4px 6px;text-align:left;vertical-align:top}th{background:#f1ece2}td.n{text-align:right;white-space:nowrap}
.fila{display:flex;gap:14px}.fila>div{flex:1}.caja{border:1px solid #ddd;border-radius:6px;padding:8px}.check{display:inline-block;width:12px;height:12px;border:1px solid #333;margin-right:6px;vertical-align:-2px}
svg{max-width:100%;height:auto;max-height:360px;display:block;margin:0 auto}.barra{background:#1d1d1b;color:#fff;padding:8px;text-align:center}.barra button{font:600 13px Arial;padding:6px 14px;margin-left:8px}@media print{.barra{display:none}}.tabla{overflow-x:auto}@media (max-width:640px){.fila{flex-direction:column}.pag{padding:12px!important}th,td{padding:3px 4px;font-size:11px}h1{font-size:16px}}
</style></head><body><div class="barra">${tr("Hoja de trabajo")} <button onclick="print()">${tr("Imprimir")}</button></div><div class="pag" style="padding:10mm">
<h1>${tr("Hoja de trabajo")} · ${esc(archivo?.name || "pieza")}</h1><div>${new Date().toLocaleString(enIngles ? "en-US" : "es-MX")} · HETNA CAM Studio 2D</div>
<div class="fila" style="margin-top:10px"><div class="caja"><b>${tr("Material:")}</b> ${esc(tr(nombreMat))} · ${esc(espesor)} mm<br><b>${tr("Medidas del trabajo:")}</b> ${plan.medidas[0]} × ${plan.medidas[1]} mm${medidasProyecto ? `<br><b>${tr("Material del proyecto:")}</b> ${esc(medidasProyecto)} · ${esc(tr(NOMBRE_TIPO_TRABAJO[tipoTrabajoProyecto]))}` : ""}${dobleCara ? `<br><b>${tr("Cara de este programa:")}</b> ${cara} · ${tr("volteo")}: ${esc(tr(NOMBRE_VOLTEO[volteo]))} · ${tr("cero Z en")} ${tr(ceroZ === "cama" ? "cama de la máquina" : "superficie del material")}` : ""}<br><b>${tr("Máquina:")}</b> ${esc(tr(maquina.nombre))} · ${esc(POSTS.find((p) => p.id === maquina.post)?.nombre || maquina.post)}${atc ? ` · ${tr("cambiador automático")}` : ""}</div>
<div class="caja"><b>${tr("Tiempo estimado:")}</b> ${reloj(plan.tiempo_estimado_min)}${plan.tiempo_estimado_min >= 60 ? " min" : " min"}<br><b>${tr("Corte:")}</b> ${(plan.largo_corte_mm / 1000).toFixed(2)} m<br><b>${tr("Origen:")}</b> ${tr(origen ? (sobreTablero ? `${NOMBRE_ORIGEN_XY[origenXY]} del tablero` : origenXY === "ai" ? "esquina de abajo a la izquierda del dibujo" : NOMBRE_ORIGEN_XY[origenXY]) : "el del archivo")} · <b>Z0</b> ${tr(!laser && !plasma && ceroZ === "cama" ? "en la cama de la máquina" : "en la cara del material")}</div></div>
<div class="fila" style="margin-top:10px"><div class="caja"><b>${tr("Programa:")}</b> ${esc(nombreDelPrograma(archivo?.name, EXTENSION[maquina.post]))}<br><b>${tr("Altura de seguridad:")}</b> ${seguridadHoja} mm${transicionHoja ? `<br><b>${tr("Altura de transición:")}</b> ${transicionHoja} mm` : ""}<br><b>${tr("Al terminar:")}</b> ${esc(tr(finHoja))}${maquina.alTerminar === "estacion" ? ` (X${maquina.estacionX ?? 0} Y${maquina.estacionY ?? 0})` : ""}${hojaAnidada ? `<br><b>${tr("Hoja:")}</b> ${esc(hojaAnidada)}` : ""}${costo ? `<br><b>${tr("Costo de máquina:")}</b> $${Math.round(costo)} MXN` : ""}</div>
<div class="caja">${["Folio", "Operador", "Fecha de corrida"].map((c) => `<div style="margin-bottom:6px"><b>${tr(c)}:</b> <span style="display:inline-block;border-bottom:1px solid #333;width:60%">&nbsp;</span></div>`).join("")}</div></div>
<h2>${tr("Vista del trabajo")}</h2>${dibujoSVG(dibujo, "vista")}
<h2>${tr("Operaciones (en este orden)")}</h2><div class="tabla"><table><tr><th>#</th><th>${tr("Operación")}</th><th>${tr("Capa")}</th><th>${tr("Herramienta")}</th><th>${tr("Datos")}</th><th>${tr("Figuras")}</th><th>${tr("Tiempo")}</th></tr>${filas}</table></div>
${!laser && !plasma ? `<h2>${tr("Herramientas en orden")}</h2><ol>${cambios.map((c) => `<li>${esc(c)}</li>`).join("")}</ol>` : ""}
${avisosHoja.length ? `<h2>${tr("Avisos")}</h2><ul>${avisosHoja.map((a) => `<li>${esc(a)}</li>`).join("")}</ul>` : ""}
<h2>${tr("Antes de arrancar")}</h2><div>${(plasma ? ["Lámina plana y bien sujeta", "Cero X/Y en el origen", "Cero Z en la cara de la lámina", "Boquilla y electrodo en buen estado", "Aire seco y presión correcta", "Pinza de tierra firme y mesa con extracción"] : ["Material sujeto y plano", "Cero X/Y en el origen", (ceroZ === "cama" ? "Cero Z en la cama de la máquina" : "Cero Z en la cara del material"), "Fresa correcta y apretada", "Primera pasada en vacío o con avance reducido", "Aspiración y protección"]).concat(["Primera pieza revisada (medidas y acabado)"]).map((c) => `<span class="check"></span>${tr(c)}`).join(" · ")}</div>
<h2>${tr("Notas")}</h2><div style="height:70px;border:1px solid #bbb;border-radius:6px"></div>
</div></body></html>`
    setAvisoDoc(abrirDocumento(html) ? "" : tr("Permite las ventanas emergentes para ver la hoja de trabajo."))
  }
  // cotizar con la tarifa del taller: el dibujo y el tiempo de máquina ya calculados
  const cotizar = () => {
    if (!plan || !pieza) return
    const nombreMat = nombreDeMaterial(material)
    const nota = [`${archivo?.name || "Pieza"}: ${nombreMat} de ${espesor} mm, ${plan.medidas[0]} × ${plan.medidas[1]} mm.`, `Tiempo de máquina estimado: ${reloj(plan.tiempo_estimado_min)} min (${plan.operaciones.map((o) => NOMBRE_OP[o.tipo] || o.nombre).join(", ")}).`, costo ? `Costo de máquina: $${Math.round(costo)} MXN.` : ""].filter(Boolean).join(" ")
    const ok = mandarPaqueteACotizador(
      {
        proyecto: (archivo?.name || "pieza").replace(/\.[^.]+$/, ""),
        origen: "cam2d",
        servicio: laser ? "laser_co2" : plasma ? "plasma" : "router",
        ...(material === "mdf" && !laser && !plasma ? { material: materialRouterMDF(numero(espesor) || 18) } : {}),
        nota: nota.slice(0, 900),
        piezas: [
          { nombre: (archivo?.name || "pieza").replace(/\.svg$/i, ".dxf"), contenido: dibujoDXF(pieza), cantidad: Math.max(1, Math.round(numero(hoja.copias) || 1)) },
          ...extras.map((x) => ({ nombre: `${x.nombre}.dxf`, contenido: dibujoDXF(x.dibujo), cantidad: Math.max(1, Math.round(numero(x.copias) || 1)) })),
        ],
      },
      "mx"
    )
    if (!ok) setAvisoDoc("El trabajo es muy grande para mandarlo así. Descarga el DXF y súbelo en el cotizador.")
  }
  const costo = plan && maquina.tarifa ? (minutos / 60) * maquina.tarifa : 0
  const catalogo = laser ? OPS_LASER : plasma ? OPS_PLASMA : OPS_ROUTER

  return (
    <div className={`flex flex-col bg-[#0D1015] text-white lg:flex-row ${completa ? "min-h-[100dvh]" : "min-h-[calc(100dvh-3.5rem)]"}`}>
      {/* Ajustes */}
      <aside className={`${sinPaneles ? "lg:hidden" : ""} ${completa ? "lg:top-0 lg:max-h-[100dvh]" : "lg:top-14 lg:max-h-[calc(100dvh-3.5rem)]"} flex w-full flex-col gap-4 border-b border-[#1F2937] bg-[#111722] p-4 lg:sticky lg:w-[330px] lg:shrink-0 lg:overflow-y-auto lg:border-b-0 lg:border-r`}>
        <div>
          <h1 className="m-0 text-[16px] font-bold">
            <T>CAM</T> <span className="text-[#F28A3C]">2D</span>
          </h1>
          <p className="m-0 text-[12px] text-[#8A97AB]"><T>Router y láser: varias operaciones por pieza</T></p>
        </div>
        <label
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            abrir(e.dataTransfer.files?.[0])
          }}
          className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[12px] border-2 border-dashed border-[#2B3648] p-4 text-center hover:border-[#C2560A] hover:bg-[#C2560A]/5"
        >
          <span className="text-[14px] font-semibold">{archivo ? `${archivo.name} ${tr("(cambiar)")}` : tr("Sube tu DXF o SVG")}</span>
          <span className="text-[11.5px] text-[#8A97AB]"><T>Una capa por operación ayuda · no guardamos tu archivo</T></span>
          <input type="file" accept=".dxf,.svg,image/vnd.dxf,application/dxf,image/svg+xml" className="hidden" onChange={(e) => abrir(e.target.files?.[0])} />
        </label>
        {/* Ronda 4 (dic 2026): sin un DXF propio no se podía probar nada en el celular */}
        {!archivo && (
          <button
            type="button"
            onClick={() => {
              abrir(new File([PIEZA_EJEMPLO_SVG], "placa-ejemplo.svg", { type: "image/svg+xml" }))
              // Confirmación visible: se lleva la vista a la pieza (ronda 7: sólo cambiaba el nombre)
              // Sin brincar hasta abajo: escondía el material y el espesor (ronda 11, Gaby y Héctor);
              // la confirmación es el aviso "Pieza de ejemplo lista"
              setEjemploListo(true)
            }}
            className="min-h-[44px] rounded-[10px] border border-[#2B3648] px-3 py-2 text-[13.5px] font-semibold text-white hover:border-[#C2560A]"
          >
            <T>Probar con una pieza de ejemplo</T>
          </button>
        )}
        {grosorPorConfirmar && (
          <div role="alert" className="rounded-[10px] border border-[#F2B33D] bg-[#F2B33D]/10 p-3 text-[13px] text-[#F7D58A]">
            <b><T>Revisa el grosor antes de calcular.</T></b> <T>El archivo llegó sin grosor y el CAM usa</T> <b>{espesor} mm</b>. <T>Si tu hoja es de otro grosor, cámbialo abajo en Material.</T>
            <button type="button" onClick={() => { setGrosorPorConfirmar(false); setError(null) }} className="mt-2 block min-h-[40px] rounded-[8px] bg-[#F2B33D] px-3 py-2 text-[13px] font-bold text-[#1A1A1A]">
              <T>Sí, mi hoja es de</T> {espesor} mm
            </button>
          </div>
        )}
        <p className="m-0 text-[11.5px] leading-snug text-[#8A97AB]">
          {ejemploListo && archivo && (
            <span className="mb-1 block font-semibold text-[#7BD88F]">✓ <T>Pieza de ejemplo cargada. Revisa la vista y toca «Calcular trayectoria».</T></span>
          )}
          <T>Calcular y ver la trayectoria es gratis y sin cuenta. Descargar el G-code pide tu cuenta gratis: 5 programas al mes.</T>
        </p>
        {archivo && !esSVG && <Interruptor etiqueta="Mover el dibujo al origen (0,0)" activo={origen} cambiar={setOrigen} />}
        {!laser && !plasma && (
          <Interruptor
            etiqueta="Entrar en rampa (cuida la fresa)"
            activo={rampa}
            cambiar={(v) => {
              setRampa(v)
              setPlan(null)
              setGcode(null)
            }}
          />
        )}
        <Interruptor
          etiqueta="Curvas con arcos G2/G3 (programa más corto)"
          activo={arcos}
          cambiar={(v) => {
            setArcos(v)
            setPlan(null)
            setGcode(null)
          }}
        />
        {!plasma && (
          <Interruptor
            etiqueta="Ordenar los cortes (recorrido más corto)"
            activo={ordenOptimo}
            cambiar={(v) => {
              setOrdenOptimo(v)
              setPlan(null)
              setGcode(null)
            }}
          />
        )}
        <ProyectosCam herramienta="2d" obtener={proyectoActual} aplicar={aplicarProyecto} oscuro />

        <Seccion titulo="Máquina">
          <Select valor={maquinaId} cambiar={setMaquinaId}>
            {mias.maquinas.length > 0 && (
              <optgroup label={tr("Mis máquinas")}>
                {mias.maquinas.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nombre}
                  </option>
                ))}
              </optgroup>
            )}
            <optgroup label={tr("Genéricas")}>
              {MAQUINAS_BASE.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nombre}
                </option>
              ))}
            </optgroup>
          </Select>
          <button type="button" onClick={() => setEditar(!editar)} className="self-start text-[12.5px] font-semibold text-[#F28A3C] hover:underline">
            <T>{editar ? "Cerrar mis máquinas y fresas" : "Mis máquinas y fresas"}</T>
          </button>
          {editar && <EditorMias datos={mias} guardar={guardarMias} sesion={sesion} aviso={guardado} />}
          {!laser && !plasma && (
            <>
              <Interruptor etiqueta="Cambiador automático de herramientas (M6)" activo={atc} cambiar={(v) => { setAtc(v); setPlan(null); setGcode(null) }} />
              {atc && <span className="text-[11.5px] leading-snug text-[#8A97AB]"><T>Cada fresa sale con su número T (el de su ficha en «Mis máquinas y fresas»; si no tiene, uno en orden) y M6, sin pausas.</T></span>}
            </>
          )}
        </Seccion>

        <Seccion titulo="Material">
          <Opciones opciones={materiales.map((m) => ({ id: m.id, nombre: m.nombre }))} valor={material} cambiar={setMaterial} columnas={3} />
          <CampoNum etiqueta="Espesor" valor={espesor} cambiar={(v) => { setEspesor(v); setGrosorPorConfirmar(false) }} />
        </Seccion>

        <Seccion titulo="Copias en la hoja" nota="Acomoda varias copias de la pieza para cortarlas en un solo programa. Si la figura lo permite, las encaja volteadas unas en otras para que quepan más.">
          <div className="grid grid-cols-2 gap-2">
            <CampoNum etiqueta="Copias" valor={hoja.copias} cambiar={(v) => { setHoja({ ...hoja, copias: v }); setPlan(null); setGcode(null) }} sufijo="" />
            <CampoNum etiqueta="Separación" valor={hoja.separacion} cambiar={(v) => { setHoja({ ...hoja, separacion: v }); setPlan(null); setGcode(null) }} />
            <CampoNum etiqueta="Hoja: ancho (X)" valor={hoja.ancho} cambiar={(v) => { setHoja({ ...hoja, ancho: v }); setPlan(null); setGcode(null) }} />
            <CampoNum etiqueta="Hoja: largo (Y)" valor={hoja.largo} cambiar={(v) => { setHoja({ ...hoja, largo: v }); setPlan(null); setGcode(null) }} />
          </div>
          <div className="flex flex-col gap-1.5">
            {extras.map((x, k) => (
              <div key={x.id} className="flex items-end gap-2 rounded-[8px] bg-[#1C2431] px-2.5 py-2">
                <span className="min-w-0 flex-1 truncate text-[12.5px] text-white" title={x.nombre}>
                  <T>{x.nombre}</T>
                </span>
                <label className="flex items-center gap-1.5 text-[12px] text-[#8A97AB]">
                  <T>Copias</T>
                  <input
                    inputMode="numeric"
                    value={x.copias}
                    onChange={(e) => { setExtras((l) => l.map((y, j) => (j === k ? { ...y, copias: e.target.value.replace(/\D/g, "").slice(0, 3) } : y))); setPlan(null); setGcode(null) }}
                    className="w-14 rounded-[6px] bg-[#151C27] px-2 py-1 text-[13px] text-white outline-none"
                    aria-label={`Copias de ${x.nombre}`}
                  />
                </label>
                <button type="button" onClick={() => { setExtras((l) => l.filter((_, j) => j !== k)); setPlan(null); setGcode(null) }} className="text-[#8A97AB] hover:text-[#F6C79B]" aria-label={`Quitar ${x.nombre}`}>
                  ✕
                </button>
              </div>
            ))}
            {pieza && extras.length < 12 && (
              <label className="cursor-pointer self-start rounded-[8px] bg-[#2B3648] px-3 py-2 text-[13px] font-semibold text-white hover:bg-[#3A475C]">
                <T>+ Agregar otra pieza a la hoja</T>
                <input type="file" accept=".dxf,.svg,image/vnd.dxf,application/dxf,image/svg+xml" className="hidden" onChange={(e) => { agregarPieza(e.target.files?.[0]); e.target.value = "" }} />
              </label>
            )}
            {extras.length > 0 && <span className="text-[11.5px] leading-snug text-[#8A97AB]"><T>Las operaciones se aplican a todas las piezas: usa los mismos nombres de capa en todos tus dibujos.</T></span>}
          </div>
          {!anidarHojas && acomodo && ((numero(hoja.copias) || 1) > 1 || extras.length > 0) && (
            <span className="text-[12px] leading-snug text-[#C9D2E0]">
              {extras.length === 0 && acomodo.caben > 0 && `Caben ${acomodo.caben} por hoja${acomodo.girada ? " girando la pieza 90°" : ""}. `}
              {variasCopias && acomodo.encajadas && "Las copias que lo permiten van encajadas: una derecha y la siguiente volteada 180°. "}
              {variasCopias && `Se acomodaron ${acomodo.puestas}: ocupan ${Math.round(acomodo.ocupa[0])} × ${Math.round(acomodo.ocupa[1])} mm. La separación debe ser mayor que el diámetro de la fresa.`}
            </span>
          )}
          {!anidarHojas && acomodo?.aviso && <Aviso><T>{acomodo.aviso}</T></Aviso>}
          {avisosDelTablero.map((a) => <Aviso key={a}><T>{a}</T></Aviso>)}
          {registroOn && cajaPieza && avisosRegistro(cajaPieza, centrosRegistro, diamRegistro, proyectoBase).map((a) => <Aviso key={a}><T>{a}</T></Aviso>)}
          {dobleCara && !registroOn && avisosDobleCara(proyectoBase).map((a) => <Aviso key={a}><T>{a}</T></Aviso>)}
          <div className="flex flex-col gap-2 rounded-[10px] border border-[#2B3648] bg-[#0F151E] p-2.5">
            <Interruptor
              etiqueta="Anidar en varias hojas"
              activo={anidarHojas}
              cambiar={(v) => {
                setAnidarHojas(v)
                setHojaVer(0)
                setPlan(null)
                setGcode(null)
              }}
            />
            <span className="text-[11.5px] leading-snug text-[#8A97AB]">
              <T>Separa las piezas que vengan juntas en tu archivo, suma las copias y las otras piezas, y las reparte en todas las hojas que hagan falta, girándolas si conviene.</T>
            </span>
            {anidarHojas && anidado && (
              <>
                <p className="m-0 rounded-[8px] bg-[#C2560A]/10 px-2.5 py-2 text-[12px] leading-snug text-[#F2D29B]">
                  <T>{anidado.totalPiezas}</T> <T>piezas en</T> <b className="text-white"><T>{anidado.hojas.length}</T> <T>{anidado.hojas.length === 1 ? "hoja" : "hojas"}</T></b> <T>de</T> {numero(hoja.ancho) || 1220} × {numero(hoja.largo) || 2440} <T>mm · aprovechamiento</T><T>{" "}</T>
                  <b className="text-white">{Math.round(anidado.aprovechamiento * 100)}%</b>
                  {Math.abs(anidado.aprovechamientoReal - anidado.aprovechamiento) >= 0.01 && <> · <T>material real</T> <b className="text-white">{Math.round(anidado.aprovechamientoReal * 100)}%</b></>}
                  {avisosAnidado.length > 0 && <span className="mt-1 block text-[#F6B8AE]">{avisosAnidado.slice(0, 3).map((a, i) => <span key={i} className="block">{a}</span>)}</span>}
                  {anidado.noCaben.length > 0 && <span className="mt-1 block text-[#F6B8AE]"><T>No caben en la hoja:</T> <T>{anidado.noCaben.slice(0, 3).join(", ")}</T>.</span>}
                </p>
                {anidado.hojas.length > 1 && (
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[12px] text-[#C9D2E0]"><T>Hoja que se calcula (un G-code por hoja):</T></span>
                    <div className="flex flex-wrap gap-1.5">
                      {anidado.hojas.map((h, i) => (
                        <button
                          key={i}
                          type="button"
                          aria-pressed={hojaActual === i}
                          onClick={() => {
                            setHojaVer(i)
                            setPlan(null)
                            setGcode(null)
                          }}
                          className={`rounded-[8px] px-2.5 py-1 text-[12px] font-semibold ${hojaActual === i ? "bg-[#C2560A] text-white" : "bg-[#1C2431] text-[#C9D2E0] hover:bg-[#243045]"}`}
                        >
                          <T>Hoja</T> {i + 1} · <T>{h.colocaciones.length}</T>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </Seccion>

        <Seccion titulo="Operaciones" nota="Se hacen en este orden. Elige la capa del dibujo que usa cada una.">
          <div className="flex flex-col gap-1.5 rounded-[10px] bg-[#151C27] p-2.5">
            <span className="text-[12px] font-semibold text-[#C9D2E0]"><T>Plantillas</T></span>
            {plantillas.length > 0 && (
              <div className="flex gap-1.5">
                <Select
                  valor=""
                  cambiar={(v) => {
                    const t = plantillas.find((x) => x.nombre === v)
                    if (!t) return
                    setMaterial(t.material)
                    setEspesor(t.espesor); setGrosorPorConfirmar(false)
                    setOps(t.ops.map((o) => ({ ...nuevaOp(o.tipo, t.espesor), ...o, id: `op${Math.random().toString(36).slice(2, 8)}` })))
                    setPlan(null)
                    setGcode(null)
                  }}
                >
                  <option value="">{tr("Usar una plantilla…")}</option>
                  {plantillas.map((t) => (
                    <option key={t.nombre} value={t.nombre}>
                      {t.nombre}
                    </option>
                  ))}
                </Select>
              </div>
            )}
            <div className="flex gap-1.5">
              <input value={nombrePlantilla} onChange={(e) => setNombrePlantilla(e.target.value.slice(0, 50))} placeholder={`Ej. ${MATERIALES.find((m) => m.id === material)?.nombre || "MDF"} ${espesor} con compresión 1/4″`} className="min-w-0 flex-1 rounded-[8px] bg-[#1C2431] px-2.5 py-1.5 text-[12.5px] text-white outline-none placeholder:text-[#5B6880]" />
              <button
                type="button"
                onClick={() => {
                  const nombre = nombrePlantilla.trim()
                  if (!nombre) return
                  const t: Plantilla = { nombre, material, espesor, ops: ops.map(({ id: _id, ...o }) => o) }
                  guardarPlantillas([t, ...plantillas.filter((x) => x.nombre !== nombre)])
                  setNombrePlantilla("")
                }}
                className="shrink-0 rounded-[8px] bg-[#1C2431] px-2.5 py-1.5 text-[12.5px] font-semibold text-white hover:bg-[#243045]"
              >
                <T>Guardar</T>
              </button>
            </div>
            <span className="text-[11px] leading-snug text-[#8A97AB]"><T>Guarda el material, el espesor y estas operaciones (fresas, profundidades, avances) para usarlos con otro archivo.</T></span>
            {plantillas.length > 0 && (
              <button type="button" onClick={() => { if (confirm("¿Borrar todas tus plantillas?")) guardarPlantillas([]) }} className="self-start text-[11px] text-[#8A97AB] hover:text-[#F28A3C]">
                <T>Borrar plantillas</T>
              </button>
            )}
          </div>
          {dobleCara && (
            <div data-testid="doble-cara" className="flex flex-col gap-1.5 rounded-[10px] border border-[#F28A3C]/50 bg-[#F28A3C]/10 p-2.5">
              <div className="flex items-center gap-2">
                <b className="text-[12.5px] text-white"><T>Doble cara · vas a maquinar la</T></b>
                <div className="flex gap-1" role="group" aria-label={tr("Cara que vas a maquinar")}>
                  {(["A", "B"] as Cara[]).map((c) => (
                    <button key={c} type="button" data-testid={`cara-${c}`} aria-pressed={cara === c} onClick={() => { setCara(c); setPlan(null); setGcode(null); setMovimientos([]); setVista("pieza") }} className={`whitespace-nowrap min-h-[30px] rounded-[6px] border px-2.5 text-[12.5px] font-bold ${cara === c ? "border-[#F28A3C] bg-[#F28A3C] text-white" : "border-[#2B3648] bg-[#0D1015] text-white/80"}`}>
                      <T>Cara</T> {c}
                    </button>
                  ))}
                </div>
              </div>
              <span className="text-[11.5px] leading-snug text-[#C5CEDB]">
                <T>{cara === "A"
                  ? "Todo se dibuja visto desde la cara A. Aquí sólo entran las operaciones marcadas «Cara A»."
                  : volteo === "horizontal"
                    ? "El dibujo ya está reflejado de izquierda a derecha, como queda al voltear el tablero igual que la página de un libro. Sólo entran las operaciones marcadas «Cara B»."
                    : "El dibujo ya está reflejado de abajo hacia arriba, como queda al voltear el tablero hacia ti. Sólo entran las operaciones marcadas «Cara B»."}</T>{" "}
                <T>Cero Z de esta cara:</T> <b className="text-white"><T>{ceroZ === "cama" ? "cama de la máquina" : "superficie del material"}</T></b><T>{". "}</T>
                <T>El volteo y el cero Z de la cara B se cambian en «Configuración del material».</T>
              </span>
              <div data-testid="registro">
                <Interruptor etiqueta="Barrenos de registro (pernos para alinear las dos caras)" activo={registro.on} cambiar={(v) => { setRegistro((r) => ({ ...r, on: v })); setPlan(null); setGcode(null) }} />
              </div>
              {registro.on && (
                <>
                  <div className="grid grid-cols-3 gap-2">
                    <CampoNum etiqueta="Ø del perno" valor={registro.diametro} cambiar={(v) => setRegistro((r) => ({ ...r, diametro: v }))} />
                    <CampoNum etiqueta="Separación de la pieza" valor={registro.margen} cambiar={(v) => setRegistro((r) => ({ ...r, margen: v }))} />
                    <CampoNum etiqueta="Entra en la cama" valor={registro.cama} cambiar={(v) => setRegistro((r) => ({ ...r, cama: v }))} />
                  </div>
                  <span className="text-[11.5px] leading-snug text-[#C5CEDB]">
                    <T>{cara === "A"
                      ? "Este programa empieza barrenando 2 agujeros que atraviesan el tablero y entran en la cama. Usa una fresa o broca del diámetro del perno."
                      : "Antes de correr este programa: mete los pernos en los 2 agujeros de la cama y ensarta el tablero ya volteado. No muevas el cero X/Y."}</T>{" "}
                    <T>Los dos van sobre la línea de volteo y a distinta distancia de la pieza: si volteas el tablero al revés, no entran.</T>
                  </span>
                </>
              )}
            </div>
          )}
          {ops.map((o, i) => {
            const info = catalogo.find((c) => c.id === o.tipo)
            const router = !o.tipo.startsWith("laser") && !o.tipo.startsWith("plasma")
            const esPlasma = o.tipo.startsWith("plasma")
            return (
              <div key={o.id} className="flex flex-col gap-2 rounded-[10px] border border-[#2B3648] bg-[#151C27] p-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#C2560A] text-[11px] font-bold">{i + 1}</span>
                  <select
                    value={o.tipo}
                    onChange={(e) => cambiarOp(i, { ...nuevaOp(e.target.value as TipoOp, espesor), id: o.id, capa: o.capa, cara: o.cara ?? "A" })}
                    className="min-w-0 flex-1 rounded-[6px] bg-transparent text-[13px] font-semibold text-white outline-none"
                    aria-label={tr("Tipo de operación")}
                  >
                    {catalogo.map((c) => (
                      <option key={c.id} value={c.id} className="bg-[#1C2431]">
                        {tr(c.nombre)}
                      </option>
                    ))}
                  </select>
                  <button type="button" onClick={() => moverOp(i, -1)} disabled={i === 0} className="px-1 text-[#8A97AB] hover:text-white disabled:opacity-30" aria-label={tr("Subir")}>
                    ↑
                  </button>
                  <button type="button" onClick={() => moverOp(i, 1)} disabled={i === ops.length - 1} className="px-1 text-[#8A97AB] hover:text-white disabled:opacity-30" aria-label={tr("Bajar")}>
                    ↓
                  </button>
                  <button type="button" onClick={() => setOps((l) => l.filter((_, j) => j !== i))} className="px-1 text-[#F6B8AE] hover:text-white" aria-label={tr("Quitar")}>
                    ✕
                  </button>
                </div>
                {info && <span className="text-[11.5px] text-[#8A97AB]"><T>{info.nota}</T></span>}
                {dobleCara && (
                  <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#C5CEDB]">
                    <T>Se hace en la</T>
                    {(["A", "B"] as Cara[]).map((c) => (
                      <button key={c} type="button" aria-pressed={(o.cara ?? "A") === c} onClick={() => cambiarOp(i, { cara: c })} className={`whitespace-nowrap min-h-[26px] rounded-[6px] border px-2 font-semibold ${(o.cara ?? "A") === c ? "border-[#F28A3C] bg-[#F28A3C]/20 text-white" : "border-[#2B3648] bg-[#0D1015] text-white/70"}`}>
                        <T>Cara</T> {c}
                      </button>
                    ))}
                    {(o.cara ?? "A") !== cara && <span className="text-[11.5px] text-[#8A97AB]"><T>(no entra en este programa)</T></span>}
                  </div>
                )}
                <Select etiqueta="Capa" valor={o.capa} cambiar={(v) => cambiarOp(i, { capa: v })}>
                  <option value="">{tr("Todas las capas")}</option>
                  {capas.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
                {router ? (
                  <>
                    <Select
                      etiqueta="Herramienta"
                      valor=""
                      cambiar={(v) => {
                        const fr = fresas.find((x) => x.id === v)
                        if (fr)
                          cambiarOp(i, {
                            diametro: String(fr.diametro),
                            angulo: String(fr.angulo),
                            pasada: sinCero(fr.pasada),
                            traslape: sinCero(fr.traslape),
                            rpm: sinCero(fr.rpm),
                            avance: sinCero(fr.avance),
                            penetracion: sinCero(fr.penetracion),
                            fresa: fr.nombre,
                            largoCorte: fr.largoCorte || 0,
                            numero: fr.numero || undefined,
                            refrigerante: fr.refrigerante && fr.refrigerante !== "ninguno" ? fr.refrigerante : undefined,
                            ajuste: fr.registroAjuste || undefined,
                          })
                      }}
                    >
                      <option value="">{o.fresa ? tr(o.fresa) : esV(o.tipo) ? `V ${o.angulo}° · Ø${o.diametro}` : `Ø${o.diametro} mm`} {tr("(cambiar…)")}</option>
                      {porGrupo(fresas.filter((x) => (esV(o.tipo) ? x.tipo === "v" : x.tipo !== "v" && x.tipo !== "broca"))).map(([g, lista]) => (
                        <optgroup key={g} label={tr(g || "Sin grupo")}>
                          {lista.map((x) => (
                            <option key={x.id} value={x.id}>
                              {tr(x.nombre)}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </Select>
                    <div className="grid grid-cols-2 gap-2">
                      <CampoNum etiqueta={esV(o.tipo) ? "Ø de la V" : "Ø fresa"} valor={o.diametro} cambiar={(v) => cambiarOp(i, { diametro: v, fresa: "", largoCorte: 0, numero: undefined, refrigerante: undefined, ajuste: undefined })} />
                      {o.tipo !== "chaflan" && !(o.tipo === "prisma" && o.prismaCompleto !== false) && <CampoNum etiqueta={o.tipo === "grabado_v" || o.tipo === "puntos_v" || o.tipo === "foto_v" ? "Prof. máxima" : o.tipo === "planeado" ? "Cuánto rebajar" : "Profundidad"} valor={o.profundidad} cambiar={(v) => cambiarOp(i, { profundidad: v })} />}
                      {esV(o.tipo) && <CampoNum etiqueta="Ángulo" valor={o.angulo} cambiar={(v) => cambiarOp(i, { angulo: v })} sufijo="°" />}
                    </div>
                    {!esV(o.tipo) && o.largoCorte > 0 && numero(o.profundidad) > o.largoCorte && (
                      <span className="rounded-[8px] bg-[#2a1a0c] px-2.5 py-1.5 text-[12px] leading-snug text-[#F6C79B]">
                        <T>La profundidad es mayor que el largo de corte de esta fresa (</T><T>{o.largoCorte}</T> <T>mm): el zanco rozaría el material.</T>
                      </span>
                    )}
                    {o.tipo === "foto_v" && (
                      <span data-testid="nota-foto-v" className="text-[11.5px] leading-snug text-[#8A97AB]">
                        <T>La V recorre el centro de cada línea y sube o baja para que el surco mida lo que la línea en cada punto. Las líneas se generan en Diseñar → Crear → Foto tallada. Si giras el dibujo, se tallan igual.</T>
                      </span>
                    )}
                    {o.tipo === "puntos_v" && (
                      <span data-testid="nota-semitono" className="text-[11.5px] leading-snug text-[#8A97AB]">
                        <T>Cada círculo del dibujo es un piquete: la V baja justo lo necesario para que el punto mida lo que el círculo. Si un punto pide más que la profundidad máxima o que el ancho de la V, sale más chico y te lo aviso. Los puntos se generan en Diseñar → Crear → Foto tallada.</T>
                      </span>
                    )}
                    {o.tipo === "grabado_v" && (
                      <>
                        <Interruptor etiqueta="Vaciar el fondo con fresa recta" activo={!!o.vFondo} cambiar={(v) => cambiarOp(i, { vFondo: v })} />
                        {o.vFondo && <CampoNum etiqueta="Ø de la fresa recta" valor={o.diamFondo ?? "6"} cambiar={(v) => cambiarOp(i, { diamFondo: v })} />}
                        <span className="text-[11.5px] leading-snug text-[#8A97AB]">
                          <T>{o.vFondo
                            ? "Primero la fresa recta vacía el centro hasta la profundidad máxima; después la V hace las paredes y los rincones donde la recta no cupo. Son dos herramientas: el programa pide el cambio."
                            : "En letras y figuras anchas la V sola deja surcos en el fondo. Enciéndelo para que el fondo quede plano."}</T>
                        </span>
                      </>
                    )}
                    {o.tipo === "prisma" && (
                      <>
                        <Interruptor etiqueta="Prisma completo (lomo afilado)" activo={o.prismaCompleto !== false} cambiar={(v) => cambiarOp(i, { prismaCompleto: v })} />
                        <span className="text-[11.5px] leading-snug text-[#8A97AB]">
                          <T>{o.prismaCompleto !== false
                            ? "El programa mide el trazo más ancho de tus letras y baja la V lo justo para que los dos biseles se encuentren en una cresta. La profundidad sale en el resultado."
                            : "La V baja lo que captures. Si es menos de lo necesario, los trazos anchos quedan con la cima plana."}</T>{" "}
                          <T>La punta de la V sigue la orilla de cada letra: el material de alrededor se rebaja aparte, con un cajeado.</T>
                        </span>
                      </>
                    )}
                    {o.tipo === "planeado" && (
                      <>
                        <div className="grid grid-cols-2 gap-2">
                          <CampoNum etiqueta="Ángulo de las pasadas" valor={o.anguloPasadas ?? "0"} cambiar={(v) => cambiarOp(i, { anguloPasadas: v })} sufijo="°" />
                        </div>
                        <Interruptor etiqueta="Llegar hasta la orilla del área" activo={o.pasarBorde !== false} cambiar={(v) => cambiarOp(i, { pasarBorde: v })} />
                        <span className="text-[11.5px] leading-snug text-[#8A97AB]">
                          <T>{o.pasarBorde !== false
                            ? "Dibuja un rectángulo del tamaño del área a rectificar. La fresa sale medio diámetro por fuera de ese rectángulo: revisa que no haya prensas ni topes en la orilla."
                            : "La fresa se queda dentro del rectángulo: queda un escalón en la orilla. Úsalo cuando hay prensas o topes pegados al borde."}</T><T>{" "}</T>
                          <T>Ángulo 0 = pasadas a lo largo de X; 90 = a lo largo de Y. El traslape entre pasadas se cambia en los parámetros de corte.</T>
                        </span>
                      </>
                    )}
                    {o.tipo === "chaflan" && (() => {
                      const medio = Math.tan(((Math.min(150, Math.max(10, numero(o.angulo) || 90)) / 2) * Math.PI) / 180)
                      const fondo = ((numero(o.anchoChaflan ?? "2") || 0) + Math.max(0, numero(o.puntaAfuera ?? "0") || 0)) / medio
                      return (
                        <>
                          <div className="grid grid-cols-2 gap-2">
                            <CampoNum etiqueta="Ancho del bisel" valor={o.anchoChaflan ?? "2"} cambiar={(v) => cambiarOp(i, { anchoChaflan: v })} />
                            <CampoNum etiqueta="Punta fuera de la línea" valor={o.puntaAfuera ?? "0"} cambiar={(v) => cambiarOp(i, { puntaAfuera: v })} />
                          </div>
                          <span className="text-[11.5px] leading-snug text-[#8A97AB]">
                            <T>La V baja</T> <b className="text-[#E6ECF5]">{fondo.toFixed(2)} mm</b><T>{". "}</T>
                            <T>Con la punta fuera de la línea (0.5 a 1 mm) corta el filo de la V y no la punta, y el bisel sale más limpio; haz antes el corte de la pieza para que la punta vaya en el aire.</T>
                          </span>
                        </>
                      )
                    })()}
                    {o.tipo === "acanalado" && <CampoNum etiqueta="Largo de la rampa en cada punta" valor={o.rampa} cambiar={(v) => cambiarOp(i, { rampa: v })} />}
                    {o.tipo === "textura" && (
                      <div className="grid grid-cols-2 gap-2">
                        <CampoNum etiqueta="Separación entre surcos" valor={o.sepTextura} cambiar={(v) => cambiarOp(i, { sepTextura: v })} />
                        <CampoNum etiqueta="Largo de cada onda" valor={o.onda} cambiar={(v) => cambiarOp(i, { onda: v })} />
                        <CampoNum etiqueta="Ángulo de los surcos" valor={o.anguloTextura} cambiar={(v) => cambiarOp(i, { anguloTextura: v })} sufijo="°" />
                      </div>
                    )}
                    {o.tipo === "roscado" && (
                      <>
                        <CampoNum etiqueta="Paso de la rosca (M6 = 1, M8 = 1.25, M10 = 1.5)" valor={o.paso} cambiar={(v) => cambiarOp(i, { paso: v })} />
                        <Interruptor etiqueta="Rosca exterior (sobre un perno)" activo={o.roscaExt} cambiar={(v) => cambiarOp(i, { roscaExt: v })} />
                        <Interruptor etiqueta="Rosca izquierda" activo={o.roscaIzq} cambiar={(v) => cambiarOp(i, { roscaIzq: v })} />
                        <span className="text-[11.5px] leading-snug text-[#8A97AB]">
                          <T>{o.roscaExt
                            ? "Dibuja el círculo con el diámetro nominal de la rosca (M10 = círculo de 10 mm). El perno ya debe estar cilindrado a ese diámetro y con el material de alrededor retirado: la fresa baja por fuera, a un lado del perno."
                            : "Dibuja el círculo con el diámetro nominal de la rosca (M10 = círculo de 10 mm) y haz antes el barreno previo (diámetro nominal menos el paso)."}</T><T>{" "}</T>
                          <T>En "Ø fresa" va el diámetro de corte de tu fresa de roscar de un solo perfil.</T>
                        </span>
                      </>
                    )}
                    {o.tipo === "incrustacion_macho" && <CampoNum etiqueta="Holgura para que embone" valor={o.holgura} cambiar={(v) => cambiarOp(i, { holgura: v })} />}
                    {(o.tipo === "incrustacion_hembra" || o.tipo === "incrustacion_macho") && (
                      <span className="text-[11.5px] leading-snug text-[#8A97AB]"><T>Usa la misma figura y el mismo diámetro de fresa en la caja y en la pieza: las esquinas de la pieza salen redondeadas igual que las de la caja.</T></span>
                    )}
                    {CON_PESTANAS.includes(o.tipo) && <Interruptor etiqueta="Pestañas" activo={o.pestanas} cambiar={(v) => cambiarOp(i, { pestanas: v })} />}
                    {CON_PESTANAS.includes(o.tipo) && o.pestanas && (
                      <>
                        <CampoNum etiqueta="Cuántas pestañas" valor={o.numPestanas} cambiar={(v) => cambiarOp(i, { numPestanas: v })} sufijo="" />
                        <CampoNum etiqueta="Largo de cada pestaña" valor={o.largoPestana} cambiar={(v) => cambiarOp(i, { largoPestana: v })} />
                        <CampoNum etiqueta="Alto de cada pestaña" valor={o.altoPestana} cambiar={(v) => cambiarOp(i, { altoPestana: v })} />
                      </>
                    )}
                    {CON_PESTANAS.includes(o.tipo) && o.tipo !== "incrustacion_macho" && (
                      <div data-testid="piel-cebolla" className="flex flex-col gap-1">
                        <CampoNum etiqueta="Piel de cebolla en piezas chicas" valor={o.piel ?? ""} cambiar={(v) => cambiarOp(i, { piel: v })} />
                        <span className="text-[11.5px] leading-snug text-[#8A97AB]"><T>A las piezas de menos de 0.12 m² se les deja esta lámina (0.4 mm es lo usual) y se sueltan en la última pasada, sin pestañas. Vacío o 0 = apagada.</T></span>
                      </div>
                    )}
                    {CON_ALIVIO.includes(o.tipo) && maquina.tipo !== "laser" && (
                      <div className="flex flex-col gap-1">
                        <span className="text-[12px] text-[#C9D2E0]"><T>Esquinas interiores</T></span>
                        <Opciones
                          opciones={[
                            { id: "ninguno", nombre: "Redondas" },
                            { id: "hueso", nombre: "Hueso" },
                            { id: "t", nombre: "En T" },
                          ]}
                          valor={o.alivio || "ninguno"}
                          cambiar={(v) => cambiarOp(i, { alivio: v as Op["alivio"] })}
                          columnas={3}
                        />
                        <span className="text-[11.5px] leading-snug text-[#8A97AB]"><T>La fresa redonda no llega a las esquinas a escuadra. Con el alivio entra hasta el fondo y las piezas embonan (cajas, espigas, uniones de dedos).</T></span>
                      </div>
                    )}
                    {CON_ACABADO.includes(o.tipo) && (
                      <>
                        <Interruptor etiqueta="Desbaste + pasada de acabado" activo={o.acabado} cambiar={(v) => cambiarOp(i, { acabado: v })} />
                        {o.acabado && <CampoNum etiqueta="Material que deja el desbaste" valor={o.sobre} cambiar={(v) => cambiarOp(i, { sobre: v })} />}
                      </>
                    )}
                    <details className="rounded-[8px] bg-[#151C27] px-2.5 py-2">
                      <summary className="cursor-pointer text-[12px] text-[#C9D2E0]">
                        <T>Parámetros de corte</T><T>{[o.pasada, o.rpm, o.avance, o.penetracion, o.traslape].some((v) => numero(v) > 0) ? " · propios" : " · automáticos por material"}</T>
                      </summary>
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        <CampoNum etiqueta="Prof. por pasada" valor={o.pasada} cambiar={(v) => cambiarOp(i, { pasada: v })} />
                        {o.tipo === "cajeado" && <CampoNum etiqueta="Traslape" valor={o.traslape} cambiar={(v) => cambiarOp(i, { traslape: v })} sufijo="%" />}
                        <CampoNum etiqueta="Husillo" valor={o.rpm} cambiar={(v) => cambiarOp(i, { rpm: v })} sufijo="rpm" />
                        <CampoNum etiqueta="Avance" valor={o.avance} cambiar={(v) => cambiarOp(i, { avance: v })} sufijo="mm/min" />
                        <CampoNum etiqueta="Bajada" valor={o.penetracion} cambiar={(v) => cambiarOp(i, { penetracion: v })} sufijo="mm/min" />
                      </div>
                      <p className="m-0 mt-1.5 text-[11.5px] leading-snug text-[#8A97AB]"><T>Deja un campo vacío para usar el valor recomendado para el material.</T></p>
                    </details>
                  </>
                ) : esPlasma ? (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <CampoNum etiqueta="Velocidad de corte" valor={o.velocidad} cambiar={(v) => cambiarOp(i, { velocidad: v })} sufijo="mm/min" />
                      <CampoNum etiqueta="Ancho de corte (kerf)" valor={o.kerf ?? ""} cambiar={(v) => cambiarOp(i, { kerf: v })} />
                      <CampoNum etiqueta="Altura de perforación" valor={o.alturaPerf ?? ""} cambiar={(v) => cambiarOp(i, { alturaPerf: v })} />
                      <CampoNum etiqueta="Altura de corte" valor={o.alturaCorte ?? ""} cambiar={(v) => cambiarOp(i, { alturaCorte: v })} />
                      <CampoNum etiqueta="Retardo de perforación" valor={o.retardo ?? ""} cambiar={(v) => cambiarOp(i, { retardo: v })} sufijo="s" />
                      <CampoNum etiqueta="Largo de la entrada" valor={o.largoEntrada ?? ""} cambiar={(v) => cambiarOp(i, { largoEntrada: v })} />
                    </div>
                    <Select etiqueta="Entrada" valor={o.entrada || "arco"} cambiar={(v) => cambiarOp(i, { entrada: v as Op["entrada"] })}>
                      <option value="arco">{tr("En arco (recomendada)")}</option>
                      <option value="recta">{tr("Recta a 45°")}</option>
                      <option value="ninguna">{tr("Perforar sobre la línea")}</option>
                    </Select>
                    <Select etiqueta="Salida" valor={o.salida || "arco"} cambiar={(v) => cambiarOp(i, { salida: v as Op["salida"] })}>
                      <option value="arco">{tr("En arco")}</option>
                      <option value="sobrecorte">{tr("Seguir 2 mm sobre el corte")}</option>
                      <option value="ninguna">{tr("Apagar al cerrar")}</option>
                    </Select>
                    <Select etiqueta="Lado bueno del corte" valor={o.ladoBueno || "derecha"} cambiar={(v) => cambiarOp(i, { ladoBueno: v as Op["ladoBueno"] })}>
                      <option value="derecha">{tr("Derecha (lo más común)")}</option>
                      <option value="izquierda">{tr("Izquierda")}</option>
                    </Select>
                    <p className="m-0 text-[11.5px] leading-snug text-[#8A97AB]"><T>Deja vacíos el retardo y el largo de la entrada para que se calculen según el espesor. Sin control automático de altura (THC): el cero de Z es la cara de la lámina y debe estar plana. Prueba siempre en una lámina de desecho.</T></p>
                  </>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <CampoNum etiqueta="Potencia" valor={o.potencia} cambiar={(v) => cambiarOp(i, { potencia: v })} sufijo="%" />
                    <CampoNum etiqueta="Velocidad" valor={o.velocidad} cambiar={(v) => cambiarOp(i, { velocidad: v })} sufijo="mm/min" />
                    <CampoNum etiqueta="Pasadas" valor={o.pasadas} cambiar={(v) => cambiarOp(i, { pasadas: v })} sufijo="" />
                    {o.tipo === "laser_relleno" && <CampoNum etiqueta="Separación" valor={o.separacion} cambiar={(v) => cambiarOp(i, { separacion: v })} />}
                  </div>
                )}
              </div>
            )
          })}
          {ops.length < 12 && (
            <button
              type="button"
              onClick={() => setOps((l) => [...l, nuevaOp(laser ? "laser_linea" : plasma ? "plasma_corte" : "cajeado", espesor)])}
              className="rounded-[8px] border border-dashed border-[#3A4A63] px-3 py-2 text-[13px] font-semibold text-[#C9D2E0] hover:border-[#C2560A] hover:text-white"
            >
              <T>+ Agregar operación</T>
            </button>
          )}
        </Seccion>

        <button
          type="button"
          onClick={generar}
          disabled={trabajando || !archivo}
          className="sticky bottom-[calc(12px+env(safe-area-inset-bottom))] z-20 inline-flex items-center justify-center gap-2 rounded-[10px] bg-[#C2560A] px-4 py-3 text-[14px] font-bold text-white shadow-lg hover:bg-[#A84A08] disabled:opacity-50 lg:static lg:shadow-none"
          aria-busy={trabajando}
        >
          {trabajando && <span aria-hidden className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
          <T>{trabajando ? "Calculando…" : "Calcular trayectoria"}</T>
        </button>
        {error && (
          <Aviso tipo="error">
            <b><T>{error.mensaje}</T></b> <T>{error.remedio}</T>
          </Aviso>
        )}
      </aside>

      {/* Vista */}
      <section id="cam2d-vista" className="relative flex min-h-[60vh] flex-1 scroll-mt-16 flex-col">
        {/* Pestañas que caben en 360 px (ronda 11: "Material quitado" se partía) */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-[#1F2937] bg-[#0F141C] px-3 py-2 text-[12.5px]">
          {(["pieza", "trayectoria", ...(laser || plasma ? [] : (["material"] as const))] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setVista(v)}
              disabled={v !== "pieza" && !gcode}
              aria-pressed={vista === v}
              className={`whitespace-nowrap rounded-[7px] px-2.5 py-1 font-semibold disabled:opacity-40 ${vista === v ? "bg-[#243045] text-white ring-1 ring-[#C2560A]" : "text-[#8A97AB] hover:text-white"}`}
            >
              <T>{v === "pieza" ? "Pieza" : v === "trayectoria" ? "Trayectoria" : "Material quitado"}</T>
            </button>
          ))}
          {vista === "pieza" && capas.length > 1 && (
            <span className="ml-2 flex flex-wrap gap-2 text-[11.5px] text-[#8A97AB]">
              {capas.map((c, i) => (
                <span key={c} className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full" style={{ background: tinta(COLORES_CAPA[i % COLORES_CAPA.length]) }} />
                  <T>{c}</T>
                </span>
              ))}
            </span>
          )}
          {completa && (
            <button type="button" data-testid="solo-vista" aria-pressed={soloVista} onClick={() => setSoloVista((v) => !v)} title={tr(soloVista ? "Mostrar los ajustes y el resultado (F9)" : "Sólo la vista: esconde los ajustes y el resultado para ver la pieza en grande (F9)")} className={`ml-2 hidden whitespace-nowrap rounded-[7px] px-2.5 py-1 font-semibold lg:block ${soloVista ? "bg-[#F07A1A] text-white" : "bg-[#1A2230] text-[#C5CEDB] hover:text-white"}`}>
              <T>{soloVista ? "Mostrar paneles" : "Sólo la vista"}</T>
            </button>
          )}
          {plan && (
            <span className="ml-auto flex flex-wrap gap-1.5 whitespace-nowrap">
              <span className="rounded-full border border-[#1F5A3A] px-2 py-0.5 text-[11px] text-[#9BE3B8]">
                <T>{plan.operaciones.length}</T> <T>{plan.operaciones.length === 1 ? "operación" : "operaciones"}</T>
              </span>
              {plan.advertencias.length > 0 && (
                <span className="rounded-full border border-[#6a3a14] px-2 py-0.5 text-[11px] text-[#F28A3C]">
                  <T>{plan.advertencias.length}</T> <T>{plan.advertencias.length === 1 ? "aviso" : "avisos"}</T>
                </span>
              )}
            </span>
          )}
        </div>
        <div className="hoja-estudio relative flex-1 overflow-hidden [touch-action:pan-y]">
          {lienzo ? (
            <svg viewBox={`0 0 ${f2(lienzo.W)} ${f2(lienzo.H)}`} className="absolute inset-0 h-full w-full p-6" role="img" aria-label={vista === "pieza" ? "Vista de la pieza" : "Trayectoria de la herramienta"}>
              {lienzo.lineas.map((c, i) => (
                <polyline
                  key={i}
                  points={c.pts.map(([x, y]) => `${X(x)},${Y(y)}`).join(" ")}
                  fill={c.relleno || "none"}
                  stroke={tinta(c.color)}
                  strokeWidth={c.ancho}
                  strokeDasharray={c.dash}
                  vectorEffect={c.real ? undefined : "non-scaling-stroke"}
                  strokeLinejoin="round"
                  strokeLinecap={c.real ? "round" : undefined}
                />
              ))}
              {lienzo.punta && <circle cx={X(lienzo.punta[0])} cy={Y(lienzo.punta[1])} r={Math.max(lienzo.W, lienzo.H) / 120} fill="#FFFFFF" />}
            </svg>
          ) : (
            <div className="absolute inset-0 grid place-items-center p-6 text-center text-[14px] text-[#8A97AB]">
              <T>Sube un DXF o SVG para ver tu pieza. Luego arma las operaciones, calcula y simula el corte.</T>
            </div>
          )}
        </div>
        {/* Reproductor debajo del lienzo: así no tapa la pieza */}
          {vista !== "pieza" && gcode && (
            <div className="flex border-x-0 border-b-0 items-center gap-3 border-t border-[#2B3648] bg-[#111722] px-3 py-2 text-[12px] text-[#8A97AB]">
              <button
                type="button"
                onClick={() => {
                  if (avance >= 1) setAvance(0)
                  setCorriendo(!corriendo)
                }}
                className="grid h-7 w-7 place-items-center rounded-full bg-[#C2560A] text-white"
                aria-label={corriendo ? "Pausar simulación" : "Simular corte"}
              >
                <T>{corriendo ? "❚❚" : "▶"}</T>
              </button>
              <input
                type="range"
                min={0}
                max={1000}
                value={Math.round(avance * 1000)}
                onChange={(e) => {
                  setCorriendo(false)
                  setAvance(Number(e.target.value) / 1000)
                }}
                className="flex-1 accent-[#F07A1A]"
                aria-label="Avance de la simulación"
              />
              <span className="tabular-nums">
                {reloj(minutos * avance)} / {reloj(minutos)}
              </span>
            </div>
          )}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-[#1F2937] bg-[#0F141C] px-4 py-2 text-[12.5px] text-[#8A97AB]">
          <ResumenProyecto />
          {lienzo && (
            <span>
              <T>Pieza:</T> <b className="text-white">{Math.round(lienzo.pieza?.[0] ?? lienzo.ancho)} × {Math.round(lienzo.pieza?.[1] ?? lienzo.alto)} <T>mm</T></b>
              {vista !== "pieza" && (
                <span> · <T>{vista === "material" ? "Hoja mínima (con margen de fresa):" : "Área de corte (incluye la fresa):"}</T> {Math.round(lienzo.ancho)} × {Math.round(lienzo.alto)} <T>mm</T></span>
              )}
            </span>
          )}
          {dibujo && (
            <span>
              <T>Trazos:</T> <b className="text-white"><T>{dibujo.trazos.length}</T></b> <T>· Capas:</T> <b className="text-white"><T>{capas.length}</T></b>
            </span>
          )}
          <span><T>Unidades: mm</T></span>
          <span><T>Origen:</T> <T>{origen || esSVG ? (sobreTablero ? `${NOMBRE_ORIGEN_XY[origenXY]} del tablero` : origenXY === "ai" ? "esquina inferior izquierda de la pieza" : NOMBRE_ORIGEN_XY[origenXY]) : "el del archivo"}</T><T>{!laser && !plasma && ceroZ === "cama" ? ", Z0 en la cama" : ", cara superior"}</T></span>
        </div>
      </section>

      {/* Resultado */}
      <aside className={`${sinPaneles ? "lg:hidden" : ""} ${completa ? "lg:top-0 lg:max-h-[100dvh]" : "lg:top-14 lg:max-h-[calc(100dvh-3.5rem)]"} flex w-full flex-col gap-4 border-t border-[#1F2937] bg-[#111722] p-4 lg:sticky lg:w-[300px] lg:shrink-0 lg:overflow-y-auto lg:border-l lg:border-t-0`}>
        <Seccion titulo="Resultado">
          {plan ? (
            <>
              <div className="rounded-[12px] bg-[#1C2431] p-3">
                <span className="block text-[11px] uppercase tracking-wide text-[#8A97AB]"><T>{tiempoReal ? "Tiempo real estimado" : "Tiempo estimado"}</T></span>
                <span data-testid="tiempo-2d" className="text-[26px] font-bold leading-tight">{reloj(minutos)} <T>min</T></span>
                {!tiempoReal && dinamica && plan && <span data-testid="tiempo-2d-recalcular" className="block text-[11.5px] text-[#F6C79B]"><T>Cambiaste los datos de tu máquina: toca «Calcular trayectoria» para ver el tiempo real.</T></span>}
                {tiempoReal && <span data-testid="tiempo-2d-papel" className="block text-[11.5px] text-[#8A97AB]"><T>Sólo distancia ÷ avance:</T> {reloj(tiempoReal.minutosPapel)} <T>min</T></span>}
                <span className="mt-1 block text-[11.5px] leading-snug text-[#8A97AB]">
                  <T>Incluye corte, movimientos rápidos y cambios de herramienta; por eso es mayor que la suma de las operaciones de abajo.</T>
                </span>
              </div>
              <DinamicaMaquina oscuro giratorio={false} din={dinamica} onCambio={(d) => { const soloK = soloCambioAjuste(dinamica, d); setDinamica(d); setTiempoReal((t) => (t && soloK ? { ...t, minutos: t.minutosSinAjuste * d.k } : null)) }} minutosSinAjuste={tiempoReal?.minutosSinAjuste} />
              <Datos
                filas={[
                  ["Corte", `${(plan.largo_corte_mm / 1000).toFixed(2)} m`],
                  ["Rápidos", `${(plan.recorrido_rapido_mm / 1000).toFixed(2)} m`],
                  ["Postprocesador", POSTS.find((p) => p.id === maquina.post)?.nombre || maquina.post],
                ]}
              />
              {costo ? (
                <div className="rounded-[10px] border border-[#2B3648] px-3 py-2 text-[12.5px] leading-snug">
                  <span className="text-[#8A97AB]"><T>Costo estimado de tu máquina (tu tarifa por hora × tiempo):</T></span>{" "}
                  <MontoMxnOUsd mxn={Math.round(costo)} />
                  <span className="block text-[11px] text-[#8A97AB]"><T>Es lo que te cuesta correrla, no el precio de la descarga.</T></span>
                </div>
              ) : null}
              <ol className="m-0 flex flex-col gap-1.5 p-0">
                {plan.operaciones.map((o, i) => (
                  <li key={i} className="flex list-none items-baseline justify-between gap-2 rounded-[8px] bg-[#151C27] px-2.5 py-1.5 text-[12.5px]">
                    <span>
                      <b>{i + 1}.</b> {NOMBRE_OP[o.tipo] || o.nombre}
                      {o.capa && <span className="text-[#8A97AB]"> · <T>{o.capa}</T></span>}
                      <span className="block text-[11px] text-[#8A97AB]"><T>{o.figuras}</T> <T>figura(s)</T></span>
                      {o.prisma && <span data-testid="nota-prisma" className="block text-[11px] text-[#F7B27A]"><T>la V baja</T> {o.prisma.profundidad} mm · <T>trazo más ancho</T> {o.prisma.trazo_mm} mm</span>}
                    </span>
                    <span className="shrink-0 tabular-nums text-[#C9D2E0]">{reloj(o.minutos)}</span>
                  </li>
                ))}
              </ol>
            </>
          ) : (
            <span className="text-[13px] text-[#8A97AB]"><T>Aquí aparecen el tiempo, el costo de máquina y el detalle de cada operación.</T></span>
          )}
          {plan && (
            <div className="flex flex-col gap-1.5">
              <Boton onClick={hojaDeTrabajo}><T>Hoja de trabajo para el operador</T></Boton>
              <Boton tipo="verde" onClick={cotizar}><T>Cotizar con mi tarifa</T></Boton>
              {avisoDoc && <span className="text-[12px] text-[#F28A3C]"><T>{avisoDoc}</T></span>}
            </div>
          )}
        </Seccion>
        {plan?.advertencias.map((a) => (
          <Aviso key={a}><T>{a}</T></Aviso>
        ))}
        {lote.length > 1 && (
          <Seccion titulo="Trabajo de varias hojas" nota="Las fresas, la máquina y el material de esta pantalla se aplican a todas las hojas.">
            <div data-testid="lote-hojas" className="flex flex-col gap-2 text-[12.5px]">
              {dobleCara || anidarHojas || extras.length > 0 || variasCopias ? (
                <span className="text-[#F6C79B]"><T>Para bajar todas las hojas, quita copias, anidado, piezas extra y doble cara.</T></span>
              ) : !gcode ? (
                <span className="text-[#F6C79B]"><T>Primero pulsa «Calcular» y revisa las fresas en la hoja que ves.</T></span>
              ) : sesionLista && !sesion ? (
                <span className="text-[#F6C79B]"><T>Entra a tu cuenta (botón de descarga) para bajar todas las hojas.</T></span>
              ) : (
                <Boton tipo="primario" onClick={bajarLote}>
                  {bajando ? tr("Preparando…") : tr("Descargar todas las hojas (.zip)")}
                </Boton>
              )}
              <span className="text-[11.5px] text-[#8A97AB]">{lote.length} <T>hojas. Cada hoja cuenta como una descarga de tu cupo.</T></span>
              {avisoLote && <span role="alert" className="text-[#F6B8AE]"><T>{avisoLote}</T></span>}
              {filasLote.map((f) => (
                <div key={f.archivo} data-testid="lote-fila" className="rounded-[6px] bg-[#1C2431] px-2 py-1">
                  <div className="flex justify-between gap-2"><span className="min-w-0 truncate">{f.archivo}</span><span className="shrink-0 font-mono">{f.minutos === undefined ? <T>{f.nota}</T> : `${f.minutos.toFixed(1)} min`}</span></div>
                  {f.avisos.map((a) => <div key={a} className="text-[11.5px] text-[#F28A3C]"><T>{a}</T></div>)}
                </div>
              ))}
            </div>
          </Seccion>
        )}
        {gcode && (
          <Seccion titulo="G-code" nota="Pruébalo primero en vacío y con avance reducido: los parámetros dependen de tu máquina.">
            {!laser && !plasma && (
              <Boton onClick={probarEnSimulador}><T>▶ Probar en el simulador</T></Boton>
            )}
            {vistaG?.texto && (
              <details className="rounded-[8px] border border-[#2B3648] bg-[#0B0F15]">
                <summary className="cursor-pointer px-3 py-2 text-[12.5px] font-semibold text-[#C9D2E0]"><T>Ver las primeras líneas (gratis, sin cuenta)</T></summary>
                <pre className="m-0 max-h-[220px] overflow-x-auto overflow-y-auto overscroll-y-auto whitespace-pre-wrap break-all px-3 pb-2 text-[11px] leading-snug text-[#9BE3B8] [touch-action:pan-y]">{vistaG.texto}</pre>
                {vistaG.total > 20 && <p className="m-0 px-3 pb-2 text-[11px] text-[#8A97AB]"><T>{`… y ${vistaG.total - 20} líneas más en el archivo completo.`}</T></p>}
              </details>
            )}
            {sesionLista && !sesion ? (
              <Boton
                tipo="primario"
                onClick={() => {
                  guardarTemporal()
                  try {
                    sessionStorage.setItem(CLAVE_RECALCULAR, "1")
                  } catch {}
                  // El login en el mismo país e idioma (ronda 11, Sam: desde /us abría /mx en español)
                  window.location.href = `/${window.location.pathname.split("/")[1] || "mx"}/login?volver=${encodeURIComponent(window.location.pathname)}`
                }}
              >
                <T>{plasma ? "Entrar para descargar" : "Entrar para descargar (cuenta gratis)"}</T>
              </Boton>
            ) : (
              <Boton tipo="primario" onClick={descargar}>
                {bajando ? tr("Preparando…") : `${tr("Descargar")} .${EXTENSION[maquina.post]}`}
              </Boton>
            )}
            {negado ? (
              <CandadoCam negado={negado} oscuro regreso="/mx/cam/subir" />
            ) : (
              cupo?.estado && <span className="text-[12px] leading-snug text-[#8A97AB]">{plasma ? textoCupoPlasma(cupo.sesion, cupo.estado.plasma, cupo.estado.plan_nombre) : textoCupo(cupo.sesion, cupo.estado.basico, cupo.estado.plan_nombre, "El CAM 2D")}</span>
            )}
            {bajado && sesion && ultimoGcode.current && (
              <div className="flex flex-col gap-1.5">
                <Boton onClick={guardarEnNube}><T>{nube.estado === "guardando" ? "Guardando…" : nube.estado === "ok" ? "✓ En tu HetNa Cloud" : "☁️ Guardar en HetNa Cloud"}</T></Boton>
                {nube.texto && (
                  <span className={`text-[12px] leading-snug ${nube.estado === "ok" ? "text-[#9BE3B8]" : "text-[#F28A3C]"}`}>
                    <T>{nube.texto}</T><T>{" "}</T>
                    {nube.estado === "ok" && <a href="/seller/nube" className="underline"><T>Abrir mi nube</T></a>}
                    {nube.sinTaller && <a href={conPais(pais, "/mx/talleres/unete")} className="underline"><T>Abrir mi taller</T></a>}
                  </span>
                )}
              </div>
            )}
            <ProbadoCam herramienta="2d" controlador={maquina.post} nombreControl={POSTS.find((p) => p.id === maquina.post)?.nombre || maquina.post} maquina={maquina.nombre} material={material} bajado={bajado} oscuro />
          </Seccion>
        )}
        <Seccion titulo="¿Necesitas más?" nota="3D, 4.º eje, o que un taller te lo corte.">
          <div className="flex flex-col gap-2">
            <Boton href={conPais(pais, "/mx/cam/lab")}><T>CAM 3 y 4 ejes</T></Boton>
            <Boton tipo="verde" href={conPais(pais, "/mx/fabricacion")}>
              <T>Que un taller lo corte</T>
            </Boton>
          </div>
        </Seccion>
      </aside>
    </div>
  )
}

function Fila({ texto, quitar, editar }: { texto: string; quitar: () => void; editar?: () => void }) {
  return (
    <li className="flex list-none items-center justify-between gap-2 rounded-[6px] bg-[#1C2431] px-2 py-1 text-[12.5px]">
      {editar ? (
        <button type="button" onClick={editar} className="min-w-0 flex-1 truncate text-left hover:text-[#F28A3C]" title="Editar"><T>{texto}</T></button>
      ) : (
        <span className="min-w-0 truncate"><T>{texto}</T></span>
      )}
      <button type="button" onClick={quitar} className="text-[#F6B8AE] hover:text-white" aria-label="Quitar">
        ✕
      </button>
    </li>
  )
}

// Editor de "Mis máquinas y fresas" (fase C)
function EditorMias({ datos, guardar, sesion, aviso }: { datos: DatosCam; guardar: (d: DatosCam) => void; sesion: boolean; aviso: string }) {
  const tr = useT()
  // null = cerrada, "" = alta nueva, id = edición de esa máquina
  const [fichaMaq, setFichaMaq] = useState<string | null>(null)
  // null = cerrada, "" = alta nueva, id = edición de esa fresa
  const [ficha, setFicha] = useState<string | null>(null)
  // null = cerrada, "" = alta nueva, id = edición de ese material
  const [fichaMat, setFichaMat] = useState<string | null>(null)
  return (
    <div className="flex flex-col gap-3 rounded-[10px] border border-[#2B3648] bg-[#151C27] p-3">
      <span className="text-[12px] text-[#8A97AB]"><T>{sesion ? "Se guardan en tu cuenta." : "Sin sesión se guardan en este navegador. Inicia sesión para tenerlas en tu cuenta."}</T></span>
      <b className="text-[12.5px]"><T>Máquinas</T></b>
      {datos.maquinas.length > 0 && (
        <ul className="m-0 flex flex-col gap-1 p-0">
          {datos.maquinas.map((x) => (
            <Fila key={x.id} texto={resumenMaquina(x)} editar={() => setFichaMaq(x.id)} quitar={() => guardar({ ...datos, maquinas: datos.maquinas.filter((y) => y.id !== x.id) })} />
          ))}
        </ul>
      )}
      {fichaMaq === null ? (
        <Boton onClick={() => setFichaMaq("")}><T>Dar de alta una máquina</T></Boton>
      ) : (
        <FichaMaquina
          key={fichaMaq || "nueva"}
          inicial={datos.maquinas.find((x) => x.id === fichaMaq)}
          posts={POSTS}
          postValido={postValido}
          cancelar={() => setFichaMaq(null)}
          guardar={(f) => {
            const maquinas = f.id ? datos.maquinas.map((x) => (x.id === f.id ? f : x)) : [...datos.maquinas, { ...f, id: nuevoId() }]
            guardar({ ...datos, maquinas })
            setFichaMaq(null)
          }}
        />
      )}
      <b className="text-[12.5px]"><T>Base de herramientas</T></b>
      {datos.fresas.length > 0 && (
        <ul className="m-0 flex flex-col gap-1 p-0">
          {porGrupo(datos.fresas).flatMap(([g, lista]) => [
            ...(g || porGrupo(datos.fresas).length > 1 ? [<li key={`g-${g}`} className="list-none pt-1 text-[11px] font-bold uppercase tracking-wide text-[#8A97AB]"><T>{g || "Sin grupo"}</T></li>] : []),
            ...lista.map((x) => (
            <li key={x.id} className="flex list-none items-center justify-between gap-2 rounded-[6px] bg-[#1C2431] px-2 py-1.5 text-[12.5px]">
              <button type="button" onClick={() => setFicha(x.id)} className="min-w-0 flex-1 text-left hover:text-[#F28A3C]" title="Editar">
                <span className="block truncate font-semibold">
                  <T>{x.numero ? `T${x.numero} · ` : ""}</T>
                  <T>{x.nombre}</T>
                </span>
                <span className="block truncate text-[11.5px] text-[#8A97AB]">
                  Ø<T>{x.diametro}</T>
                  <T>{x.tipo === "v" ? ` · ${x.angulo}°` : ""}</T>
                  <T>{x.zanco ? ` · zanco Ø${x.zanco}` : ""}</T>
                  <T>{x.largoCorte ? ` · filo ${x.largoCorte}` : ""}</T>
                  <T>{x.filos ? ` · ${x.filos} ${x.filos === 1 ? "filo" : "filos"}` : ""}</T>
                  <T>{x.rpm ? ` · ${x.rpm} rpm` : ""}</T>
                  <T>{x.avance ? ` · ${x.avance} mm/min` : ""}</T>
                </span>
              </button>
              <button type="button" onClick={() => guardar({ ...datos, fresas: datos.fresas.filter((y) => y.id !== x.id) })} className="text-[#F6B8AE] hover:text-white" aria-label="Quitar">
                ✕
              </button>
            </li>
            )),
          ])}
        </ul>
      )}
      {ficha === null && (
        <details className="rounded-[8px] bg-[#1C2431] px-2.5 py-2">
          <summary className="cursor-pointer text-[12.5px] font-semibold text-[#E6EBF2]"><T>Agregar fresas comunes (catálogo)</T></summary>
          <div className="mt-2 flex flex-col gap-2">
            <span className="text-[11.5px] leading-snug text-[#8A97AB]"><T>Trae solo las medidas. Los avances y las rpm los calcula el CAM según el material, o los capturas en su ficha.</T></span>
            {catalogoPorGrupo().map(([g, lista]) => {
              const faltan = lista.filter((x) => !yaEsta(datos.fresas, x))
              return (
                <div key={g} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <b className="text-[11px] font-bold uppercase tracking-wide text-[#8A97AB]"><T>{g}</T></b>
                    {faltan.length > 1 && (
                      <button type="button" onClick={() => guardar({ ...datos, fresas: [...datos.fresas, ...faltan.map((x) => ({ ...x, id: nuevoId() }))] })} className="text-[11.5px] text-[#F28A3C] underline">
                        <T>Agregar todo el grupo</T>
                      </button>
                    )}
                  </div>
                  {lista.map((x) => (
                    <div key={x.nombre} className="flex items-center justify-between gap-2 text-[12.5px]">
                      <span className="min-w-0 truncate"><T>{x.nombre}</T></span>
                      {yaEsta(datos.fresas, x) ? (
                        <span className="text-[11.5px] text-[#9BE3B8]"><T>✓ En tu base</T></span>
                      ) : (
                        <button type="button" onClick={() => guardar({ ...datos, fresas: [...datos.fresas, { ...x, id: nuevoId() }] })} className="shrink-0 text-[12px] text-[#F28A3C] underline">
                          <T>Agregar</T>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )
            })}
          </div>
        </details>
      )}
      {ficha === null ? (
        <Boton onClick={() => setFicha("")}><T>Dar de alta una herramienta</T></Boton>
      ) : (
        <FichaFresa
          key={ficha || "nueva"}
          inicial={datos.fresas.find((x) => x.id === ficha)}
          grupos={[...new Set(datos.fresas.map((x) => x.grupo || "").filter(Boolean))]}
          cancelar={() => setFicha(null)}
          guardar={(f) => {
            const fresas = f.id ? datos.fresas.map((x) => (x.id === f.id ? f : x)) : [...datos.fresas, { ...f, id: nuevoId() }]
            guardar({ ...datos, fresas })
            setFicha(null)
          }}
        />
      )}
      <b className="text-[12.5px]"><T>Materiales</T></b>
      {datos.materiales.length > 0 && (
        <ul className="m-0 flex flex-col gap-1 p-0">
          {datos.materiales.map((x) => (
            <Fila key={x.id} texto={resumenMaterial(x)} editar={() => setFichaMat(x.id)} quitar={() => guardar({ ...datos, materiales: datos.materiales.filter((y) => y.id !== x.id) })} />
          ))}
        </ul>
      )}
      {fichaMat === null ? (
        <Boton onClick={() => setFichaMat("")}><T>Dar de alta un material</T></Boton>
      ) : (
        <FichaMaterial
          key={fichaMat || "nueva"}
          inicial={datos.materiales.find((x) => x.id === fichaMat)}
          cancelar={() => setFichaMat(null)}
          guardar={(f) => {
            const materiales = f.id ? datos.materiales.map((x) => (x.id === f.id ? f : x)) : [...datos.materiales, { ...f, id: nuevoId() }]
            guardar({ ...datos, materiales })
            setFichaMat(null)
          }}
        />
      )}
      {aviso && <span className="text-[12px] text-[#9BE3B8]"><T>{aviso}</T></span>}
    </div>
  )
}

// Ronda 18 (Sam): con USD elegido, la cifra principal iba en MXN («$15 MXN (≈ US$0.75 USD)»).
function MontoMxnOUsd({ mxn }: { mxn: number }) {
  const locale = (useParams() as { locale?: string } | null)?.locale
  const tc = useTipoCambio(locale)
  const usd = soloUsd(mxn, locale, tc)
  // Ronda 19 (Diego): «US$0.75 USD ($15 MXN)» repetía la moneda y mezclaba pesos en /us.
  if (usd) return <b className="text-white">≈ {usd.replace(/^US\$/, "$").replace(/\s*USD$/, "")} USD</b>
  return <b className="text-white">${mxn.toLocaleString("es-MX")} MXN</b>
}
