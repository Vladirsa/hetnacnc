"use client"

// CAM Studio · Diseñar: mesa de dibujo de vectores a pantalla completa.
//
//   ┌ herramientas ┐┌ barra: deshacer · zoom · cuadrícula · imán · X Y ───────┐┌ panel ────────┐
//   │ seleccionar  ││                                                          ││ hoja          │
//   │ nodos        ││   la hoja de material y el dibujo (mm, Y hacia arriba)   ││ selección     │
//   │ línea, curva ││                                                          ││ combinar      │
//   │ rect, círc.  ││                                                          ││ offset, arreg.│
//   │ texto, medir ││                                                          ││ capas · salida│
//   └──────────────┘└──────────────────────────────────────────────────────────┘└───────────────┘
//
// La geometría vive en lib/disenador/geometria.ts (con pruebas). Al terminar, el
// diseño va al CAM 2D con una operación por capa, o directo a cotizar con talleres.
// Se guarda solo en este navegador mientras se dibuja.
import { MAX_HOJAS, agregarHoja, borrarHoja, cambiarHoja, duplicarHoja, figurasPorHoja, hojasDe, renombrarHoja } from "@/lib/disenador/hojas"
import { useParams } from "next/navigation"
import { irAHerramientaCam, useHerramientaActiva } from "@/components/hetna/cam/activa-cam"
import { ResumenProyecto } from "@/components/hetna/cam/BarraProyecto"
import { NuevoTrabajo } from "@/components/hetna/cam/NuevoTrabajo"
import { useCampoProyecto } from "@/components/hetna/cam/proyecto-cam"
import { Fragment, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import dynamic from "next/dynamic"
import { createPortal } from "react-dom"
import { PanelRelieve, imagenGrises, levantar, useRelieveVivo } from "./ModeladoRelieve"
import { componentesDePasos, llaveRelieve } from "@/lib/relieve/pasos"
import { calcularRelieve, relieveSTL, resolucion } from "@/lib/relieve/relieve"
import { mandarPaqueteACotizador, materialRouterMDF, slugArchivo } from "@/lib/generador/aCotizador"
import { mandarACam2D, mandarALaboratorio } from "@/lib/generador/aLaboratorio"
import { FUENTES, cargarFuente } from "@/lib/generador/fuentes"
import { textoATrazos } from "@/lib/generador/textoTrazos"
import { type Pantalla, PANTALLA_DE_FABRICA, guardarPantalla, leerPantalla } from "@/lib/disenador/pantalla"
import { solidosDeDibujo } from "@/lib/disenador/solidos"
import { GADGETS, type Valores, valoresIniciales } from "@/lib/disenador/gadgets"
import { ProyectosCam } from "@/components/hetna/cam/ProyectosCam"
import { LETRAS_VECTRIC, atajoVectric, giroDeTecla, letraCedida, letraVectric, type AccionVectric, type LetraVectric } from "@/lib/disenador/atajos-vectric"
import { capasSinOperacion, configMecanizado, rutasDeTrayectoria } from "@/lib/disenador/mecanizado"
import { formasDeFotoLineas, fotoLineas, type OpcionesFotoLineas } from "@/lib/disenador/fotoLineas"
import { MAX_PUNTOS_SEMITONO, formasDeSemitono, profundidadDePunto, rejillaSemitono, semitono, type OpcionesSemitono } from "@/lib/disenador/semitono"
import { leerProyecto, useProyectoCam } from "@/components/hetna/cam/proyecto-cam"
import { alternarCompleta, usePantallaCompleta } from "@/components/hetna/cam/PantallaCompletaCam"
import { BIBLIOTECA, IMANES, type TipoIman, cortarPorLimite, formasDeVector, fraccionar, imanEn, recortar, reparar } from "@/lib/disenador/herramientas"
import { anidar, hojasComoDibujo, separarPiezas } from "@/lib/generador/anidado"
import { gris, umbralAutomatico, vectorizar } from "@/lib/generador/trazado"
import { dibujoDXF, dibujoSVG, leerDXF, leerSVG } from "@/lib/generador/vectores"
import { leerPDF } from "@/lib/generador/leerPDF"
import { useTinta } from "@/lib/hetna/tema-estudio"
import { desplazamiento, leerMedida } from "@/lib/disenador/medidas"
import { sabeLetra, textoUnaLinea } from "@/lib/disenador/letraLinea"
import { agregarRestriccion, quitarRestriccion, resolverRestricciones } from "@/lib/disenador/restricciones"
import { aplicarParametro, esMandable, fijarLongitudCota, ligarParametro, longitudCota, quitarParametro } from "@/lib/disenador/parametros"
import { aplicarCopiaAlBloque, colocarEnlazado, copiaDeSeleccion, copiasDe, soltarEnlace } from "@/lib/disenador/bloquesEnlazados"
import { ajustarACurva, rectanguloPor3, copiasEnCurva, dividirConVector, espiral, inclinar } from "@/lib/disenador/copias"
import { acotarCaja, anclaEnPunto, circuloDeForma, cotaCerca, geometriaCota, resolverCota, separacionDeCota, separacionPor } from "@/lib/disenador/cotas"
import { type Aviso, type ModoPerro, chaflan, esquinasDePerro, esquinasDificiles, extender, ranura, revisarDiseno } from "@/lib/disenador/fabricacion"
import {
  type Alineacion,
  type Restriccion,
  type Grosor,
  PERFILES_GROSOR,
  conAnchoEn,
  contornoGrosor,
  expandirGrosores,
  grosorDePerfil,
  grosorUniforme,
  posicionEnForma,
  type Caja,
  type Capa,
  type Cota,
  type Documento,
  type Forma,
  type P,
  aDibujo,
  type Operacion,
  type TextoMeta,
  operacionDe,
  ajustarCaja,
  alinear,
  arco3Puntos,
  arregloCircular,
  arregloLineal,
  arregloRejilla,
  borrarNodo,
  cajaDe,
  centro,
  cerrarRutas,
  contar,
  distribuir,
  duplicados,
  partirEnPunto,
  suavizarForma,
  circulo,
  copiaForma,
  desdeTrazos,
  distanciaAForma,
  documentoNuevo,
  documentoValido,
  elipse,
  escalar,
  espejo,
  esquinaNodo,
  estrella,
  girar,
  insertarNodo,
  excluir,
  intersectar,
  largo,
  linea,
  mover,
  nuevoId,
  offset,
  partirEnNodo,
  poligono,
  puntoMasCercano,
  rectangulo,
  redondearEsquinas,
  aplanar,
  celdaEn,
  regionesDe,
  restar,
  rutaSVG,
  soldar,
  plantillaStencil,
  tieneHuecos,
  suavizarNodo,
  unirAbiertas,
} from "@/lib/disenador/geometria"
import { APPS_VECTOR, type AppVector, type Contexto, PanelAplicacion } from "./AplicacionesVector"
import type { Marca as MarcaRepara } from "@/lib/disenador/reparador"
import { pixelesPara, pngConPPP, svgDeDocumento, vectorDegradado } from "@/lib/disenador/imagen"
import { formaDeTrazo, plumillaCaligrafica, simplificarMuestras, suavizarPuntos, type Muestra } from "@/lib/disenador/pincel"

type Herramienta = "bote" | "creador" | "pincel" | "anchura" | "seleccionar" | "nodos" | "tijeras" | "recortar" | "filete" | "chaflan" | "extender" | "mano" | "linea" | "curva" | "rect" | "ranura" | "circulo" | "elipse" | "poligono" | "estrella" | "arco" | "texto" | "medir" | "cota" | "guia" | "espiral" | "rectrot"
type Vista = { z: number; tx: number; ty: number }
type NodoSel = { id: string; i: number } | null

const LLAVE = "hetna_disenador_v1"
/** Pestañas del panel de la derecha: cada sección vive en una. Las secciones de la herramienta activa se ven siempre. */
type Pestana = "proyecto" | "objeto" | "crear" | "combinar" | "diseno" | "archivo"
const PESTANAS: { id: Pestana; nombre: string; color: string; icono: string }[] = [
  { id: "proyecto", nombre: "Proyecto", color: "#38BDF8", icono: "M5 4h6v4H5zM8 8v10h8M8 13h8M16 11h4v4h-4zM16 16h4v4h-4z" },
  { id: "objeto", nombre: "Objeto", color: "#60A5FA", icono: "M5 3l14 8-6 1.5L10 19z" },
  { id: "crear", nombre: "Crear", color: "#34D399", icono: "M4 20l4-1 11-11-3-3L5 16zM14 6l3 3" },
  { id: "combinar", nombre: "Combinar", color: "#C084FC", icono: "M4 4h10v10H4zM10 10h10v10H10z" },
  { id: "diseno", nombre: "Diseño", color: "#F59E0B", icono: "M12 3l9 5-9 5-9-5zM3 13l9 5 9-5" },
  { id: "archivo", nombre: "Archivo", color: "#94A3B8", icono: "M6 3h8l4 4v14H6zM14 3v4h4" },
]
const TAB_DE: Record<string, Pestana> = {
  "Proyecto": "proyecto", "Información del modelo": "proyecto", "Capas": "proyecto", "Trayectorias": "proyecto",
  "Selección": "objeto", "Restricciones": "objeto", "Trazo (grosor)": "objeto", "Pincel": "objeto", "Color y regiones": "objeto", "Editar objetos": "objeto",
  "Biblioteca de formas": "crear", "Letra de una línea y plantilla (stencil)": "crear", "Gadgets": "crear", "Foto tallada (puntos o líneas)": "crear", "Bloques reutilizables": "crear", "Copias a lo largo, dividir e inclinar": "crear", "Copias en fila": "crear", "Copias en rejilla": "crear", "Copias en círculo": "crear",
  "Combinar": "combinar", "Contorno paralelo (offset)": "combinar", "Fabricación": "combinar",
  "Diseño": "diseno", "Cotas y guías": "diseno", "Medidas con nombre (parámetros)": "diseno", "Imagen para calcar": "diseno",
  "Guardar y abrir": "archivo", "Historial de cambios": "archivo", "Archivo": "archivo",
}
const NOMBRE_RESTR: Record<Restriccion["tipo"], string> = { igualAncho: "Igual ancho", igualAlto: "Igual alto", igualTamano: "Mismo tamaño", centrar: "Centrada", alinear: "Alineadas" }
const NOMBRE_ALINEA: Record<Alineacion, string> = { izq: "Por la izquierda", der: "Por la derecha", arriba: "Por arriba", abajo: "Por abajo", centroH: "Centradas a lo ancho", centroV: "Centradas a lo alto" }
const PanelCtx = createContext<{ pestana: Pestana; abrir: string; n: number }>({ pestana: "objeto", abrir: "", n: 0 })
/** Grupos de la barra de herramientas: todas caben en una sola pantalla, en cuadrícula y con color por grupo. */
const GRUPOS_BARRA: { nombre: string; color: string; ids: Herramienta[] }[] = [
  { nombre: "Editar", color: "#60A5FA", ids: ["seleccionar", "nodos", "tijeras", "recortar", "filete", "chaflan", "extender", "anchura", "pincel", "bote", "creador", "mano"] },
  { nombre: "Dibujar", color: "#34D399", ids: ["linea", "curva", "arco", "rect", "rectrot", "ranura", "circulo", "elipse", "poligono", "estrella", "espiral"] },
  { nombre: "Texto y medidas", color: "#C084FC", ids: ["texto", "medir", "cota", "guia"] },
]
const COLOR_PESTANA: Record<string, string> = Object.fromEntries(PESTANAS.map((x) => [x.id, x.color]))
const LLAVE_FONDO = "hetna_disenador_fondo_v1"
/** Imagen para calcar: vive aparte del diseño (pesa mucho) y no sale al CAM. x,y = esquina de abajo a la izquierda, en mm. */
type Fondo = { src: string; x: number; y: number; w: number; h: number; op: number; visible: boolean }
const FIGURAS: string[] = ["rect", "ranura", "espiral", "circulo", "elipse", "poligono", "estrella"] // herramientas que se dibujan con dos puntos
const PX_TOCAR = 7

const HERRAMIENTAS: { id: Herramienta; nombre: string; tecla: string; icono: string }[] = [
  { id: "seleccionar", nombre: "Seleccionar y mover", tecla: "V", icono: "M5 3l14 8-6 1.5L10 19z" },
  { id: "nodos", nombre: "Editar nodos", tecla: "N", icono: "M4 18C8 6 16 6 20 18M4 18h0M12 9h0M20 18h0" },
  { id: "tijeras", nombre: "Tijeras: cortar un vector", tecla: "X", icono: "M6 9a3 3 0 100-6 3 3 0 000 6zM6 21a3 3 0 100-6 3 3 0 000 6zM8.1 7.9L20 20M8.1 16.1L20 4" },
  { id: "recortar", nombre: "Recortar entre cruces", tecla: "K", icono: "M4 20L20 4M4 4l6 6M14 14l6 6M9 15l-3 3" },
  { id: "filete", nombre: "Fillet: redondear una esquina", tecla: "J", icono: "M4 20V10a6 6 0 016-6h10" },
  { id: "chaflan", nombre: "Chaflán: cortar una esquina en recta", tecla: "Q", icono: "M4 20V10l6-6h10" },
  { id: "extender", nombre: "Extender: alargar un vector hasta el siguiente", tecla: "W", icono: "M3 12h12M15 8l4 4-4 4M21 4v16" },
  { id: "anchura", nombre: "Anchura: ensanchar o adelgazar el trazo en un punto", tecla: "⇧W", icono: "M4 12c4-8 12-8 16 0-4 8-12 8-16 0zM12 9v6M9.5 12h5" },
  { id: "pincel", nombre: "Pincel: dibuja a mano con grosor (presión o velocidad) o plumilla caligráfica", tecla: "⇧B", icono: "M4 20c1-4 3-5 5-5l9-9a2.1 2.1 0 013 3l-9 9c0 2-1 4-5 5-1.5.3-2.5.1-3-.5-.6-.5-.2-1.5 0-2.5z" },
  { id: "bote", nombre: "Bote de color: toca una región cerrada entre líneas para pintarla", tecla: "⇧K", icono: "M6 11l6-6 6 6-6 6zM12 5L9 2M19 14c1.5 2 2 3 2 4a2 2 0 01-4 0c0-1 .5-2 2-4z" },
  { id: "creador", nombre: "Creador de formas: toca una región entre líneas para sacarla como forma propia", tecla: "⇧M", icono: "M3 9h10v10H3zM11 5h10v10H11z" },
  { id: "mano", nombre: "Mover la vista", tecla: "H", icono: "M8 13V5a1.5 1.5 0 013 0v6m0-1V4a1.5 1.5 0 013 0v7m0-5a1.5 1.5 0 013 0v7c0 4-2 7-6 7s-6-3-7-6l-1-3a1.5 1.5 0 012.6-1.4L8 13" },
  { id: "linea", nombre: "Línea y polilínea", tecla: "L", icono: "M4 18l6-10 5 6 5-9" },
  { id: "curva", nombre: "Curva (Bézier)", tecla: "P", icono: "M4 18C6 6 18 18 20 6" },
  { id: "rect", nombre: "Rectángulo", tecla: "R", icono: "M4 6h16v12H4z" },
  { id: "ranura", nombre: "Ranura (rectángulo con extremos redondos)", tecla: "U", icono: "M7 8h10a4 4 0 010 8H7a4 4 0 010-8z" },
  { id: "circulo", nombre: "Círculo (desde el centro)", tecla: "C", icono: "M12 4a8 8 0 100 16 8 8 0 100-16z" },
  { id: "elipse", nombre: "Elipse", tecla: "E", icono: "M12 7c5 0 9 2.2 9 5s-4 5-9 5-9-2.2-9-5 4-5 9-5z" },
  { id: "poligono", nombre: "Polígono", tecla: "G", icono: "M12 3l8 6-3 10H7L4 9z" },
  { id: "estrella", nombre: "Estrella", tecla: "S", icono: "M12 3l2.6 6 6.4.6-4.8 4.3 1.4 6.3L12 17l-5.6 3.2 1.4-6.3L3 9.6 9.4 9z" },
  { id: "arco", nombre: "Arco por 3 puntos", tecla: "A", icono: "M4 18A8 8 0 0120 18" },
  { id: "texto", nombre: "Texto", tecla: "T", icono: "M5 5h14M12 5v14M9 19h6" },
  { id: "medir", nombre: "Medir", tecla: "M", icono: "M3 17L17 3l4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2" },
  { id: "cota", nombre: "Cota (medida que se queda dibujada)", tecla: "D", icono: "M4 7v10M20 7v10M4 12h16M8 9l-4 3 4 3M16 9l4 3-4 3" },
  { id: "guia", nombre: "Guía (línea de ayuda)", tecla: "I", icono: "M12 3v18M3 9h18" },
  { id: "espiral", nombre: "Espiral", tecla: "O", icono: "M12 12h1a2 2 0 10-2-2 4 4 0 104 4 6 6 0 10-8-6" },
  { id: "rectrot", nombre: "Rectángulo inclinado (3 puntos)", tecla: "B", icono: "M4 14l9-9 7 7-9 9z" },
]

const num = (s: string) => parseFloat(String(s).replace(",", "."))
const red = (x: number, d = 2) => {
  const k = 10 ** d
  return Math.round(x * k) / k
}

// ---------------------------------------------------------------------

const Vista3D = dynamic(() => import("@/components/hetna/cam/relieve/Relieve4Vistas"), { ssr: false })

export function DisenadorVectorial() {
  const activaRef = useRef(true)
  activaRef.current = useHerramientaActiva()
  const t = useT()
  // figuras más oscuras si el fondo es blanco (botón ☀️/🌙 de la barra)
  const tinta = useTinta()
  const params = useParams() as { locale?: string }
  const locale = params?.locale || "mx"

  const [doc, setDoc] = useState<Documento>(documentoNuevo)
  const pasado = useRef<Documento[]>([])
  const futuro = useRef<Documento[]>([])
  const [, setVersionHist] = useState(0)
  const [sel, setSel] = useState<string[]>([])
  // Modelado del relieve dentro del dibujo: qué se ve (2D, los dos o 3D), el paso abierto y las alturas en grises
  const [verModo, setVerModo] = useState<"2d" | "ambos" | "3d">("2d")
  const completa = usePantallaCompleta()
  // «Sólo el lienzo» (F9): dentro de la pantalla completa esconde también las herramientas y el panel.
  // Las herramientas se siguen eligiendo con su letra (V, L, R…). Al salir de la pantalla completa todo regresa.
  const [soloLienzo, setSoloLienzo] = useState(false)
  const completaRef = useRef(completa)
  completaRef.current = completa
  useEffect(() => {
    if (!completa) setSoloLienzo(false)
  }, [completa])
  const sinPaneles = completa && soloLienzo
  // «Nuevo trabajo»: tipo de trabajo y medidas del material. Se abre solo la primera vez que alguien
  // entra a Diseñar con el lienzo vacío, y después desde Archivo → Nuevo trabajo.
  const [nuevoTrabajo, setNuevoTrabajo] = useState(false)
  // Resultado del «Calcular» del panel de Trayectorias (tiempo, operaciones y recorrido sobre el dibujo)
  const [mecanizado, setMecanizado] = useState<
    | { estado: "nada" | "calculando" }
    | { estado: "error"; mensaje: string }
    | { estado: "listo"; plan: { operaciones: { nombre: string; capa: string | null; figuras: number; minutos: number }[]; tiempo_estimado_min: number; largo_corte_mm: number; advertencias: string[] }; rutas: { corte: string; aire: string }; sinOperacion: string[]; huella: string }
  >({ estado: "nada" })
  const [verRecorrido, setVerRecorrido] = useState(true)
  const cerrarNuevoTrabajo = useCallback(() => {
    setNuevoTrabajo(false)
    try { localStorage.setItem("hetna_cam_nuevo_trabajo_visto", "1") } catch {}
  }, [])
  // Lo que hace cada atajo «como Vectric»; se llena más abajo, cuando ya existen las funciones
  const atajosRef = useRef<Partial<Record<AccionVectric, () => void>>>({})
  // letras sueltas estilo Vectric (interruptor en el panel Diseño): apagadas de fábrica
  const [teclasVectric, setTeclasVectric] = useState(false)
  const letrasRef = useRef<Partial<Record<LetraVectric, () => void>>>({})
  const [pasoSel, setPasoSel] = useState<string | null>(null)
  const [verAlturas, setVerAlturas] = useState(true)
  const [herr, setHerr] = useState<Herramienta>("seleccionar")
  const [vista, setVista] = useState<Vista>({ z: 1.4, tx: 60, ty: 600 })
  const [capaActiva, setCapaActiva] = useState("corte")
  const [cuadricula, setCuadricula] = useState(true)
  const [paso, setPaso] = useState("10")
  const [iman, setIman] = useState(true)
  const [imanes, setImanes] = useState<Set<TipoIman>>(() => new Set<TipoIman>(["fin", "medio", "centro", "interseccion"]))
  const [orto, setOrto] = useState(false)
  const [verImanes, setVerImanes] = useState(false)
  const [tipoImantado, setTipoImantado] = useState<TipoIman | "inicio" | null>(null)
  const [comando, setComando] = useState("")
  const [guardados, setGuardados] = useState<{ nombre: string; fecha: string }[]>([])
  const [cursor, setCursor] = useState<P>([0, 0])
  const [nodoSel, setNodoSel] = useState<NodoSel>(null)
  const [nodosMarcados, setNodosMarcados] = useState<number[]>([]) // varios nodos de la forma elegida (Shift o caja)
  const [aviso, setAviso] = useState("")
  // borrador de la herramienta de dibujo
  const [puntos, setPuntos] = useState<{ p: P; a?: P; b?: P }[]>([])
  const [tipoCota, setTipoCota] = useState<"lineal" | "horizontal" | "vertical" | "radio" | "diametro" | "angulo">("lineal")
  // la guía o la cota que se eligió con un clic (se borra con Supr o con el bote de la cinta)
  const [marca, setMarca] = useState<{ tipo: "guia" | "cota"; id: string } | null>(null)
  useEffect(() => setMarca(null), [herr]) // al cambiar de herramienta se suelta la elección
  const [arrastreDibujo, setArrastreDibujo] = useState<{ a: P; b: P } | null>(null)
  const [caja, setCaja] = useState<{ a: P; b: P } | null>(null)
  const [medida, setMedida] = useState<{ a: P; b: P } | null>(null)
  const [imantado, setImantado] = useState<P | null>(null)
  // parámetros de las figuras
  const [radio, setRadio] = useState("0")
  const [anchoRanura, setAnchoRanura] = useState("8")
  const [distChaflan, setDistChaflan] = useState("3")
  const [fresaDis, setFresaDis] = useState("6") // diámetro de la fresa para el revisor y la esquina de perro
  const [revision, setRevision] = useState<Aviso[] | null>(null)
  const [lados, setLados] = useState("6")
  const [puntas, setPuntas] = useState("5")
  const [interior, setInterior] = useState("45")
  const [texto, setTexto] = useState("HETNA")
  const [fuenteId, setFuenteId] = useState(FUENTES[0].id)
  const [altoTexto, setAltoTexto] = useState("40")
  const [espaciadoTexto, setEspaciadoTexto] = useState("0")
  const [textoLinea, setTextoLinea] = useState("HETNA CNC")
  const [altoLinea, setAltoLinea] = useState("20")
  const [espLinea, setEspLinea] = useState("0")
  const [puenteStencil, setPuenteStencil] = useState("1.5")
  const [anguloStencil, setAnguloStencil] = useState("0")
  const [modoRestr, setModoRestr] = useState<Alineacion>("izq")
  // trazo con grosor: valores que se usan al aplicar o al ensanchar con la herramienta Anchura
  const [grosorTxt, setGrosorTxt] = useState("2")
  // pincel a mano: "libre" (grosor por presión o velocidad) o "caligrafico" (plumilla plana inclinada)
  const [pincelModo, setPincelModo] = useState<"libre" | "caligrafico">("libre")
  const [plumAngulo, setPlumAngulo] = useState("45")
  const [trazoPincel, setTrazoPincel] = useState<P[]>([])
  const [colorRelleno, setColorRelleno] = useState("#F59E0B")
  const [colorRelleno2, setColorRelleno2] = useState("#2563EB")
  const [anguloDeg, setAnguloDeg] = useState("0")
  const [pppPng, setPppPng] = useState("300")
  const [fondoPng, setFondoPng] = useState(false)
  const muestrasPincel = useRef<Muestra[]>([])
  const [remateG, setRemateG] = useState<Grosor["remate"]>("redondo")
  const [esquinaG, setEsquinaG] = useState<Grosor["esquina"]>("redonda")
  const [perfilG, setPerfilG] = useState("uniforme")
  const [interTexto, setInterTexto] = useState("1.25")
  const [alineTexto, setAlineTexto] = useState<TextoMeta["alineacion"]>("centro")
  // operaciones
  const [dOffset, setDOffset] = useState("3")
  const [ladoOffset, setLadoOffset] = useState<"afuera" | "adentro">("afuera")
  const [esquinasOffset, setEsquinasOffset] = useState<"redondas" | "rectas">("redondas")
  const [rEsquinas, setREsquinas] = useState("5")
  const [giro, setGiro] = useState("90")
  const [filaN, setFilaN] = useState("3")
  const [filaDx, setFilaDx] = useState("50")
  const [filaDy, setFilaDy] = useState("0")
  const [rejC, setRejC] = useState("4")
  const [rejF, setRejF] = useState("3")
  const [rejHx, setRejHx] = useState("5")
  const [rejHy, setRejHy] = useState("5")
  const [cirN, setCirN] = useState("6")
  const [cirAng, setCirAng] = useState("360")
  const [cirCx, setCirCx] = useState("")
  const [cirCy, setCirCy] = useState("")
  const [proporcional, setProporcional] = useState(true)
  // gadgets: generadores que dejan su dibujo en el diseño
  const [gadgetId, setGadgetId] = useState(GADGETS[0].id)
  const [tolUnir, setTolUnir] = useState("0.1")
  const [valoresGadget, setValoresGadget] = useState<Record<string, Valores>>({})
  const [espacio, setEspacio] = useState(false)
  // campo de medidas (abajo a la derecha): "auto" mide/edita; "mover" (tecla M) mueve lo elegido
  const [modoMedida, setModoMedida] = useState<"auto" | "mover">("auto")
  const [medidaTxt, setMedidaTxt] = useState("")
  const [editMedida, setEditMedida] = useState(false)
  const campoMedida = useRef<HTMLInputElement>(null)
  // guías, cotas e imagen para calcar
  const [rectCentro, setRectCentro] = useState(false)
  const [ladoCurvaInv, setLadoCurvaInv] = useState(false)
  const [bloques, setBloques] = useState<{ id: string; nombre: string; formas: Forma[] }[]>([])
  const [nombreBloque, setNombreBloque] = useState("")
  const [vueltasEsp, setVueltasEsp] = useState("4")
  const [iniEsp, setIniEsp] = useState("10")
  const [modoPick, setModoPick] = useState<null | "curva" | "dividir" | "texto">(null)
  const [copiasCurva, setCopiasCurva] = useState("6")
  const [giroCurva, setGiroCurva] = useState(true)
  const [escalaCurva, setEscalaCurva] = useState("100")
  const [angInclinar, setAngInclinar] = useState("15")
  useEffect(() => {
    setNodosMarcados([])
  }, [sel.join("|"), herr]) // eslint-disable-line react-hooks/exhaustive-deps
  const [ejeGuia, setEjeGuia] = useState<"x" | "y">("x")
  const [fondo, setFondo] = useState<Fondo | null>(null)
  const [calibrando, setCalibrando] = useState(false)
  const [calibPts, setCalibPts] = useState<P[]>([])
  const [calibMm, setCalibMm] = useState("")
  const entradaFondo = useRef<HTMLInputElement>(null)
  // Semitono: la foto en gris se guarda fuera del estado (es grande) y sólo su nombre y tamaño se pintan
  const entradaSemitono = useRef<HTMLInputElement>(null)
  const fotoSemitono = useRef<{ g: Uint8Array; w: number; h: number } | null>(null)
  const [semiFoto, setSemiFoto] = useState<{ nombre: string; w: number; h: number } | null>(null)
  const [semi, setSemi] = useState({ ancho: "300", paso: "4", puntoMax: "3.6", puntoMin: "0.4", invertir: false, tresbolillo: true })
  // modo de la foto tallada: puntos (semitono) o líneas de ancho variable (foto en V)
  const [fotoModo, setFotoModo] = useState<"puntos" | "lineas">("puntos")
  const [fotoLin, setFotoLin] = useState({ separacion: "3", anchoMax: "2.6", anchoMin: "0.25" })

  const svgRef = useRef<SVGSVGElement>(null)
  const arrastre = useRef<null | {
    tipo: "mover" | "escala" | "girar" | "pan" | "nodo" | "manija" | "caja" | "dibujo" | "curva" | "medir" | "guia" | "ancho" | "pincel"
    guiaId?: string
    anchoT?: number
    anchoPunto?: P
    inicio: P
    inicioPx: [number, number]
    original: Forma[]
    caja?: Caja
    asa?: string
    vista?: Vista
    nodo?: { id: string; i: number; cual: "p" | "a" | "b"; varios?: number[] }
    yaGuardo?: boolean
  }>(null)
  const portapapeles = useRef<Forma[]>([])

  const u = doc.unidades === "in" ? 25.4 : 1
  const enU = (mm: number) => red(mm / u, doc.unidades === "in" ? 3 : 2)
  const deU = (v: string) => num(v) * u
  const sufijo = doc.unidades === "in" ? "in" : "mm"
  const pasoMm = Math.max(0.1, (num(paso) || 10) * u)

  // ---------------- documento e historial ----------------
  const cambiar = useCallback((fn: (d: Documento) => Documento, guardar = true) => {
    setDoc((d) => {
      const crudo = fn(d)
      // las restricciones (igual medida, alineado, centrado) se cumplen solas después de cada cambio
      const nuevo = crudo.restricciones?.length ? resolverRestricciones(crudo) : crudo
      if (nuevo === d) return d
      if (guardar) {
        pasado.current.push(d)
        if (pasado.current.length > 150) pasado.current.shift()
        futuro.current = []
        setVersionHist((v) => v + 1)
      }
      return nuevo
    })
  }, [])
  // El espesor de la hoja es el del proyecto compartido del CAM (el mismo en Relieve y en 2D)
  useCampoProyecto("espesor", doc.hoja.espesor, (v) => cambiar((d) => ({ ...d, hoja: { ...d.hoja, espesor: v } }), false))
  // Las medidas de la hoja y las unidades también son las del proyecto (Configuración del material)
  useCampoProyecto("ancho", doc.hoja.ancho, (v) => cambiar((d) => ({ ...d, hoja: { ...d.hoja, ancho: v } }), false))
  useCampoProyecto("alto", doc.hoja.alto, (v) => cambiar((d) => ({ ...d, hoja: { ...d.hoja, alto: v } }), false))
  useCampoProyecto("unidades", doc.unidades, (v) => cambiar((d) => ({ ...d, unidades: v }), false))
  const marcarHistorial = useCallback(() => {
    setDoc((d) => {
      pasado.current.push(d)
      if (pasado.current.length > 150) pasado.current.shift()
      futuro.current = []
      setVersionHist((v) => v + 1)
      return d
    })
  }, [])
  const deshacer = useCallback(() => {
    setDoc((d) => {
      const prev = pasado.current.pop()
      if (!prev) return d
      futuro.current.push(d)
      setVersionHist((v) => v + 1)
      return prev
    })
    setNodoSel(null)
  }, [])
  /** Salta a cualquier paso del historial (los pasos de adelante siguen disponibles para rehacer). */
  const irAPaso = (j: number) => {
    const todos = [...pasado.current, doc, ...[...futuro.current].reverse()]
    if (j < 0 || j >= todos.length || j === pasado.current.length) return
    pasado.current = todos.slice(0, j)
    futuro.current = todos.slice(j + 1).reverse()
    setDoc(todos[j])
    setSel([])
    setNodoSel(null)
    setVersionHist((v) => v + 1)
  }
  const rehacer = useCallback(() => {
    setDoc((d) => {
      const sig = futuro.current.pop()
      if (!sig) return d
      pasado.current.push(d)
      setVersionHist((v) => v + 1)
      return sig
    })
  }, [])

  const formasSel = useMemo(() => doc.formas.filter((f) => sel.includes(f.id)), [doc.formas, sel])
  const cajaSel = useMemo(() => cajaDe(formasSel), [formasSel])
  const capasPorId = useMemo(() => Object.fromEntries(doc.capas.map((c) => [c.id, c])) as Record<string, Capa>, [doc.capas])
  const visibles = useMemo(() => doc.formas.filter((f) => capasPorId[f.capa]?.visible !== false), [doc.formas, capasPorId])
  // lo que se puede elegir con el ratón: lo visible que no está en una capa bloqueada
  const seleccionables = useMemo(() => visibles.filter((f) => !capasPorId[f.capa]?.bloqueada), [visibles, capasPorId])

  // seleccionar todo el grupo al tocar una forma agrupada
  const conGrupo = useCallback(
    (ids: string[]) => {
      const grupos = new Set(doc.formas.filter((f) => ids.includes(f.id) && f.grupo).map((f) => f.grupo))
      return [...new Set([...ids, ...doc.formas.filter((f) => f.grupo && grupos.has(f.grupo)).map((f) => f.id)])]
    },
    [doc.formas]
  )

  const reemplazarSel = (nuevas: Forma[], quitar: string[] = sel) => {
    cambiar((d) => ({ ...d, formas: [...d.formas.filter((f) => !quitar.includes(f.id)), ...nuevas] }))
    setSel(nuevas.map((f) => f.id))
  }
  const transformarSel = (fn: (f: Forma) => Forma) => {
    if (!sel.length) return
    cambiar((d) => ({ ...d, formas: d.formas.map((f) => (sel.includes(f.id) ? fn(f) : f)) }))
  }
  const pintarSeleccion = () => {
    const ids = new Set(formasSel.filter((x) => x.cerrada).map((x) => x.id))
    if (!ids.size) return setAviso("Elige una o más formas cerradas para pintarlas.")
    cambiar((d) => ({ ...d, formas: d.formas.map((x) => (ids.has(x.id) ? { ...x, relleno: colorRelleno } : x)) }))
  }
  // filtro de capas: dejar a la vista solo la capa activa (o volver a ver todas)
  const soloEstaCapa = () => cambiar((d) => ({ ...d, capas: d.capas.map((c) => ({ ...c, visible: c.id === capaActiva })) }), false)
  const verTodasCapas = () => cambiar((d) => ({ ...d, capas: d.capas.map((c) => ({ ...c, visible: true })) }), false)
  const degradarSeleccion = () => {
    const ids = new Set(formasSel.filter((x) => x.cerrada).map((x) => x.id))
    if (!ids.size) return setAviso("Elige una o más formas cerradas (o regiones pintadas) para darles degradado.")
    cambiar((d) => ({ ...d, formas: d.formas.map((x) => (ids.has(x.id) ? { ...x, relleno: colorRelleno, degradado: { c2: colorRelleno2, angulo: num(anguloDeg) || 0 } } : x)) }))
  }
  const descargarPNG = async () => {
    const r = svgDeDocumento(doc, { margen: 2, fondo: fondoPng ? "#FFFFFF" : null })
    if (!r) return setAviso("No hay nada visible para exportar.")
    const ppp = Math.max(30, Math.min(1200, num(pppPng) || 300))
    const px = pixelesPara(r.ancho, r.alto, ppp)
    try {
      const url = URL.createObjectURL(new Blob([r.svg], { type: "image/svg+xml" }))
      const img = new Image()
      await new Promise<void>((ok, mal) => {
        img.onload = () => ok()
        img.onerror = () => mal(new Error("imagen"))
        img.src = url
      })
      const lienzo = document.createElement("canvas")
      lienzo.width = px.w
      lienzo.height = px.h
      lienzo.getContext("2d")!.drawImage(img, 0, 0, px.w, px.h)
      URL.revokeObjectURL(url)
      const blob: Blob | null = await new Promise((ok) => lienzo.toBlob(ok, "image/png"))
      if (!blob) return setAviso("No se pudo crear el PNG.")
      const bytes = pngConPPP(new Uint8Array(await blob.arrayBuffer()), px.pppReal)
      const u2 = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "image/png" }))
      const a = document.createElement("a")
      a.href = u2
      a.download = `${nombreArchivo}.png`
      a.click()
      setTimeout(() => URL.revokeObjectURL(u2), 2000)
      setAviso(px.recortado ? `El diseño es muy grande: el PNG salió a ${px.pppReal} ppp (el máximo del navegador). Tamaño: ${px.w}×${px.h} px.` : `PNG listo: ${px.w}×${px.h} px a ${px.pppReal} ppp.`)
    } catch {
      setAviso("No se pudo crear el PNG en este navegador.")
    }
  }
  const quitarRelleno = () => {
    const ids = new Set(formasSel.map((x) => x.id))
    cambiar((d) => ({ ...d, formas: d.formas.filter((x) => !(ids.has(x.id) && x.relleno && x.capa === "guia")).map((x) => (ids.has(x.id) && x.relleno ? { ...x, relleno: undefined, degradado: undefined } : x)) }))
    setSel([])
  }
  const dividirRegiones = () => {
    if (formasSel.length < 1) return setAviso("Elige las formas y líneas que se cruzan para dividirlas en regiones.")
    const g = nuevoId()
    const reg = regionesDe(formasSel, formasSel[0].capa).map((x) => ({ ...x, grupo: g }))
    if (!reg.length) return setAviso("No encontré regiones cerradas en la selección.")
    reemplazarSel(reg, formasSel.map((x) => x.id))
  }
  const agregar = (nuevas: Forma[]) => {
    if (!nuevas.length) return
    cambiar((d) => ({ ...d, formas: [...d.formas, ...nuevas] }))
    setSel(nuevas.map((f) => f.id))
  }

  // ---------------- cotas, guías e imagen para calcar ----------------
  const acotarSeleccion = () => {
    const c = cajaDe(formasSel)
    if (!c) return setAviso("Elige algo para acotarlo.")
    cambiar((d) => ({ ...d, cotas: [...(d.cotas || []), ...acotarCaja(c, 10, formasSel.map((f) => f.id))] }))
  }
  // ---------------- semitono: foto a puntos ----------------
  const cargarFotoSemitono = async (archivo: File | undefined) => {
    if (!archivo) return
    try {
      const bmp = await createImageBitmap(archivo)
      const k = Math.min(1, 900 / Math.max(bmp.width, bmp.height))
      const c = document.createElement("canvas")
      c.width = Math.max(1, Math.round(bmp.width * k))
      c.height = Math.max(1, Math.round(bmp.height * k))
      const g = c.getContext("2d")!
      g.fillStyle = "#fff"
      g.fillRect(0, 0, c.width, c.height)
      g.drawImage(bmp, 0, 0, c.width, c.height)
      fotoSemitono.current = { g: gris(g.getImageData(0, 0, c.width, c.height)), w: c.width, h: c.height }
      setSemiFoto({ nombre: archivo.name, w: c.width, h: c.height })
      setAviso("")
    } catch {
      setAviso("No pude leer la imagen. Sube un JPG o PNG.")
    }
  }
  const opcionesSemitono = (): OpcionesSemitono => ({
    ancho: Math.max(10, deU(semi.ancho) || 0), paso: Math.max(0.5, deU(semi.paso) || 0), puntoMax: Math.max(0.2, deU(semi.puntoMax) || 0),
    puntoMin: Math.max(0, deU(semi.puntoMin) || 0), invertir: semi.invertir, tresbolillo: semi.tresbolillo,
  })
  const opcionesFotoLineas = (): OpcionesFotoLineas => ({
    ancho: Math.max(10, deU(semi.ancho) || 0), separacion: Math.max(0.5, deU(fotoLin.separacion) || 0), anchoMax: Math.max(0.2, deU(fotoLin.anchoMax) || 0),
    anchoMin: Math.max(0.06, deU(fotoLin.anchoMin) || 0), invertir: semi.invertir,
  })
  const generarFotoLineas = () => {
    const foto = fotoSemitono.current
    if (!foto) return setAviso("Primero elige una foto.")
    const r = fotoLineas(foto.g, foto.w, foto.h, opcionesFotoLineas())
    if (r.demasiado) return setAviso("La foto da demasiado detalle para tallarla en líneas. Sube la separación entre líneas o baja el ancho.")
    if (!r.cintas.length) return setAviso("No salió ninguna línea: la foto es muy clara. Prueba con «Tallar lo claro» o baja el ancho mínimo.")
    const existente = doc.capas.find((c) => operacionDe(c) === "foto")
    const id = existente ? existente.id : `c${Date.now().toString(36)}`
    const puestas = formasDeFotoLineas(r.cintas, id, nuevoId(), doc.hoja.ancho / 2 - r.ancho / 2, doc.hoja.alto / 2 - r.alto / 2)
    cambiar((d) => ({
      ...d,
      capas: existente ? d.capas : [...d.capas, { id, nombre: t("Foto en V"), color: "#FB7185", visible: true, maquinar: true, operacion: "foto" as const }],
      formas: [...d.formas, ...puestas],
    }))
    setSel(puestas.map((f) => f.id))
    setAviso(`${t("Foto lista")}: ${puestas.length} ${t("líneas en la capa Foto en V. En Maquinar se tallan con «Foto en V».")}`)
    setTimeout(() => ajustarVista(cajaDe(puestas)), 30)
  }
  const generarSemitono = () => {
    const foto = fotoSemitono.current
    if (!foto) return setAviso("Primero elige una foto.")
    const r = semitono(foto.g, foto.w, foto.h, opcionesSemitono())
    if (r.demasiados) return setAviso(`${t("Salen demasiados puntos (más de")} ${MAX_PUNTOS_SEMITONO}). ${t("Sube la separación entre puntos o baja el ancho.")}`)
    if (!r.puntos.length) return setAviso("No salió ningún punto: la foto es muy clara. Prueba con «Tallar lo claro» o baja el punto mínimo.")
    // la capa de semitono: se usa la que haya o se crea
    const existente = doc.capas.find((c) => operacionDe(c) === "semitono")
    const id = existente ? existente.id : `c${Date.now().toString(36)}`
    const grupo = nuevoId()
    const puestas = formasDeSemitono(r.puntos, id, grupo, doc.hoja.ancho / 2 - r.ancho / 2, doc.hoja.alto / 2 - r.alto / 2)
    cambiar((d) => ({
      ...d,
      capas: existente ? d.capas : [...d.capas, { id, nombre: t("Semitono"), color: "#F472B6", visible: true, maquinar: true, operacion: "semitono" as const }],
      formas: [...d.formas, ...puestas],
    }))
    setSel(puestas.map((f) => f.id))
    setAviso(`${t("Semitono listo")}: ${puestas.length} ${t("puntos en la capa Semitono. En Maquinar se tallan con «Semitono: puntos con V».")}`)
    setTimeout(() => ajustarVista(cajaDe(puestas)), 30)
  }
  const cargarFondo = (archivo: File | undefined) => {
    if (!archivo) return
    const lector = new FileReader()
    lector.onload = () => {
      const img = new Image()
      img.onload = () => {
        const esc = Math.min(1, 1600 / Math.max(img.width, img.height))
        const lienzo = document.createElement("canvas")
        lienzo.width = Math.max(1, Math.round(img.width * esc))
        lienzo.height = Math.max(1, Math.round(img.height * esc))
        const g = lienzo.getContext("2d")
        if (!g) return
        g.fillStyle = "#fff"
        g.fillRect(0, 0, lienzo.width, lienzo.height)
        g.drawImage(img, 0, 0, lienzo.width, lienzo.height)
        const w = doc.hoja.ancho
        setFondo({ src: lienzo.toDataURL("image/jpeg", 0.82), x: 0, y: 0, w, h: (w * lienzo.height) / lienzo.width, op: 0.5, visible: true })
        setAviso("")
      }
      img.onerror = () => setAviso("No se pudo leer esa imagen.")
      img.src = String(lector.result)
    }
    lector.readAsDataURL(archivo)
  }
  const aplicarCalibracion = () => {
    if (!fondo || calibPts.length < 2) return
    const real = deU(calibMm)
    const d = Math.hypot(calibPts[1][0] - calibPts[0][0], calibPts[1][1] - calibPts[0][1])
    if (!(real > 0) || d < 1e-9) return setAviso("Escribe la distancia real entre los dos puntos.")
    const f = real / d
    const o = calibPts[0]
    setFondo({ ...fondo, x: o[0] + (fondo.x - o[0]) * f, y: o[1] + (fondo.y - o[1]) * f, w: fondo.w * f, h: fondo.h * f })
    setCalibrando(false)
    setCalibPts([])
    setCalibMm("")
    setAviso("")
  }

  // ---------------- bloques reutilizables (se guardan en este navegador) ----------------
  const LLAVE_BLOQUES = "hetna_disenador_bloques_v1"
  useEffect(() => {
    try {
      const b = JSON.parse(localStorage.getItem(LLAVE_BLOQUES) || "[]")
      if (Array.isArray(b)) setBloques(b.filter((x) => x && typeof x.id === "string" && typeof x.nombre === "string" && Array.isArray(x.formas)))
    } catch {
      // sin bloques guardados
    }
  }, [])
  const guardarBloques = (lista: typeof bloques) => {
    setBloques(lista)
    try {
      localStorage.setItem(LLAVE_BLOQUES, JSON.stringify(lista))
    } catch {
      setAviso("No se pudo guardar el bloque en este navegador.")
    }
  }
  const crearBloque = () => {
    if (!formasSel.length || !cajaSel) return setAviso("Elige lo que quieres guardar como bloque.")
    const [cx, cy] = centro(cajaSel)
    const nombre = nombreBloque.trim() || `Bloque ${bloques.length + 1}`
    guardarBloques([...bloques, { id: nuevoId(), nombre, formas: formasSel.map((f) => mover(copiaForma(soltarEnlace(f)), -cx, -cy)) }])
    setNombreBloque("")
  }
  const ponerBloque = (b: { formas: Forma[] }) => {
    const grupos = new Map<string, string>()
    const nuevas = b.formas.map((f) => {
      const g = f.grupo ? grupos.get(f.grupo) || grupos.set(f.grupo, nuevoId()).get(f.grupo)! : undefined
      const h = mover(copiaForma(f, true), doc.hoja.ancho / 2, doc.hoja.alto / 2)
      return { ...h, capa: capasPorId[f.capa] ? f.capa : capaActiva, ...(g ? { grupo: g } : {}) }
    })
    agregar(nuevas)
  }

  // bloques enlazados: las copias se actualizan juntas cuando aplicas la edición de una al bloque
  const copiaSel = copiaDeSeleccion(doc.formas, formasSel)
  const ponerEnlazado = (b: { id: string; formas: Forma[] }) => {
    agregar(colocarEnlazado(b.formas, b.id, [doc.hoja.ancho / 2, doc.hoja.alto / 2], (id) => !!capasPorId[id], capaActiva))
    setAviso("Copia enlazada puesta. Edítala y toca «Aplicar a todas las copias».")
  }
  const aplicarAlBloque = () => {
    if (!copiaSel) return
    const r = aplicarCopiaAlBloque(doc.formas, copiaSel.grupo)
    if (!r) return
    const existe = bloques.some((b) => b.id === r.bloque)
    if (existe) guardarBloques(bloques.map((b) => (b.id === r.bloque ? { ...b, formas: r.maestro } : b)))
    if (r.otras) cambiar((d) => ({ ...d, formas: r.formas }))
    setAviso(`${r.otras} ${t("copias actualizadas")}${existe ? "" : ` · ${t("el bloque no está en este navegador: sólo se actualizó este diseño")}`}`)
  }

  // ---------------- guardado en el navegador ----------------
  const cargado = useRef(false)
  useEffect(() => {
    try {
      const d = documentoValido(JSON.parse(localStorage.getItem(LLAVE) || "null"))
      if (d) setDoc(d)
    } catch {
      // sin almacenamiento o dato viejo: diseño nuevo
    }
    cargado.current = true
    // primera vez en Diseñar y sin dibujo guardado: se pregunta qué trabajo se va a hacer
    try {
      const guardado = documentoValido(JSON.parse(localStorage.getItem(LLAVE) || "null"))
      if (!guardado?.formas.length && !localStorage.getItem("hetna_cam_nuevo_trabajo_visto") && activaRef.current) setNuevoTrabajo(true)
    } catch {
      // sin almacenamiento: no se pregunta
    }
  }, [])
  useEffect(() => {
    try {
      const f = JSON.parse(localStorage.getItem(LLAVE_FONDO) || "null")
      if (f && typeof f.src === "string" && [f.x, f.y, f.w, f.h, f.op].every((n: unknown) => typeof n === "number" && Number.isFinite(n)) && f.w > 0 && f.h > 0) setFondo({ ...f, visible: f.visible !== false })
    } catch {
      // sin imagen guardada
    }
  }, [])
  useEffect(() => {
    if (!cargado.current) return
    const id = setTimeout(() => {
      try {
        if (fondo) localStorage.setItem(LLAVE_FONDO, JSON.stringify(fondo))
        else localStorage.removeItem(LLAVE_FONDO)
      } catch {
        // imagen muy pesada para el navegador: se usa esta vez, pero no se guarda
      }
    }, 600)
    return () => clearTimeout(id)
  }, [fondo])
  useEffect(() => {
    if (!cargado.current) return
    const id = setTimeout(() => {
      try {
        localStorage.setItem(LLAVE, JSON.stringify(doc))
      } catch {
        // lleno o sin permiso: se sigue trabajando, sólo no se guarda
      }
    }, 600)
    return () => clearTimeout(id)
  }, [doc])

  // ---------------- vista ----------------
  const tam = useRef<{ w: number; h: number }>({ w: 800, h: 600 })
  const ajustarVista = useCallback(
    (c?: Caja | null) => {
      const r = svgRef.current?.getBoundingClientRect()
      if (!r) return
      tam.current = { w: r.width, h: r.height }
      const b = c || cajaDe(doc.formas) || { x0: 0, y0: 0, x1: doc.hoja.ancho, y1: doc.hoja.alto }
      const caj = c ? b : { x0: Math.min(0, b.x0), y0: Math.min(0, b.y0), x1: Math.max(doc.hoja.ancho, b.x1), y1: Math.max(doc.hoja.alto, b.y1) }
      const w = Math.max(1, caj.x1 - caj.x0), h = Math.max(1, caj.y1 - caj.y0)
      const z = Math.min((r.width - 80) / w, (r.height - 80) / h)
      setVista({ z, tx: (r.width - w * z) / 2 - caj.x0 * z, ty: (r.height + h * z) / 2 + caj.y0 * z })
    },
    [doc.formas, doc.hoja]
  )
  useEffect(() => {
    const id = setTimeout(() => ajustarVista(), 50)
    return () => clearTimeout(id)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // medida del lienzo (para la cuadrícula) al cambiar la ventana
  const [tamVersion, setTamVersion] = useState(0)
  useEffect(() => {
    const el = svgRef.current
    if (!el || typeof ResizeObserver === "undefined") return
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect()
      if (r.width < 2 || r.height < 2) return // lienzo oculto (vista sólo 3D): se conserva el último tamaño
      tam.current = { w: r.width, h: r.height }
      setTamVersion((v) => v + 1)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const aMundo = (cx: number, cy: number): P => {
    const r = svgRef.current!.getBoundingClientRect()
    return [(cx - r.left - vista.tx) / vista.z, -(cy - r.top - vista.ty) / vista.z]
  }
  const aPx = (p: P): [number, number] => [p[0] * vista.z + vista.tx, -p[1] * vista.z + vista.ty]

  // rueda: zoom alrededor del cursor (sin mover la página)
  useEffect(() => {
    const el = svgRef.current
    if (!el) return
    const rueda = (e: WheelEvent) => {
      e.preventDefault()
      const r = el.getBoundingClientRect()
      const sx = e.clientX - r.left, sy = e.clientY - r.top
      setVista((v) => {
        const k = Math.exp(-e.deltaY * 0.0015)
        const z = Math.min(200, Math.max(0.02, v.z * k))
        const f = z / v.z
        return { z, tx: sx - (sx - v.tx) * f, ty: sy - (sy - v.ty) * f }
      })
    }
    el.addEventListener("wheel", rueda, { passive: false })
    return () => el.removeEventListener("wheel", rueda)
  }, [])

  // ---------------- imán ----------------
  // punto de referencia del trazo en curso (para Orto, Perp y Tan)
  const referencia = (): P | null => {
    if (puntos.length) return puntos[puntos.length - 1].p
    const ar = arrastre.current
    return ar && (ar.tipo === "dibujo" || ar.tipo === "medir") ? ar.inicio : null
  }
  const imantar = (p: P, excluir: string[] = []): P => {
    const tol = (PX_TOCAR + 3) / vista.z
    const ref = referencia()
    if (puntos.length) {
      const q = puntos[0].p
      if (Math.hypot(q[0] - p[0], q[1] - p[1]) < tol) {
        setImantado(q)
        setTipoImantado("inicio")
        return [q[0], q[1]]
      }
    }
    if (imanes.size) {
      const m = imanEn(p, visibles.filter((f) => !excluir.includes(f.id)), imanes, tol, ref)
      if (m) {
        setImantado(m.p)
        setTipoImantado(m.tipo)
        return m.p
      }
    }
    setImantado(null)
    setTipoImantado(null)
    let q: P = iman && cuadricula ? [Math.round(p[0] / pasoMm) * pasoMm, Math.round(p[1] / pasoMm) * pasoMm] : p
    // las guías atraen el cursor en su eje
    for (const g of doc.guias || []) {
      if (g.eje === "x" && Math.abs(q[0] - g.pos) < tol) q = [g.pos, q[1]]
      else if (g.eje === "y" && Math.abs(q[1] - g.pos) < tol) q = [q[0], g.pos]
    }
    // Orto: sólo horizontal o vertical desde el punto anterior
    if (orto && ref) q = Math.abs(q[0] - ref[0]) >= Math.abs(q[1] - ref[1]) ? [q[0], ref[1]] : [ref[0], q[1]]
    return q
  }

  // coordenadas escritas, como en Rhino: "100,50" absoluta, "@50,0" relativa, "@80<30" distancia y ángulo
  const leerCoordenada = (texto: string): P | null => {
    const c = texto.replace(/\s+/g, "")
    const rel = c.startsWith("@")
    const cuerpo = rel ? c.slice(1) : c
    const base: P = rel ? referencia() || [0, 0] : [0, 0]
    const polar = cuerpo.match(/^(-?\d+(?:\.\d+)?)<(-?\d+(?:\.\d+)?)$/)
    if (polar) {
      const d = deU(polar[1]), ang = (Number(polar[2]) * Math.PI) / 180
      return [base[0] + d * Math.cos(ang), base[1] + d * Math.sin(ang)]
    }
    const xy = cuerpo.match(/^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/)
    if (!xy) return null
    return [base[0] + deU(xy[1]), base[1] + deU(xy[2])]
  }
  const ponerPunto = (q: P) => {
    if (herr === "linea" || herr === "curva") return setPuntos((l) => [...l, { p: q }])
    if (herr === "arco") {
      if (puntos.length < 2) return setPuntos((l) => [...l, { p: q }])
      const f = arco3Puntos(puntos[0].p, puntos[1].p, q, capaActiva)
      if (f) agregar([f])
      return setPuntos([])
    }
    if (herr === "texto") return ponerTexto(q)
    if (FIGURAS.includes(herr)) {
      if (!puntos.length) return setPuntos([{ p: q }])
      const f = figuraBorrador(puntos[0].p, q)
      if (f) agregar([f])
      return setPuntos([])
    }
    setHerr("linea")
    setPuntos([{ p: q }])
  }

  // forma bajo el cursor: la línea más cercana; si no, la cerrada más chica que lo contiene
  // guía bajo el cursor (a 6 px o menos)
  const guiaCerca = (p: P) => {
    const tol = 6 / vista.z
    return (doc.guias || []).find((g) => Math.abs((g.eje === "x" ? p[0] : p[1]) - g.pos) < tol) ?? null
  }
  const formaEn = (p: P): Forma | null => {
    const tol = PX_TOCAR / vista.z
    let mejor: Forma | null = null, dm = tol
    for (const f of seleccionables) {
      const d = distanciaAForma(p, f)
      if (d <= dm) {
        dm = d
        mejor = f
      }
    }
    if (mejor) return mejor
    let chica: Forma | null = null, am = Infinity
    for (const f of seleccionables) {
      if (!f.cerrada || distanciaAForma(p, f, true) > 0) continue
      const c = cajaDe([f])!
      const a = (c.x1 - c.x0) * (c.y1 - c.y0)
      if (a < am) {
        am = a
        chica = f
      }
    }
    return chica
  }

  // ---------------- dibujo con el ratón ----------------
  const terminarRuta = (cerrar: boolean) => {
    if (puntos.length >= 2) {
      const f: Forma = { id: nuevoId(), nodos: puntos.map((n) => ({ ...n, p: [n.p[0], n.p[1]] as P })), cerrada: cerrar && puntos.length >= 3, capa: capaActiva }
      if (f.cerrada) {
        // al cerrar sobre el primer punto, ese punto no se repite
        const ult = f.nodos[f.nodos.length - 1]
        if (Math.hypot(ult.p[0] - f.nodos[0].p[0], ult.p[1] - f.nodos[0].p[1]) < 1e-6) {
          f.nodos.pop()
          if (ult.a) f.nodos[0] = { ...f.nodos[0], a: ult.a }
        }
      }
      agregar([f])
    }
    setPuntos([])
  }

  const figuraBorrador = (a: P, b: P): Forma | null => {
    const dx = b[0] - a[0], dy = b[1] - a[1]
    const r = Math.hypot(dx, dy)
    if (herr === "rect" && rectCentro) return Math.abs(dx) > 1e-6 && Math.abs(dy) > 1e-6 ? rectangulo(a[0] - Math.abs(dx), a[1] - Math.abs(dy), 2 * Math.abs(dx), 2 * Math.abs(dy), Math.max(0, deU(radio) || 0), capaActiva) : null
    if (herr === "rect") return Math.abs(dx) > 1e-6 && Math.abs(dy) > 1e-6 ? rectangulo(a[0], a[1], dx, dy, Math.max(0, deU(radio) || 0), capaActiva) : null
    if (herr === "espiral") return r > 1e-6 ? espiral(a, (r * Math.min(95, Math.max(0, num(iniEsp) || 0))) / 100, r, num(vueltasEsp) || 4, Math.atan2(dy, dx), capaActiva) : null
    if (herr === "ranura") return r > 1e-6 ? ranura(a, b, Math.max(0.1, deU(anchoRanura) || 8 * u), capaActiva) : null
    if (herr === "circulo") return r > 1e-6 ? circulo(a[0], a[1], r, capaActiva) : null
    if (herr === "elipse") return Math.abs(dx) > 1e-6 && Math.abs(dy) > 1e-6 ? elipse(a[0] + dx / 2, a[1] + dy / 2, dx / 2, dy / 2, capaActiva) : null
    if (herr === "poligono") return r > 1e-6 ? poligono(a[0], a[1], r, num(lados) || 6, Math.atan2(dy, dx), capaActiva) : null
    if (herr === "estrella") return r > 1e-6 ? estrella(a[0], a[1], r, (r * Math.min(95, Math.max(5, num(interior) || 45))) / 100, num(puntas) || 5, Math.atan2(dy, dx), capaActiva) : null
    return null
  }

  // texto elegido (todas sus letras llevan los datos para volver a editarlo)
  const textoSel = formasSel.length && formasSel[0].texto && formasSel.every((f) => f.grupo && f.grupo === formasSel[0].grupo) ? formasSel[0] : null
  useEffect(() => {
    const m = textoSel?.texto
    if (!m) return
    setTexto(m.contenido)
    setAltoTexto(String(enU(m.alto)))
    setFuenteId(m.fuente)
    setEspaciadoTexto(String(m.espaciado))
    setInterTexto(String(m.interlineado))
    setAlineTexto(m.alineacion)
  }, [textoSel?.grupo]) // eslint-disable-line react-hooks/exhaustive-deps
  // cambia el contenido, la fuente, el alto o el espaciado de un texto ya puesto (queda en el mismo centro)
  const aplicarTextoElegido = async () => {
    if (!textoSel) return
    const tipo = FUENTES.find((f) => f.id === fuenteId) || FUENTES[0]
    const alto = deU(altoTexto)
    if (!texto.trim() || !(alto > 0)) return setAviso("Escribe el texto y su alto en el panel de la derecha.")
    try {
      const fuente = await cargarFuente(tipo)
      const meta: TextoMeta = { contenido: texto, alto, fuente: tipo.id, espaciado: num(espaciadoTexto) || 0, interlineado: num(interTexto) || 1.25, alineacion: alineTexto }
      const trazos = textoATrazos(fuente, texto, alto, textoSel.capa, meta.espaciado, { interlineado: meta.interlineado, alineacion: meta.alineacion })
      if (!trazos.length) return setAviso("Esa fuente no tiene esas letras.")
      const c = cajaDe(formasSel)!
      const cen = centro(c)
      const g = nuevoId()
      const nuevas = desdeTrazos(trazos, textoSel.capa, [textoSel.capa]).map((f) => ({ ...mover(f, cen[0], cen[1]), grupo: g, texto: meta }))
      reemplazarSel(nuevas, formasSel.map((f) => f.id))
    } catch {
      setAviso("No se pudo cargar la fuente. Revisa tu conexión e intenta de nuevo.")
    }
  }

  const ponerTexto = async (en: P) => {
    const tipo = FUENTES.find((f) => f.id === fuenteId) || FUENTES[0]
    const alto = deU(altoTexto)
    if (!texto.trim() || !(alto > 0)) return setAviso("Escribe el texto y su alto en el panel de la derecha.")
    try {
      const fuente = await cargarFuente(tipo)
      const meta: TextoMeta = { contenido: texto, alto, fuente: tipo.id, espaciado: num(espaciadoTexto) || 0, interlineado: num(interTexto) || 1.25, alineacion: alineTexto }
      const trazos = textoATrazos(fuente, texto, alto, capaActiva, meta.espaciado, { interlineado: meta.interlineado, alineacion: meta.alineacion })
      if (!trazos.length) return setAviso("Esa fuente no tiene esas letras.")
      const g = nuevoId()
      const formas = desdeTrazos(trazos, capaActiva, [capaActiva]).map((f) => ({ ...mover(f, en[0], en[1]), grupo: g, texto: meta }))
      agregar(formas)
      setHerr("seleccionar")
    } catch {
      setAviso("No se pudo cargar la fuente. Revisa tu conexión e intenta de nuevo.")
    }
  }

  // ---------------- eventos del lienzo ----------------
  const alBajar = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button === 2) return
    ;(e.target as Element).setPointerCapture?.(e.pointerId)
    const p = aMundo(e.clientX, e.clientY)
    const px: [number, number] = [e.clientX, e.clientY]
    setAviso("")
    if (e.button === 1 || herr === "mano" || espacio) {
      arrastre.current = { tipo: "pan", inicio: p, inicioPx: px, original: [], vista }
      return
    }
    // calibrar la imagen: dos puntos de la imagen
    if (calibrando) {
      setCalibPts((l) => (l.length >= 2 ? [imantar(p)] : [...l, imantar(p)]))
      return
    }
    if (modoBase) {
      const q = imantar(p)
      if (modoBase === "girar") {
        transformarSel((f) => girar(f, ((num(giro) || 0) * Math.PI) / 180, q))
        setModoBase(null)
        return
      }
      if (!baseP) {
        setBaseP(q)
        setAviso("Ahora toca el punto de destino.")
        return
      }
      const dx = q[0] - baseP[0], dy = q[1] - baseP[1]
      if (modoBase === "copiar") duplicar(dx, dy)
      else transformarSel((f) => mover(f, dx, dy))
      setModoBase(null)
      setBaseP(null)
      setAviso("")
      return
    }
    if (modoPick) {
      const f = formaEn(p)
      if (!f) return
      if (sel.includes(f.id)) return setAviso("Toca otra forma, la que sirve de guía o de cuchilla.")
      if (modoPick === "texto") {
        const nuevas = ajustarACurva(formasSel, f, !ladoCurvaInv)
        if (!nuevas.length) return setAviso("Esa forma no sirve de guía.")
        reemplazarSel(nuevas, formasSel.map((g) => g.id))
      } else if (modoPick === "curva") {
        const cs = copiasEnCurva(formasSel, f, { n: num(copiasCurva) || 2, girar: giroCurva, escalaFin: Math.max(0.05, (num(escalaCurva) || 100) / 100) })
        if (!cs.length) return setAviso("Esa forma no sirve de guía.")
        agregar(cs)
      } else {
        const nuevas: Forma[] = []
        const quitar: string[] = []
        for (const g of formasSel) {
          const partes = dividirConVector([g], f)
          if (partes.length) {
            nuevas.push(...partes)
            quitar.push(g.id)
          }
        }
        if (!nuevas.length) return setAviso("Ese vector no atraviesa las formas elegidas.")
        reemplazarSel(nuevas, quitar)
      }
      setModoPick(null)
      setAviso("")
      return
    }
    if (herr === "cota" && (tipoCota === "radio" || tipoCota === "diametro")) {
      const f = formaEn(p)
      const ci = f ? circuloDeForma(f) : null
      if (!f || !ci) return setAviso("Toca un círculo o un arco.")
      const ang = Math.atan2(p[1] - ci.c[1], p[0] - ci.c[0])
      cambiar((dd) => ({ ...dd, cotas: [...(dd.cotas || []), { id: nuevoId(), a: ci.c, b: [ci.c[0] + ci.r * Math.cos(ang), ci.c[1] + ci.r * Math.sin(ang)], d: 0, tipo: tipoCota, rf: f.id }] }))
      setAviso("")
      return
    }
    if (herr === "cota" && tipoCota === "angulo") {
      const q = imantar(p)
      if (puntos.length < 2) {
        setPuntos((l) => [...l, { p: q }])
        setAviso(puntos.length === 0 ? "Toca un punto de un lado del ángulo." : "Toca un punto del otro lado.")
        return
      }
      const [v, a] = [puntos[0].p, puntos[1].p]
      const R = Math.max(2, Math.min(Math.hypot(a[0] - v[0], a[1] - v[1]), Math.hypot(q[0] - v[0], q[1] - v[1])) * 0.6)
      cambiar((dd) => ({ ...dd, cotas: [...(dd.cotas || []), { id: nuevoId(), a, b: q, v, d: R, tipo: "angulo" }] }))
      setPuntos([])
      setAviso("")
      return
    }
    if (herr === "cota") {
      const q = imantar(p)
      if (puntos.length < 2) {
        if (puntos.length === 1 && Math.hypot(q[0] - puntos[0].p[0], q[1] - puntos[0].p[1]) < 1e-6) return
        setPuntos((l) => [...l, { p: q }])
        return
      }
      const a = puntos[0].p
      const b = puntos[1].p
      const hv = tipoCota === "horizontal" || tipoCota === "vertical" ? tipoCota : undefined
      const d = separacionDeCota(hv, a, b, q)
      cambiar((dd) => ({ ...dd, cotas: [...(dd.cotas || []), { id: nuevoId(), a, b, d: Math.abs(d) < 1e-6 ? 10 : d, ...(hv ? { tipo: hv } : {}), ...(anclaEnPunto(dd.formas, a) ? { ra: anclaEnPunto(dd.formas, a) } : {}), ...(anclaEnPunto(dd.formas, b) ? { rb: anclaEnPunto(dd.formas, b) } : {}) }] }))
      setPuntos([])
      return
    }
    if (herr === "guia") {
      const q = imantar(p)
      const pos = ejeGuia === "x" ? q[0] : q[1]
      cambiar((dd) => ({ ...dd, guias: [...(dd.guias || []), { id: nuevoId(), eje: ejeGuia, pos }] }))
      return
    }
    if (herr === "bote" || herr === "creador") {
      // la tinta son los trazos y contornos visibles (sin los rellenos ya puestos)
      const base = doc.formas.filter((x) => !x.relleno && capasPorId[x.capa]?.visible !== false)
      const g = nuevoId()
      const reg = celdaEn(base, p, herr === "bote" ? "guia" : capaActiva)
      if (!reg.length) return setAviso("Ahí no hay una región cerrada. Revisa que las líneas se toquen y cierren el espacio.")
      agregar(reg.map((x) => ({ ...x, grupo: g, ...(herr === "bote" ? { relleno: colorRelleno } : {}) })))
      return
    }
    if (herr === "pincel") {
      muestrasPincel.current = [{ p, presion: e.pressure || 0.5, ms: e.timeStamp }]
      setTrazoPincel([p])
      setSel([])
      arrastre.current = { tipo: "pincel", inicio: p, inicioPx: px, original: [] }
      return
    }
    if (herr === "anchura") {
      const f = formaEn(p)
      if (!f) return setAviso("Toca un trazo para ensanchar o adelgazar esa parte.")
      const pos = posicionEnForma(f, p)
      if (!pos) return
      setSel(conGrupo([f.id]))
      const base = Math.max(0.05, deU(grosorTxt) || 2)
      const conG = f.grosor ? f : { ...f, grosor: grosorUniforme(base, remateG, esquinaG) }
      arrastre.current = { tipo: "ancho", inicio: p, inicioPx: px, original: [conG], anchoT: pos.t, anchoPunto: pos.punto }
      return
    }
    if (herr === "seleccionar") {
      // asas de la caja de selección
      const asa = (e.target as Element).getAttribute?.("data-asa")
      if (asa && cajaSel) {
        arrastre.current = { tipo: asa === "giro" ? "girar" : "escala", inicio: p, inicioPx: px, original: formasSel.map((f) => copiaForma(f)), caja: cajaSel, asa }
        return
      }
      const f = formaEn(p)
      // una guía se agarra y se arrastra (si no hay una forma encima); también queda elegida para borrarla
      const gt = !f ? guiaCerca(p) : null
      if (gt) {
        setMarca({ tipo: "guia", id: gt.id })
        setSel([])
        arrastre.current = { tipo: "guia", guiaId: gt.id, inicio: p, inicioPx: px, original: [] }
        return
      }
      // una cota se elige con un clic sobre su línea, sus patas o su texto
      const ct = !f ? cotaCerca(doc.cotas || [], doc.formas, p, 6 / vista.z) : null
      if (ct) {
        setMarca({ tipo: "cota", id: ct.id })
        setSel([])
        return
      }
      if (marca) setMarca(null)
      if (f) {
        let ids = sel
        if (e.shiftKey) ids = sel.includes(f.id) ? sel.filter((i) => !conGrupo([f.id]).includes(i)) : conGrupo([...sel, f.id])
        else if (!sel.includes(f.id)) ids = conGrupo([f.id])
        setSel(ids)
        arrastre.current = { tipo: "mover", inicio: imantar(p, ids), inicioPx: px, original: doc.formas.filter((x) => ids.includes(x.id)).map((x) => copiaForma(x)) }
      } else {
        if (!e.shiftKey) setSel([])
        arrastre.current = { tipo: "caja", inicio: p, inicioPx: px, original: [] }
        setCaja({ a: p, b: p })
      }
      return
    }
    if (herr === "nodos") {
      const objetivo = (e.target as Element).getAttribute?.("data-nodo")
      if (objetivo) {
        const [id, i, cual] = objetivo.split("|")
        const idx = Number(i)
        if (cual === "p" && e.shiftKey) {
          setNodoSel({ id, i: idx })
          setNodosMarcados((l) => (l.includes(idx) ? l.filter((x) => x !== idx) : [...l, idx]))
          return
        }
        const varios = cual === "p" && nodosMarcados.includes(idx) && nodosMarcados.length > 1 ? nodosMarcados : undefined
        if (cual === "p" && !varios) setNodosMarcados([idx])
        setNodoSel({ id, i: idx })
        arrastre.current = { tipo: cual === "p" ? "nodo" : "manija", inicio: p, inicioPx: px, original: doc.formas.filter((x) => x.id === id).map((x) => copiaForma(x)), nodo: { id, i: idx, cual: cual as "p" | "a" | "b", varios } }
        return
      }
      const f = formaEn(p)
      if (!f && sel.length === 1) {
        // en vacío con una forma elegida: caja para marcar varios nodos
        arrastre.current = { tipo: "caja", inicio: p, inicioPx: px, original: [] }
        setCaja({ a: p, b: p })
        return
      }
      setSel(f ? [f.id] : [])
      setNodoSel(null)
      setNodosMarcados([])
      return
    }
    if (herr === "recortar") {
      const f = formaEn(p)
      if (!f || distanciaAForma(p, f) * vista.z > PX_TOCAR * 1.5) return setAviso("Toca el pedazo de línea que quieres quitar (entre dos cruces).")
      const r = recortar(f, visibles, p)
      if (!r) return setAviso("Esa línea no cruza con otra: no hay qué recortar.")
      cambiar((d) => ({ ...d, formas: [...d.formas.filter((x) => x.id !== f.id), ...r] }))
      return
    }
    if (herr === "filete") {
      const f = formaEn(p)
      if (!f) return setAviso("Toca la esquina de un vector.")
      let i = -1, dm = (PX_TOCAR * 2) / vista.z
      f.nodos.forEach((n, k) => {
        const d = Math.hypot(n.p[0] - p[0], n.p[1] - p[1])
        if (d < dm) {
          dm = d
          i = k
        }
      })
      if (i < 0) return setAviso("Toca justo la esquina (un nodo).")
      const r = deU(rEsquinas)
      if (!(r > 0)) return setAviso("Pon el radio en «Redondear esquinas».")
      // sólo esa esquina: las demás se marcan con manijas de largo cero para que no se toquen
      const N = f.nodos.length
      const vecino = (k: number) => k === i || k === (i + 1) % N || k === (i - 1 + N) % N
      const tmp = { ...f, nodos: f.nodos.map((n, k) => (vecino(k) ? n : { ...n, a: n.a || n.p, b: n.b || n.p })) }
      const g = redondearEsquinas(tmp, r)
      const limpia = { ...g, nodos: g.nodos.map((n) => ({ p: n.p, ...(n.a && (n.a[0] !== n.p[0] || n.a[1] !== n.p[1]) ? { a: n.a } : {}), ...(n.b && (n.b[0] !== n.p[0] || n.b[1] !== n.p[1]) ? { b: n.b } : {}) })) }
      cambiar((d) => ({ ...d, formas: d.formas.map((x) => (x.id === f.id ? limpia : x)) }))
      return
    }
    if (herr === "chaflan") {
      const f = formaEn(p)
      if (!f) return setAviso("Toca la esquina de un vector.")
      let i = -1, dm = (PX_TOCAR * 2) / vista.z
      f.nodos.forEach((n, k) => {
        const d = Math.hypot(n.p[0] - p[0], n.p[1] - p[1])
        if (d < dm) {
          dm = d
          i = k
        }
      })
      if (i < 0) return setAviso("Toca justo la esquina (un nodo).")
      const dist = deU(distChaflan)
      if (!(dist > 0)) return setAviso("Pon la distancia del chaflán en el panel de la derecha.")
      const g = chaflan(f, i, dist)
      if (!g) return setAviso("Esa esquina tiene curva: el chaflán es para esquinas rectas.")
      cambiar((d) => ({ ...d, formas: d.formas.map((x) => (x.id === f.id ? g : x)) }))
      return
    }
    if (herr === "extender") {
      const f = formaEn(p)
      if (!f || f.cerrada) return setAviso("Toca cerca del extremo de una línea abierta.")
      const ini = f.nodos[0].p, fin = f.nodos[f.nodos.length - 1].p
      const extremo = Math.hypot(ini[0] - p[0], ini[1] - p[1]) < Math.hypot(fin[0] - p[0], fin[1] - p[1]) ? "inicio" : "fin"
      const g = extender(f, extremo, visibles)
      if (!g) return setAviso("No hay ningún vector adelante donde llegue ese extremo (o el último tramo es curvo).")
      cambiar((d) => ({ ...d, formas: d.formas.map((x) => (x.id === f.id ? g : x)) }))
      return
    }
    if (herr === "tijeras") {
      const f = formaEn(p)
      if (!f || distanciaAForma(p, f) * vista.z > PX_TOCAR * 1.5) return setAviso("Toca la línea del vector donde quieres cortarlo.")
      const partes = partirEnPunto(f, p)
      cambiar((d) => ({ ...d, formas: [...d.formas.filter((x) => x.id !== f.id), ...partes] }))
      setSel(partes.map((x) => x.id))
      return
    }
    if (herr === "medir") {
      const a = imantar(p)
      arrastre.current = { tipo: "medir", inicio: a, inicioPx: px, original: [] }
      setMedida({ a, b: a })
      return
    }
    if (herr === "texto") {
      ponerTexto(imantar(p))
      return
    }
    if (herr === "linea") {
      const q = imantar(p)
      if (puntos.length >= 3 && Math.hypot(q[0] - puntos[0].p[0], q[1] - puntos[0].p[1]) < PX_TOCAR / vista.z) return terminarRuta(true)
      setPuntos((l) => [...l, { p: q }])
      return
    }
    if (herr === "curva") {
      const q = imantar(p)
      if (puntos.length >= 2 && Math.hypot(q[0] - puntos[0].p[0], q[1] - puntos[0].p[1]) < PX_TOCAR / vista.z) return terminarRuta(true)
      setPuntos((l) => [...l, { p: q }])
      arrastre.current = { tipo: "curva", inicio: q, inicioPx: px, original: [] }
      return
    }
    if (herr === "rectrot") {
      const q = imantar(p)
      if (puntos.length < 2) {
        if (puntos.length === 1 && Math.hypot(q[0] - puntos[0].p[0], q[1] - puntos[0].p[1]) < 1e-6) return
        setPuntos((l) => [...l, { p: q }])
      } else {
        const f = rectanguloPor3(puntos[0].p, puntos[1].p, q, capaActiva)
        if (f) agregar([f])
        setPuntos([])
      }
      return
    }
    if (herr === "arco") {
      const q = imantar(p)
      if (puntos.length < 2) setPuntos((l) => [...l, { p: q }])
      else {
        const f = arco3Puntos(puntos[0].p, puntos[1].p, q, capaActiva)
        if (f) agregar([f])
        setPuntos([])
      }
      return
    }
    // figuras por arrastre (o, si el primer punto se escribió, este clic la termina)
    const a = imantar(p)
    if (puntos.length) {
      const f = figuraBorrador(puntos[0].p, a)
      if (f) agregar([f])
      setPuntos([])
      return
    }
    arrastre.current = { tipo: "dibujo", inicio: a, inicioPx: px, original: [] }
    setArrastreDibujo({ a, b: a })
  }

  /** Dónde termina la figura que se está arrastrando: con el imán y, con Shift, cuadrada (rectángulo y elipse). */
  const finDibujo = (inicio: P, p: P, shift: boolean): P => {
    let b = imantar(p)
    if (shift && (herr === "rect" || herr === "elipse")) {
      const s = Math.max(Math.abs(b[0] - inicio[0]), Math.abs(b[1] - inicio[1]))
      b = [inicio[0] + Math.sign(b[0] - inicio[0] || 1) * s, inicio[1] + Math.sign(b[1] - inicio[1] || 1) * s]
    }
    return b
  }

  const alMover = (e: React.PointerEvent<SVGSVGElement>) => {
    const p = aMundo(e.clientX, e.clientY)
    setCursor(p)
    const ar = arrastre.current
    if (!ar) {
      if (herr === "seleccionar") {
        const g = guiaCerca(p)
        const eje = g && !formaEn(p) ? g.eje : null
        if (eje !== guiaSobre) setGuiaSobre(eje)
      }
      if (["linea", "curva", "arco", "rect", "ranura", "circulo", "elipse", "poligono", "estrella", "texto", "medir", "cota", "guia", "espiral", "rectrot"].includes(herr) || calibrando) imantar(p)
      return
    }
    const movido = Math.hypot(e.clientX - ar.inicioPx[0], e.clientY - ar.inicioPx[1]) > 2
    if (ar.tipo === "pincel") {
      const m = muestrasPincel.current
      const ult = m[m.length - 1]
      // ignora movimientos de menos de 1 píxel de pantalla
      if (ult && Math.hypot(p[0] - ult.p[0], p[1] - ult.p[1]) * vista.z < 1) return
      m.push({ p, presion: e.pressure || 0.5, ms: e.timeStamp })
      setTrazoPincel(m.map((x) => x.p))
      return
    }
    if (ar.tipo === "pan" && ar.vista) {
      setVista({ ...ar.vista, tx: ar.vista.tx + e.clientX - ar.inicioPx[0], ty: ar.vista.ty + e.clientY - ar.inicioPx[1] })
      return
    }
    if (ar.tipo === "caja") {
      setCaja({ a: ar.inicio, b: p })
      return
    }
    if (ar.tipo === "medir") {
      setMedida({ a: ar.inicio, b: imantar(p) })
      return
    }
    if (ar.tipo === "dibujo") {
      setArrastreDibujo({ a: ar.inicio, b: finDibujo(ar.inicio, p, e.shiftKey) })
      return
    }
    if (ar.tipo === "curva") {
      if (!movido) return
      const q = p
      const c = ar.inicio
      setPuntos((l) => {
        if (!l.length) return l
        const base = l[l.length - 1]
        const ult: { p: P; a?: P; b?: P } = l.length === 1 ? { p: base.p, b: q } : { p: base.p, b: q, a: [2 * c[0] - q[0], 2 * c[1] - q[1]] }
        return [...l.slice(0, -1), ult]
      })
      return
    }
    if (!movido) return
    if (!ar.yaGuardo) {
      marcarHistorial()
      ar.yaGuardo = true
    }
    if (ar.tipo === "ancho" && ar.anchoPunto && ar.anchoT !== undefined) {
      const w = 2 * Math.hypot(p[0] - ar.anchoPunto[0], p[1] - ar.anchoPunto[1])
      const orig = ar.original[0]
      const nuevo = { ...orig, grosor: conAnchoEn(orig.grosor!, ar.anchoT, w) }
      setDoc((d) => ({ ...d, formas: d.formas.map((x) => (x.id === orig.id ? nuevo : x)) }))
      return
    }
    if (ar.tipo === "guia" && ar.guiaId) {
      setDoc((d) => ({
        ...d,
        guias: (d.guias || []).map((g) => {
          if (g.id !== ar.guiaId) return g
          const v = g.eje === "x" ? p[0] : p[1]
          return { ...g, pos: iman && cuadricula ? Math.round(v / pasoMm) * pasoMm : red(v, 2) }
        }),
      }))
      return
    }
    const ids = ar.original.map((f) => f.id)
    const reemplazar = (nuevas: Forma[]) => {
      const m = new Map(nuevas.map((f) => [f.id, f]))
      setDoc((d) => ({ ...d, formas: d.formas.map((f) => m.get(f.id) || f) }))
    }
    if (ar.tipo === "mover") {
      const q = imantar(p, ids)
      let dx = q[0] - ar.inicio[0], dy = q[1] - ar.inicio[1]
      if (e.shiftKey) Math.abs(dx) > Math.abs(dy) ? (dy = 0) : (dx = 0)
      reemplazar(ar.original.map((f) => mover(f, dx, dy)))
      return
    }
    if (ar.tipo === "escala" && ar.caja && ar.asa) {
      const c = ar.caja
      const asa = ar.asa
      const ancla: P = [asa.includes("w") ? c.x1 : asa.includes("e") ? c.x0 : (c.x0 + c.x1) / 2, asa.includes("s") ? c.y1 : asa.includes("n") ? c.y0 : (c.y0 + c.y1) / 2]
      const q = imantar(p, ids)
      const w0 = c.x1 - c.x0 || 1, h0 = c.y1 - c.y0 || 1
      let kx = asa.includes("e") ? (q[0] - c.x0) / w0 : asa.includes("w") ? (c.x1 - q[0]) / w0 : 1
      let ky = asa.includes("n") ? (q[1] - c.y0) / h0 : asa.includes("s") ? (c.y1 - q[1]) / h0 : 1
      const esquina = asa.length === 2
      if (esquina && proporcional !== e.shiftKey) {
        const k = Math.abs(kx) > Math.abs(ky) ? kx : ky
        kx = k
        ky = k
      }
      if (Math.abs(kx) < 1e-3 || Math.abs(ky) < 1e-3) return
      reemplazar(ar.original.map((f) => escalar(f, kx, ky, ancla)))
      return
    }
    if (ar.tipo === "girar" && ar.caja) {
      const c = centro(ar.caja)
      let ang = Math.atan2(p[1] - c[1], p[0] - c[0]) - Math.atan2(ar.inicio[1] - c[1], ar.inicio[0] - c[0])
      if (e.shiftKey) ang = Math.round(ang / (Math.PI / 12)) * (Math.PI / 12)
      reemplazar(ar.original.map((f) => girar(f, ang, c)))
      return
    }
    if ((ar.tipo === "nodo" || ar.tipo === "manija") && ar.nodo) {
      const f0 = ar.original[0]
      const { i, cual } = ar.nodo
      const q = cual === "p" ? imantar(p, []) : p
      const nodos = f0.nodos.map((n) => ({ ...n }))
      const n = { ...nodos[i] }
      if (cual === "p") {
        const dx = q[0] - n.p[0], dy = q[1] - n.p[1]
        n.p = q
        if (n.a) n.a = [n.a[0] + dx, n.a[1] + dy]
        if (n.b) n.b = [n.b[0] + dx, n.b[1] + dy]
      } else {
        const otra = cual === "a" ? "b" : "a"
        n[cual] = q
        // nodo suave: la otra manija sigue la dirección (Alt la suelta)
        const o = n[otra]
        if (o && !e.altKey) {
          const L = Math.hypot(o[0] - n.p[0], o[1] - n.p[1])
          const v: P = [n.p[0] - q[0], n.p[1] - q[1]]
          const lv = Math.hypot(v[0], v[1]) || 1
          n[otra] = [n.p[0] + (v[0] / lv) * L, n.p[1] + (v[1] / lv) * L]
        }
      }
      nodos[i] = n
      if (cual === "p" && ar.nodo.varios) {
        // varios nodos marcados: todos se mueven lo mismo que el que se arrastra
        const ddx = n.p[0] - f0.nodos[i].p[0], ddy = n.p[1] - f0.nodos[i].p[1]
        for (const k of ar.nodo.varios) {
          const o = f0.nodos[k]
          if (k === i || !o) continue
          nodos[k] = { p: [o.p[0] + ddx, o.p[1] + ddy], ...(o.a ? { a: [o.a[0] + ddx, o.a[1] + ddy] as P } : {}), ...(o.b ? { b: [o.b[0] + ddx, o.b[1] + ddy] as P } : {}) }
        }
      }
      reemplazar([{ ...f0, nodos }])
    }
  }

  const alSubir = (e: React.PointerEvent<SVGSVGElement>) => {
    const ar = arrastre.current
    arrastre.current = null
    if (!ar) return
    if (ar.tipo === "pincel") {
      const m = muestrasPincel.current
      muestrasPincel.current = []
      setTrazoPincel([])
      if (m.length < 2) return
      const tol = Math.max(0.05, 0.8 / vista.z)
      if (pincelModo === "caligrafico") {
        const pts = suavizarPuntos(simplificarMuestras(m, tol).map((x) => x.p), 2)
        const formas = plumillaCaligrafica(pts, Math.max(0.1, deU(grosorTxt) || 3), num(plumAngulo) || 0, capaActiva)
        if (!formas.length) return setAviso("El trazo quedó muy corto.")
        agregar(formas)
        return
      }
      const f = formaDeTrazo(m, capaActiva, Math.max(0.1, deU(grosorTxt) || 2), tol)
      if (!f) return setAviso("El trazo quedó muy corto.")
      agregar([f])
      return
    }
    if (ar.tipo === "caja") {
      // La caja se toma de donde se soltó el puntero, no de la última que se dibujó en pantalla: al soltar muy rápido
      // (un toque con arrastre corto, un trackpad) esa venía atrasada o vacía y la selección no agarraba nada.
      const c = { a: ar.inicio, b: aMundo(e.clientX, e.clientY) }
      setCaja(null)
      const x0 = Math.min(c.a[0], c.b[0]), x1 = Math.max(c.a[0], c.b[0]), y0 = Math.min(c.a[1], c.b[1]), y1 = Math.max(c.a[1], c.b[1])
      if ((x1 - x0) * vista.z < 3 && (y1 - y0) * vista.z < 3) {
        if (herr === "nodos") {
          setSel([])
          setNodoSel(null)
          setNodosMarcados([])
        }
        return
      }
      if (herr === "nodos") {
        const fn = sel.length === 1 ? doc.formas.find((x) => x.id === sel[0]) : null
        if (fn) {
          const dentro = fn.nodos.map((_, i) => i).filter((i) => fn.nodos[i].p[0] >= x0 && fn.nodos[i].p[0] <= x1 && fn.nodos[i].p[1] >= y0 && fn.nodos[i].p[1] <= y1)
          const todos = e.shiftKey ? [...new Set([...nodosMarcados, ...dentro])] : dentro
          setNodosMarcados(todos)
          setNodoSel(todos.length ? { id: fn.id, i: todos[0] } : null)
          return
        }
      }
      // de izquierda a derecha: completas adentro; de derecha a izquierda: las que toca
      const completa = c.b[0] >= c.a[0]
      const dentro = seleccionables.filter((f) => {
        const b = cajaDe([f])
        if (!b) return false
        return completa ? b.x0 >= x0 && b.x1 <= x1 && b.y0 >= y0 && b.y1 <= y1 : b.x1 >= x0 && b.x0 <= x1 && b.y1 >= y0 && b.y0 <= y1
      })
      const ids = conGrupo(dentro.map((f) => f.id))
      setSel((s) => (e.shiftKey ? [...new Set([...s, ...ids])] : ids))
      return
    }
    if (ar.tipo === "medir") return
    if (ar.tipo === "dibujo") {
      // igual: la figura termina donde se soltó (antes, al soltar rápido, no se creaba o quedaba más chica de lo dibujado)
      const b = finDibujo(ar.inicio, aMundo(e.clientX, e.clientY), e.shiftKey)
      const f = figuraBorrador(ar.inicio, b)
      setArrastreDibujo(null)
      if (f && Math.hypot(b[0] - ar.inicio[0], b[1] - ar.inicio[1]) * vista.z > 3) agregar([f])
    }
  }

  const alDobleClic = (e: React.MouseEvent<SVGSVGElement>) => {
    if (herr === "linea" || herr === "curva") {
      // los dos clics del doble clic agregaron puntos encima del último: se quitan
      const l = puntos.slice()
      while (l.length >= 2 && Math.hypot(l[l.length - 1].p[0] - l[l.length - 2].p[0], l[l.length - 1].p[1] - l[l.length - 2].p[1]) * vista.z < PX_TOCAR) l.pop()
      if (l.length >= 2) agregar([{ id: nuevoId(), nodos: l.map((n) => ({ ...n })), cerrada: false, capa: capaActiva }])
      setPuntos([])
      return
    }
    if (herr === "nodos" && sel.length === 1) {
      const f = doc.formas.find((x) => x.id === sel[0])
      if (!f) return
      const p = aMundo(e.clientX, e.clientY)
      const q = puntoMasCercano(f, p)
      if (q.d * vista.z > PX_TOCAR * 1.5) return
      cambiar((d) => ({ ...d, formas: d.formas.map((x) => (x.id === f.id ? insertarNodo(x, q.tramo, q.u) : x)) }))
      setNodoSel({ id: f.id, i: q.tramo + 1 })
      return
    }
    if (herr === "seleccionar") {
      const f = formaEn(aMundo(e.clientX, e.clientY))
      if (f && f.cerrada) {
        // forma cerrada: se levanta en relieve y se abre su paso (los nodos siguen con su herramienta)
        setSel([f.id])
        levantar(cambiar, llaveRelieve(f))
        setPasoSel(llaveRelieve(f))
        setVerModo((m) => (m === "2d" ? "ambos" : m))
      } else if (f) {
        setSel([f.id])
        setHerr("nodos")
      }
    }
  }

  // ---------------- acciones ----------------
  const borrarSel = () => {
    if (marca) {
      const m = marca
      setMarca(null)
      cambiar((d) => (m.tipo === "guia" ? { ...d, guias: (d.guias || []).filter((x) => x.id !== m.id) } : { ...d, cotas: (d.cotas || []).filter((x) => x.id !== m.id) }))
      return
    }
    if (herr === "nodos" && nodoSel) {
      const f = doc.formas.find((x) => x.id === nodoSel.id)
      if (!f) return
      let g: Forma | null = f
      const lista = nodosMarcados.length > 1 ? [...nodosMarcados].sort((a, b) => b - a) : [nodoSel.i]
      for (const k of lista) {
        g = g ? borrarNodo(g, k) : null
        if (!g) break
      }
      setNodosMarcados([])
      cambiar((d) => ({ ...d, formas: g ? d.formas.map((x) => (x.id === f.id ? g : x)) : d.formas.filter((x) => x.id !== f.id) }))
      setNodoSel(null)
      return
    }
    if (!sel.length) return
    cambiar((d) => ({ ...d, formas: d.formas.filter((f) => !sel.includes(f.id)) }))
    setSel([])
  }
  const empezarBase = (modo: "copiar" | "mover" | "girar") => {
    if (!formasSel.length) return setAviso("Elige algo primero.")
    setHerr("seleccionar")
    setModoBase(modo)
    setBaseP(null)
    setAviso(modo === "girar" ? "Toca el punto alrededor del que quieres girar (usa el ángulo del campo Girar)." : "Toca el punto base (de donde agarras la pieza).")
  }
  // ---------------- grosor del trazo ----------------
  const contornosGrosor = useMemo(() => {
    const m = new Map<string, string>()
    for (const f of doc.formas) if (f.grosor) m.set(f.id, contornoGrosor(f).map(rutaSVG).join(" "))
    return m
  }, [doc.formas])
  const aplicarGrosor = () => {
    if (!formasSel.length) return setAviso("Elige los trazos a los que quieres dar grosor.")
    const w = deU(grosorTxt)
    if (!(w > 0)) return setAviso("Escribe el grosor en milímetros.")
    transformarSel((f) => ({ ...f, grosor: perfilG === "uniforme" ? grosorUniforme(w, remateG, esquinaG) : grosorDePerfil(perfilG, w, { pts: [], remate: remateG, esquina: esquinaG }) }))
  }
  const cambiarRemates = (r: Grosor["remate"], e2: Grosor["esquina"]) => {
    setRemateG(r)
    setEsquinaG(e2)
    if (formasSel.some((f) => f.grosor)) transformarSel((f) => (f.grosor ? { ...f, grosor: { ...f.grosor, remate: r, esquina: e2 } } : f))
  }
  const quitarGrosor = () => transformarSel((f) => ({ ...f, grosor: undefined }))
  const convertirTrazo = () => {
    const con = formasSel.filter((f) => f.grosor)
    if (!con.length) return setAviso("Elige un trazo con grosor para convertirlo en forma sólida.")
    reemplazarSel(expandirGrosores(con), con.map((f) => f.id))
    setAviso("Listo: el trazo ahora es una forma cerrada, editable por nodos.")
  }
  const ponerRestriccion = (tipo: Restriccion["tipo"], modo?: Alineacion) => {
    if (sel.length < 2) return setAviso("Elige al menos dos figuras: la primera manda.")
    cambiar((d) => agregarRestriccion(d, tipo, sel, modo))
  }
  const duplicar = (dx = 10, dy = -10) => {
    if (!formasSel.length) return
    const mapa = new Map<string, string>()
    agregar(
      formasSel.map((f) => {
        const g = f.grupo ? mapa.get(f.grupo) || (mapa.set(f.grupo, nuevoId()), mapa.get(f.grupo)!) : undefined
        return { ...mover(copiaForma(f, true), dx, dy), ...(g ? { grupo: g } : {}) }
      })
    )
  }
  const agrupar = () => {
    if (formasSel.length < 2) return
    const g = nuevoId()
    transformarSel((f) => ({ ...f, grupo: g }))
  }
  const desagrupar = () => transformarSel((f) => ({ ...f, grupo: undefined }))
  const requiereCerradas = (min: number) => {
    const c = formasSel.filter((f) => f.cerrada)
    if (c.length < min) {
      setAviso(min > 1 ? "Elige al menos dos formas cerradas." : "Elige una forma cerrada.")
      return null
    }
    return c
  }
  // letra de una línea: trazos abiertos al centro de la hoja (para grabar con fresa en V o láser)
  const ponerTextoLinea = () => {
    const alto = deU(altoLinea)
    if (!textoLinea.trim() || !(alto > 0)) return setAviso("Escribe el texto y su alto.")
    const trazos = textoUnaLinea(textoLinea, alto, deU(espLinea) || 0)
    if (!trazos.length) return setAviso("Esa letra de una línea no tiene esos caracteres. Usa letras, números y - . , : / + ! ? ( ) # % &")
    const omitidas = [...new Set([...textoLinea].filter((ch) => !sabeLetra(ch)))]
    const capa = doc.capas.some((c) => c.id === "grabado") ? "grabado" : capaActiva
    const g = nuevoId()
    const cx = doc.hoja.ancho / 2, cy = doc.hoja.alto / 2
    agregar(trazos.map((pts) => ({ ...linea(pts.map(([x, y]) => [x + cx, y + cy] as P), false, capa), grupo: g })))
    setAviso(omitidas.length ? `${t("No se escribieron estos caracteres:")} ${omitidas.join(" ")}` : "")
  }
  // plantilla (stencil): abre puentes para que las islas de las letras (O, A, 8…) no se caigan
  const hacerStencil = () => {
    const c = requiereCerradas(1)
    if (!c) return
    if (!tieneHuecos(c)) return setAviso("Esas figuras no tienen huecos que sujetar. Elige letras con huecos (O, A, B, 8…).")
    const puente = deU(puenteStencil)
    if (!(puente > 0)) return setAviso("Escribe el ancho del puente.")
    reemplazarSel(plantillaStencil(c, puente, num(anguloStencil) || 0), c.map((f) => f.id))
  }
  const hacerSoldar = () => {
    const c = requiereCerradas(2)
    if (c) reemplazarSel(soldar(c), c.map((f) => f.id))
  }
  const hacerRestar = () => {
    const c = requiereCerradas(2)
    if (!c) return
    // a la más grande se le quitan las demás
    const area = (f: Forma) => {
      const b = cajaDe([f])!
      return (b.x1 - b.x0) * (b.y1 - b.y0)
    }
    const orden = c.slice().sort((a, b) => area(b) - area(a))
    reemplazarSel(restar([orden[0]], orden.slice(1)), c.map((f) => f.id))
  }
  const hacerExcluir = () => {
    const c = requiereCerradas(2)
    if (!c) return
    const r = excluir(c)
    if (!r.length) return setAviso("Esas formas son iguales: no queda nada.")
    reemplazarSel(r, c.map((f) => f.id))
  }
  const hacerInclinar = (eje: "x" | "y") => {
    if (!cajaSel || !formasSel.length) return setAviso("Elige las formas para inclinarlas.")
    const g = num(angInclinar)
    if (!g) return setAviso("Pon el ángulo de inclinación.")
    const c = centro(cajaSel)
    transformarSel((f) => inclinar(f, g, eje, c))
  }
  const pedirGuia = (m: "curva" | "dividir" | "texto") => {
    if (!formasSel.length) return setAviso("Primero elige las formas.")
    setModoPick(m)
    setAviso(m === "dividir" ? "Toca el vector que sirve de cuchilla." : m === "curva" ? "Toca la curva por donde van las copias." : "Toca la curva donde va a quedar el texto.")
  }
  const hacerIntersectar = () => {
    const c = requiereCerradas(2)
    if (!c) return
    const r = intersectar(c)
    if (!r.length) return setAviso("Esas formas no se tocan.")
    reemplazarSel(r, c.map((f) => f.id))
  }
  const hacerOffset = () => {
    if (!formasSel.length) return setAviso("Elige las formas para el contorno paralelo.")
    const d = deU(dOffset)
    if (!(d > 0)) return setAviso("Pon la distancia del contorno.")
    const r = offset(formasSel, ladoOffset === "afuera" ? d : -d, esquinasOffset)
    if (!r.length) return setAviso("Con esa distancia hacia adentro la forma desaparece.")
    agregar(r)
  }
  const hacerRedondear = () => {
    const r = deU(rEsquinas)
    if (!(r > 0) || !formasSel.length) return setAviso("Elige formas y pon el radio.")
    transformarSel((f) => redondearEsquinas(f, r))
  }
  const hacerGirar = (grados: number) => {
    if (!cajaSel) return
    const c = centro(cajaSel)
    transformarSel((f) => girar(f, (grados * Math.PI) / 180, c))
  }
  const hacerEspejo = (eje: "h" | "v") => {
    if (!cajaSel) return
    const c = centro(cajaSel)
    transformarSel((f) => espejo(f, eje, c))
  }
  const hacerAlinear = (modo: Alineacion) => {
    if (!formasSel.length) return
    const ref = formasSel.length > 1 && cajaSel ? cajaSel : { x0: 0, y0: 0, x1: doc.hoja.ancho, y1: doc.hoja.alto }
    const nuevas = alinear(formasSel, modo, ref)
    const m = new Map(nuevas.map((f) => [f.id, f]))
    cambiar((d) => ({ ...d, formas: d.formas.map((f) => m.get(f.id) || f) }))
  }
  const centrarEnHoja = () => {
    if (!cajaSel) return
    const [cx, cy] = centro(cajaSel)
    transformarSel((f) => mover(f, doc.hoja.ancho / 2 - cx, doc.hoja.alto / 2 - cy))
  }
  const hacerFila = () => {
    if (!formasSel.length) return
    agregar([...arregloLineal(formasSel, num(filaN) || 0, deU(filaDx) || 0, deU(filaDy) || 0)])
  }
  const hacerRejilla = () => {
    if (!formasSel.length) return setAviso("Elige lo que quieres repetir.")
    const c = Math.round(num(rejC)) || 1
    const f = Math.round(num(rejF)) || 1
    if (c * f > 500) return setAviso("Una rejilla puede tener hasta 500 piezas. Baja las columnas o las filas.")
    if (c * f < 2) return setAviso("Pon al menos 2 piezas entre columnas y filas.")
    agregar(arregloRejilla(formasSel, c, f, deU(rejHx) || 0, deU(rejHy) || 0))
  }
  const hacerCircular = () => {
    if (!formasSel.length) return
    const c: P = [cirCx.trim() ? deU(cirCx) : doc.hoja.ancho / 2, cirCy.trim() ? deU(cirCy) : doc.hoja.alto / 2]
    agregar(arregloCircular(formasSel, num(cirN) || 6, c, num(cirAng) || 360))
  }
  const hacerUnirRutas = () => {
    const abiertas = formasSel.filter((f) => !f.cerrada)
    if (!abiertas.length) return setAviso("Elige rutas abiertas cuyos extremos se toquen.")
    const r = unirAbiertas(abiertas, Math.max(0.05, 2 / vista.z))
    reemplazarSel(r, abiertas.map((f) => f.id))
  }
  const gadget = GADGETS.find((g) => g.id === gadgetId) || GADGETS[0]
  const vg: Valores = { ...valoresIniciales(gadget), ...(valoresGadget[gadget.id] || {}) }
  const ponerGadget = async () => {
    let fuente
    if (gadget.fuente) {
      try {
        fuente = await cargarFuente(FUENTES.find((f) => f.id === fuenteId) || FUENTES[0])
      } catch {
        return setAviso("No se pudo cargar la fuente. Revisa tu conexión e intenta de nuevo.")
      }
    }
    const r = gadget.generar(vg, fuente)
    if (!r.trazos.length) return setAviso(r.avisos[0] || "Revisa las medidas del gadget.")
    const formas = desdeTrazos(r.trazos, capaActiva, doc.capas.map((c) => c.id))
    const b = cajaDe(formas)
    if (!b) return
    const g = nuevoId()
    // al centro de la hoja, agrupado
    const dx = doc.hoja.ancho / 2 - (b.x0 + b.x1) / 2, dy = doc.hoja.alto / 2 - (b.y0 + b.y1) / 2
    const puestas = formas.map((f) => ({ ...mover(f, dx, dy), grupo: formas.length > 1 ? g : undefined }))
    agregar(puestas)
    setHerr("seleccionar")
    if (r.avisos.length) setAviso(r.avisos[0])
    setTimeout(() => ajustarVista(cajaDe(puestas)), 30)
  }
  const objetivo = () => (formasSel.length ? formasSel : visibles)
  const hacerUnirTol = () => {
    const abiertas = objetivo().filter((f) => !f.cerrada)
    if (!abiertas.length) return setAviso("No hay vectores abiertos para unir.")
    const tol = Math.max(0.001, deU(tolUnir) || 0.1)
    const r = unirAbiertas(abiertas, tol)
    reemplazarSel(r, abiertas.map((f) => f.id))
    const antes = contar(abiertas), despues = contar(r)
    setAviso(`${t("Unir")}: ${antes.abiertas} ${t("abiertos")} → ${despues.cerradas} ${t("cerrados")} + ${despues.abiertas} ${t("abiertos")}.`)
  }
  const hacerCerrar = () => {
    const abiertas = objetivo().filter((f) => !f.cerrada && f.nodos.length >= 3)
    if (!abiertas.length) return setAviso("No hay vectores abiertos de 3 puntos o más.")
    const r = cerrarRutas(abiertas)
    const m = new Map(r.map((f) => [f.id, f]))
    cambiar((d) => ({ ...d, formas: d.formas.map((f) => m.get(f.id) || f) }))
    setSel(r.map((f) => f.id))
  }
  const hacerSuavizar = () => {
    if (!formasSel.length) return setAviso("Elige los vectores que quieres suavizar.")
    transformarSel((f) => suavizarForma(f))
  }
  const hacerDistribuir = (eje: "x" | "y") => {
    if (formasSel.length < 3) return setAviso("Elige al menos tres formas (o grupos) para repartir.")
    const r = distribuir(formasSel, eje)
    const m = new Map(r.map((f) => [f.id, f]))
    cambiar((d) => ({ ...d, formas: d.formas.map((f) => m.get(f.id) || f) }))
  }
  const hacerDuplicados = () => {
    const fuera = duplicados(objetivo())
    if (!fuera.length) return setAviso("No hay vectores repetidos.")
    cambiar((d) => ({ ...d, formas: d.formas.filter((f) => !fuera.includes(f.id)) }))
    setSel((s) => s.filter((id) => !fuera.includes(id)))
    setAviso(`${t("Se quitaron")} ${fuera.length} ${t("vectores repetidos")}.`)
  }
  const hacerFraccionar = () => {
    if (!formasSel.length) return setAviso("Elige los vectores que quieres fraccionar.")
    const r = formasSel.flatMap((f) => fraccionar(f))
    reemplazarSel(r)
  }
  const hacerCortarLimite = () => {
    const cerradas = formasSel.filter((f) => f.cerrada)
    if (formasSel.length < 2 || !cerradas.length) return setAviso("Elige los vectores y una forma cerrada que sirva de límite (la más grande).")
    const area = (f: Forma) => {
      const b = cajaDe([f])!
      return (b.x1 - b.x0) * (b.y1 - b.y0)
    }
    const limite = cerradas.slice().sort((a, b) => area(b) - area(a))[0]
    const r = cortarPorLimite(formasSel, limite)
    reemplazarSel([limite, ...r])
  }
  const hacerReparar = () => {
    const r = reparar(objetivo(), Math.max(0.001, deU(tolUnir) || 0.1))
    reemplazarSel(r.formas, objetivo().map((f) => f.id))
    setAviso(`${t("Reparado")}: ${r.quitados} ${t("repetidos quitados")}, ${t("abiertos")} ${r.antes} → ${r.despues}.`)
  }
  // ---------------- capas ----------------
  const COLORES_CAPA = ["#A855F7", "#14B8A6", "#F43F5E", "#EAB308", "#0EA5E9", "#84CC16"]
  const capaActual = capasPorId[capaActiva] || doc.capas[0]
  const actualizarCapa = (id: string, cambio: Partial<Capa>) => {
    cambiar((d) => ({ ...d, capas: d.capas.map((c) => (c.id === id ? { ...c, ...cambio } : c)) }), false)
    // una capa que se bloquea o se oculta suelta lo que estaba elegido en ella
    if (cambio.bloqueada || cambio.visible === false) setSel((l) => l.filter((fid) => doc.formas.find((f) => f.id === fid)?.capa !== id))
  }
  const nuevaCapa = () => {
    const id = `c${Date.now().toString(36)}`
    const color = COLORES_CAPA[doc.capas.length % COLORES_CAPA.length]
    cambiar((d) => ({ ...d, capas: [...d.capas, { id, nombre: `${t("Capa")} ${d.capas.length + 1}`, color, visible: true, maquinar: true, operacion: "corte" as Operacion }] }), false)
    setCapaActiva(id)
  }
  // Trayectorias (como Aspire): cada operación del CAM tiene su capa; con algo elegido, se le asigna esa operación
  const OPERACIONES_CAPA: { op: Operacion; nombre: string; color: string; icono: string; ayuda: string }[] = [
    { op: "corte", nombre: "Corte", color: "#F59E0B", icono: "M4 4h16v16H4z", ayuda: "Sigue el contorno y separa la pieza" },
    { op: "cajeado", nombre: "Cajeado", color: "#22C55E", icono: "M4 4h16v16H4zM8 8h8v8H8z", ayuda: "Vacía el interior de la forma" },
    { op: "grabado", nombre: "Grabado en V", color: "#A855F7", icono: "M3 5l9 14 9-14M7 5l5 8 5-8", ayuda: "Marca líneas con fresa en V" },
    { op: "barrenos", nombre: "Barrenos", color: "#38BDF8", icono: "M12 12m-3 0a3 3 0 106 0 3 3 0 10-6 0M12 3v3M12 18v3M3 12h3M18 12h3", ayuda: "Hace agujeros en el centro de círculos" },
    { op: "semitono", nombre: "Semitono", color: "#F472B6", icono: "M6 6m-2 0a2 2 0 104 0 2 2 0 10-4 0M15 7m-3 0a3 3 0 106 0 3 3 0 10-6 0M7 16m-3 0a3 3 0 106 0 3 3 0 10-6 0M17 17m-1.500 0a1.500 1.500 0 103 0 1.500 1.500 0 10-3 0", ayuda: "Cada círculo es un piquete de fresa en V" },
    { op: "foto", nombre: "Foto en V", color: "#FB7185", icono: "M3 7c4-2 6 2 9 0s5-2 9 0M3 12c4-3 6 3 9 0s5-3 9 0M3 17c4-1 6 1 9 0s5-1 9 0", ayuda: "Líneas de ancho variable: la V baja más donde son anchas" },
    { op: "guia", nombre: "Guía", color: "#94A3B8", icono: "M3 12h18M12 3v18", ayuda: "Solo de referencia: no se maquina" },
  ]
  const asignarOperacion = (op: Operacion) => {
    const info = OPERACIONES_CAPA.find((o) => o.op === op)!
    const actual = doc.capas.find((c) => c.id === capaActiva)
    const existente = actual && operacionDe(actual) === op ? actual : doc.capas.find((c) => operacionDe(c) === op)
    const id = existente ? existente.id : `c${Date.now().toString(36)}`
    const ids = new Set(formasSel.map((f) => f.id))
    cambiar((d) => ({
      ...d,
      capas: existente ? d.capas : [...d.capas, { id, nombre: t(info.nombre), color: info.color, visible: true, maquinar: op !== "guia", operacion: op }],
      formas: ids.size ? d.formas.map((f) => (ids.has(f.id) ? { ...f, capa: id } : f)) : d.formas,
    }))
    setCapaActiva(id)
    setAviso(ids.size ? `${t("Lo elegido ahora es")}: ${t(info.nombre)}` : `${t("Lo que dibujes ahora será")}: ${t(info.nombre)}`)
  }
  const borrarCapa = (id: string) => {
    if (doc.capas.length <= 1) return setAviso("Debe quedar al menos una capa.")
    const destino = doc.capas.find((c) => c.id !== id)!
    const n = doc.formas.filter((f) => f.capa === id).length
    if (n && !window.confirm(`${t("Esta capa tiene")} ${n} ${t("vectores. Se pasan a la capa")} «${destino.nombre}».`)) return
    cambiar((d) => ({ ...d, capas: d.capas.filter((c) => c.id !== id), formas: d.formas.map((f) => (f.capa === id ? { ...f, capa: destino.id } : f)) }))
    if (capaActiva === id) setCapaActiva(destino.id)
  }
  useEffect(() => {
    if (!capasPorId[capaActiva] && doc.capas.length) setCapaActiva(doc.capas[0].id)
  }, [capasPorId, capaActiva, doc.capas])

  // esquina de perro: hueco extra en las esquinas que la fresa redonda no alcanza
  const hacerPerro = (ids: string[], modo: ModoPerro) => {
    const r = deU(fresaDis) / 2
    if (!(r > 0)) return setAviso("Pon el diámetro de la fresa.")
    const base = doc.formas.filter((f) => ids.includes(f.id) && f.cerrada)
    if (!base.length) return setAviso("Elige los huecos o las piezas que quieres corregir.")
    let total = 0
    const nuevas = base.flatMap((f) => {
      const n = esquinasDificiles(f, modo).length
      total += n
      return n ? esquinasDePerro(f, r, modo) : [f]
    })
    if (!total) return setAviso("No hay esquinas que corregir en lo elegido.")
    reemplazarSel(nuevas, base.map((f) => f.id))
    setAviso(`${t("Esquinas de perro")}: ${total}.`)
    setRevision(null)
  }
  const hacerRevisar = () => {
    const d = deU(fresaDis)
    if (!(d > 0)) return setAviso("Pon el diámetro de la fresa.")
    setRevision(revisarDiseno(doc.formas, doc.capas, doc.hoja, d))
  }
  const hacerAnidar = () => {
    const base = objetivo()
    if (!base.length) return setAviso("No hay nada que acomodar.")
    const dib = { trazos: base.map((f) => ({ pts: aplanar(f), cerrado: f.cerrada, capa: f.capa })), avisos: [], unidades: "mm" }
    const piezas = separarPiezas(dib).map((d, i) => ({ id: `p${i}`, nombre: `Pieza ${i + 1}`, dibujo: d, cantidad: 1 }))
    const r = anidar(piezas, { hoja: { ancho: doc.hoja.ancho, alto: doc.hoja.alto }, separacion: 8, margen: 10, girar: true, conservarCapas: true })
    const trazos = hojasComoDibujo(r, { ancho: doc.hoja.ancho, alto: doc.hoja.alto }).trazos.filter((x) => x.capa !== "HOJA")
    const nuevas = desdeTrazos(trazos, capaActiva, doc.capas.map((c) => c.id))
    reemplazarSel(nuevas, base.map((f) => f.id))
    setAviso(`${t("Acomodado")}: ${r.hojas.length} ${r.hojas.length === 1 ? t("hoja") : t("hojas")}, ${Math.round(r.aprovechamiento * 100)}% ${t("aprovechado")}${r.noCaben.length ? ` · ${t("no caben")}: ${r.noCaben.length}` : ""}.`)
    setTimeout(() => ajustarVista(), 30)
  }
  const imagenAVectores = async (archivo?: File | null) => {
    if (!archivo) return
    try {
      const bmp = await createImageBitmap(archivo)
      const k = Math.min(1, 1200 / Math.max(bmp.width, bmp.height))
      const c = document.createElement("canvas")
      c.width = Math.max(1, Math.round(bmp.width * k))
      c.height = Math.max(1, Math.round(bmp.height * k))
      const g = c.getContext("2d")!
      g.fillStyle = "#fff"
      g.fillRect(0, 0, c.width, c.height)
      g.drawImage(bmp, 0, 0, c.width, c.height)
      const im = g.getImageData(0, 0, c.width, c.height)
      const v = vectorizar(im, { modo: "silueta", umbral: umbralAutomatico(gris(im)), invertir: false, colores: 2, quitarFondo: true, tolerancia: 1.2, manchas: 30, suave: true, ruido: true })
      const ancho = Math.min(doc.hoja.ancho * 0.7, 300)
      const formas = formasDeVector(v, ancho, capaActiva)
      if (!formas.length) return setAviso("No encontré contornos en la imagen. Prueba con un logo de colores parejos sobre fondo blanco.")
      const b = cajaDe(formas)!
      const gid = nuevoId()
      const puestas = formas.map((f) => ({ ...mover(f, doc.hoja.ancho / 2 - (b.x0 + b.x1) / 2, doc.hoja.alto / 2 - (b.y0 + b.y1) / 2), grupo: gid }))
      agregar(puestas)
      setTimeout(() => ajustarVista(cajaDe(puestas)), 30)
    } catch {
      setAviso("No pude leer la imagen. Sube un JPG o PNG.")
    }
  }
  const ponerDeBiblioteca = (id: string) => {
    const b = BIBLIOTECA.find((x) => x.id === id)
    if (!b) return
    const f = { ...mover(b.crear(), doc.hoja.ancho / 2, doc.hoja.alto / 2), capa: capaActiva }
    agregar([f])
    setHerr("seleccionar")
  }
  // varias hojas: el dibujo de la hoja activa es doc.formas; las demás esperan en doc.hojas (ver lib/disenador/hojas.ts)
  const hojas = useMemo(() => hojasDe(doc), [doc])
  const figurasHoja = useMemo(() => figurasPorHoja(doc), [doc])
  const irAHoja = (k: number) => {
    if (k === hojas.activa) return
    cambiar((d) => cambiarHoja(d, k))
    setSel([])
    setTimeout(() => ajustarVista(), 30)
  }
  const renombrarLaHoja = (k: number) => {
    const nombre = window.prompt(t("Nombre de la hoja"), hojas.lista[k].nombre)
    if (nombre) cambiar((d) => renombrarHoja(d, k, nombre))
  }
  // archivos: guardar y abrir el diseño (.hetna), y copias con nombre en este navegador
  const LLAVE_GUARDADOS = "hetna_disenador_guardados_v1"
  const leerGuardados = (): Record<string, { fecha: string; doc: Documento }> => {
    try {
      return JSON.parse(localStorage.getItem(LLAVE_GUARDADOS) || "{}")
    } catch {
      return {}
    }
  }
  useEffect(() => {
    setGuardados(Object.entries(leerGuardados()).map(([nombre, v]) => ({ nombre, fecha: v.fecha })))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const guardarEnNavegador = () => {
    const todos = leerGuardados()
    todos[doc.nombre || "Diseño"] = { fecha: new Date().toISOString(), doc }
    try {
      localStorage.setItem(LLAVE_GUARDADOS, JSON.stringify(todos))
      setGuardados(Object.entries(todos).map(([nombre, v]) => ({ nombre, fecha: v.fecha })))
      setAviso(`${t("Guardado en este navegador")}: ${doc.nombre}`)
    } catch {
      setAviso("No hay espacio en el navegador: descarga el archivo .hetna.")
    }
  }
  const abrirGuardado = (nombre: string) => {
    const d = documentoValido(leerGuardados()[nombre]?.doc)
    if (!d) return setAviso("Ese diseño ya no se puede abrir.")
    cambiar(() => d)
    setSel([])
    setTimeout(() => ajustarVista(), 30)
  }
  const borrarGuardado = (nombre: string) => {
    const todos = leerGuardados()
    delete todos[nombre]
    localStorage.setItem(LLAVE_GUARDADOS, JSON.stringify(todos))
    setGuardados(Object.entries(todos).map(([n, v]) => ({ nombre: n, fecha: v.fecha })))
  }
  const abrirArchivoHetna = async (archivo?: File | null) => {
    if (!archivo) return
    try {
      const d = documentoValido(JSON.parse(await archivo.text()))
      if (!d) return setAviso("Ese archivo no es un diseño de HETNA.")
      cambiar(() => d)
      setSel([])
      setTimeout(() => ajustarVista(), 30)
    } catch {
      setAviso("No pude leer el archivo.")
    }
  }
  // línea de comandos (como en Rhino): el nombre de la herramienta o de la acción
  const ejecutar = (texto: string) => {
    const c = texto.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    if (!c) return
    const coord = leerCoordenada(c)
    if (coord) {
      ponerPunto(coord)
      setComando("")
      return
    }
    const herramientas: Record<string, Herramienta> = { seleccionar: "seleccionar", v: "seleccionar", nodos: "nodos", n: "nodos", linea: "linea", l: "linea", polilinea: "linea", curva: "curva", bezier: "curva", rect: "rect", rectangulo: "rect", r: "rect", circulo: "circulo", c: "circulo", elipse: "elipse", poligono: "poligono", estrella: "estrella", arco: "arco", texto: "texto", medir: "medir", tijeras: "tijeras", recortar: "recortar", trim: "recortar", fillet: "filete", filete: "filete", chaflan: "chaflan", chamfer: "chaflan", extender: "extender", extend: "extender", ranura: "ranura", slot: "ranura", cota: "cota", dimension: "cota", espiral: "espiral", spiral: "espiral", guia: "guia", mano: "mano" }
    const acciones: Record<string, () => void> = {
      unir: hacerUnirTol, join: hacerUnirTol, cerrar: hacerCerrar, soldar: hacerSoldar, union: hacerSoldar, restar: hacerRestar, intersectar: hacerIntersectar, excluir: hacerExcluir, xor: hacerExcluir,
      offset: hacerOffset, fraccionar: hacerFraccionar, explotar: hacerFraccionar, reparar: hacerReparar, anidar: hacerAnidar, suavizar: hacerSuavizar,
      espejo: () => hacerEspejo("h"), girar: () => hacerGirar(num(giro) || 90), duplicar: () => duplicar(), borrar: borrarSel, deshacer, rehacer,
      todo: () => setSel(seleccionables.map((f) => f.id)), zoom: () => ajustarVista(), ver: () => ajustarVista(), agrupar, desagrupar, guardar: guardarEnNavegador,
      perro: () => hacerPerro(objetivo().map((f) => f.id), "hueco"), revisar: hacerRevisar,
      cortar: hacerCortarLimite, repetidos: hacerDuplicados, orto: () => setOrto((v) => !v),
    }
    if (herramientas[c]) {
      setHerr(herramientas[c])
      setPuntos([])
    } else if (acciones[c]) acciones[c]()
    else setAviso(`${t("No conozco el comando")} «${texto}». ${t("Prueba: linea, rect, circulo, unir, cerrar, soldar, recortar, offset, anidar, reparar.")}`)
    setComando("")
  }
  const cuentaObj = contar(objetivo())
  const cambiarCapaSel = (capa: string) => transformarSel((f) => ({ ...f, capa }))

  const accionNodo = (accion: "suave" | "esquina" | "partir") => {
    if (!nodoSel) return setAviso("Toca un nodo de la forma.")
    const f = doc.formas.find((x) => x.id === nodoSel.id)
    if (!f) return
    if (accion === "partir") {
      const partes = partirEnNodo(f, nodoSel.i)
      cambiar((d) => ({ ...d, formas: [...d.formas.filter((x) => x.id !== f.id), ...partes] }))
      setSel(partes.map((x) => x.id))
      setNodoSel(null)
      return
    }
    const g = accion === "suave" ? suavizarNodo(f, nodoSel.i) : esquinaNodo(f, nodoSel.i)
    cambiar((d) => ({ ...d, formas: d.formas.map((x) => (x.id === f.id ? g : x)) }))
  }

  // ---------------- archivo y salida ----------------
  const importar = async (archivo?: File | null) => {
    if (!archivo) return
    try {
      const nom = archivo.name.toLowerCase()
      const esPdf = nom.endsWith(".pdf") || nom.endsWith(".ai")
      const d = esPdf ? await leerPDF(await archivo.arrayBuffer()) : nom.endsWith(".svg") ? leerSVG(await archivo.text()) : leerDXF(await archivo.text())
      if (!d.trazos.length) return setAviso(d.avisos[0] || "No encontré líneas en el archivo.")
      const formas = desdeTrazos(d.trazos, capaActiva, doc.capas.map((c) => c.id))
      const b = cajaDe(formas)!
      const g = nuevoId()
      const puestas = formas.map((f) => ({ ...mover(f, 10 - b.x0, 10 - b.y0), grupo: formas.length > 1 ? g : undefined }))
      agregar(puestas)
      if (b.x1 - b.x0 > doc.hoja.ancho || b.y1 - b.y0 > doc.hoja.alto) setAviso("El dibujo es más grande que la hoja: revisa la medida de la hoja.")
      setTimeout(() => ajustarVista(cajaDe(puestas)), 30)
      if (esPdf && d.avisos.length) setAviso(d.avisos[0])
    } catch {
      setAviso("No pude leer el archivo. Sube un DXF, SVG, PDF o AI.")
    }
  }

  const nombreArchivo = slugArchivo(doc.nombre, "diseno")
  const descargarTexto = (nombre: string, contenido: string, tipo: string) => {
    const url = URL.createObjectURL(new Blob([contenido], { type: tipo }))
    const a = document.createElement("a")
    a.href = url
    a.download = nombre
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
  }
  const dibujoSalida = () => {
    const d = aDibujo(doc)
    if (!d.trazos.length) {
      setAviso("No hay nada que maquinar: dibuja algo en una capa que se maquine.")
      return null
    }
    return d
  }
  // Mecanizado sin salir de Diseñar: tiempo y recorrido con los valores de fábrica de cada capa.
  // El dibujo se manda con sus coordenadas tal cual, así la trayectoria cae encima del dibujo.
  const calcularMecanizado = async () => {
    const d = dibujoSalida()
    if (!d) return
    const capas = [...new Set(d.trazos.map((x) => x.capa))]
    const cfg = configMecanizado(capas, doc.hoja.espesor, leerProyecto().ceroZ === "cama" ? "cama" : "superficie")
    if (!cfg.operaciones.length) {
      setMecanizado({ estado: "error", mensaje: "Ninguna capa tiene operación: asigna Corte, Cajeado, Grabado en V o Barrenos arriba." })
      return
    }
    setMecanizado({ estado: "calculando" })
    try {
      const form = new FormData()
      form.append("dxf", new Blob([dibujoDXF(d, undefined, [0, 0], [0, 0])], { type: "application/dxf" }), "pieza.dxf")
      form.append("material", leerProyecto().material || "mdf")
      form.append("espesor", String(doc.hoja.espesor))
      form.append("config", JSON.stringify(cfg))
      const res = await fetch("/api/cam/gcode", { method: "POST", body: form })
      const r = await res.json()
      if (!r.ok) setMecanizado({ estado: "error", mensaje: [r.mensaje, r.remedio].filter(Boolean).join(" ") || "No se pudo calcular." })
      else setMecanizado({ estado: "listo", plan: r.plan, rutas: rutasDeTrayectoria(r.trayectoria || []), sinOperacion: capasSinOperacion(capas), huella: huellaDibujo })
    } catch {
      setMecanizado({ estado: "error", mensaje: "No se pudo calcular: revisa tu conexión e intenta de nuevo." })
    }
  }
  // Varias hojas: el mismo cálculo, una hoja tras otra, para saber cuánto tarda el trabajo completo
  const [todasHojas, setTodasHojas] = useState<{ estado: "nada" | "calculando" | "listo"; filas: { nombre: string; minutos?: number; figuras: number; nota?: string }[] }>({ estado: "nada", filas: [] })
  const calcularTodasLasHojas = async () => {
    const lista = hojasDe(doc).lista, filas: { nombre: string; minutos?: number; figuras: number; nota?: string }[] = []
    setTodasHojas({ estado: "calculando", filas: [] })
    for (let k = 0; k < lista.length; k++) {
      const dk = cambiarHoja(doc, k), d = aDibujo(dk), capas = [...new Set(d.trazos.map((x) => x.capa))]
      const fila: { nombre: string; minutos?: number; figuras: number; nota?: string } = { nombre: lista[k].nombre, figuras: d.trazos.length }
      if (!d.trazos.length) fila.nota = "Vacía"
      else {
        const cfg = configMecanizado(capas, doc.hoja.espesor, leerProyecto().ceroZ === "cama" ? "cama" : "superficie")
        if (!cfg.operaciones.length) fila.nota = "Sin operación en sus capas"
        else {
          try {
            const form = new FormData()
            form.append("dxf", new Blob([dibujoDXF(d, undefined, [0, 0], [0, 0])], { type: "application/dxf" }), "pieza.dxf")
            form.append("material", leerProyecto().material || "mdf")
            form.append("espesor", String(doc.hoja.espesor))
            form.append("config", JSON.stringify(cfg))
            const r = await (await fetch("/api/cam/gcode", { method: "POST", body: form })).json()
            if (r.ok && r.plan) fila.minutos = Number(r.plan.tiempo_estimado_min) || 0
            else fila.nota = String(r.mensaje || "No se pudo calcular").slice(0, 90)
          } catch {
            fila.nota = "No se pudo calcular"
          }
        }
      }
      filas.push(fila)
      setTodasHojas({ estado: "calculando", filas: [...filas] })
    }
    setTodasHojas({ estado: "listo", filas })
  }
  const mandarAlCam = async () => {
    const d = dibujoSalida()
    if (!d) return
    const abiertasEnCorte = doc.formas.some((f) => !f.cerrada && f.capa !== "guia" && ["corte", "cajeado"].includes(f.capa))
    if (abiertasEnCorte && !window.confirm(t("Hay líneas abiertas en Corte o Cajeado: esas operaciones sólo usan formas cerradas. ¿Mandar de todos modos?"))) return
    const ok = await mandarACam2D(`${nombreArchivo}.dxf`, dibujoDXF(d), locale, { espesor: doc.hoja.espesor, porCapas: true })
    if (!ok) setAviso("No se pudo pasar al CAM. Descarga el DXF y súbelo en el CAM 2D.")
  }
  // Varias hojas: a Maquinar van todas, para bajar un programa por hoja
  const mandarHojasAlCam = async () => {
    const hojasDibujo = hojasDe(doc).lista.map((h, k) => ({ nombre: h.nombre, dk: cambiarHoja(doc, k) })).map(({ nombre, dk }) => ({ nombre, dk, d: aDibujo(dk) }))
    const conDibujo = hojasDibujo.filter((h) => h.d.trazos.length)
    if (!conDibujo.length) return setAviso("No hay nada que maquinar: dibuja algo en una capa que se maquine.")
    const abiertas = hojasDibujo.some((h) => h.dk.formas.some((f) => !f.cerrada && f.capa !== "guia" && ["corte", "cajeado"].includes(f.capa)))
    if (abiertas && !window.confirm(t("Hay líneas abiertas en Corte o Cajeado: esas operaciones sólo usan formas cerradas. ¿Mandar de todos modos?"))) return
    const hojasLote = hojasDibujo.map((h) => ({ nombre: h.nombre, dxf: dibujoDXF(h.d) }))
    const ok = await mandarACam2D(`${nombreArchivo}.dxf`, dibujoDXF(conDibujo[0].d), locale, { espesor: doc.hoja.espesor, porCapas: true, hojas: hojasLote })
    if (!ok) setAviso("No se pudo pasar al CAM. Descarga el DXF y súbelo en el CAM 2D.")
  }
  const mandarAMaquilar = () => {
    const d = dibujoSalida()
    if (!d) return
    const b = cajaDe(doc.formas.filter((f) => capasPorId[f.capa]?.maquinar))
    const medidas = b ? `${Math.round(b.x1 - b.x0)} × ${Math.round(b.y1 - b.y0)} mm` : ""
    const capasUsadas = [...new Set(d.trazos.map((x) => capasPorId[x.capa]?.nombre || x.capa))].join(", ")
    const ok = mandarPaqueteACotizador(
      {
        proyecto: doc.nombre || "Diseño",
        origen: "disenador",
        servicio: "router",
        material: materialRouterMDF(doc.hoja.espesor),
        nota: `Diseñado en el CAM Studio. Medidas: ${medidas}. Espesor: ${doc.hoja.espesor} mm. Capas: ${capasUsadas}.`.slice(0, 900),
        piezas: [{ nombre: `${nombreArchivo}.dxf`, contenido: dibujoDXF(d) }],
      },
      locale
    )
    if (!ok) setAviso("El diseño es muy grande para mandarlo así. Descarga el DXF y súbelo en el cotizador.")
  }

  // ---------------- campo de medidas ----------------
  // Lo escrito se aplica según lo que estás haciendo: mover (M), dibujar una línea o figura, o cambiar la medida de lo elegido.
  const aplicarMedida = (texto: string): boolean => {
    const m = leerMedida(texto)
    if (!m) {
      setAviso("No entendí esa medida. Ejemplos: 50 · 50,30 · 50<45")
      return false
    }
    // ¿hacia dónde apunta el cursor? si casi es horizontal o vertical (o Orto está activo) se fija al eje
    const dirigido = (hacia: P): [number, number] | null => {
      const ang = (Math.atan2(Math.abs(hacia[1]), Math.abs(hacia[0])) * 180) / Math.PI
      return desplazamiento(m, hacia, orto || ang < 15 || ang > 75)
    }
    const sinDireccion = () => setAviso("Mueve el cursor hacia donde quieres ir y vuelve a escribir la distancia.")
    // 1) mover lo elegido (tecla M)
    if (modoMedida === "mover") {
      const c = cajaDe(formasSel)
      if (!c) {
        setAviso("Elige algo para mover.")
        return false
      }
      const cen = centro(c)
      const d = dirigido([cursor[0] - cen[0], cursor[1] - cen[1]])
      if (!d) {
        sinDireccion()
        return false
      }
      transformarSel((f) => mover(f, d[0] * u, d[1] * u))
      return true
    }
    // 2) siguiente punto de la línea que estás dibujando
    if ((herr === "linea" || herr === "curva") && puntos.length) {
      const b = puntos[puntos.length - 1].p
      const d = dirigido([cursor[0] - b[0], cursor[1] - b[1]])
      if (!d) {
        sinDireccion()
        return false
      }
      setPuntos((l) => [...l, { p: [b[0] + d[0] * u, b[1] + d[1] * u] as P }])
      return true
    }
    // 3) tamaño de la figura que estás dibujando (el primer punto ya está puesto)
    if (FIGURAS.includes(herr) && puntos.length === 1) {
      const p0 = puntos[0].p
      const hacia: P = [cursor[0] - p0[0], cursor[1] - p0[1]]
      let q: P | null = null
      if (herr === "rect" || herr === "elipse") {
        const sx = hacia[0] < 0 ? -1 : 1, sy = hacia[1] < 0 ? -1 : 1
        if (m.tipo === "par") q = [p0[0] + sx * Math.abs(m.a) * u, p0[1] + sy * Math.abs(m.b) * u]
        else if (m.tipo === "numero") q = [p0[0] + sx * Math.abs(m.valor) * u, p0[1] + sy * Math.abs(m.valor) * u]
      }
      if (!q) {
        const d = desplazamiento(m, hacia, false)
        if (d) q = [p0[0] + d[0] * u, p0[1] + d[1] * u]
      }
      const f = q ? figuraBorrador(p0, q) : null
      if (!f) {
        sinDireccion()
        return false
      }
      agregar([f])
      setPuntos([])
      return true
    }
    // 4) cambiar la medida de lo elegido
    if (formasSel.length) {
      const poner = (dest: { ancho?: number; alto?: number }, prop: boolean) => {
        const nuevas = ajustarCaja(formasSel, dest, prop)
        const mp = new Map(nuevas.map((f) => [f.id, f]))
        cambiar((d) => ({ ...d, formas: d.formas.map((f) => mp.get(f.id) || f) }))
      }
      if (m.tipo === "par") {
        if (!(m.a > 0 && m.b > 0)) return false
        poner({ ancho: m.a * u, alto: m.b * u }, false)
        return true
      }
      if (m.tipo === "numero" && m.valor > 0) {
        if (formasSel.length === 1 && !formasSel[0].cerrada) {
          // una línea o curva abierta: su largo
          const f0 = formasSel[0]
          const largoActual = largo(f0)
          if (largoActual > 1e-9) {
            const k = (m.valor * u) / largoActual
            transformarSel((f) => escalar(f, k, k, f.nodos[0].p))
            return true
          }
        }
        poner({ ancho: m.valor * u }, true)
        return true
      }
      setAviso("Con algo elegido escribe un número (largo o ancho) o ancho,alto. Con M lo mueves.")
      return false
    }
    setAviso("Dibuja algo o elige un objeto. Con M mueves lo elegido.")
    return false
  }
  // lo que muestra el campo cuando no estás escribiendo: la medida de lo que haces o de lo elegido
  const medidaAuto = (() => {
    const grados = (a: P, b: P) => red((Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI, 1)
    if ((herr === "linea" || herr === "curva") && puntos.length) {
      const b = puntos[puntos.length - 1].p
      return `${enU(Math.hypot(cursor[0] - b[0], cursor[1] - b[1]))} ${sufijo} · ${grados(b, cursor)}°`
    }
    if (FIGURAS.includes(herr) && puntos.length === 1) {
      const a = puntos[0].p
      if (herr === "rect" || herr === "elipse") return `${enU(Math.abs(cursor[0] - a[0]))} × ${enU(Math.abs(cursor[1] - a[1]))} ${sufijo}`
      if (herr === "ranura") return `${t("Largo")} ${enU(Math.hypot(cursor[0] - a[0], cursor[1] - a[1]))} ${sufijo}`
      return `${t("Radio")} ${enU(Math.hypot(cursor[0] - a[0], cursor[1] - a[1]))} ${sufijo}`
    }
    const c = cajaDe(formasSel)
    if (c) {
      if (formasSel.length === 1 && !formasSel[0].cerrada) return `${t("Largo")} ${enU(largo(formasSel[0]))} ${sufijo}`
      return `${enU(c.x1 - c.x0)} × ${enU(c.y1 - c.y0)} ${sufijo}`
    }
    return ""
  })()

  // ---------------- teclado ----------------
  useEffect(() => {
    const abajo = (e: KeyboardEvent) => {
      if (!activaRef.current) return // oculta detrás de otra herramienta del CAM
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setPanelOculto(false)
        setTimeout(() => campoBusca.current?.focus(), 0)
        campoBusca.current?.select()
        return
      }
      const el = e.target as HTMLElement
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable)) return
      const ctrl = e.ctrlKey || e.metaKey
      const k = e.key.toLowerCase()
      if (k === " ") {
        setEspacio(true)
        e.preventDefault()
        return
      }
      if (ctrl && k === "z") {
        e.preventDefault()
        if (e.shiftKey) rehacer()
        else deshacer()
        return
      }
      if (e.key === "F8") {
        e.preventDefault()
        setOrto((v) => !v)
        return
      }
      // Atajos como los de Vectric (F2, F3, F4, F6, F9, F10, Ctrl+S, Ctrl+O) y «Sólo lienzo» (Ctrl+Mayús+L)
      const comoVectric = atajoVectric(e)
      if (comoVectric) {
        e.preventDefault()
        atajosRef.current[comoVectric]?.()
        return
      }
      if (ctrl && k === "y") {
        e.preventDefault()
        rehacer()
        return
      }
      if (ctrl && k === "a") {
        e.preventDefault()
        setSel(seleccionables.map((f) => f.id))
        return
      }
      if (ctrl && e.shiftKey && k === "q") {
        e.preventDefault()
        convertirTrazo()
        return
      }
      if (ctrl && k === "d") {
        e.preventDefault()
        duplicar()
        return
      }
      if (ctrl && k === "c") {
        portapapeles.current = formasSel.map((f) => copiaForma(f))
        return
      }
      if (ctrl && k === "v") {
        if (portapapeles.current.length) agregar(portapapeles.current.map((f) => mover(copiaForma(f, true), 10, -10)))
        return
      }
      if (ctrl && k === "g") {
        e.preventDefault()
        if (e.shiftKey) desagrupar()
        else agrupar()
        return
      }
      if (k === "delete" || k === "backspace") {
        if ((herr === "linea" || herr === "curva" || herr === "arco") && puntos.length) {
          setPuntos((l) => l.slice(0, -1))
          return
        }
        e.preventDefault()
        borrarSel()
        return
      }
      if (k === "escape") {
        if (modoBase) {
          setModoBase(null)
          setBaseP(null)
        } else if (modoPick) setModoPick(null)
        else if (puntos.length) setPuntos([])
        else if (herr !== "seleccionar") setHerr("seleccionar")
        else setSel([])
        setMedida(null)
        setNodoSel(null)
        return
      }
      if (k === "enter") {
        if (herr === "linea" || herr === "curva") terminarRuta(false)
        return
      }
      if (k.startsWith("arrow") && sel.length) {
        e.preventDefault()
        const d = e.shiftKey ? 10 : 1
        const dx = k === "arrowleft" ? -d : k === "arrowright" ? d : 0
        const dy = k === "arrowdown" ? -d : k === "arrowup" ? d : 0
        transformarSel((f) => mover(f, dx * u, dy * u))
        return
      }
      if (ctrl || e.altKey) return
      // M con algo elegido: mover una distancia exacta (sin selección, M sigue siendo la herramienta Medir)
      if (k === "m" && sel.length && !puntos.length) {
        e.preventDefault()
        setModoMedida("mover")
        setMedidaTxt("")
        campoMedida.current?.focus()
        return
      }
      // 0 y 9 con algo elegido (y sin estar dibujando): giran 15° a la derecha o a la izquierda
      const gradosTecla = giroDeTecla(e)
      if (gradosTecla !== null && sel.length && !puntos.length) {
        e.preventDefault()
        hacerGirar(gradosTecla)
        return
      }
      // un número mientras dibujas o con algo elegido: va directo al campo de medidas
      if (/^[0-9.]$/.test(e.key) && (puntos.length || sel.length)) {
        e.preventDefault()
        setMedidaTxt(e.key)
        campoMedida.current?.focus()
        return
      }
      if (e.shiftKey && k === "k") {
        e.preventDefault()
        setHerr("bote")
        setPuntos([])
        return
      }
      if (e.shiftKey && k === "m") {
        e.preventDefault()
        setHerr("creador")
        setPuntos([])
        return
      }
      if (e.shiftKey && k === "b") {
        e.preventDefault()
        setHerr("pincel")
        setPuntos([])
        return
      }
      if (e.shiftKey && k === "w") {
        e.preventDefault()
        setHerr("anchura")
        setPuntos([])
        return
      }
      // con el interruptor «Teclas estilo Vectric», N J G U R T hacen lo de Vectric y no eligen herramienta
      const deVectric = letraVectric(e, teclasVectric)
      if (deVectric) {
        e.preventDefault()
        letrasRef.current[deVectric]?.()
        return
      }
      const h = HERRAMIENTAS.find((x) => x.tecla.toLowerCase() === k)
      if (h) {
        setHerr(h.id)
        setPuntos([])
      }
      if (k === "f") ajustarVista()
      if (e.key === "/") {
        e.preventDefault()
        setPanelOculto(false)
        setTimeout(() => campoBusca.current?.focus(), 0)
      }
    }
    const arriba = (e: KeyboardEvent) => {
      if (e.key === " ") setEspacio(false)
    }
    window.addEventListener("keydown", abajo)
    window.addEventListener("keyup", arriba)
    return () => {
      window.removeEventListener("keydown", abajo)
      window.removeEventListener("keyup", arriba)
    }
  })

  // ---------------- dibujo de la pantalla ----------------
  // si el dibujo cambió después de calcular, el resultado ya no corresponde
  const huellaDibujo = useMemo(() => `${doc.formas.length}|${doc.hoja.espesor}|${JSON.stringify(doc.formas.map((f) => { const c = cajaDe([f]); return [f.id, f.capa, Math.round(largo(f) * 100), c ? Math.round(c.x0 * 100) : 0, c ? Math.round(c.y0 * 100) : 0] }))}`, [doc.formas, doc.hoja.espesor])
  const mecanizadoViejo = mecanizado.estado === "listo" && mecanizado.huella !== huellaDibujo
  const matriz = `matrix(${vista.z},0,0,${-vista.z},${vista.tx},${vista.ty})`
  const lineasCuadricula = useMemo(() => {
    if (!cuadricula) return null
    const { w, h } = tam.current
    let pasoV = pasoMm
    while (pasoV * vista.z < 8) pasoV *= 5
    const x0 = Math.floor(-vista.tx / vista.z / pasoV) * pasoV
    const x1 = (w - vista.tx) / vista.z
    const y1 = Math.ceil(vista.ty / vista.z / pasoV) * pasoV
    const y0 = -(h - vista.ty) / vista.z
    const ls: React.ReactNode[] = []
    let i = 0
    for (let x = x0; x <= x1 && i < 600; x += pasoV, i++) {
      const [px] = aPx([x, 0])
      ls.push(<line key={`x${i}`} x1={px} y1={0} x2={px} y2={h} className={Math.abs(x) < 1e-6 ? "reja-eje" : "reja-linea"} stroke={Math.abs(x) < 1e-6 ? "#3B4A61" : "#1A2230"} strokeWidth={1} />)
    }
    for (let y = y1; y >= y0 && i < 1200; y -= pasoV, i++) {
      const [, py] = aPx([0, y])
      ls.push(<line key={`y${i}`} x1={0} y1={py} x2={w} y2={py} className={Math.abs(y) < 1e-6 ? "reja-eje" : "reja-linea"} stroke={Math.abs(y) < 1e-6 ? "#3B4A61" : "#1A2230"} strokeWidth={1} />)
    }
    return ls
  }, [cuadricula, pasoMm, vista, tamVersion]) // eslint-disable-line react-hooks/exhaustive-deps

  // Reglas graduadas (arriba y a la izquierda), en mm, que siguen al zoom y al origen (0,0) del dibujo
  const reglas = useMemo(() => {
    const { w, h } = tam.current
    if (!(w > 0 && h > 0)) return null
    const G = 16 // grosor de la regla, en px
    let paso = 1
    for (const c of [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000]) { paso = c; if (c * vista.z >= 55) break }
    const menor = paso / 5
    const xs: React.ReactNode[] = [], ys: React.ReactNode[] = []
    const x0 = Math.floor(-vista.tx / vista.z / menor) * menor, x1 = (w - vista.tx) / vista.z
    for (let x = x0, i = 0; x <= x1 && i < 800; x += menor, i++) {
      const px = x * vista.z + vista.tx
      if (px < G) continue
      const mayor = Math.abs(x / paso - Math.round(x / paso)) < 1e-6
      xs.push(<line key={`a${i}`} x1={px} y1={mayor ? 0 : G - 4} x2={px} y2={G} className="regla-marca" stroke="#55627A" strokeWidth={1} />)
      if (mayor) xs.push(<text key={`b${i}`} x={px + 2} y={9} className="regla-texto" fill="#9AA6BA" fontSize={9} fontFamily="monospace">{Math.round(x)}</text>)
    }
    const y1 = Math.ceil(vista.ty / vista.z / menor) * menor, y0 = -(h - vista.ty) / vista.z
    for (let y = y1, i = 0; y >= y0 && i < 800; y -= menor, i++) {
      const py = -y * vista.z + vista.ty
      if (py < G) continue
      const mayor = Math.abs(y / paso - Math.round(y / paso)) < 1e-6
      ys.push(<line key={`c${i}`} x1={mayor ? 0 : G - 4} y1={py} x2={G} y2={py} className="regla-marca" stroke="#55627A" strokeWidth={1} />)
      if (mayor) ys.push(<text key={`d${i}`} x={9} y={py - 2} className="regla-texto" fill="#9AA6BA" fontSize={9} fontFamily="monospace" transform={`rotate(-90 9 ${py - 2})`}>{Math.round(y)}</text>)
    }
    return (
      <g pointerEvents="none" aria-hidden="true">
        <rect x={0} y={0} width={w} height={G} className="regla-fondo" fill="#0F141C" opacity={0.94} />
        <rect x={0} y={0} width={G} height={h} className="regla-fondo" fill="#0F141C" opacity={0.94} />
        {xs}
        {ys}
        <rect x={0} y={0} width={G} height={G} className="regla-fondo" fill="#0F141C" />
        <text x={2} y={11} className="regla-texto" fill="#9AA6BA" fontSize={8} fontFamily="monospace">mm</text>
      </g>
    )
  }, [vista, tamVersion]) // eslint-disable-line react-hooks/exhaustive-deps

  // Diagnóstico rápido para la barra de abajo: cuántos vectores hay y cuántos quedaron abiertos (no se pueden vaciar ni levantar)
  const cuentaVectores = useMemo(() => {
    const abiertos = visibles.filter((f) => !f.cerrada)
    return { total: visibles.length, abiertos: abiertos.length, idsAbiertos: abiertos.filter((f) => !capasPorId[f.capa]?.bloqueada).map((f) => f.id) }
  }, [visibles, capasPorId])

  const borrador = useMemo(() => {
    const ref = puntos.length ? puntos[puntos.length - 1].p : null
    const vivo: P = imantado || (orto && ref ? (Math.abs(cursor[0] - ref[0]) >= Math.abs(cursor[1] - ref[1]) ? [cursor[0], ref[1]] : [ref[0], cursor[1]]) : cursor)
    if (arrastreDibujo) return figuraBorrador(arrastreDibujo.a, arrastreDibujo.b)
    if (puntos.length && FIGURAS.includes(herr)) return figuraBorrador(puntos[0].p, vivo)
    if ((herr === "linea" || herr === "curva") && puntos.length) {
      const extra = herr === "linea" || !arrastre.current ? [{ p: vivo }] : []
      return { id: "borrador", nodos: [...puntos, ...extra], cerrada: false, capa: capaActiva } as Forma
    }
    if (herr === "rectrot" && puntos.length === 1) return linea([puntos[0].p, vivo])
    if (herr === "rectrot" && puntos.length === 2) return rectanguloPor3(puntos[0].p, puntos[1].p, vivo, capaActiva) || linea([puntos[0].p, puntos[1].p])
    if (herr === "arco" && puntos.length === 1) return linea([puntos[0].p, vivo])
    if (herr === "arco" && puntos.length === 2) return arco3Puntos(puntos[0].p, puntos[1].p, vivo) || linea([puntos[0].p, puntos[1].p])
    return null
  }, [arrastreDibujo, puntos, cursor, imantado, orto, herr, rectCentro, radio, lados, puntas, interior, capaActiva]) // eslint-disable-line react-hooks/exhaustive-deps

  const cotaVivo: Cota | null =
    herr === "cota" && (tipoCota === "lineal" || tipoCota === "horizontal" || tipoCota === "vertical") && puntos.length >= 1
      ? puntos.length === 1
        ? { id: "vivo", a: puntos[0].p, b: imantado || cursor, d: 0, ...(tipoCota !== "lineal" ? { tipo: tipoCota } : {}) }
        : { id: "vivo", a: puntos[0].p, b: puntos[1].p, d: separacionDeCota(tipoCota === "lineal" ? undefined : tipoCota, puntos[0].p, puntos[1].p, imantado || cursor), ...(tipoCota !== "lineal" ? { tipo: tipoCota } : {}) }
      : null
  const cajaPx = cajaSel && herr === "seleccionar" ? { a: aPx([cajaSel.x0, cajaSel.y1]), b: aPx([cajaSel.x1, cajaSel.y0]) } : null
  const asas: [string, number, number][] = cajaPx
    ? [
        ["nw", cajaPx.a[0], cajaPx.a[1]],
        ["n", (cajaPx.a[0] + cajaPx.b[0]) / 2, cajaPx.a[1]],
        ["ne", cajaPx.b[0], cajaPx.a[1]],
        ["e", cajaPx.b[0], (cajaPx.a[1] + cajaPx.b[1]) / 2],
        ["se", cajaPx.b[0], cajaPx.b[1]],
        ["s", (cajaPx.a[0] + cajaPx.b[0]) / 2, cajaPx.b[1]],
        ["sw", cajaPx.a[0], cajaPx.b[1]],
        ["w", cajaPx.a[0], (cajaPx.a[1] + cajaPx.b[1]) / 2],
      ]
    : []
  // ---------------- buscador de herramientas y acciones, y pestañas del panel ----------------
  const [pestana, setPestana] = useState<Pestana>("objeto")
  // Panel de la derecha: se puede esconder para que el dibujo ocupe todo el ancho (se recuerda en este navegador)
  const [panelOculto, setPanelOculto] = useState(false)
  const alternarPanel = (oculto: boolean) => setPanelOculto(oculto)
  // La pantalla se recuerda en este navegador: vista 2D/3D, rejilla y su paso, imanes, orto, alturas y panel.
  // Se lee una vez al abrir (después del primer dibujo, para no desfasar lo que mandó el servidor) y se guarda al cambiar.
  const pantallaLista = useRef(false)
  useEffect(() => {
    let p = leerPantalla(typeof localStorage === "undefined" ? null : localStorage)
    if (!p) {
      // quien ya había escondido el panel con la versión anterior lo conserva
      try { if (localStorage.getItem("hetna_disenador_panel_oculto") === "1") p = { ...PANTALLA_DE_FABRICA, panelOculto: true } } catch {}
    }
    if (p) aplicarPantalla(p)
    pantallaLista.current = true
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const aplicarPantalla = (p: Pantalla) => {
    setVerModo(p.verModo)
    setVerAlturas(p.verAlturas)
    setCuadricula(p.cuadricula)
    setPaso(p.paso)
    setIman(p.iman)
    setImanes(new Set(p.imanes))
    setOrto(p.orto)
    setPanelOculto(p.panelOculto)
    setTeclasVectric(p.teclasVectric)
  }
  useEffect(() => {
    if (!pantallaLista.current) return
    guardarPantalla(localStorage, { verModo, verAlturas, cuadricula, paso, iman, imanes: [...imanes], orto, panelOculto, teclasVectric })
  }, [verModo, verAlturas, cuadricula, paso, iman, imanes, orto, panelOculto, teclasVectric])
  // cinta de herramientas con pestañas (como Rhino, Vectric o ArtCAM) y destino de los botones de envío en la franja del proyecto
  // copiar / mover / girar tomando un punto como referencia (se toca el punto base y luego el destino)
  const [modoBase, setModoBase] = useState<null | "copiar" | "mover" | "girar">(null)
  const [baseP, setBaseP] = useState<P | null>(null)
  const [guiaSobre, setGuiaSobre] = useState<"x" | "y" | null>(null)
  const [ramas, setRamas] = useState<Record<string, boolean>>({ vectores: true })
  const alternaRama = (k: string) => setRamas((r) => ({ ...r, [k]: !r[k] }))
  const [cinta, setCinta] = useState<"estandar" | "transformar" | "alinear" | "combinar" | "vector" | "aplicaciones" | "vista" | "relieve">("estandar")
  // aplicaciones con panel (compensar, matriz, malla circular, anidar, reparador) y las marcas rojas del reparador
  const [appVector, setAppVector] = useState<AppVector | null>(null)
  const [marcasRep, setMarcasRep] = useState<MarcaRepara[]>([])
  // barra de menús (Archivo, Editar, Ver, Vector, Organizar): cada opción llama a una acción que ya existe
  const [menuAbierto, setMenuAbierto] = useState<string | null>(null)
  const copiarSel = () => {
    portapapeles.current = formasSel.map((f) => copiaForma(f))
  }
  const pegarSel = () => {
    if (portapapeles.current.length) agregar(portapapeles.current.map((f) => mover(copiaForma(f, true), 10, -10)))
  }
  // ---------------- menú del clic derecho sobre la mesa ----------------
  // Lo que más se pide con el ratón ya en el lugar: una guía justo ahí, pegar ahí, centrar o girar lo elegido.
  const [menuLienzo, setMenuLienzo] = useState<{ x: number; y: number; mundo: P; guiaId: string | null } | null>(null)
  const abrirMenuLienzo = (e: React.MouseEvent<SVGSVGElement>) => {
    e.preventDefault()
    if (puntos.length || arrastre.current) return // a media figura el clic derecho no interrumpe
    const r = svgRef.current!.getBoundingClientRect()
    const p = aMundo(e.clientX, e.clientY)
    // que el menú no se salga de la mesa: 236 × 250 px es lo más que mide
    const x = Math.max(4, Math.min(e.clientX - r.left, r.width - 240))
    const y = Math.max(4, Math.min(e.clientY - r.top, r.height - 254))
    // el punto ya imantado (cuadrícula, nodos, otras guías): la guía cae donde el menú dice. Se calcula aquí y no al
    // dibujar el menú, porque el imán enciende su marca en pantalla y eso no se puede hacer a media pintada.
    const q = imantar(p)
    setImantado(null)
    setMenuLienzo({ x, y, mundo: q, guiaId: guiaCerca(p)?.id ?? null })
  }
  const insertarGuia = (eje: "x" | "y", q: P) => {
    const id = nuevoId()
    cambiar((d) => ({ ...d, guias: [...(d.guias || []), { id, eje, pos: eje === "x" ? q[0] : q[1] }] }))
    setMarca({ tipo: "guia", id })
  }
  const pegarEn = (p: P) => {
    const copias = portapapeles.current.map((f) => copiaForma(f, true))
    const c = cajaDe(copias)
    if (!c) return
    const [cx, cy] = centro(c)
    agregar(copias.map((f) => mover(f, p[0] - cx, p[1] - cy)))
  }
  useEffect(() => {
    if (!menuLienzo) return
    const cerrar = () => setMenuLienzo(null)
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") cerrar() }
    // se cierra al tocar fuera, con Esc, o al mover la vista con la rueda
    window.addEventListener("pointerdown", cerrar)
    window.addEventListener("keydown", tecla)
    window.addEventListener("wheel", cerrar, { passive: true })
    window.addEventListener("blur", cerrar)
    return () => {
      window.removeEventListener("pointerdown", cerrar)
      window.removeEventListener("keydown", tecla)
      window.removeEventListener("wheel", cerrar)
      window.removeEventListener("blur", cerrar)
    }
  }, [menuLienzo])
  const irAPanel = (p: Pestana) => setPestana(p)
  const barraMenus = useRef<HTMLDivElement>(null)
  // teclado en los menús: ← → cambian de menú, ↓ ↑ recorren las opciones, Esc cierra, Enter elige
  const teclaMenu = (e: React.KeyboardEvent) => {
    const nombres = ["Archivo", "Editar", "Ver", "Vector", "Organizar"]
    const enc = (e.target as HTMLElement).closest("[data-menu]") as HTMLElement | null
    const actual = menuAbierto ?? enc?.dataset.menu ?? null
    const irA = (nombre: string, abrir: boolean) => {
      if (abrir) setMenuAbierto(nombre)
      setTimeout(() => barraMenus.current?.querySelector<HTMLElement>(`button[data-menu="${nombre}"]`)?.focus(), 0)
    }
    if (e.key === "Escape" && menuAbierto) {
      e.preventDefault()
      setMenuAbierto(null)
      irA(menuAbierto, false)
      return
    }
    if (!actual) return
    const i = nombres.indexOf(actual)
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault()
      irA(nombres[(i + (e.key === "ArrowRight" ? 1 : nombres.length - 1)) % nombres.length], !!menuAbierto)
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault()
      if (!menuAbierto) return void setMenuAbierto(actual)
      const items = [...(barraMenus.current?.querySelectorAll<HTMLElement>(`[data-lista="${actual}"] button:not(:disabled)`) ?? [])]
      if (!items.length) return
      const k = items.indexOf(document.activeElement as HTMLElement)
      items[(k + (e.key === "ArrowDown" ? 1 : items.length - 1 + (k < 0 ? 1 : 0))) % items.length]?.focus()
    }
  }
  letrasRef.current = {
    nodos: () => { setHerr("nodos"); setPuntos([]) },
    unir: hacerUnirTol,
    agrupar,
    desagrupar,
    girar: () => { setCinta("transformar"); irASeccion("Selección"); setAviso("Girar: escribe los grados en «Girar» (panel Objeto) o usa «Girar 90°» de la barra.") },
    escalar: () => { setCinta("transformar"); irASeccion("Selección"); setAviso("Escalar: escribe el ancho o el alto en el panel Objeto. «Mantener proporción» cuida la forma.") },
  }
  atajosRef.current = {
    ver2d: () => setVerModo("2d"),
    ver3d: () => setVerModo("3d"),
    imanes: () => setVerImanes((v) => !v),
    ajustarMaterial: () => ajustarVista({ x0: 0, y0: 0, x1: doc.hoja.ancho, y1: doc.hoja.alto }),
    centrar: () => { if (sel.length) centrarEnHoja() },
    alinear: () => setCinta("alinear"),
    guardar: guardarEnNavegador,
    abrir: () => irAPanel("archivo"),
    soloLienzo: () => { if (completaRef.current) setSoloLienzo((v) => !v) },
  }
  const MENUS: { nombre: string; items: ({ n: string; f: () => void; atajo?: string; off?: boolean } | "-")[] }[] = [
    {
      nombre: "Archivo",
      items: [
        { n: "Nuevo trabajo…", f: () => setNuevoTrabajo(true) },
        { n: "Importar modelo 3D (STL, OBJ, STEP)…", f: () => setNuevoTrabajo(true) },
        { n: "Guardar en este navegador", f: guardarEnNavegador, atajo: "Ctrl+S" },
        { n: "Abrir o importar…", f: () => irAPanel("archivo"), atajo: "Ctrl+O" },
        "-",
        { n: "Mandar al CAM", f: mandarAlCam },
        { n: "Mandar a maquilar", f: mandarAMaquilar },
      ],
    },
    {
      nombre: "Editar",
      items: [
        { n: "Deshacer", f: deshacer, atajo: "Ctrl+Z", off: !pasado.current.length },
        { n: "Rehacer", f: rehacer, atajo: "Ctrl+Y", off: !futuro.current.length },
        "-",
        { n: "Copiar", f: copiarSel, atajo: "Ctrl+C", off: !sel.length },
        { n: "Pegar", f: pegarSel, atajo: "Ctrl+V" },
        { n: "Duplicar", f: () => duplicar(), atajo: "Ctrl+D", off: !sel.length },
        { n: "Borrar", f: borrarSel, atajo: "Supr", off: !sel.length && !marca },
        "-",
        { n: "Elegir todo", f: () => setSel(seleccionables.map((x) => x.id)), atajo: "Ctrl+A" },
        { n: "Quitar la selección", f: () => setSel([]), atajo: "Esc", off: !sel.length },
      ],
    },
    {
      nombre: "Ver",
      items: [
        { n: "Ver todo", f: () => ajustarVista(), atajo: "F" },
        { n: "Encuadrar el material", f: () => atajosRef.current.ajustarMaterial?.(), atajo: "F6" },
        { n: "Vista 2D", f: () => setVerModo("2d"), atajo: "F2" },
        { n: "Vista 3D", f: () => setVerModo("3d"), atajo: "F3" },
        { n: "Acercar", f: () => setVista((v) => zoomCentro(v, 1.25, tam.current)) },
        { n: "Alejar", f: () => setVista((v) => zoomCentro(v, 0.8, tam.current)) },
        "-",
        { n: "Panel: Proyecto", f: () => irAPanel("proyecto") },
        { n: "Panel: Objeto", f: () => irAPanel("objeto") },
        { n: "Panel: Crear", f: () => irAPanel("crear") },
        { n: "Panel: Combinar", f: () => irAPanel("combinar") },
        { n: "Panel: Diseño", f: () => irAPanel("diseno") },
      ],
    },
    {
      nombre: "Vector",
      items: [
        { n: "Soldar", f: hacerSoldar, off: sel.length < 2 },
        { n: "Restar", f: hacerRestar, off: sel.length < 2 },
        { n: "Intersectar", f: hacerIntersectar, off: sel.length < 2 },
        "-",
        { n: "Cerrar vectores", f: hacerCerrar },
        { n: "Unir rutas abiertas", f: hacerUnirRutas },
        { n: "Suavizar", f: hacerSuavizar },
        { n: "Reparar", f: hacerReparar },
        { n: "Quitar duplicados", f: hacerDuplicados },
        "-",
        { n: "Contorno paralelo", f: hacerOffset, off: !sel.length },
        { n: "Redondear esquinas", f: hacerRedondear, off: !sel.length },
        { n: "Plantilla (stencil)", f: hacerStencil, off: !sel.length },
        "-",
        { n: "Convertir trazo en forma sólida", f: convertirTrazo, atajo: "Ctrl+Mayús+Q", off: !sel.length },
      ],
    },
    {
      nombre: "Organizar",
      items: [
        { n: "Agrupar", f: agrupar, atajo: "Ctrl+G", off: sel.length < 2 },
        { n: "Desagrupar", f: desagrupar, atajo: "Ctrl+Shift+G", off: !sel.length },
        "-",
        { n: "Espejo horizontal", f: () => hacerEspejo("h"), off: !sel.length },
        { n: "Espejo vertical", f: () => hacerEspejo("v"), off: !sel.length },
        { n: "Girar 90°", f: () => hacerGirar(90), off: !sel.length },
        { n: "Girar 15° a la derecha", f: () => hacerGirar(-15), atajo: "0", off: !sel.length },
        { n: "Girar 15° a la izquierda", f: () => hacerGirar(15), atajo: "9", off: !sel.length },
        "-",
        { n: "Alinear a la izquierda", f: () => hacerAlinear("izq"), off: !sel.length },
        { n: "Centrar a lo ancho", f: () => hacerAlinear("centroH"), off: !sel.length },
        { n: "Alinear a la derecha", f: () => hacerAlinear("der"), off: !sel.length },
        { n: "Alinear arriba", f: () => hacerAlinear("arriba"), off: !sel.length },
        { n: "Centrar a lo alto", f: () => hacerAlinear("centroV"), off: !sel.length },
        { n: "Alinear abajo", f: () => hacerAlinear("abajo"), off: !sel.length },
        { n: "Centrar en la hoja", f: centrarEnHoja, atajo: "F9", off: !sel.length },
        { n: "Distribuir horizontal", f: () => hacerDistribuir("x"), off: sel.length < 3 },
        { n: "Distribuir vertical", f: () => hacerDistribuir("y"), off: sel.length < 3 },
      ],
    },
  ]
  const [destinoEnvio, setDestinoEnvio] = useState<HTMLElement | null>(null)
  useEffect(() => setDestinoEnvio(document.getElementById("hetna-envio-cam")), [])
  const [seccion, setSeccion] = useState({ abrir: "", n: 0 })
  // si algo abre una pestaña o sección del panel, el panel se muestra solo
  const primeraVezPanel = useRef(true)
  useEffect(() => {
    if (primeraVezPanel.current) { primeraVezPanel.current = false; return }
    setPanelOculto(false)
  }, [pestana, seccion.n])
  const [busca, setBusca] = useState("")
  const [buscaIdx, setBuscaIdx] = useState(0)
  const campoBusca = useRef<HTMLInputElement>(null)
  const irASeccion = (titulo: string) => {
    const tab = TAB_DE[titulo]
    if (tab) setPestana(tab)
    setSeccion((x) => ({ abrir: titulo, n: x.n + 1 }))
  }
  type Accion = { id: string; grupo: "Herramienta" | "Acción" | "Ir a"; nombre: string; tecla?: string; ir: () => void }
  const acciones: Accion[] = [
    ...HERRAMIENTAS.map((h): Accion => ({ id: `h-${h.id}`, grupo: "Herramienta", nombre: h.nombre, tecla: h.tecla, ir: () => { setHerr(h.id); setPuntos([]); setMedida(null) } })),
    ...(
      [
        ["Soldar", hacerSoldar], ["Restar", hacerRestar], ["Intersectar", hacerIntersectar], ["Excluir", hacerExcluir],
        ["Unir rutas abiertas", hacerUnirRutas], ["Cerrar rutas abiertas", hacerCerrar], ["Suavizar nodos", hacerSuavizar],
        ["Agrupar", agrupar], ["Desagrupar", desagrupar], ["Duplicar", () => duplicar()], ["Borrar", borrarSel],
        ["Seleccionar todo", () => setSel(seleccionables.map((f) => f.id))], ["Centrar en la hoja", centrarEnHoja], ["Ver todo", () => ajustarVista()],
        ["Deshacer", deshacer], ["Rehacer", rehacer], ["Revisar el diseño", () => { hacerRevisar(); irASeccion("Fabricación") }],
        ["Acotar lo elegido", acotarSeleccion], ["Dividir con un vector", () => pedirGuia("dividir")],
        ["Copiar a lo largo de una curva", () => pedirGuia("curva")], ["Poner lo elegido sobre una curva", () => pedirGuia("texto")],
        ["Guardar lo elegido como bloque", crearBloque], ["Mandar al CAM", () => void mandarAlCam()], ["Mandar a maquilar", mandarAMaquilar],
      ] as [string, () => void][]
    ).map(([nombre, ir]): Accion => ({ id: `a-${nombre}`, grupo: "Acción", nombre, ir })),
    ...Object.keys(TAB_DE).map((nombre): Accion => ({ id: `s-${nombre}`, grupo: "Ir a", nombre, ir: () => irASeccion(nombre) })),
  ]
  const normaliza = (x: string) => x.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  const consulta = normaliza(busca.trim())
  const resultados = consulta ? acciones.filter((a) => normaliza(`${a.nombre} ${t(a.nombre)}`).includes(consulta)).slice(0, 9) : []
  const correrBusqueda = (a?: Accion) => {
    if (!a) return
    a.ir()
    setBusca("")
    setBuscaIdx(0)
    campoBusca.current?.blur()
  }

  const cursorLienzo = espacio || herr === "mano" ? "grab" : herr === "seleccionar" && guiaSobre ? (guiaSobre === "x" ? "ew-resize" : "ns-resize") : herr === "seleccionar" ? "default" : herr === "nodos" || herr === "tijeras" || herr === "recortar" || herr === "filete" || herr === "chaflan" || herr === "extender" ? "pointer" : "crosshair"
  const formaNodos = herr === "nodos" && sel.length === 1 ? doc.formas.find((f) => f.id === sel[0]) : null
  const largoSel = formasSel.reduce((s, f) => s + largo(f), 0)

  // ---------------- relieve en vivo ----------------
  const hayRelieve = !!doc.relieve?.pasos.length
  const { malla, fina } = useRelieveVivo(doc, hayRelieve)
  const grises = useMemo(() => (verAlturas && verModo !== "3d" ? imagenGrises(malla) : null), [malla, verAlturas, verModo])
  // sin relieve, la vista 3D enseña lo que saldrá de la máquina: las piezas con cuerpo (cortes, cajeados, barrenos)
  // y, como líneas sobre la cara, lo que no quita material a fondo (grabados, guías, vectores abiertos)
  // trabajo giratorio: la hoja es el cilindro desenrollado, así que la vista 3D lo enseña enrollado
  const proyecto = useProyectoCam()
  const cilindro3D = useMemo(() => {
    if (proyecto.tipoTrabajo !== "giratorio" || hayRelieve) return null
    const eje: "X" | "Y" = proyecto.ejeGiro === "X" ? "X" : "Y"
    const perimetro = eje === "Y" ? doc.hoja.ancho : doc.hoja.alto
    return perimetro > 0 ? { radio: perimetro / (2 * Math.PI), eje } : null
  }, [proyecto.tipoTrabajo, proyecto.ejeGiro, doc.hoja.ancho, doc.hoja.alto, hayRelieve])
  const vista3D = useMemo(() => {
    if (verModo === "2d" || hayRelieve) return null
    const capas = new Map(doc.capas.map((c) => [c.id, c]))
    const visibles = doc.formas.filter((f) => capas.get(f.capa)?.visible !== false)
    const planas = visibles.map((f) => {
      const c = capas.get(f.capa)
      return { pts: aplanar(f), cerrada: !!f.cerrada, op: c && c.maquinar !== false ? operacionDe(c) : "guia", color: c?.color ?? "#1B1B18" }
    })
    if (cilindro3D) return { solidos: [], usadas: [], piezas: 0, cajeados: 0, barrenos: 0, trazos: planas.map((p) => ({ pts: p.pts, cerrada: p.cerrada, color: p.color })) } as unknown as ReturnType<typeof solidosDeDibujo> & { trazos: { pts: [number, number][]; cerrada: boolean; color: string }[] }
    const r = solidosDeDibujo(planas, doc.hoja)
    const usadas = new Set(r.usadas)
    return { ...r, trazos: planas.filter((_, i) => !usadas.has(i)).map((p) => ({ pts: p.pts, cerrada: p.cerrada, color: p.color })) }
  }, [doc.formas, doc.capas, doc.hoja, verModo, hayRelieve, cilindro3D])
  const nota3D = useMemo(() => {
    if (!vista3D) return undefined
    if (cilindro3D) return `${t("Cilindro de")} Ø${(cilindro3D.radio * 2).toFixed(1)} × ${(cilindro3D.eje === "Y" ? doc.hoja.alto : doc.hoja.ancho).toFixed(0)} mm · ${t("el dibujo va enrollado en la pieza")}`
    const partes = [
      vista3D.piezas ? `${vista3D.piezas} ${t(vista3D.piezas === 1 ? "pieza" : "piezas")}` : t("La hoja completa (sin cortes cerrados)"),
      vista3D.cajeados ? `${vista3D.cajeados} ${t(vista3D.cajeados === 1 ? "cajeado" : "cajeados")} (${(doc.hoja.espesor / 3).toFixed(1)} mm; ${t("la profundidad real se fija en Maquinar")})` : "",
      vista3D.barrenos ? `${vista3D.barrenos} ${t(vista3D.barrenos === 1 ? "barreno" : "barrenos")}` : "",
    ]
    return partes.filter(Boolean).join(" · ")
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vista3D, doc.hoja.espesor, cilindro3D, doc.hoja.alto, doc.hoja.ancho])
  // al partir o juntar la pantalla el lienzo cambia de ancho: se vuelve a encuadrar el dibujo para no dejarlo fuera
  const modoVisto = useRef(verModo)
  useEffect(() => {
    if (modoVisto.current === verModo) return
    modoVisto.current = verModo
    if (verModo === "3d") return
    const id = window.setTimeout(() => ajustarVista(), 60)
    return () => window.clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verModo])
  const llavesElegidas = useMemo(() => [...new Set(doc.formas.filter((f) => f.cerrada && sel.includes(f.id)).map(llaveRelieve))], [doc.formas, sel])

  // El relieve pasa directo a «3, 4 y 5 ejes»: ahí se generan el desbaste, el acabado y el G-code.
  // Se calcula aparte, en calidad normal (250 mil puntos), no con la malla ligera de la vista en vivo.
  const [mandandoRelieve, setMandandoRelieve] = useState(false)
  const maquinarRelieve = async () => {
    if (!doc.relieve?.pasos.length || mandandoRelieve) return
    setMandandoRelieve(true)
    try {
      await new Promise((r) => setTimeout(r, 30)) // deja pintar «Preparando…» antes del cálculo
      const comp = componentesDePasos(doc.formas, doc.relieve)
      const m = calcularRelieve(comp, doc.hoja, { res: resolucion(doc.hoja.ancho, doc.hoja.alto, 250_000), suavizado: doc.relieve.suavizado ?? 1, molde: doc.relieve.molde === true })
      const stl = relieveSTL(m, doc.hoja.espesor, Math.max(1, Math.round(Math.max(m.nx, m.ny) / 700)))
      try {
        localStorage.setItem(LLAVE, JSON.stringify(doc))
      } catch {
        // sin almacenamiento: el diseño sigue abierto en esta pestaña
      }
      if (!(await mandarALaboratorio(`${nombreArchivo}-relieve.stl`, stl, locale))) setAviso("No se pudo pasar a 3 y 4 ejes. Intenta de nuevo.")
    } catch {
      setAviso("No se pudo preparar el relieve. Revisa que las formas estén cerradas.")
    } finally {
      setMandandoRelieve(false)
    }
  }

  // ---------------- interfaz ----------------
  useEffect(() => {
    if (cinta === "relieve" && !hayRelieve) setCinta("estandar")
  }, [cinta, hayRelieve])
  const botonesEnvio = (
    <>
      <button type="button" onClick={mandarAlCam} title={t("Mandar al CAM")} style={{ backgroundColor: "#C2560A", color: "#fff" }} className="h-8 whitespace-nowrap rounded-[7px] px-3 text-[12.5px] font-bold hover:brightness-110">
              <T>Maquinar</T> →
            </button>
            {hayRelieve && (
              <button
                type="button"
                onClick={maquinarRelieve}
                disabled={mandandoRelieve}
                title={t("Pasa el relieve a 3 y 4 ejes para generar su G-code (desbaste y acabado)")}
                style={{ backgroundColor: "#2563EB", color: "#fff" }}
                className="flex h-8 items-center whitespace-nowrap rounded-[7px] px-3 text-[12.5px] font-bold hover:brightness-110 disabled:opacity-60"
              >
                {mandandoRelieve ? <T>Preparando…</T> : <><T>Maquinar relieve</T> →</>}
              </button>
            )}
            {/* decía «Maquilar», a una letra de «Maquinar»: parecía el mismo botón dos veces */}
            <button type="button" onClick={mandarAMaquilar} title={t("Mandar a maquilar: pide precio a un taller para que te lo fabrique")} style={{ backgroundColor: "#16794F", color: "#fff" }} className="h-8 whitespace-nowrap rounded-[7px] px-3 text-[12.5px] font-bold hover:brightness-110">
              <T>Cotizar maquila</T>
            </button>
    </>
  )
  return (
    <div className="flex min-h-[calc(100dvh-3.5rem)] flex-col bg-[#0D1015] text-white lg:min-h-0 lg:flex-1 lg:flex-row">
      {nuevoTrabajo && (
        <NuevoTrabajo
          hayDibujo={doc.formas.length > 0}
          alCerrar={cerrarNuevoTrabajo}
          alEmpezar={(vaciar) => {
            if (vaciar) {
              cambiar(() => documentoNuevo())
              setSel([])
            }
            cerrarNuevoTrabajo()
            setTimeout(() => atajosRef.current.ajustarMaterial?.(), 150)
          }}
        />
      )}
      {/* Herramientas: cuadrícula por grupos, sin barra de desplazamiento */}
      <nav aria-label={t("Herramientas de dibujo")} className={`flex shrink-0 gap-2 overflow-x-auto border-b border-[#1F2937] bg-[#111722] p-1.5 lg:w-[132px] lg:flex-col lg:gap-2.5 lg:overflow-x-hidden lg:overflow-y-auto lg:border-b-0 lg:border-r lg:p-2 ${sinPaneles ? "lg:hidden" : ""}`}>
        {GRUPOS_BARRA.map((g) => (
          <div key={g.nombre} className="flex shrink-0 flex-col gap-1">
            <span className="hidden items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] lg:flex" style={{ color: g.color }}>
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ background: g.color }} />
              {t(g.nombre)}
            </span>
            <div className="flex gap-1 lg:grid lg:grid-cols-3">
              {g.ids.map((id) => {
                const h = HERRAMIENTAS.find((x) => x.id === id)!
                const activa = herr === h.id
                return (
                  <button
                    key={h.id}
                    type="button"
                    title={`${t(h.nombre)}${letraCedida(h.tecla, teclasVectric) ? "" : ` (${h.tecla})`}${AYUDA[h.id] ? ` — ${t(AYUDA[h.id]!)}` : ""}`}
                    aria-label={t(h.nombre)}
                    aria-pressed={activa}
                    onClick={() => {
                      setHerr(h.id)
                      setPuntos([])
                      setMedida(null)
                    }}
                    className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] border-2 lg:h-9 lg:w-full ${activa ? "border-[#111722] shadow-[0_0_0_2px_#F07A1A]" : "border-transparent hover:brightness-110"}`}
                    style={{ color: "#fff", backgroundColor: activa ? "#F07A1A" : g.color }}
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d={h.icono} />
                    </svg>
                    <span aria-hidden="true" className="absolute bottom-[1px] right-[3px] text-[8px] font-bold leading-none opacity-80">{letraCedida(h.tecla, teclasVectric) ? "" : h.tecla}</span>
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Lienzo */}
      {/* en celular el lienzo se lleva casi toda la pantalla (antes 60 % del alto, y de eso la mitad eran barras) */}
      <section className="flex min-h-[78dvh] min-w-0 flex-1 flex-col lg:min-h-[60vh]">
        {/* barra de menús y pestañas de la cinta: una sola franja en pantallas grandes (más alto para el lienzo) */}
        <div className="relative z-30 flex flex-col border-b border-[#1F2937] bg-[#0A0D12] min-[1400px]:flex-row min-[1400px]:items-end">
        <div ref={barraMenus} onKeyDown={teclaMenu} role="menubar" aria-label={t("Menús")} className="relative z-30 flex shrink-0 items-center gap-0.5 border-b border-[#1F2937] px-2 py-0.5 min-[1400px]:border-b-0 min-[1400px]:border-r min-[1400px]:py-1">
          {menuAbierto && <div className="fixed inset-0 z-30" onPointerDown={() => setMenuAbierto(null)} aria-hidden="true" />}
          {MENUS.map((m) => (
            <div key={m.nombre} className="relative z-40">
              <button
                type="button"
                role="menuitem"
                data-menu={m.nombre}
                aria-haspopup="true"
                aria-expanded={menuAbierto === m.nombre}
                onClick={() => setMenuAbierto((v) => (v === m.nombre ? null : m.nombre))}
                onPointerEnter={() => menuAbierto && setMenuAbierto(m.nombre)}
                className={`rounded-[6px] px-2.5 py-1 text-[12.5px] font-semibold ${menuAbierto === m.nombre ? "bg-[#F07A1A]" : "text-[#C9D2E0] hover:bg-white/10"}`}
                style={menuAbierto === m.nombre ? { color: "#fff" } : undefined}
              >
                {t(m.nombre)}
              </button>
              {menuAbierto === m.nombre && (
                <div role="menu" data-lista={m.nombre} className="absolute left-0 top-full mt-0.5 max-h-[70vh] min-w-[230px] overflow-y-auto rounded-[8px] border border-[#2B3648] bg-[#111722] py-1 shadow-xl">
                  {m.items.map((it, i) =>
                    it === "-" ? (
                      <div key={i} className="my-1 h-px bg-white/10" />
                    ) : (
                      <button
                        key={it.n}
                        type="button"
                        role="menuitem"
                        disabled={it.off}
                        onClick={() => {
                          setMenuAbierto(null)
                          it.f()
                        }}
                        className="flex w-full items-center justify-between gap-6 px-3 py-1.5 text-left text-[12.5px] text-[#E5EAF2] hover:bg-[#232E40] disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <span>{t(it.n)}</span>
                        {it.atajo && <span className="text-[10.5px] text-[#8A97AB]">{it.atajo}</span>}
                      </button>
                    ),
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
        {/* pestañas de la cinta */}
        <div role="tablist" aria-label={t("Cinta de herramientas")} className="flex min-w-0 flex-1 items-end gap-0.5 overflow-x-auto bg-[#0B0F15] px-2 pt-1">
          {([["estandar", "Estándar"], ["transformar", "Transformar"], ["alinear", "Alinear"], ["combinar", "Combinar"], ["vector", "Vector"], ["aplicaciones", "Aplicaciones"], ["vista", "Vista"], ...(hayRelieve ? [["relieve", "Relieve"]] : [])] as const).map(([id, nombre]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={cinta === id}
              onClick={() => setCinta(id as typeof cinta)}
              className={`shrink-0 whitespace-nowrap rounded-t-[7px] border border-b-0 px-3 py-1 text-[12px] font-semibold ${cinta === id ? "border-[#2B3648] bg-[#0F141C] text-white" : "border-transparent text-[#8A97AB] hover:text-white"}`}
              style={cinta === id ? { boxShadow: "inset 0 2px 0 #F07A1A" } : undefined}
            >
              {t(nombre)}
            </button>
          ))}
        </div>
        </div>
        <div className="flex items-center gap-1 overflow-x-auto border-b border-[#1F2937] bg-[#0F141C] px-2 py-1.5 text-[12.5px]">
  {/* vista: siempre a la mano, con o sin relieve (como las pestañas 2D / 3D de Vectric y ArtCAM) */}
  <div role="group" aria-label={t("Vista del diseño")} data-testid="selector-vista" className="sticky left-0 z-10 mr-1 flex shrink-0 items-center gap-0.5 rounded-[8px] bg-[#0B0F15] p-0.5">
    {([["2d", "2D"], ["ambos", "2D + 3D"], ["3d", "3D"]] as const).map(([m, n]) => (
      <button key={m} type="button" aria-pressed={verModo === m} onClick={() => setVerModo(m)} title={t(m === "2d" ? "Dibujar en plano" : m === "3d" ? "Ver la pieza en 3D y girarla" : "Dibujo y 3D lado a lado")} className={`h-7 shrink-0 whitespace-nowrap rounded-[6px] px-2.5 text-[12px] font-bold ${verModo === m ? "bg-[#F07A1A] text-white" : "bg-[#1A2230] text-[#C5CEDB] hover:text-white"}`}>
        {n}
      </button>
    ))}
  </div>
  {/* hojas del diseño: cada una con su dibujo; comparten material y capas */}
  <div role="tablist" aria-label={t("Hojas del diseño")} data-testid="hojas" className="mr-1 flex shrink-0 items-center gap-0.5 rounded-[8px] bg-[#0B0F15] p-0.5">
    {hojas.lista.map((h, k) => (
      <button key={h.id} type="button" role="tab" aria-selected={k === hojas.activa} data-testid={`hoja-${k}`} onClick={() => irAHoja(k)} onDoubleClick={() => renombrarLaHoja(k)} title={`${h.nombre} · ${figurasHoja[k] ?? 0} ${t("figuras")}. ${t("Doble clic para cambiarle el nombre")}`} className={`h-7 max-w-[120px] shrink-0 truncate rounded-[6px] px-2 text-[12px] font-semibold ${k === hojas.activa ? "bg-[#F07A1A] text-white" : "text-[#C9D2E0] hover:bg-[#1C2431]"}`}>
        {h.nombre}
      </button>
    ))}
    <button type="button" data-testid="hoja-nueva" onClick={() => { cambiar(agregarHoja); setSel([]) }} disabled={hojas.lista.length >= MAX_HOJAS} title={t("Agregar una hoja vacía")} className="h-7 w-7 shrink-0 rounded-[6px] text-[15px] text-[#C9D2E0] hover:bg-[#1C2431] disabled:opacity-40">+</button>
    <button type="button" data-testid="hoja-duplicar" onClick={() => { cambiar(duplicarHoja); setSel([]) }} disabled={hojas.lista.length >= MAX_HOJAS} title={t("Duplicar esta hoja con su dibujo")} className="h-7 w-7 shrink-0 rounded-[6px] text-[13px] text-[#C9D2E0] hover:bg-[#1C2431] disabled:opacity-40">⧉</button>
    {hojas.lista.length > 1 && (
      <button type="button" data-testid="hoja-borrar" onClick={() => { if (window.confirm(`${t("¿Borrar la hoja")} «${hojas.lista[hojas.activa].nombre}» ${t("con todo su dibujo? Se puede deshacer con Ctrl+Z.")}`)) { cambiar((d) => borrarHoja(d, hojasDe(d).activa)); setSel([]) } }} title={t("Borrar esta hoja")} className="h-7 w-7 shrink-0 rounded-[6px] text-[13px] text-[#C9D2E0] hover:bg-[#3A1D1D]">✕</button>
    )}
  </div>
  <button type="button" data-testid="pantalla-completa" aria-pressed={completa} onClick={alternarCompleta} title={t(completa ? "Salir de pantalla completa (Ctrl+Mayús+F)" : "Pantalla completa: esconde las barras de arriba y deja todo el espacio al dibujo (Ctrl+Mayús+F)")} aria-label={t(completa ? "Salir de pantalla completa" : "Pantalla completa")} className={`mr-1 h-7 min-w-7 shrink-0 rounded-[7px] px-1.5 text-[15px] font-bold ${completa ? "bg-[#F07A1A] text-white" : "bg-[#1A2230] text-[#C5CEDB] hover:text-white"}`}>
    {completa ? "⤡" : "⛶"}
  </button>
  {completa && (
    <button type="button" data-testid="solo-lienzo" aria-pressed={soloLienzo} onClick={() => setSoloLienzo((v) => !v)} title={t(soloLienzo ? "Mostrar las herramientas y el panel (Ctrl+Mayús+L)" : "Sólo el lienzo: esconde las herramientas y el panel; las herramientas se eligen con su letra (Ctrl+Mayús+L)")} aria-label={t(soloLienzo ? "Mostrar las herramientas y el panel" : "Sólo el lienzo")} className={`mr-1 hidden h-7 shrink-0 whitespace-nowrap rounded-[7px] px-2 text-[12px] font-bold lg:block ${soloLienzo ? "bg-[#F07A1A] text-white" : "bg-[#1A2230] text-[#C5CEDB] hover:text-white"}`}>
      {t(soloLienzo ? "Mostrar paneles" : "Sólo lienzo")}
    </button>
  )}
          <BotonBarra onClick={deshacer} disabled={!pasado.current.length} titulo="Deshacer (Ctrl+Z)" color="#3B82F6">↶</BotonBarra>
          <BotonBarra onClick={rehacer} disabled={!futuro.current.length} titulo="Rehacer (Ctrl+Y)" color="#3B82F6">↷</BotonBarra>
          <span className="mx-1 h-5 w-px bg-white/10" />
          <BotonBarra onClick={() => setVista((v) => zoomCentro(v, 1.25, tam.current))} titulo="Acercar" color="#22C55E">＋</BotonBarra>
          <BotonBarra onClick={() => setVista((v) => zoomCentro(v, 0.8, tam.current))} titulo="Alejar" color="#F59E0B">－</BotonBarra>
          <span className="mx-1 h-5 w-px shrink-0 bg-white/10" />
          {cinta === "estandar" && (
            <>
            <IcoBarra color="#3B82F6" titulo="Duplicar (Ctrl+D)" onClick={() => duplicar()} disabled={!sel.length} d="M8 8h12v12H8zM4 16V4h12" />
            <IcoBarra color="#EF4444" titulo="Borrar (Supr)" onClick={borrarSel} disabled={!sel.length && !marca} d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
            <IcoBarra color="#A855F7" titulo="Agrupar (Ctrl+G)" onClick={agrupar} disabled={sel.length < 2} d="M3 3h18v18H3zM7 7h5v5H7zM12 12h5v5h-5" />
            <IcoBarra color="#A855F7" titulo="Desagrupar" onClick={desagrupar} disabled={!sel.length} d="M4 4h8v8H4zM12 12h8v8h-8" />
            </>
          )}
          {cinta === "transformar" && (
            <>
            <IcoBarra color="#14B8A6" titulo="Espejo ↔" onClick={() => hacerEspejo("h")} disabled={!sel.length} d="M12 3v18M9 7l-5 5 5 5zM15 7l5 5-5 5z" />
            <IcoBarra color="#14B8A6" titulo="Espejo ↕" onClick={() => hacerEspejo("v")} disabled={!sel.length} d="M3 12h18M7 9l5-5 5 5zM7 15l5 5 5-5z" />
            <IcoBarra color="#14B8A6" titulo="Girar 90°" onClick={() => hacerGirar(90)} disabled={!sel.length} d="M20 12a8 8 0 11-3-6.2M20 4v5h-5" />
            </>
          )}
          {cinta === "alinear" && (
            <>
            <IcoBarra color="#F59E0B" titulo="Alinear a la izquierda" onClick={() => hacerAlinear("izq")} disabled={!sel.length} d="M4 3v18M7 7h10v4H7zM7 13h6v4H7z" />
            <IcoBarra color="#F59E0B" titulo="Centrar a lo ancho" onClick={() => hacerAlinear("centroH")} disabled={!sel.length} d="M12 3v18M6 7h12v4H6zM8 13h8v4H8z" />
            <IcoBarra color="#F59E0B" titulo="Alinear a la derecha" onClick={() => hacerAlinear("der")} disabled={!sel.length} d="M20 3v18M7 7h10v4H7zM11 13h6v4h-6z" />
            <IcoBarra color="#F59E0B" titulo="Alinear arriba" onClick={() => hacerAlinear("arriba")} disabled={!sel.length} d="M3 4h18M7 7h4v10H7zM13 7h4v6h-4z" />
            <IcoBarra color="#F59E0B" titulo="Centrar a lo alto" onClick={() => hacerAlinear("centroV")} disabled={!sel.length} d="M3 12h18M7 6h4v12H7zM13 8h4v8h-4z" />
            <IcoBarra color="#F59E0B" titulo="Alinear abajo" onClick={() => hacerAlinear("abajo")} disabled={!sel.length} d="M3 20h18M7 7h4v10H7zM13 11h4v6h-4z" />
            <IcoBarra color="#F59E0B" titulo="Centrar en la hoja" onClick={centrarEnHoja} disabled={!sel.length} d="M3 3h18v18H3zM12 7v10M7 12h10" />
            </>
          )}
          {cinta === "combinar" && (
            <>
            <IcoBarra color="#22C55E" titulo="Soldar" onClick={hacerSoldar} disabled={sel.length < 2} d="M8 12a5 5 0 1010 0 5 5 0 10-10 0zM3 12a5 5 0 1010 0" />
            <IcoBarra color="#F97316" titulo="Restar" onClick={hacerRestar} disabled={sel.length < 2} d="M4 6h12v12H4zM14 10h6v10h-6" />
            <IcoBarra color="#06B6D4" titulo="Intersectar" onClick={hacerIntersectar} disabled={sel.length < 2} d="M9 12a5 5 0 1010 0 5 5 0 10-10 0zM5 12a5 5 0 1010 0 5 5 0 10-10 0z" />
            <IcoBarra color="#EC4899" titulo="Cerrar vectores" onClick={hacerCerrar} disabled={false} d="M5 18V8l7-4 7 4v7M19 15l-7 3" />
            <IcoBarra color="#8B5CF6" titulo="Suavizar (curvas por los mismos puntos)" onClick={hacerSuavizar} disabled={false} d="M3 17C6 5 12 19 21 10" />
            </>
          )}
          {cinta === "vector" && (
            <>
            <IcoBarra color="#22C55E" titulo="Contorno paralelo: abre sus medidas" onClick={() => irASeccion("Contorno paralelo (offset)")} d="M4 4h16v16H4zM8 8h8v8H8z" />
            <IcoBarra color="#F97316" titulo="Redondear esquinas: abre su medida" onClick={() => irASeccion("Contorno paralelo (offset)")} d="M4 20V10a6 6 0 016-6h10" />
            <IcoBarra color="#06B6D4" titulo="Unir rutas abiertas" onClick={hacerUnirRutas} d="M3 8h7v8H3zM14 8h7v8h-7zM10 12h4" />
            <IcoBarra color="#EC4899" titulo="Reparar" onClick={hacerReparar} d="M14 6l4 4-9 9H5v-4zM12 8l4 4" />
            <IcoBarra color="#A855F7" titulo="Quitar duplicados" onClick={hacerDuplicados} d="M8 8h12v12H8zM4 16V4h12M11 14h6" />
            <IcoBarra color="#F59E0B" titulo="Fraccionar" onClick={hacerFraccionar} d="M4 12h6M14 12h6M12 4v6M12 14v6" />
            <IcoBarra color="#14B8A6" titulo="Plantilla (stencil): abre sus medidas" onClick={() => irASeccion("Letra de una línea y plantilla (stencil)")} d="M5 5h14v14H5zM9 9h2v6H9zM13 9h2v2h-2z" />
            </>
          )}
          {cinta === "aplicaciones" && (
            <>
              {APPS_VECTOR.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setAppVector((v) => (v === a.id ? null : a.id))}
                  aria-pressed={appVector === a.id}
                  title={t(a.nota)}
                  className={`flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[7px] border px-2 text-[12px] font-semibold transition ${appVector === a.id ? "border-[#F07A1A] bg-[#F07A1A]/15 text-white" : "border-[#2B3648] bg-[#1C2431] text-[#C9D2E0] hover:bg-[#252F3F]"}`}
                >
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke={a.color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={a.icono} /></svg>
                  {t(a.nombre)}
                </button>
              ))}
            </>
          )}
          {cinta === "vista" && (
            <>
            <IcoBarra color="#F59E0B" titulo="Elegir todo (Ctrl+A)" onClick={() => setSel(seleccionables.map((x) => x.id))} d="M4 4h16v16H4zM8 12l3 3 5-6" />
            <IcoBarra color="#3B82F6" titulo="Quitar la selección (Esc)" onClick={() => setSel([])} disabled={!sel.length} d="M5 5l14 14M19 5L5 19" />
            <span className="mx-1 h-5 w-px shrink-0 bg-white/10" />
            <button type="button" data-testid="pantalla-de-fabrica" onClick={() => { aplicarPantalla({ ...PANTALLA_DE_FABRICA, imanes: [...PANTALLA_DE_FABRICA.imanes] }); setAviso("La pantalla volvió a como viene de fábrica.") }} title={t("Tu pantalla se recuerda en este navegador (vista 2D/3D, rejilla, imanes y panel). Este botón la regresa a como viene de fábrica.")} className="h-8 shrink-0 whitespace-nowrap rounded-[7px] bg-[#1A2230] px-2.5 text-[12px] font-semibold text-[#C5CEDB] hover:text-white">
              <T>Pantalla de fábrica</T>
            </button>
            </>
          )}
          {/* envío del diseño: vive en la franja del proyecto; si esa franja no está (o va escondida por la pantalla completa), queda aquí a la derecha */}
          {(!destinoEnvio || completa) && <div className="sticky right-0 z-10 ml-auto flex shrink-0 items-center gap-1 bg-[#0F141C] pl-2">{botonesEnvio}</div>}
        </div>
        {destinoEnvio && !completa && createPortal(botonesEnvio, destinoEnvio)}

        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className={`relative min-h-0 min-w-0 flex-1 ${verModo === "3d" ? "hidden" : ""}`}>
          <svg
            ref={svgRef}
            className="absolute inset-0 h-full w-full touch-none select-none"
            style={{ cursor: cursorLienzo }}
            onPointerDown={alBajar}
            onPointerMove={alMover}
            onPointerUp={alSubir}
            onDoubleClick={alDobleClic}
            onContextMenu={abrirMenuLienzo}
            role="img"
            aria-label={t("Mesa de dibujo")}
          >
            {lineasCuadricula}
            {/* hoja de material */}
            <g transform={matriz}>
              <rect x={0} y={0} width={doc.hoja.ancho} height={doc.hoja.alto} fill="#C9A26B" fillOpacity={0.08} stroke="#C9A26B" strokeOpacity={0.6} strokeWidth={1} vectorEffect="non-scaling-stroke" />
              {fondo?.visible && (
                <g transform={`translate(${fondo.x},${fondo.y + fondo.h}) scale(1,-1)`} style={{ pointerEvents: "none" }}>
                  <image href={fondo.src} x={0} y={0} width={fondo.w} height={fondo.h} preserveAspectRatio="none" opacity={fondo.op} />
                </g>
              )}
              {grises && <image href={grises} x={0} y={0} width={doc.hoja.ancho} height={doc.hoja.alto} preserveAspectRatio="none" opacity={0.85} style={{ pointerEvents: "none" }} />}
              {Array.from(visibles.filter((f) => f.relleno && f.cerrada).reduce((m, f) => m.set(f.grupo || f.id, [...(m.get(f.grupo || f.id) || []), f]), new Map<string, Forma[]>())).map(([k, fs]) => {
                const elegida = fs.some((x) => sel.includes(x.id))
                const dg = fs[0].degradado
                const v = dg ? vectorDegradado(dg.angulo) : null
                return (
                  <g key={`r${k}`}>
                    {dg && v && (
                      <linearGradient id={`dg${k}`} x1={v.x1} y1={v.y1} x2={v.x2} y2={v.y2}>
                        <stop offset="0" stopColor={fs[0].relleno} />
                        <stop offset="1" stopColor={dg.c2} />
                      </linearGradient>
                    )}
                    <path d={fs.map((x) => rutaSVG(x)).join(" ")} fillRule="evenodd" fill={dg ? `url(#dg${k})` : fs[0].relleno} fillOpacity={0.92} stroke={elegida ? "#FFFFFF" : "none"} strokeWidth={2} vectorEffect="non-scaling-stroke" pointerEvents="none" />
                  </g>
                )
              })}
              {trazoPincel.length > 1 && (
                <polyline points={trazoPincel.map((q) => `${q[0]},${q[1]}`).join(" ")} fill="none" stroke="#7DB4FF" strokeWidth={pincelModo === "caligrafico" ? Math.max(1, (deU(grosorTxt) || 3) * vista.z) / vista.z : Math.max(0.1, deU(grosorTxt) || 2)} strokeLinecap="round" strokeLinejoin="round" strokeOpacity={0.55} pointerEvents="none" />
              )}
              {visibles.filter((f) => f.grosor).map((f) => (
                <path key={`g${f.id}`} d={contornosGrosor.get(f.id) || ""} fill={tinta(capasPorId[f.capa]?.color || "#FFFFFF")} fillOpacity={sel.includes(f.id) ? 0.55 : 0.4} stroke="none" pointerEvents="none" />
              ))}
              {visibles.filter((f) => !(f.relleno && f.cerrada)).map((f) => {
                const c = capasPorId[f.capa]
                const elegida = sel.includes(f.id)
                return (
                  <path
                    key={f.id}
                    d={rutaSVG(f)}
                    fill={f.cerrada ? tinta(c?.color || "#FFFFFF") : "none"}
                    fillOpacity={f.cerrada ? (elegida ? 0.18 : 0.06) : 0}
                    stroke={tinta(elegida ? "#FFFFFF" : c?.color || "#FFFFFF")}
                    strokeWidth={elegida ? 2 : 1.4}
                    strokeDasharray={c?.maquinar === false ? "4 3" : undefined}
                    vectorEffect="non-scaling-stroke"
                    pointerEvents="none"
                  />
                )
              })}
              {borrador && <path d={rutaSVG(borrador)} fill="none" stroke="#F7B27A" strokeWidth={1.5} strokeDasharray="5 3" vectorEffect="non-scaling-stroke" pointerEvents="none" />}
              {mecanizado.estado === "listo" && verRecorrido && !mecanizadoViejo && (
                <g data-testid="recorrido-mecanizado" pointerEvents="none">
                  <path d={mecanizado.rutas.aire} fill="none" stroke="#FACC15" strokeWidth={1} strokeDasharray="4 4" strokeOpacity={0.8} vectorEffect="non-scaling-stroke" />
                  <path d={mecanizado.rutas.corte} fill="none" stroke="#22C55E" strokeWidth={1.4} strokeOpacity={0.9} vectorEffect="non-scaling-stroke" />
                </g>
              )}
            </g>

            {/* guías, cotas y calibración (se dibujan en pantalla; no se maquinan) */}
            <g pointerEvents="none">
              {marcasRep.map((m, i) => {
                const q = aPx(m.p)
                return (
                  <g key={`rep${i}`} stroke="#EF4444" strokeWidth={2} fill="none">
                    <circle cx={q[0]} cy={q[1]} r={8} />
                    <path d={`M${q[0] - 4} ${q[1] - 4}l8 8M${q[0] + 4} ${q[1] - 4}l-8 8`} />
                  </g>
                )
              })}
              {(doc.guias || []).map((g) => {
                const q = aPx(g.eje === "x" ? [g.pos, 0] : [0, g.pos])
                const elegida = marca?.tipo === "guia" && marca.id === g.id
                const color = tinta(elegida ? "#F87171" : "#22D3EE")
                return g.eje === "x" ? (
                  <line key={g.id} x1={q[0]} y1={0} x2={q[0]} y2={tam.current.h} stroke={color} strokeWidth={elegida ? 2.5 : 1} strokeDasharray="6 4" opacity={elegida ? 1 : 0.8} />
                ) : (
                  <line key={g.id} x1={0} y1={q[1]} x2={tam.current.w} y2={q[1]} stroke={color} strokeWidth={elegida ? 2.5 : 1} strokeDasharray="6 4" opacity={elegida ? 1 : 0.8} />
                )
              })}
              {[...(doc.cotas || []).map((c) => resolverCota(c, doc.formas)), ...(cotaVivo ? [cotaVivo] : [])].map((c) => {
                const g = geometriaCota(c, 2 / vista.z)
                if (!g) return null
                const a2 = aPx(g.linea[0])
                const b2 = aPx(g.linea[1])
                const m = aPx(g.texto)
                const e1 = [aPx(g.extension[0][0]), aPx(g.extension[0][1])]
                const e2 = [aPx(g.extension[1][0]), aPx(g.extension[1][1])]
                const elegida = marca?.tipo === "cota" && marca.id === c.id
                const color = tinta(elegida ? "#F87171" : c.id === "vivo" ? "#FDE68A" : "#FBBF24")
                return (
                  <g key={c.id} stroke={color} strokeWidth={elegida ? 2.5 : 1} fill="none">
                    <line x1={e1[0][0]} y1={e1[0][1]} x2={e1[1][0]} y2={e1[1][1]} />
                    <line x1={e2[0][0]} y1={e2[0][1]} x2={e2[1][0]} y2={e2[1][1]} />
                    {g.arco ? (
                      <polyline points={g.arco.map((q) => aPx(q).join(",")).join(" ")} />
                    ) : (
                      <>
                        <line x1={a2[0]} y1={a2[1]} x2={b2[0]} y2={b2[1]} />
                        <circle cx={a2[0]} cy={a2[1]} r={2.5} fill={color} />
                        <circle cx={b2[0]} cy={b2[1]} r={2.5} fill={color} />
                      </>
                    )}
                    <text x={m[0]} y={m[1]} dy={-5} transform={`rotate(${-g.angulo} ${m[0]} ${m[1]})`} textAnchor="middle" fill={color} stroke="none" fontSize={12} fontFamily="monospace">
                      {g.unidad ? `${g.prefijo ?? ""}${red(g.longitud, 1)}${g.unidad}` : `${g.prefijo ?? ""}${enU(g.longitud)} ${sufijo}`}
                    </text>
                  </g>
                )
              })}
              {modoBase && baseP && (
                <g stroke={tinta("#F472B6")} strokeWidth={1.5} fill="none">
                  <circle cx={aPx(baseP)[0]} cy={aPx(baseP)[1]} r={6} />
                  <line x1={aPx(baseP)[0]} y1={aPx(baseP)[1]} x2={aPx(imantado || cursor)[0]} y2={aPx(imantado || cursor)[1]} strokeDasharray="5 3" />
                </g>
              )}
              {calibrando &&
                calibPts.map((q, i) => {
                  const z = aPx(q)
                  return <circle key={i} cx={z[0]} cy={z[1]} r={5} fill="none" stroke={tinta("#F472B6")} strokeWidth={2} />
                })}
              {calibrando && calibPts.length === 2 && (
                <line x1={aPx(calibPts[0])[0]} y1={aPx(calibPts[0])[1]} x2={aPx(calibPts[1])[0]} y2={aPx(calibPts[1])[1]} stroke={tinta("#F472B6")} strokeWidth={1.5} strokeDasharray="5 3" />
              )}
            </g>

            {/* caja de selección con asas */}
            {cajaPx && (
              <g>
                <rect x={cajaPx.a[0]} y={cajaPx.a[1]} width={Math.max(1, cajaPx.b[0] - cajaPx.a[0])} height={Math.max(1, cajaPx.b[1] - cajaPx.a[1])} fill="none" stroke="#F07A1A" strokeDasharray="4 3" pointerEvents="none" />
                <line x1={(cajaPx.a[0] + cajaPx.b[0]) / 2} y1={cajaPx.a[1]} x2={(cajaPx.a[0] + cajaPx.b[0]) / 2} y2={cajaPx.a[1] - 22} stroke="#F07A1A" pointerEvents="none" />
                <circle data-asa="giro" cx={(cajaPx.a[0] + cajaPx.b[0]) / 2} cy={cajaPx.a[1] - 26} r={6} fill="#0D1015" stroke="#F07A1A" strokeWidth={2} style={{ cursor: "grab" }}>
                  <title>{t("Girar (Shift: de 15 en 15°)")}</title>
                </circle>
                {asas.map(([id, x, y]) => (
                  <rect key={id} data-asa={id} x={x - 5} y={y - 5} width={10} height={10} fill="#F07A1A" stroke="#0D1015" style={{ cursor: `${id}-resize` }} />
                ))}
              </g>
            )}

            {/* nodos y manijas */}
            {formaNodos && (
              <g>
                {formaNodos.nodos.map((n, i) => {
                  const p = aPx(n.p)
                  const activo = (nodoSel?.id === formaNodos.id && nodoSel.i === i) || nodosMarcados.includes(i)
                  return (
                    <g key={i}>
                      {(["a", "b"] as const).map((k) => {
                        const m = n[k]
                        if (!m || (!activo && formaNodos.nodos.length > 40)) return null
                        const q = aPx(m)
                        return (
                          <g key={k}>
                            <line x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke={tinta("#7DD3FC")} strokeWidth={1} pointerEvents="none" />
                            <circle data-nodo={`${formaNodos.id}|${i}|${k}`} cx={q[0]} cy={q[1]} r={4.5} fill="#0D1015" stroke="#7DD3FC" strokeWidth={1.5} />
                          </g>
                        )
                      })}
                      <rect data-nodo={`${formaNodos.id}|${i}|p`} x={p[0] - 5} y={p[1] - 5} width={10} height={10} fill={activo ? "#F07A1A" : "#FFFFFF"} stroke="#0D1015" strokeWidth={1.5} transform={n.a || n.b ? `rotate(45 ${p[0]} ${p[1]})` : undefined} />
                    </g>
                  )
                })}
              </g>
            )}

            {/* puntos de la ruta que se dibuja */}
            {puntos.map((n, i) => {
              const p = aPx(n.p)
              return <rect key={i} x={p[0] - 3.5} y={p[1] - 3.5} width={7} height={7} fill={i === 0 ? "#F07A1A" : "#F7B27A"} pointerEvents="none" />
            })}
            {caja && (() => {
              const a = aPx(caja.a), b = aPx(caja.b)
              const completa = caja.b[0] >= caja.a[0]
              return <rect x={Math.min(a[0], b[0])} y={Math.min(a[1], b[1])} width={Math.abs(b[0] - a[0])} height={Math.abs(b[1] - a[1])} fill={completa ? "#3B82F633" : "#22C55E22"} stroke={completa ? "#3B82F6" : "#22C55E"} strokeDasharray={completa ? undefined : "5 3"} pointerEvents="none" />
            })()}
            {medida && (() => {
              const a = aPx(medida.a), b = aPx(medida.b)
              return <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={tinta("#F7B27A")} strokeWidth={1.5} pointerEvents="none" />
            })()}
            {imantado && (() => {
              const p = aPx(imantado)
              const nombre = tipoImantado === "inicio" ? "Inicio" : IMANES.find((m) => m.id === tipoImantado)?.nombre || ""
              return (
                <g pointerEvents="none">
                  <circle cx={p[0]} cy={p[1]} r={7} fill="none" stroke="#22C55E" strokeWidth={2} />
                  {nombre && (
                    <text x={p[0] + 10} y={p[1] - 10} fontSize={11} fontFamily="ui-monospace, monospace" fill="#22C55E">
                      {t(nombre)}
                    </text>
                  )}
                </g>
              )
            })()}
            {reglas}
          </svg>

          {/* menú del clic derecho: guías en ese punto, pegar ahí, y centrar o girar lo elegido */}
          {menuLienzo && (() => {
            const m = menuLienzo
            const medida = (v: number) => `${enU(v)}`
            const opciones: ("-" | { n: string; extra?: string; atajo?: string; off?: boolean; f: () => void })[] = [
              { n: "Pegar aquí", atajo: "Ctrl+V", off: !portapapeles.current.length, f: () => pegarEn(m.mundo) },
              "-",
              { n: "Insertar guía X (vertical)", extra: `X ${medida(m.mundo[0])}`, f: () => insertarGuia("x", m.mundo) },
              { n: "Insertar guía Y (horizontal)", extra: `Y ${medida(m.mundo[1])}`, f: () => insertarGuia("y", m.mundo) },
              ...(m.guiaId ? [{ n: "Quitar esta guía", f: () => { const id = m.guiaId; setMarca(null); cambiar((d) => ({ ...d, guias: (d.guias || []).filter((g) => g.id !== id) })) } }] : []),
              "-",
              { n: "Centrar en la hoja", atajo: "F9", off: !sel.length, f: centrarEnHoja },
              { n: "Girar 15° a la derecha", atajo: "0", off: !sel.length, f: () => hacerGirar(-15) },
              { n: "Girar 15° a la izquierda", atajo: "9", off: !sel.length, f: () => hacerGirar(15) },
            ]
            return (
              <div
                role="menu"
                data-testid="menu-lienzo"
                aria-label={t("Acciones en este punto")}
                className="absolute z-30 w-[236px] rounded-[8px] border border-[#2B3648] bg-[#111722] py-1 shadow-xl"
                style={{ left: m.x, top: m.y }}
                onPointerDown={(e) => e.stopPropagation()}
                onContextMenu={(e) => e.preventDefault()}
              >
                {opciones.map((it, i) =>
                  it === "-" ? (
                    <div key={i} className="my-1 h-px bg-white/10" />
                  ) : (
                    <button
                      key={it.n}
                      type="button"
                      role="menuitem"
                      disabled={it.off}
                      onClick={() => { setMenuLienzo(null); it.f() }}
                      className="flex w-full items-center justify-between gap-4 px-3 py-1.5 text-left text-[12.5px] text-[#E5EAF2] hover:bg-[#232E40] disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      <span>{t(it.n)}</span>
                      {(it.extra || it.atajo) && <span className="shrink-0 text-[10.5px] text-[#8A97AB]">{it.extra ?? it.atajo}</span>}
                    </button>
                  ),
                )}
              </div>
            )
          })()}

          {/* lienzo vacío: una guía corta con el paso que sigue (se quita al elegir una herramienta o al haber un dibujo) */}
          {doc.formas.length === 0 && herr === "seleccionar" && !appVector && (
            <div className="pointer-events-none absolute inset-0 grid place-items-center px-6">
              <div className="pointer-events-auto flex max-w-[380px] flex-col items-center gap-2.5 rounded-[12px] border border-[#2B3648] bg-[#111722]/95 p-4 text-center shadow-xl">
                <p className="m-0 text-[14px] text-white/85"><T>Tu lienzo está vacío. Elige una herramienta de dibujo a la izquierda o abre un archivo para empezar.</T></p>
                <label className="cursor-pointer rounded-[8px] bg-[#F07A1A] px-4 py-2 text-[13.5px] font-bold hover:bg-[#D96A10]" style={{ color: "#fff" }}>
                  <T>Abrir DXF, SVG, PDF o AI</T>
                  <input type="file" accept=".dxf,.svg,.pdf,.ai" className="hidden" onChange={(e) => {
                    importar(e.target.files?.[0])
                    e.target.value = ""
                  }} />
                </label>
              </div>
            </div>
          )}

          {appVector && (
            <PanelAplicacion
              app={appVector}
              cerrar={() => setAppVector(null)}
              ctx={{
                todas: visibles,
                elegidas: formasSel,
                caja: cajaSel,
                hoja: { ancho: doc.hoja.ancho, alto: doc.hoja.alto },
                u,
                sufijo,
                capaActiva,
                capasIds: doc.capas.map((c) => c.id),
                poner: (nuevas, o = {}) => {
                  const quitar = o.quitar || []
                  cambiar((d) => ({ ...d, formas: [...d.formas.filter((f) => !quitar.includes(f.id)), ...nuevas] }))
                  if (o.elegir === false) setSel((l) => l.filter((id) => !quitar.includes(id)))
                  else setSel(nuevas.map((f) => f.id))
                  if (nuevas.length) setTimeout(() => ajustarVista(cajaDe(nuevas.concat(formasSel))), 30)
                },
                sustituir: (fs) => {
                  const m = new Map(fs.map((f) => [f.id, f]))
                  cambiar((d) => ({ ...d, formas: d.formas.map((f) => m.get(f.id) || f) }))
                },
                elegir: (ids) => setSel(ids),
                aviso: (x) => setAviso(x),
                marcas: marcasRep,
                ponerMarcas: setMarcasRep,
              } satisfies Contexto}
            />
          )}

          {aviso && (
            <div role="status" className="absolute bottom-3 left-1/2 max-w-[90%] -translate-x-1/2 rounded-[10px] bg-[#3A1F12] px-3 py-2 text-[13px] text-[#FBD3B5] shadow-lg">
              <T>{aviso}</T>
              <button type="button" onClick={() => setAviso("")} className="ml-3 text-white/60 hover:text-white" aria-label={t("Cerrar aviso")}>
                ×
              </button>
            </div>
          )}
        </div>
        {verModo !== "2d" && (
          <div className="relative min-h-[300px] min-w-0 flex-1 border-t border-[#1F2937] lg:border-l lg:border-t-0">
            <div className="absolute inset-0"><Vista3D malla={hayRelieve ? malla : null} espesor={doc.hoja.espesor} cuatro={false} hoja={doc.hoja} trazos={vista3D?.trazos} solidos={vista3D?.solidos} nota={nota3D} cilindro={cilindro3D} /></div>
          </div>
        )}
        </div>
        {/* hilera de abajo: cuadrícula, imanes, para qué sirve la herramienta y coordenadas */}
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 border-t border-[#1F2937] bg-[#0F141C] px-2 py-1 text-[12.5px]">
          <BotonBarra onClick={() => ajustarVista()} titulo="Ver todo (F)">⤢</BotonBarra>
          <Casilla activo={cuadricula} cambiar={setCuadricula}><T>Cuadrícula</T></Casilla>
          <label className="flex items-center gap-1 text-[#8A97AB]">
            <input value={paso} onChange={(e) => setPaso(e.target.value)} inputMode="decimal" className="w-12 rounded-[6px] bg-[#1C2431] px-1.5 py-0.5 text-white outline-none" aria-label={t("Paso de la cuadrícula")} />
            {sufijo}
          </label>
          <Casilla activo={orto} cambiar={setOrto}><T>Orto (F8)</T></Casilla>
          {/* imanes a puntos del dibujo: un solo botón que abre la lista (antes eran varias casillas a lo largo) */}
          <span className="relative">
            {verImanes && <span className="fixed inset-0 z-30" onPointerDown={() => setVerImanes(false)} aria-hidden="true" />}
            <button
              type="button"
              aria-haspopup="true"
              aria-expanded={verImanes}
              onClick={() => setVerImanes((v) => !v)}
              title={t("Imanes: a qué puntos del dibujo se pega el cursor")}
              className={`relative z-40 flex h-7 items-center gap-1 whitespace-nowrap rounded-[6px] border px-2 text-[12px] font-semibold ${imanes.size || iman ? "border-[#F07A1A]/60 text-white" : "border-[#2B3648] text-[#8A97AB]"}`}
            >
              <T>Imanes</T> <span className="font-mono text-[11px] text-[#F7B27A]">{imanes.size + (iman ? 1 : 0)}/{IMANES.length + 1}</span> <span aria-hidden="true">▴</span>
            </button>
            {verImanes && (
              <span role="group" aria-label={t("Imanes")} className="absolute bottom-full left-0 z-40 mb-1 flex w-[210px] flex-col rounded-[8px] border border-[#2B3648] bg-[#111722] py-1 shadow-xl">
                <Casilla activo={iman} cambiar={setIman}><T>Imán a cuadrícula</T></Casilla>
                {IMANES.map((m) => (
                  <Casilla
                    key={m.id}
                    activo={imanes.has(m.id)}
                    cambiar={(v) =>
                      setImanes((s0) => {
                        const s1 = new Set(s0)
                        if (v) s1.add(m.id)
                        else s1.delete(m.id)
                        return s1
                      })
                    }
                  >
                    <T>{m.nombre}</T>
                  </Casilla>
                ))}
              </span>
            )}
          </span>
          {hayRelieve && <Casilla activo={verAlturas} cambiar={setVerAlturas}><T>Alturas en grises</T></Casilla>}
          <ResumenProyecto />
          <form
            onSubmit={(e) => {
              e.preventDefault()
              ejecutar(comando)
            }}
            className="order-last flex w-full min-w-0 items-center gap-1.5 lg:order-none lg:w-[120px] lg:shrink-0"
          >
            <label htmlFor="comando-disenador" className="font-mono text-[11.5px] font-semibold text-[#8A97AB] lg:sr-only">
              <T>Comando:</T>
            </label>
            <input
              id="comando-disenador"
              value={comando}
              onChange={(e) => setComando(e.target.value)}
              list="comandos-disenador"
              placeholder={`${t("Comando:")} ${t("linea, rect, circulo, unir, cerrar, soldar, recortar, offset, anidar…")}`}
              title={t("linea, rect, circulo, unir, cerrar, soldar, recortar, offset, anidar…")}
              className="min-w-0 flex-1 rounded-[6px] bg-[#1C2431] px-2 py-0.5 font-mono text-[12.5px] text-white outline-none placeholder:text-white/30 focus:ring-1 focus:ring-[#C2560A]"
            />
            <datalist id="comandos-disenador">
              {["linea", "curva", "rect", "circulo", "elipse", "poligono", "estrella", "arco", "texto", "nodos", "tijeras", "recortar", "fillet", "chaflan", "extender", "ranura", "perro", "revisar", "medir", "unir", "cerrar", "soldar", "restar", "intersectar", "offset", "fraccionar", "reparar", "anidar", "suavizar", "espejo", "girar", "duplicar", "agrupar", "desagrupar", "borrar", "deshacer", "rehacer", "zoom", "guardar"].map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </form>
          <button
            type="button"
            onClick={() => cuentaVectores.idsAbiertos.length && setSel(cuentaVectores.idsAbiertos)}
            disabled={!cuentaVectores.abiertos}
            title={t(cuentaVectores.abiertos ? "Hay vectores abiertos: no se pueden vaciar ni levantar en relieve. Toca para seleccionarlos y ciérralos con «cerrar» o «unir»." : "Todos los vectores están cerrados")}
            className={`shrink-0 whitespace-nowrap rounded-[6px] border px-1.5 py-0.5 font-mono text-[11.5px] ${cuentaVectores.abiertos ? "border-[#F07A1A] text-[#F7B27A] hover:bg-[#F07A1A]/15" : "border-transparent text-[#8A97AB]"}`}
          >
            {cuentaVectores.total} <T>vectores</T>{cuentaVectores.abiertos > 0 && <> · {cuentaVectores.abiertos} <T>abiertos</T></>}
          </button>
          {AYUDA[herr] && (
            <span className="hidden min-w-0 flex-1 truncate px-2 text-[12px] text-[#8A97AB] md:block" title={t(AYUDA[herr]!)}>
              <T>{AYUDA[herr]!}</T>
              {puntos.length > 0 && herr !== "arco" && <span className="text-[#F7B27A]"> · {puntos.length} pts</span>}
            </span>
          )}
          <span className="ml-auto font-mono text-[12px] text-[#8A97AB]">
            X {enU(cursor[0])} · Y {enU(cursor[1])} {sufijo}
            {medida && (
              <b className="ml-2 text-[#F7B27A]">
                ↔ {enU(Math.hypot(medida.b[0] - medida.a[0], medida.b[1] - medida.a[1]))} {sufijo} · {red((Math.atan2(medida.b[1] - medida.a[1], medida.b[0] - medida.a[0]) * 180) / Math.PI, 1)}°
              </b>
            )}
          </span>
          <label className="flex shrink-0 items-center gap-1.5 rounded-[6px] border border-[#2B3648] px-1.5 py-0.5" title={t("Medidas: escribe un número y Enter. Con algo elegido, M lo mueve esa distancia (o X,Y, o distancia<ángulo).")}>
            <span className={`text-[11.5px] font-bold ${modoMedida === "mover" ? "text-[#F7B27A]" : "text-[#8A97AB]"}`}>{modoMedida === "mover" ? t("Mover") : t("Medidas")}</span>
            <input
              ref={campoMedida}
              value={editMedida ? medidaTxt : modoMedida === "mover" ? "" : medidaAuto}
              onChange={(e) => setMedidaTxt(e.target.value)}
              onFocus={() => setEditMedida(true)}
              onBlur={() => {
                setEditMedida(false)
                setMedidaTxt("")
                setModoMedida("auto")
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault()
                  if (aplicarMedida(medidaTxt)) (e.target as HTMLInputElement).blur()
                } else if (e.key === "Escape") {
                  e.stopPropagation()
                  ;(e.target as HTMLInputElement).blur()
                }
              }}
              placeholder={modoMedida === "mover" ? t("distancia, X,Y o dist<ángulo") : t("escribe y Enter")}
              inputMode="text"
              aria-label={t("Medidas")}
              className="w-[170px] lg:w-[100px] lg:focus:w-[190px] rounded-[5px] bg-[#1C2431] px-1.5 py-0.5 font-mono text-[12.5px] text-white outline-none placeholder:text-white/30 focus:ring-1 focus:ring-[#C2560A]"
            />
          </label>
        </div>
      </section>

      {/* Panel */}
      <PanelCtx.Provider value={{ pestana, abrir: seccion.abrir, n: seccion.n }}>
      {/* pestaña para esconder o mostrar el panel (sólo en pantallas grandes; en celular el panel va abajo) */}
      <button
        type="button"
        onClick={() => alternarPanel(!panelOculto)}
        aria-expanded={!panelOculto}
        aria-label={t(panelOculto ? "Mostrar el panel" : "Esconder el panel")}
        title={t(panelOculto ? "Mostrar el panel" : "Esconder el panel para ver más dibujo")}
        className={`hidden w-[18px] shrink-0 items-center justify-center border-l border-[#1F2937] bg-[#0F141C] text-[18px] font-bold leading-none text-[#F28A3C] hover:bg-[#F07A1A]/20 ${sinPaneles ? "" : "lg:flex"}`}
      >
        <span aria-hidden="true">{panelOculto ? "‹" : "›"}</span>
      </button>
      <aside className={`flex w-full flex-col gap-1.5 border-t border-[#1F2937] bg-[#111722] p-3 lg:min-h-0 lg:w-[310px] lg:shrink-0 lg:overflow-hidden lg:border-l lg:border-t-0 lg:!gap-0 lg:!p-0 ${panelOculto || sinPaneles ? "lg:hidden" : ""}`}>
        <div className="relative z-10 flex shrink-0 flex-col gap-1.5 border-b border-[#F07A1A]/40 bg-[#111722] px-3 pb-2 pt-3" style={{ backgroundImage: "linear-gradient(rgba(96,165,250,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(96,165,250,0.07) 1px, transparent 1px)", backgroundSize: "14px 14px" }}>
          <div className="relative">
            <input
              ref={campoBusca}
              value={busca}
              onChange={(e) => {
                setBusca(e.target.value)
                setBuscaIdx(0)
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault()
                  setBuscaIdx((i) => Math.min(resultados.length - 1, i + 1))
                } else if (e.key === "ArrowUp") {
                  e.preventDefault()
                  setBuscaIdx((i) => Math.max(0, i - 1))
                } else if (e.key === "Enter") {
                  e.preventDefault()
                  correrBusqueda(resultados[buscaIdx])
                } else if (e.key === "Escape") {
                  e.stopPropagation()
                  setBusca("")
                  campoBusca.current?.blur()
                }
              }}
              placeholder={t("Buscar herramienta o acción… (Ctrl+K)")}
              aria-label={t("Buscar herramienta o acción")}
              className="w-full rounded-[8px] bg-[#1C2431] px-2.5 py-2 text-[13px] text-white outline-none placeholder:text-white/35 focus:ring-1 focus:ring-[#C2560A]"
            />
            {!!consulta && (
              <ul role="listbox" className="absolute left-0 right-0 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-[8px] border border-[#2B3648] bg-[#0F141C] p-1 shadow-xl">
                {resultados.length === 0 && <li className="px-2 py-1.5 text-[12.5px] text-[#8A97AB]">{t("Sin resultados")}</li>}
                {resultados.map((a, i) => (
                  <li key={a.id} role="option" aria-selected={i === buscaIdx}>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => correrBusqueda(a)}
                      className={`flex w-full items-center justify-between gap-2 rounded-[6px] px-2 py-1.5 text-left text-[12.5px] ${i === buscaIdx ? "bg-[#F07A1A]/25" : "hover:bg-white/5"}`}
                    >
                      <span className="min-w-0 truncate">{t(a.nombre)}</span>
                      <span className="shrink-0 text-[11px] text-[#8A97AB]">{a.tecla ? `${t(a.grupo)} · ${a.tecla}` : t(a.grupo)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div role="tablist" aria-label={t("Secciones del panel")} className="grid grid-cols-6 gap-0.5">
            {PESTANAS.map((x) => (
              <button
                key={x.id}
                type="button"
                role="tab"
                aria-selected={pestana === x.id}
                onClick={() => setPestana(x.id)}
                className={`flex flex-col items-center gap-0.5 rounded-[8px] border px-0.5 pb-1 pt-1.5 text-[10.5px] font-semibold leading-tight ${pestana === x.id ? "bg-[#1C2431]" : "border-transparent bg-transparent text-[#8A97AB] hover:bg-[#1C2431]"}`}
                style={pestana === x.id ? { color: "#fff", borderColor: x.color, boxShadow: `inset 0 -2px 0 ${x.color}, 0 0 12px ${x.color}33` } : undefined}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={x.color} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d={x.icono} />
                </svg>
                {t(x.nombre)}
              </button>
            ))}
          </div>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-1.5 p-3 lg:overflow-y-auto">
        <PanelRelieve doc={doc} cambiar={cambiar} pasoSel={pasoSel} setPasoSel={setPasoSel} llavesElegidas={llavesElegidas} malla={malla} fina={fina} />
        <Bloque titulo="Proyecto" abierto>
          <div className="grid grid-cols-2 gap-1.5">
            <BotonPanel onClick={soloEstaCapa}>Solo esta capa</BotonPanel>
            <BotonPanel onClick={verTodasCapas}>Ver todas</BotonPanel>
          </div>
          <div className="flex flex-col rounded-[6px] border border-white/[0.08] bg-[#151B27] py-1 text-[12.5px]">
            <div className="flex items-center gap-2 px-2 py-1 font-semibold text-white">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#38BDF8" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 3h8l4 4v14H6zM14 3v4h4" /></svg>
              <span className="min-w-0 truncate">{doc.nombre || t("(Sin título)")}</span>
            </div>
            <Rama nombre="Vectores" color="#60A5FA" cuenta={doc.formas.length} abierta={!!ramas.vectores} alternar={() => alternaRama("vectores")}
              ojo={doc.capas.some((c) => c.visible)} alOjo={() => { const ver = !doc.capas.some((c) => c.visible); cambiar((d) => ({ ...d, capas: d.capas.map((c) => ({ ...c, visible: ver })) }), false) }}>
              {doc.capas.map((c) => {
                const forms = doc.formas.filter((f) => f.capa === c.id)
                return (
                  <Rama key={c.id} nombre={c.nombre} color={c.color} cuenta={forms.length} abierta={!!ramas[`c-${c.id}`]} alternar={() => alternaRama(`c-${c.id}`)} activa={capaActiva === c.id}
                    alNombre={() => setCapaActiva(c.id)} ojo={c.visible} alOjo={() => actualizarCapa(c.id, { visible: !c.visible })}>
                    {forms.slice(0, 40).map((f, i) => (
                      <button key={f.id} type="button" onClick={() => !c.bloqueada && setSel([f.id])} className={`flex items-center gap-2 rounded-[4px] px-2 py-0.5 text-left text-[12px] ${sel.includes(f.id) ? "bg-[#F07A1A]/30 text-white" : "text-[#C9D2E0] hover:bg-white/5"}`}>
                        <span className="min-w-0 truncate">{f.texto ? t("Texto") : f.cerrada ? t("Forma cerrada") : t("Vector abierto")} {i + 1}</span>
                      </button>
                    ))}
                    {forms.length > 40 && <span className="px-2 text-[11px] text-[#8A97AB]">+{forms.length - 40}</span>}
                  </Rama>
                )
              })}
            </Rama>
            <Rama nombre="Imágenes" color="#34D399" cuenta={fondo ? 1 : 0} abierta={!!ramas.imagenes} alternar={() => alternaRama("imagenes")} ojo={!!fondo?.visible} alOjo={fondo ? () => setFondo({ ...fondo, visible: !fondo.visible }) : undefined}>
              {fondo && <span className="px-2 py-0.5 text-[12px] text-[#C9D2E0]">{t("Imagen para calcar")}</span>}
            </Rama>
            <Rama nombre="Relieve" color="#FBBF24" cuenta={doc.relieve?.pasos.length ?? 0} abierta={!!ramas.relieve} alternar={() => alternaRama("relieve")}>
              {(doc.relieve?.pasos ?? []).map((pa, i) => (
                <span key={pa.id} className={`px-2 py-0.5 text-[12px] ${pa.usar ? "text-[#C9D2E0]" : "text-white/30 line-through"}`}>{i + 1}. {pa.perfil} · {pa.altura} mm</span>
              ))}
            </Rama>
            <Rama nombre="Cotas y guías" color="#C084FC" cuenta={(doc.cotas?.length ?? 0) + (doc.guias?.length ?? 0)} abierta={!!ramas.cotas} alternar={() => alternaRama("cotas")}>
              <span className="px-2 py-0.5 text-[12px] text-[#C9D2E0]">{doc.cotas?.length ?? 0} {t("cotas")} · {doc.guias?.length ?? 0} {t("guías")}</span>
            </Rama>
            <Rama nombre="Hojas" color="#F59E0B" cuenta={1} abierta={!!ramas.hojas} alternar={() => alternaRama("hojas")}>
              <span className="px-2 py-0.5 text-[12px] text-[#C9D2E0]">{t("Hoja")} 1 · {enU(doc.hoja.ancho)} × {enU(doc.hoja.alto)} {sufijo}</span>
            </Rama>
          </div>
        </Bloque>

        <Bloque titulo="Información del modelo" abierto>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1 rounded-[6px] border border-white/[0.08] bg-[#151B27] p-2 text-[12px] text-[#C9D2E0]">
            <div className="flex flex-col gap-0.5">
              <b className="text-white"><T>Lienzo</T></b>
              <span className="font-mono">X: {enU(doc.hoja.ancho)} {sufijo}</span>
              <span className="font-mono">Y: {enU(doc.hoja.alto)} {sufijo}</span>
              <span className="font-mono">Z: {enU(doc.hoja.espesor)} {sufijo}</span>
            </div>
            <div className="flex flex-col gap-0.5">
              <b className="text-white"><T>Diseño</T></b>
              <span className="font-mono">{doc.formas.length} {t("vectores")}</span>
              <span className="font-mono">{doc.formas.filter((f) => f.cerrada).length} {t("cerrados")}</span>
              <span className="font-mono">{enU(doc.formas.filter((f) => doc.capas.find((c) => c.id === f.capa)?.maquinar).reduce((a, f) => a + largo(f), 0))} {sufijo} {t("a maquinar")}</span>
            </div>
          </div>
        </Bloque>

        <Bloque titulo="Diseño">
          <input value={doc.nombre} onChange={(e) => cambiar((d) => ({ ...d, nombre: e.target.value.slice(0, 80) }), false)} className="campo" aria-label={t("Nombre del diseño")} />
          <div className="grid grid-cols-3 gap-x-1.5 gap-y-0">
            <Num etiqueta="Ancho hoja" valor={String(enU(doc.hoja.ancho))} sufijo={sufijo} cambiar={(v) => deU(v) > 0 && cambiar((d) => ({ ...d, hoja: { ...d.hoja, ancho: deU(v) } }), false)} />
            <Num etiqueta="Alto hoja" valor={String(enU(doc.hoja.alto))} sufijo={sufijo} cambiar={(v) => deU(v) > 0 && cambiar((d) => ({ ...d, hoja: { ...d.hoja, alto: deU(v) } }), false)} />
            <Num etiqueta="Espesor" valor={String(enU(doc.hoja.espesor))} sufijo={sufijo} cambiar={(v) => deU(v) > 0 && cambiar((d) => ({ ...d, hoja: { ...d.hoja, espesor: deU(v) } }), false)} />
          </div>
          <div className="flex gap-1.5">
            {(["mm", "in"] as const).map((un) => (
              <Chip key={un} activo={doc.unidades === un} onClick={() => cambiar((d) => ({ ...d, unidades: un }), false)}>
                {un === "mm" ? t("Milímetros") : t("Pulgadas")}
              </Chip>
            ))}
          </div>
          <div data-testid="teclas-vectric" className="flex flex-col gap-1">
            <Casilla activo={teclasVectric} cambiar={setTeclasVectric}>
              <T>Teclas estilo Vectric</T>
            </Casilla>
            <Nota>{teclasVectric ? `${LETRAS_VECTRIC.map(([k, n]) => `${k} = ${t(n)}`).join(" · ")}. ${t("Rectángulo, ranura, polígono, texto y fillet se eligen con clic o con el buscador.")}` : "Apagado: cada letra elige una herramienta de dibujo (R rectángulo, T texto…). Enciéndelo si vienes de Aspire o VCarve."}</Nota>
          </div>
        </Bloque>

        <Bloque titulo="Editar objetos">
          <div className="grid grid-cols-4 gap-1.5">
            <Icono titulo="Repartir a lo ancho" onClick={() => hacerDistribuir("x")} d="M4 6v12M20 6v12M9 9h2v6H9zM13 9h2v6h-2z" />
            <Icono titulo="Repartir a lo alto" onClick={() => hacerDistribuir("y")} d="M6 4h12M6 20h12M9 9h6v2H9zM9 13h6v2H9z" />
            <Icono titulo="Cortar vectores por el límite (la forma cerrada más grande)" onClick={hacerCortarLimite} d="M4 4h16v16H4zM2 12h20M12 2v20" />
            <Icono titulo="Anidar: acomodar las piezas en la hoja" onClick={hacerAnidar} d="M3 3h18v18H3zM6 6h5v7H6zM13 6h5v4h-5zM13 12h5v6h-5zM6 15h5v3H6z" />
          </div>
          <label className="cursor-pointer rounded-[8px] bg-[#1C2431] px-3 py-2 text-center text-[12.5px] font-semibold text-[#7DB4FF] hover:bg-[#2B3648] hover:text-white">
            <T>Imagen a vectores (logo o foto)</T>
            <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => {
              imagenAVectores(e.target.files?.[0])
              e.target.value = ""
            }} />
          </label>
          <div className="rounded-[10px] border border-white/10 p-2.5">
            <p className="m-0 mb-1.5 text-[12.5px] font-semibold text-white">
              <T>Unir vectores</T>
            </p>
            <p className="m-0 text-[11.5px] leading-snug text-[#8A97AB]">
              {formasSel.length ? t("Seleccionados") : t("Todos")}: {cuentaObj.cerradas} {t("cerrados")} · {cuentaObj.abiertas} {t("abiertos")}
            </p>
            <div className="mt-1.5 flex items-end gap-1.5">
              <Num etiqueta="Tolerancia" valor={tolUnir} sufijo={sufijo} cambiar={setTolUnir} />
              <BotonPanel onClick={hacerUnirTol}>Unir</BotonPanel>
            </div>
            <p className="m-0 mt-1.5 text-[11px] leading-snug text-[#8A97AB]">
              <T>Une los extremos que estén más cerca que la tolerancia y cierra los que regresan al inicio. Sin selección, trabaja con todo el dibujo.</T>
            </p>
          </div>
        </Bloque>

        <Bloque titulo="Biblioteca de formas">
          <div className="grid grid-cols-5 gap-1.5">
            {BIBLIOTECA.map((b) => {
              const f = b.crear()
              return (
                <button key={b.id} type="button" onClick={() => ponerDeBiblioteca(b.id)} title={t(b.nombre)} aria-label={t(b.nombre)} className="flex h-11 items-center justify-center rounded-[8px] bg-[#1C2431] hover:bg-[#2B3648]">
                  <svg width="26" height="26" viewBox="-55 -55 110 110" aria-hidden="true">
                    <path d={rutaSVG(f)} transform="scale(1,-1)" fill="#7DB4FF" fillOpacity={0.25} stroke="#7DB4FF" strokeWidth={5} />
                  </svg>
                </button>
              )
            })}
          </div>
        </Bloque>

        <Bloque titulo="Letra de una línea y plantilla (stencil)">
          <Nota>Letra de una línea: la fresa o el láser recorre cada letra con un solo trazo (rápido, ideal para grabar). Plantilla: abre puentes en las letras con hueco para que no se caigan al cortar.</Nota>
          <input value={textoLinea} onChange={(e) => setTextoLinea(e.target.value.slice(0, 120))} className="campo" aria-label={t("Texto de una línea")} />
          <Num etiqueta="Alto de la letra" valor={altoLinea} sufijo={sufijo} cambiar={setAltoLinea} />
          <Num etiqueta="Espacio extra entre letras" valor={espLinea} sufijo={sufijo} cambiar={setEspLinea} />
          <BotonPanel onClick={ponerTextoLinea}>Poner texto de una línea</BotonPanel>
          <Num etiqueta="Ancho del puente" valor={puenteStencil} sufijo={sufijo} cambiar={setPuenteStencil} />
          <Num etiqueta="Dirección del puente (0 = vertical, 90 = horizontal)" valor={anguloStencil} sufijo="°" cambiar={setAnguloStencil} />
          <BotonPanel onClick={hacerStencil}>Hacer plantilla (stencil) con lo elegido</BotonPanel>
          <Nota>Para una plantilla: pon texto normal con la herramienta Texto, elígelo y presiona el botón. Cada puente es una tira de material: con menos de 1 mm se rompe fácil.</Nota>
        </Bloque>

        <Bloque titulo="Gadgets">
          <select value={gadget.id} onChange={(e) => setGadgetId(e.target.value)} className="campo" aria-label={t("Gadget")}>
            {GADGETS.map((g) => (
              <option key={g.id} value={g.id}>
                {t(g.nombre)}
              </option>
            ))}
          </select>
          <Nota>{gadget.nota}</Nota>
          <div className="grid grid-cols-2 gap-1.5">
            {gadget.params.map((p) => {
              const poner = (v: number | string | boolean) => setValoresGadget((x) => ({ ...x, [gadget.id]: { ...vg, [p.k]: v } }))
              if (p.tipo === "num")
                return <Num key={`${gadget.id}-${p.k}`} etiqueta={p.nombre} valor={String(vg[p.k])} sufijo={p.sufijo || ""} cambiar={(v) => Number.isFinite(num(v)) && poner(Math.min(p.max, Math.max(p.min, num(v))))} />
              if (p.tipo === "opcion")
                return (
                  <label key={p.k} className="flex flex-col gap-1 text-[12px] text-[#C9D2E0]">
                    <T>{p.nombre}</T>
                    <select value={String(vg[p.k])} onChange={(e) => poner(e.target.value)} className="campo">
                      {p.opciones.map((o) => (
                        <option key={o.id} value={o.id}>
                          {t(o.nombre)}
                        </option>
                      ))}
                    </select>
                  </label>
                )
              if (p.tipo === "texto")
                return (
                  <label key={p.k} className="col-span-2 flex flex-col gap-1 text-[12px] text-[#C9D2E0]">
                    <T>{p.nombre}</T>
                    <input value={String(vg[p.k])} onChange={(e) => poner(e.target.value.slice(0, 120))} className="campo" />
                  </label>
                )
              return (
                <div key={p.k} className="col-span-2">
                  <Casilla activo={!!vg[p.k]} cambiar={(v) => poner(v)}>
                    <T>{p.nombre}</T>
                  </Casilla>
                </div>
              )
            })}
          </div>
          {gadget.fuente && <Nota>Usa la fuente elegida en la herramienta Texto.</Nota>}
          <BotonPanel onClick={ponerGadget}>Insertar en el diseño</BotonPanel>
        </Bloque>

        {/* opciones de la herramienta */}
        <Bloque titulo="Foto tallada (puntos o líneas)">
          <div data-testid="semitono" className="flex flex-col gap-1.5">
            <Nota>Convierte una foto en puntos o en líneas: donde la foto es oscura el punto es grande o la línea ancha. Se tallan con fresa en V. Luce en tablero pintado o melamina de color con centro de otro tono.</Nota>
            <input ref={entradaSemitono} type="file" accept="image/*" className="hidden" onChange={(e) => { cargarFotoSemitono(e.target.files?.[0]); e.target.value = "" }} />
            <BotonPanel onClick={() => entradaSemitono.current?.click()}>{semiFoto ? "Cambiar la foto" : "Elegir una foto"}</BotonPanel>
            {semiFoto && (
              <>
                <span className="truncate text-[11.5px] text-[#8A97AB]">{semiFoto.nombre}</span>
                <div className="grid grid-cols-2 gap-1" data-testid="foto-modo">
                  {(["puntos", "lineas"] as const).map((m) => (
                    <button key={m} type="button" data-testid={`foto-modo-${m}`} onClick={() => setFotoModo(m)} className={`rounded-[7px] border px-2 py-1.5 text-[12px] font-semibold ${fotoModo === m ? "border-[#F07A1A] bg-[#F07A1A]/15 text-white" : "border-[#2B3648] text-[#C9D2E0] hover:border-[#F28A3C]"}`}>
                      <T>{m === "puntos" ? "Puntos (semitono)" : "Líneas (foto en V)"}</T>
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <Num etiqueta="Ancho final" valor={semi.ancho} sufijo={sufijo} cambiar={(v) => setSemi({ ...semi, ancho: v })} />
                  {fotoModo === "puntos" ? (
                    <>
                      <Num etiqueta="Separación entre puntos" valor={semi.paso} sufijo={sufijo} cambiar={(v) => setSemi({ ...semi, paso: v })} />
                      <Num etiqueta="Punto más grande" valor={semi.puntoMax} sufijo={sufijo} cambiar={(v) => setSemi({ ...semi, puntoMax: v })} />
                      <Num etiqueta="Punto más chico" valor={semi.puntoMin} sufijo={sufijo} cambiar={(v) => setSemi({ ...semi, puntoMin: v })} />
                    </>
                  ) : (
                    <>
                      <Num etiqueta="Separación entre líneas" valor={fotoLin.separacion} sufijo={sufijo} cambiar={(v) => setFotoLin({ ...fotoLin, separacion: v })} />
                      <Num etiqueta="Surco más ancho" valor={fotoLin.anchoMax} sufijo={sufijo} cambiar={(v) => setFotoLin({ ...fotoLin, anchoMax: v })} />
                      <Num etiqueta="Surco más delgado" valor={fotoLin.anchoMin} sufijo={sufijo} cambiar={(v) => setFotoLin({ ...fotoLin, anchoMin: v })} />
                    </>
                  )}
                </div>
                {fotoModo === "puntos" && (
                  <Casilla activo={semi.tresbolillo} cambiar={(v) => setSemi({ ...semi, tresbolillo: v })}>
                    <T>Renglones alternados (se ve más parejo)</T>
                  </Casilla>
                )}
                <Casilla activo={semi.invertir} cambiar={(v) => setSemi({ ...semi, invertir: v })}>
                  <T>Tallar lo claro (material oscuro con centro claro)</T>
                </Casilla>
                {fotoModo === "puntos" ? (
                  <>
                {(() => {
                  const o = opcionesSemitono()
                  const r = rejillaSemitono(semiFoto.w, semiFoto.h, o)
                  const tope = r.columnas * r.renglones
                  const hondo = profundidadDePunto(Math.min(o.puntoMax, o.paso), 90)
                  return (
                    <span data-testid="semitono-resumen" className={`rounded-[6px] px-2 py-1 text-[11.5px] leading-snug ${tope > MAX_PUNTOS_SEMITONO ? "bg-[#2a1a0c] text-[#F6C79B]" : "bg-[#151C27] text-[#C9D2E0]"}`}>
                      {`${enU(o.ancho)} × ${enU(+r.alto.toFixed(1))} ${sufijo} · ${t("hasta")} ${tope} ${t("puntos")} · ${t("con V de 90° el punto más grande baja")} ${hondo.toFixed(1)} mm`}
                      {tope > MAX_PUNTOS_SEMITONO ? ` · ${t("son muchos: sube la separación")}` : ""}
                    </span>
                  )
                })()}
                    <BotonPanel onClick={generarSemitono}>Generar los puntos</BotonPanel>
                  </>
                ) : (
                  <>
                    {(() => {
                      const o = opcionesFotoLineas()
                      const alto = (o.ancho * semiFoto.h) / semiFoto.w
                      const hondo = profundidadDePunto(Math.min(o.anchoMax, o.separacion), 90)
                      return (
                        <span data-testid="foto-lineas-resumen" className="rounded-[6px] bg-[#151C27] px-2 py-1 text-[11.5px] leading-snug text-[#C9D2E0]">
                          {`${enU(o.ancho)} × ${enU(+alto.toFixed(1))} ${sufijo} · ${Math.max(1, Math.floor(alto / o.separacion))} ${t("renglones")} · ${t("con V de 90° el surco más ancho baja")} ${hondo.toFixed(1)} mm`}
                        </span>
                      )
                    })()}
                    <BotonPanel onClick={generarFotoLineas}>Generar las líneas</BotonPanel>
                  </>
                )}
              </>
            )}
          </div>
        </Bloque>
        {herr === "rect" && (
          <Bloque titulo="Rectángulo" abierto>
            <Num etiqueta="Radio de las esquinas" valor={radio} sufijo={sufijo} cambiar={setRadio} />
            <Casilla activo={rectCentro} cambiar={setRectCentro}>
              <T>Dibujar desde el centro</T>
            </Casilla>
            <Nota>Arrastra en la hoja. Con Shift sale cuadrado.</Nota>
          </Bloque>
        )}
        {herr === "ranura" && (
          <Bloque titulo="Ranura" abierto>
            <Num etiqueta="Ancho de la ranura" valor={anchoRanura} sufijo={sufijo} cambiar={setAnchoRanura} />
            <Nota>Arrastra de un centro al otro. También puedes teclear el largo en «Medidas».</Nota>
          </Bloque>
        )}
        {herr === "espiral" && (
          <Bloque titulo="Espiral" abierto>
            <Num etiqueta="Vueltas" valor={vueltasEsp} sufijo="" cambiar={setVueltasEsp} />
            <Num etiqueta="Radio inicial (% del final)" valor={iniEsp} sufijo="%" cambiar={setIniEsp} />
            <Nota>Arrastra desde el centro. Queda como una línea abierta: sirve para grabar o como guía de copias.</Nota>
          </Bloque>
        )}
        {herr === "chaflan" && (
          <Bloque titulo="Chaflán" abierto>
            <Num etiqueta="Distancia del chaflán" valor={distChaflan} sufijo={sufijo} cambiar={setDistChaflan} />
          </Bloque>
        )}
        {herr === "poligono" && (
          <Bloque titulo="Polígono" abierto>
            <Num etiqueta="Lados" valor={lados} sufijo="" cambiar={setLados} />
          </Bloque>
        )}
        {herr === "estrella" && (
          <Bloque titulo="Estrella" abierto>
            <div className="grid grid-cols-2 gap-x-1.5 gap-y-0">
              <Num etiqueta="Puntas" valor={puntas} sufijo="" cambiar={setPuntas} />
              <Num etiqueta="Radio interior" valor={interior} sufijo="%" cambiar={setInterior} />
            </div>
          </Bloque>
        )}
        {(herr === "texto" || textoSel) && (
          <Bloque titulo="Texto" abierto>
            <textarea value={texto} onChange={(e) => setTexto(e.target.value.slice(0, 200))} rows={2} className="campo" aria-label={t("Texto")} />
            <div className="grid grid-cols-2 gap-1.5">
              <label className="flex flex-col gap-1 text-[12px] text-[#C9D2E0]">
                <T>Fuente</T>
                <select value={fuenteId} onChange={(e) => setFuenteId(e.target.value)} className="campo">
                  {FUENTES.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.nombre}
                    </option>
                  ))}
                </select>
              </label>
              <Num etiqueta="Alto" valor={altoTexto} sufijo={sufijo} cambiar={setAltoTexto} />
              <Num etiqueta="Espacio entre letras" valor={espaciadoTexto} sufijo="" cambiar={setEspaciadoTexto} />
              <Num etiqueta="Espacio entre renglones" valor={interTexto} sufijo="×" cambiar={setInterTexto} />
            </div>
            <div className="flex gap-1.5">
              {([["izquierda", "Izquierda"], ["centro", "Centro"], ["derecha", "Derecha"]] as const).map(([v, n]) => (
                <Chip key={v} activo={alineTexto === v} onClick={() => setAlineTexto(v)}>
                  {t(n)}
                </Chip>
              ))}
            </div>
            {textoSel ? (
              <>
                <BotonPanel onClick={aplicarTextoElegido}>Aplicar al texto elegido</BotonPanel>
                <Nota>Se vuelve a escribir en el mismo centro. Si lo giraste o estiraste, tendrás que girarlo otra vez.</Nota>
              </>
            ) : (
              <Nota>Toca la hoja donde va el centro del texto. Con varios renglones, cada uno va en su línea. Las letras quedan como contornos que se pueden editar; si eliges el texto después, aquí cambias lo escrito.</Nota>
            )}
          </Bloque>
        )}
        {formaNodos && (
          <Bloque titulo="Nodos" abierto>
            <div className="grid grid-cols-2 gap-1.5">
              <BotonPanel onClick={() => accionNodo("suave")}>Nodo suave</BotonPanel>
              <BotonPanel onClick={() => accionNodo("esquina")}>Nodo esquina</BotonPanel>
              <BotonPanel onClick={() => accionNodo("partir")}>Partir aquí</BotonPanel>
              <BotonPanel onClick={borrarSel}>Borrar nodo</BotonPanel>
            </div>
            <Nota>Doble clic en la línea agrega un nodo. Las manijas mueven la curva (Alt: una sola manija).</Nota>
          </Bloque>
        )}

        {/* selección */}
        <Bloque titulo={sel.length ? `${t("Selección")} · ${sel.length}` : "Selección"} abierto={sel.length > 0}>
          {!cajaSel ? (
            <><Nota>Toca una forma o arrastra un recuadro.</Nota><span className="hidden [@media(pointer:fine)]:inline"><Nota>Ctrl+A elige todo.</Nota></span></>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-x-1.5 gap-y-0">
                <Num etiqueta="X" valor={String(enU(cajaSel.x0))} sufijo={sufijo} cambiar={(v) => Number.isFinite(deU(v)) && reemplazarPos({ x: deU(v) })} />
                <Num etiqueta="Y" valor={String(enU(cajaSel.y0))} sufijo={sufijo} cambiar={(v) => Number.isFinite(deU(v)) && reemplazarPos({ y: deU(v) })} />
                <Num etiqueta="Ancho" valor={String(enU(cajaSel.x1 - cajaSel.x0))} sufijo={sufijo} cambiar={(v) => deU(v) > 0 && reemplazarPos({ ancho: deU(v) })} />
                <Num etiqueta="Alto" valor={String(enU(cajaSel.y1 - cajaSel.y0))} sufijo={sufijo} cambiar={(v) => deU(v) > 0 && reemplazarPos({ alto: deU(v) })} />
              </div>
              <Casilla activo={proporcional} cambiar={setProporcional}><T>Mantener proporción</T></Casilla>
              <label className="flex flex-col gap-1 text-[12px] text-[#C9D2E0]">
                <T>Capa</T>
                <select value={formasSel.every((f) => f.capa === formasSel[0].capa) ? formasSel[0].capa : ""} onChange={(e) => e.target.value && cambiarCapaSel(e.target.value)} className="campo">
                  <option value="">{t("Varias")}</option>
                  {doc.capas.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
              </label>
              <div className="flex items-end gap-1.5">
                <Num etiqueta="Girar" valor={giro} sufijo="°" cambiar={setGiro} />
                <BotonPanel onClick={() => hacerGirar(num(giro) || 0)}>Girar</BotonPanel>
              </div>
              <Nota>Duplicar, borrar, agrupar y espejo están en la barra de arriba (pestañas Estándar y Transformar).</Nota>
              <div className="grid grid-cols-1 gap-1.5">
                <BotonPanel onClick={() => empezarBase("copiar")}>Copiar con punto base</BotonPanel>
                <BotonPanel onClick={() => empezarBase("mover")}>Mover con punto base</BotonPanel>
                <BotonPanel onClick={() => empezarBase("girar")}>Girar alrededor de un punto</BotonPanel>
                {modoBase && <BotonPanel onClick={() => { setModoBase(null); setBaseP(null); setAviso("") }}>Cancelar</BotonPanel>}
              </div>
              <Nota>{`${t("Largo de corte")}: ${enU(largoSel)} ${sufijo} · ${formasSel.filter((f) => f.cerrada).length} ${t("cerradas")}, ${formasSel.filter((f) => !f.cerrada).length} ${t("abiertas")}`}</Nota>
            </>
          )}
        </Bloque>

        <Bloque titulo="Color y regiones">
          <Nota>Bote (Mayús+K): toca un espacio cerrado entre líneas y se pinta; el color es solo de pantalla, no cambia el maquinado. Creador de formas (Mayús+M): toca una región y la saca como forma propia.</Nota>
          <label className="flex items-center justify-between gap-2 text-[12px] text-[#C9D2E0]">
            <T>Color</T>
            <input type="color" value={colorRelleno} onChange={(e) => setColorRelleno(e.target.value)} className="h-8 w-24 cursor-pointer rounded-[8px] bg-transparent" aria-label={t("Color")} />
          </label>
          <div className="grid grid-cols-2 gap-1.5">
            <BotonPanel onClick={() => setHerr("bote")}>Bote de color</BotonPanel>
            <BotonPanel onClick={() => setHerr("creador")}>Creador de formas</BotonPanel>
            <BotonPanel onClick={pintarSeleccion}>Pintar selección</BotonPanel>
            <BotonPanel onClick={quitarRelleno}>Quitar color</BotonPanel>
          </div>
          <BotonPanel onClick={dividirRegiones}>Dividir selección en regiones</BotonPanel>
          <div className="grid grid-cols-2 gap-1.5">
            <label className="flex items-center justify-between gap-2 text-[12px] text-[#C9D2E0]">
              <T>Color 2</T>
              <input type="color" value={colorRelleno2} onChange={(e) => setColorRelleno2(e.target.value)} className="h-8 w-14 cursor-pointer rounded-[8px] bg-transparent" aria-label={t("Color 2")} />
            </label>
            <Num etiqueta="Ángulo" valor={anguloDeg} sufijo="°" cambiar={setAnguloDeg} />
          </div>
          <BotonPanel onClick={degradarSeleccion}>Aplicar degradado a la selección</BotonPanel>
        </Bloque>

        <Bloque titulo="Pincel">
          <Nota>Mayús+B y dibuja a mano. Con tableta o lápiz el trazo se engrosa con la presión; con ratón, se adelgaza donde vas más rápido. Los extremos terminan en punta.</Nota>
          <div className="grid grid-cols-2 gap-1.5">
            <Chip activo={pincelModo === "libre"} onClick={() => { setPincelModo("libre"); setHerr("pincel") }}>Libre</Chip>
            <Chip activo={pincelModo === "caligrafico"} onClick={() => { setPincelModo("caligrafico"); setHerr("pincel") }}>Caligráfico</Chip>
          </div>
          <Num etiqueta={pincelModo === "caligrafico" ? "Ancho de la plumilla" : "Grosor máximo"} valor={grosorTxt} sufijo={sufijo} cambiar={setGrosorTxt} />
          {pincelModo === "caligrafico" && <Num etiqueta="Inclinación de la plumilla" valor={plumAngulo} sufijo="°" cambiar={setPlumAngulo} />}
        </Bloque>

        <Bloque titulo="Trazo (grosor)">
          <Nota>Dale grosor a una línea: se ve y se maquina con ese ancho. La herramienta Anchura (Mayús+W) ensancha o adelgaza un punto: toca el trazo y arrastra hacia afuera o hacia adentro.</Nota>
          <Num etiqueta="Grosor" valor={grosorTxt} sufijo={sufijo} cambiar={setGrosorTxt} />
          <label className="flex flex-col gap-1 text-[12px] text-[#C9D2E0]">
            <T>Perfil de anchura</T>
            <select value={perfilG} onChange={(e) => setPerfilG(e.target.value)} className="campo">
              {PERFILES_GROSOR.map((x) => (
                <option key={x.id} value={x.id}>{t(x.nombre)}</option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-1.5">
            <label className="flex flex-col gap-1 text-[12px] text-[#C9D2E0]">
              <T>Remates</T>
              <select value={remateG} onChange={(e) => cambiarRemates(e.target.value as Grosor["remate"], esquinaG)} className="campo">
                {([["redondo", "Redondos"], ["plano", "Planos"], ["cuadrado", "Cuadrados"]] as const).map(([v, n]) => <option key={v} value={v}>{t(n)}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-[12px] text-[#C9D2E0]">
              <T>Esquinas</T>
              <select value={esquinaG} onChange={(e) => cambiarRemates(remateG, e.target.value as Grosor["esquina"])} className="campo">
                {([["redonda", "Redondas"], ["recta", "En punta"], ["bisel", "Biseladas"]] as const).map(([v, n]) => <option key={v} value={v}>{t(n)}</option>)}
              </select>
            </label>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <BotonPanel onClick={aplicarGrosor}>Dar grosor a lo elegido</BotonPanel>
            <BotonPanel onClick={quitarGrosor}>Quitar grosor</BotonPanel>
          </div>
          <BotonPanel onClick={convertirTrazo}>Convertir trazo en forma sólida</BotonPanel>
          <Nota>Remates y esquinas aplican a grosor parejo; con un perfil variable los remates y esquinas son redondos. Al mandar al CAM, el trazo con grosor va como su contorno cerrado.</Nota>
        </Bloque>

        <Bloque titulo="Restricciones">
          <Nota>Una restricción se mantiene sola. Elige dos o más figuras: la que tocaste primero manda y las demás la siguen cuando la mueves o la cambias de tamaño.</Nota>
          <div className="grid grid-cols-2 gap-1.5">
            <BotonPanel onClick={() => ponerRestriccion("igualAncho")}>Igual ancho</BotonPanel>
            <BotonPanel onClick={() => ponerRestriccion("igualAlto")}>Igual alto</BotonPanel>
            <BotonPanel onClick={() => ponerRestriccion("igualTamano")}>Mismo tamaño</BotonPanel>
            <BotonPanel onClick={() => ponerRestriccion("centrar")}>Centrada en la primera</BotonPanel>
          </div>
          <label className="flex flex-col gap-1 text-[12px] text-[#C9D2E0]">
            <T>Mantener alineadas</T>
            <select value={modoRestr} onChange={(e) => setModoRestr(e.target.value as Alineacion)} className="campo">
              {([["izq", "Por la izquierda"], ["der", "Por la derecha"], ["arriba", "Por arriba"], ["abajo", "Por abajo"], ["centroH", "Centradas a lo ancho"], ["centroV", "Centradas a lo alto"]] as const).map(([v, n]) => (
                <option key={v} value={v}>{t(n)}</option>
              ))}
            </select>
          </label>
          <BotonPanel onClick={() => ponerRestriccion("alinear", modoRestr)}>Mantener alineadas</BotonPanel>
          {(doc.restricciones ?? []).map((r) => (
            <div key={r.id} className="flex items-center gap-1.5">
              <span className="min-w-0 flex-1 truncate rounded-[8px] bg-[#2B3648] px-2 py-1.5 text-[12.5px] font-semibold" title={`${r.b.length} → ${r.a.length}`}>
                🔒 {t(NOMBRE_RESTR[r.tipo])}{r.tipo === "alinear" && r.modo ? ` · ${t(NOMBRE_ALINEA[r.modo])}` : ""} · {r.b.length}
              </span>
              <button type="button" aria-label={t("Quitar la restricción")} title={t("Quitar la restricción")} onClick={() => cambiar((d) => quitarRestriccion(d, r.id))} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] bg-[#4A1D1D] text-[#FCA5A5] hover:bg-[#5C2424]">×</button>
            </div>
          ))}
          <Nota>Si mueves a mano una figura que sigue a otra, vuelve a su lugar. Quita la restricción con la × para soltarla.</Nota>
        </Bloque>

        <Bloque titulo="Combinar">
          <BotonPanel onClick={hacerExcluir}>Excluir</BotonPanel>
          <Nota>Excluir: queda lo que no comparten; donde se traslapan se hace un hueco.</Nota>
          <Nota>Soldar, restar, intersectar y unir rutas están en la barra de arriba (pestañas Combinar y Vector). Restar: a la forma más grande se le quitan las demás.</Nota>
        </Bloque>

        <Bloque titulo="Copias a lo largo, dividir e inclinar">
          <Nota>Elige las formas y luego toca la curva guía (o la cuchilla). Si cambias de idea, Esc o Cancelar.</Nota>
          <div className="grid grid-cols-2 gap-x-1.5 gap-y-0">
            <Num etiqueta="Número de copias" valor={copiasCurva} sufijo="" cambiar={setCopiasCurva} />
            <Num etiqueta="Tamaño de la última" valor={escalaCurva} sufijo="%" cambiar={setEscalaCurva} />
          </div>
          <Casilla activo={giroCurva} cambiar={setGiroCurva}>
            <T>Girar con la curva</T>
          </Casilla>
          <BotonPanel onClick={() => pedirGuia("curva")}>Copiar a lo largo de una curva</BotonPanel>
          <BotonPanel onClick={() => pedirGuia("dividir")}>Dividir con un vector</BotonPanel>
          <BotonPanel onClick={() => pedirGuia("texto")}>Poner lo elegido sobre una curva</BotonPanel>
          <Casilla activo={ladoCurvaInv} cambiar={setLadoCurvaInv}>
            <T>Hacia el otro lado de la curva</T>
          </Casilla>
          {modoPick && <BotonPanel onClick={() => { setModoPick(null); setAviso("") }}>Cancelar</BotonPanel>}
          <Num etiqueta="Ángulo de inclinación" valor={angInclinar} sufijo="°" cambiar={setAngInclinar} />
          <div className="grid grid-cols-2 gap-1.5">
            <BotonPanel onClick={() => hacerInclinar("x")}>Inclinar horizontal</BotonPanel>
            <BotonPanel onClick={() => hacerInclinar("y")}>Inclinar vertical</BotonPanel>
          </div>
        </Bloque>

        <Bloque titulo="Bloques reutilizables">
          <Nota>Guarda lo elegido (una pieza, un herraje, un logotipo) y vuélvelo a poner en cualquier diseño de este navegador.</Nota>
          <Num etiqueta="Nombre del bloque" valor={nombreBloque} sufijo="" cambiar={setNombreBloque} />
          <BotonPanel onClick={crearBloque}>Guardar lo elegido como bloque</BotonPanel>
          {bloques.map((b) => (
            <div key={b.id} className="flex items-center gap-1.5">
              <button type="button" onClick={() => ponerBloque(b)} title={t("Poner en el centro de la hoja")} className="min-w-0 flex-1 truncate rounded-[8px] bg-[#2B3648] px-2 py-1.5 text-left text-[12.5px] font-semibold hover:bg-[#364258]">
                {b.nombre}
              </button>
              <button type="button" aria-label={t("Poner una copia enlazada")} title={`${t("Poner una copia enlazada")} (${copiasDe(doc.formas, b.id).size} ${t("en este diseño")})`} onClick={() => ponerEnlazado(b)} className="flex h-7 shrink-0 items-center justify-center gap-0.5 rounded-[6px] bg-[#1E3A5F] px-1.5 text-[11px] font-bold text-[#93C5FD] hover:bg-[#274A78]">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1" /></svg>
                {copiasDe(doc.formas, b.id).size || ""}
              </button>
              <button type="button" aria-label={t("Borrar el bloque")} title={t("Borrar el bloque")} onClick={() => guardarBloques(bloques.filter((x) => x.id !== b.id))} className="flex h-7 w-7 items-center justify-center rounded-[6px] bg-[#4A1D1D] text-[#FCA5A5] hover:bg-[#5C2424]">
                ×
              </button>
            </div>
          ))}
          <Nota>El botón con el eslabón pone una copia enlazada: todas las copias de un bloque se actualizan juntas.</Nota>
          {copiaSel && (
            <div className="flex flex-col gap-1.5 rounded-[8px] border border-[#2B4C7A] p-2">
              <Nota>Elegiste una copia enlazada. Edítala y aplica el cambio al bloque y a todas sus copias.</Nota>
              <BotonPanel onClick={aplicarAlBloque}>Aplicar a todas las copias</BotonPanel>
              <BotonPanel onClick={() => transformarSel(soltarEnlace)}>Soltar el enlace de esta copia</BotonPanel>
            </div>
          )}
        </Bloque>

        <Bloque titulo="Contorno paralelo (offset)">
          <div className="grid grid-cols-2 gap-x-1.5 gap-y-0">
            <Num etiqueta="Distancia" valor={dOffset} sufijo={sufijo} cambiar={setDOffset} />
            <label className="flex flex-col gap-1 text-[12px] text-[#C9D2E0]">
              <T>Esquinas</T>
              <select value={esquinasOffset} onChange={(e) => setEsquinasOffset(e.target.value as "redondas" | "rectas")} className="campo">
                <option value="redondas">{t("Redondas")}</option>
                <option value="rectas">{t("Rectas")}</option>
              </select>
            </label>
          </div>
          <div className="flex gap-1.5">
            <Chip activo={ladoOffset === "afuera"} onClick={() => setLadoOffset("afuera")}>{t("Afuera")}</Chip>
            <Chip activo={ladoOffset === "adentro"} onClick={() => setLadoOffset("adentro")}>{t("Adentro")}</Chip>
          </div>
          <BotonPanel onClick={hacerOffset}>Crear contorno</BotonPanel>
          <div className="flex items-end gap-1.5">
            <Num etiqueta="Redondear esquinas" valor={rEsquinas} sufijo={sufijo} cambiar={setREsquinas} />
            <BotonPanel onClick={hacerRedondear}>Aplicar</BotonPanel>
          </div>
        </Bloque>

        <Bloque titulo="Copias en fila">
          <div className="grid grid-cols-3 gap-x-1.5 gap-y-0">
            <Num etiqueta="Copias" valor={filaN} sufijo="" cambiar={setFilaN} />
            <Num etiqueta="Cada X" valor={filaDx} sufijo={sufijo} cambiar={setFilaDx} />
            <Num etiqueta="Cada Y" valor={filaDy} sufijo={sufijo} cambiar={setFilaDy} />
          </div>
          <BotonPanel onClick={hacerFila}>Hacer copias</BotonPanel>
        </Bloque>

        <Bloque titulo="Copias en rejilla">
          <div className="grid grid-cols-2 gap-x-1.5 gap-y-0">
            <Num etiqueta="Columnas" valor={rejC} sufijo="" cambiar={setRejC} />
            <Num etiqueta="Filas" valor={rejF} sufijo="" cambiar={setRejF} />
            <Num etiqueta="Hueco en X" valor={rejHx} sufijo={sufijo} cambiar={setRejHx} />
            <Num etiqueta="Hueco en Y" valor={rejHy} sufijo={sufijo} cambiar={setRejHy} />
          </div>
          <BotonPanel onClick={hacerRejilla}>Hacer rejilla</BotonPanel>
        </Bloque>

        <Bloque titulo="Copias en círculo">
          <div className="grid grid-cols-2 gap-x-1.5 gap-y-0">
            <Num etiqueta="Piezas en total" valor={cirN} sufijo="" cambiar={setCirN} />
            <Num etiqueta="Ángulo" valor={cirAng} sufijo="°" cambiar={setCirAng} />
            <Num etiqueta="Centro X" valor={cirCx} sufijo={sufijo} cambiar={setCirCx} />
            <Num etiqueta="Centro Y" valor={cirCy} sufijo={sufijo} cambiar={setCirCy} />
          </div>
          <BotonPanel onClick={hacerCircular}>Hacer copias</BotonPanel>
          <Nota>Sin centro, giran alrededor del centro de la hoja.</Nota>
        </Bloque>

        <Bloque titulo="Fabricación">
          <Num etiqueta="Fresa (diámetro)" valor={fresaDis} sufijo={sufijo} cambiar={setFresaDis} />
          <div className="grid grid-cols-2 gap-1.5">
            <BotonPanel onClick={() => hacerPerro(objetivo().map((f) => f.id), "hueco")}>Esquina de perro en huecos</BotonPanel>
            <BotonPanel onClick={() => hacerPerro(objetivo().map((f) => f.id), "pieza")}>Esquina de perro en piezas</BotonPanel>
          </div>
          <Nota>La fresa es redonda y no llega al fondo de una esquina interior. La esquina de perro hace un hueco extra del tamaño de la fresa para que la pieza encaje. En huecos se agrega; en piezas se quita.</Nota>
          <BotonPanel onClick={hacerRevisar}>Revisar el diseño</BotonPanel>
          {revision && (
            <div className="flex flex-col gap-1">
              {revision.length === 0 && <p className="m-0 rounded-[8px] bg-[#16794F]/25 px-2 py-1.5 text-[12.5px] text-[#7FE0B0]">✓ <T>Sin problemas: todo cabe y está dentro de la hoja.</T></p>}
              {revision.map((a) => (
                <div key={a.id} className={`rounded-[8px] px-2 py-1.5 text-[12.5px] ${a.nivel === "error" ? "bg-[#E11D48]/20" : "bg-[#F59E0B]/20"}`}>
                  <button type="button" onClick={() => setSel(a.formas)} className="block w-full text-left" title={t("Elegir esos vectores")}>
                    <b className={a.nivel === "error" ? "text-[#FB7185]" : "text-[#FBBF24]"}>{a.nivel === "error" ? "✕ " : "! "}</b>
                    {Object.entries(a.datos).reduce((txt, [k, v]) => txt.replace(`{${k}}`, String(v)), t(a.clave))}
                  </button>
                  {a.arreglo === "perro" && (
                    <button type="button" onClick={() => hacerPerro(a.formas, "hueco")} className="mt-1 rounded-[6px] bg-[#2B3648] px-2 py-1 text-[12px] font-semibold text-white hover:bg-[#344158]">
                      <T>Corregir con esquina de perro</T>
                    </button>
                  )}
                </div>
              ))}
              <Nota>Toca un aviso para elegir esos vectores. Vuelve a revisar después de corregir.</Nota>
            </div>
          )}
        </Bloque>

        <Bloque titulo="Trayectorias">
          <Nota>Elige qué hará el CAM. Con algo elegido, se lo asignas; sin nada elegido, lo que dibujes después irá con esa operación.</Nota>
          <div className="grid grid-cols-5 gap-1">
            {OPERACIONES_CAPA.map((o) => {
              const activa = !!capaActual && operacionDe(capaActual) === o.op
              return (
                <button
                  key={o.op}
                  type="button"
                  title={`${t(o.nombre)} — ${t(o.ayuda)}`}
                  aria-label={t(o.nombre)}
                  aria-pressed={activa}
                  onClick={() => asignarOperacion(o.op)}
                  className={`flex flex-col items-center gap-0.5 rounded-[8px] border px-0.5 py-1.5 ${activa ? "border-white/40 bg-white/10" : "border-white/5 bg-[#1A2230] hover:border-white/20 hover:bg-[#232E40]"}`}
                  style={{ color: o.color }}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d={o.icono} />
                  </svg>
                  <span className="max-w-full truncate text-[9.5px] font-semibold leading-none text-[#C9D2E0]">{t(o.nombre)}</span>
                </button>
              )
            })}
          </div>
          <div className="overflow-hidden rounded-[6px] border border-white/[0.08] text-[12px]">
            <div className="grid grid-cols-[minmax(0,1fr)_58px_62px] items-center bg-[#1C2431] px-1.5 py-1 text-[10.5px] font-bold uppercase tracking-wider text-[#8A97AB]">
              <span><T>Trayectoria</T></span><span className="text-right"><T>Formas</T></span><span className="text-right"><T>Largo</T></span>
            </div>
            {doc.capas.map((c) => {
              const fs = doc.formas.filter((f) => f.capa === c.id)
              const op = OPERACIONES_CAPA.find((o) => o.op === operacionDe(c))
              const total = fs.reduce((acc, f) => acc + largo(f), 0)
              return (
                <button
                  key={c.id}
                  type="button"
                  title={t("Elegir todo lo de esta trayectoria")}
                  onClick={() => {
                    setCapaActiva(c.id)
                    setSel(fs.map((f) => f.id))
                  }}
                  className={`grid w-full grid-cols-[minmax(0,1fr)_58px_62px] items-center border-t border-white/[0.06] px-1.5 py-1 text-left ${capaActiva === c.id ? "bg-[#38BDF8]/20" : "hover:bg-white/[0.05]"} ${c.maquinar ? "" : "opacity-50"}`}
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="h-3 w-3 shrink-0 rounded-[3px]" style={{ background: op?.color ?? c.color }} />
                    <span className="truncate">{c.nombre}</span>
                    <span className="shrink-0 text-[10.5px] text-[#8A97AB]">{op ? t(op.nombre) : ""}</span>
                  </span>
                  <span className="text-right text-[#C9D2E0]">{fs.length}</span>
                  <span className="text-right text-[#C9D2E0]">{op?.op === "guia" || !c.maquinar ? "—" : `${enU(total)}`}</span>
                </button>
              )
            })}
          </div>
          <Nota>{`${t("Largo total que se maquina")}: ${enU(doc.capas.filter((c) => c.maquinar && operacionDe(c) !== "guia").reduce((acc, c) => acc + doc.formas.filter((f) => f.capa === c.id).reduce((a2, f) => a2 + largo(f), 0), 0))} ${sufijo}`}</Nota>
          <div data-testid="mecanizado" className="flex flex-col gap-1.5 rounded-[8px] border border-[#F28A3C]/40 bg-[#F28A3C]/[0.07] p-2">
            <div className="flex items-center justify-between gap-2">
              <b className="text-[12.5px] text-white"><T>Mecanizado</T></b>
              <button type="button" data-testid="calcular-mecanizado" onClick={calcularMecanizado} disabled={mecanizado.estado === "calculando"} className="rounded-[7px] bg-[#F07A1A] px-2.5 py-1 text-[12px] font-bold text-white hover:bg-[#D96A10] disabled:opacity-60">
                <T>{mecanizado.estado === "calculando" ? "Calculando…" : mecanizado.estado === "listo" ? "Volver a calcular" : "Calcular tiempo y recorrido"}</T>
              </button>
            </div>
            {mecanizado.estado === "nada" && <Nota>Calcula aquí mismo cuánto tarda y por dónde pasa la fresa, con una fresa de 6 mm y los valores de fábrica de cada capa. No descarga nada.</Nota>}
            {mecanizado.estado === "error" && <p className="m-0 text-[12px] leading-snug text-[#F6B8AE]"><T>{mecanizado.mensaje}</T></p>}
            {mecanizado.estado === "listo" && (
              <>
                {mecanizadoViejo && <p className="m-0 rounded-[6px] bg-[#2a1a0c] px-2 py-1 text-[11.5px] text-[#F6C79B]"><T>El dibujo cambió: vuelve a calcular.</T></p>}
                <div className="flex items-baseline justify-between text-[12.5px]">
                  <span className="text-[#8A97AB]"><T>Tiempo estimado</T></span>
                  <b data-testid="mecanizado-tiempo" className="font-mono text-[15px] text-white">{Math.floor(mecanizado.plan.tiempo_estimado_min)}:{String(Math.round((mecanizado.plan.tiempo_estimado_min % 1) * 60)).padStart(2, "0")} min</b>
                </div>
                <ol className="m-0 flex list-none flex-col gap-1 p-0">
                  {mecanizado.plan.operaciones.map((o, i) => (
                    <li key={i} className="flex items-baseline justify-between gap-2 rounded-[6px] bg-[#151C27] px-2 py-1 text-[12px]">
                      <span><b>{i + 1}.</b> <T>{o.nombre}</T> <span className="text-[#8A97AB]">· {o.figuras} <T>figura(s)</T></span></span>
                      <span className="shrink-0 font-mono text-[#C9D2E0]">{o.minutos.toFixed(1)} min</span>
                    </li>
                  ))}
                </ol>
                {mecanizado.plan.advertencias.slice(0, 4).map((a) => <p key={a} className="m-0 text-[11.5px] leading-snug text-[#F6C79B]"><T>{a}</T></p>)}
                {mecanizado.sinOperacion.length > 0 && <p className="m-0 text-[11.5px] leading-snug text-[#8A97AB]"><T>Capas sin operación (no se calcularon):</T> {mecanizado.sinOperacion.join(", ")}</p>}
                <label className="flex items-center gap-1.5 text-[12px] text-[#C5CEDB]">
                  <input type="checkbox" className="h-3.5 w-3.5 accent-[#22C55E]" checked={verRecorrido} onChange={(e) => setVerRecorrido(e.target.checked)} />
                  <T>Ver el recorrido sobre el dibujo (verde = corte, amarillo = en el aire)</T>
                </label>
              </>
            )}
            {hojas.lista.length > 1 && (
              <div data-testid="mecanizado-hojas" className="flex flex-col gap-1.5 border-t border-[#F28A3C]/25 pt-2">
                <div className="flex items-center justify-between gap-2">
                  <b className="text-[12.5px] text-white"><T>Todas las hojas</T></b>
                  <button type="button" data-testid="calcular-todas-hojas" onClick={calcularTodasLasHojas} disabled={todasHojas.estado === "calculando"} className="rounded-[7px] border border-[#F28A3C] px-2.5 py-1 text-[12px] font-bold text-[#F6B27A] hover:bg-[#F28A3C]/15 disabled:opacity-60">
                    <T>{todasHojas.estado === "calculando" ? "Calculando…" : "Calcular el trabajo completo"}</T>
                  </button>
                </div>
                {todasHojas.filas.length > 0 && (
                  <ol className="m-0 flex list-none flex-col gap-1 p-0">
                    {todasHojas.filas.map((f, i) => (
                      <li key={i} data-testid={`fila-hoja-${i}`} className="flex items-baseline justify-between gap-2 rounded-[6px] bg-[#151C27] px-2 py-1 text-[12px]">
                        <span className="min-w-0 truncate"><b>{f.nombre}</b> <span className="text-[#8A97AB]">· {f.figuras} <T>figura(s)</T></span></span>
                        <span className={`shrink-0 font-mono ${f.minutos === undefined ? "text-[#F6C79B]" : "text-[#C9D2E0]"}`}>{f.minutos === undefined ? <T>{f.nota || "…"}</T> : `${f.minutos.toFixed(1)} min`}</span>
                      </li>
                    ))}
                  </ol>
                )}
                {todasHojas.estado === "listo" && (
                  <div className="flex items-baseline justify-between text-[12.5px]">
                    <span className="text-[#8A97AB]"><T>Total del trabajo</T></span>
                    <b data-testid="total-hojas" className="font-mono text-[15px] text-white">{todasHojas.filas.reduce((a, f) => a + (f.minutos ?? 0), 0).toFixed(1)} min</b>
                  </div>
                )}
                <button type="button" data-testid="mandar-hojas" onClick={mandarHojasAlCam} className="min-h-[36px] rounded-[7px] bg-[#C2560A] px-2.5 py-1.5 text-[12.5px] font-bold text-white hover:brightness-110">
                  <T>Mandar todas las hojas a Maquinar →</T>
                </button>
                <Nota>Allá eliges las fresas una vez y bajas un .zip con un programa por hoja. El total no incluye cambiar de tablero entre hojas.</Nota>
              </div>
            )}
            <Nota>Para elegir fresas, pestañas y máquina, y bajar el G-code, usa el botón «Maquinar →» de arriba: abre Maquinar con este mismo dibujo.</Nota>
          </div>
        </Bloque>

        <Bloque titulo="Capas">
          <Nota>Cada capa le dice al CAM qué hacer: corte, cajeado, grabado en V o barrenos. Lo de una capa Guía no se maquina.</Nota>
          <div className="overflow-hidden rounded-[6px] border border-white/[0.08] text-[12px]">
            <div className="grid grid-cols-[minmax(0,1fr)_72px_34px_34px_28px] items-center bg-[#1C2431] px-1.5 py-1 text-[10.5px] font-bold uppercase tracking-wider text-[#8A97AB]">
              <span><T>Capa</T></span><span><T>Modo</T></span><span className="text-center"><T>Salida</T></span><span className="text-center"><T>Mostrar</T></span><span />
            </div>
            {doc.capas.map((c) => (
              <div key={c.id} className={`grid grid-cols-[minmax(0,1fr)_72px_34px_34px_28px] items-center gap-0 border-t border-white/[0.06] px-1.5 py-1 ${capaActiva === c.id ? "bg-[#38BDF8]/20" : "hover:bg-white/5"}`}>
                <button type="button" onClick={() => setCapaActiva(c.id)} aria-pressed={capaActiva === c.id} className="flex min-w-0 items-center gap-1.5 text-left">
                  <span className="h-3.5 w-3.5 shrink-0 rounded-[3px] border border-white/30" style={{ background: c.color }} />
                  <span className="truncate">{c.nombre}</span>
                  <span className="ml-auto pr-1 text-[10.5px] text-[#8A97AB]">{doc.formas.filter((f) => f.capa === c.id).length}</span>
                </button>
                <select
                  value={operacionDe(c)}
                  onChange={(e) => {
                    const op = e.target.value as Operacion
                    actualizarCapa(c.id, { operacion: op, maquinar: op !== "guia" })
                  }}
                  aria-label={t("Qué hace en el CAM")}
                  className="h-6 min-w-0 rounded-[4px] border border-white/10 bg-[#0D1015] px-0.5 text-[11px] text-white"
                >
                  {([["corte", "Corte"], ["cajeado", "Cajeado"], ["grabado", "Grabado"], ["barrenos", "Barrenos"], ["semitono", "Semitono"], ["foto", "Foto en V"], ["guia", "Guía"]] as const).map(([v, n]) => (
                    <option key={v} value={v}>{t(n)}</option>
                  ))}
                </select>
                <Interr activo={c.maquinar} titulo="Salida al CAM" color="#22C55E" cambiar={() => actualizarCapa(c.id, { maquinar: !c.maquinar })} />
                <Interr activo={c.visible} titulo="Mostrar" color="#38BDF8" cambiar={() => actualizarCapa(c.id, { visible: !c.visible })} />
                <button
                  type="button"
                  title={c.bloqueada ? t("Desbloquear") : t("Bloquear (no se puede elegir ni mover)")}
                  aria-label={c.bloqueada ? t("Desbloquear") : t("Bloquear")}
                  aria-pressed={!!c.bloqueada}
                  onClick={() => actualizarCapa(c.id, { bloqueada: !c.bloqueada })}
                  className={`mx-auto flex h-6 w-6 items-center justify-center rounded-[5px] ${c.bloqueada ? "bg-[#F59E0B]/25 text-[#F59E0B]" : "text-white/40 hover:bg-white/10"}`}
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    {c.bloqueada ? <path d="M6 11h12v9H6zM8 11V8a4 4 0 018 0v3" /> : <path d="M6 11h12v9H6zM8 11V8a4 4 0 017.5-2" />}
                  </svg>
                </button>
              </div>
            ))}
          </div>
          <BotonPanel onClick={nuevaCapa}>+ Nueva capa</BotonPanel>
          {capaActual && (
            <div className="flex flex-col gap-1.5 rounded-[8px] border border-[#2B3648] p-2">
              <label className="flex flex-col gap-1 text-[12px] text-[#C9D2E0]">
                <T>Nombre de la capa</T>
                <input value={capaActual.nombre} onChange={(e) => actualizarCapa(capaActual.id, { nombre: e.target.value.slice(0, 40) })} className="campo" />
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                <label className="flex flex-col gap-1 text-[12px] text-[#C9D2E0]">
                  <T>Color</T>
                  <input type="color" value={capaActual.color} onChange={(e) => actualizarCapa(capaActual.id, { color: e.target.value })} className="h-8 w-full cursor-pointer rounded-[8px] bg-transparent" aria-label={t("Color")} />
                </label>
                <label className="flex flex-col gap-1 text-[12px] text-[#C9D2E0]">
                  <T>Qué hace en el CAM</T>
                  <select
                    value={operacionDe(capaActual)}
                    onChange={(e) => {
                      const op = e.target.value as Operacion
                      actualizarCapa(capaActual.id, { operacion: op, maquinar: op !== "guia" })
                    }}
                    className="campo"
                  >
                    {([["corte", "Corte (perfil)"], ["cajeado", "Cajeado"], ["grabado", "Grabado"], ["barrenos", "Barrenos"], ["semitono", "Semitono"], ["foto", "Foto en V"], ["guia", "Guía (no se maquina)"]] as const).map(([v, n]) => (
                      <option key={v} value={v}>
                        {t(n)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <BotonPanel onClick={() => borrarCapa(capaActual.id)} peligro>
                Borrar esta capa
              </BotonPanel>
            </div>
          )}
          <Nota>Lo que dibujas va a la capa marcada. Para pasar algo a otra capa, elígelo y cámbiala en «Selección».</Nota>
        </Bloque>

        <Bloque titulo="Cotas y guías">
          <Nota>Una cota es una medida que se queda dibujada para revisar el diseño. No se maquina ni sale al CAM.</Nota>
          <Nota>Para borrar una guía o una cota: con la herramienta Seleccionar toca su línea (se pone roja) y presiona Supr o el bote de la cinta. Las guías se arrastran con Seleccionar. Una cota que empieza y termina en nodos, o la de «Acotar lo elegido», sigue a la pieza cuando la mueves o la cambias de tamaño.</Nota>
          <div className="flex flex-wrap gap-1.5">
            {([["lineal", "Alineada"], ["horizontal", "Horizontal"], ["vertical", "Vertical"], ["radio", "Radio"], ["diametro", "Diámetro"], ["angulo", "Ángulo"]] as const).map(([v, n]) => (
              <Chip key={v} activo={tipoCota === v} onClick={() => { setTipoCota(v); setPuntos([]); setAviso("") }}>
                <T>{n}</T>
              </Chip>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <BotonPanel
              onClick={() => {
                setHerr("cota")
                setPuntos([])
              }}
            >
              Poner una cota
            </BotonPanel>
            <BotonPanel onClick={acotarSeleccion}>Acotar lo elegido</BotonPanel>
          </div>
          {(doc.cotas ?? []).map((c, i) => {
            const g = geometriaCota(resolverCota(c, doc.formas))
            return (
              <div key={c.id} className="flex items-center gap-1.5">
                <button type="button" onClick={() => setMarca({ tipo: "cota", id: c.id })} className={`min-w-0 flex-1 truncate rounded-[6px] px-2 py-1 text-left text-[12px] ${marca?.id === c.id ? "bg-[#5C2424] text-white" : "bg-[#141C28] text-[#C9D2E0] hover:bg-[#1B2535]"}`}>
                  {t(c.tipo === "radio" ? "Radio" : c.tipo === "diametro" ? "Diámetro" : c.tipo === "angulo" ? "Ángulo" : c.tipo === "horizontal" ? "Horizontal" : c.tipo === "vertical" ? "Vertical" : "Alineada")} {i + 1}
                  {g ? ` · ${g.unidad ? `${red(g.longitud, 1)}${g.unidad}` : `${g.prefijo ?? ""}${enU(g.longitud)} ${sufijo}`}` : ""}
                </button>
                <button type="button" aria-label={t("Borrar la cota")} title={t("Borrar la cota")} onClick={() => cambiar((d) => ({ ...d, cotas: (d.cotas || []).filter((x) => x.id !== c.id) }))} className="flex h-7 w-7 items-center justify-center rounded-[6px] bg-[#4A1D1D] text-[#FCA5A5] hover:bg-[#5C2424]">
                  ×
                </button>
              </div>
            )
          })}
          {!!doc.cotas?.length && (
            <BotonPanel onClick={() => cambiar((d) => ({ ...d, cotas: [] }))} peligro>
              Borrar todas las cotas
            </BotonPanel>
          )}
          {(doc.guias?.length ?? 0) > 1 && (
            <BotonPanel onClick={() => { setMarca(null); cambiar((d) => ({ ...d, guias: [] })) }} peligro>
              Borrar todas las guías
            </BotonPanel>
          )}
          <Nota>Alineada, horizontal o vertical: toca un punto, toca el otro y toca dónde quieres que quede la línea (la horizontal mide solo el ancho entre los dos puntos y la vertical solo el alto). Radio y diámetro: toca un círculo o un arco. Ángulo: toca el vértice y un punto de cada lado.</Nota>
          <div className="flex gap-1.5">
            <Chip activo={ejeGuia === "x"} onClick={() => setEjeGuia("x")}>
              <T>Guía vertical</T>
            </Chip>
            <Chip activo={ejeGuia === "y"} onClick={() => setEjeGuia("y")}>
              <T>Guía horizontal</T>
            </Chip>
          </div>
          <BotonPanel
            onClick={() => {
              setHerr("guia")
              setPuntos([])
            }}
          >
            Poner guías
          </BotonPanel>
          {(doc.guias || []).map((g) => (
            <div key={g.id} className="flex items-end gap-1.5">
              <div className="min-w-0 flex-1">
                <Num
                  etiqueta={g.eje === "x" ? "Guía vertical en X" : "Guía horizontal en Y"}
                  valor={String(enU(g.pos))}
                  sufijo={sufijo}
                  cambiar={(v) => cambiar((d) => ({ ...d, guias: (d.guias || []).map((x) => (x.id === g.id ? { ...x, pos: deU(v) } : x)) }))}
                />
              </div>
              <button
                type="button"
                aria-label={t("Borrar la guía")}
                title={t("Borrar la guía")}
                onClick={() => cambiar((d) => ({ ...d, guias: (d.guias || []).filter((x) => x.id !== g.id) }))}
                className="mb-0.5 flex h-7 w-7 items-center justify-center rounded-[6px] bg-[#4A1D1D] text-[#FCA5A5] hover:bg-[#5C2424]"
              >
                ×
              </button>
            </div>
          ))}
          <Nota>Las guías atraen el cursor al dibujar y no se maquinan. Se pueden escribir exactas.</Nota>
        </Bloque>

        <Bloque titulo="Medidas con nombre (parámetros)">
          <Nota>Cambia la medida de una cota y la figura se estira o se mueve. Si le pones un nombre (por ejemplo «ancho»), todas las cotas con ese nombre miden lo mismo y se cambian en un solo lugar.</Nota>
          {(doc.cotas ?? []).filter(esMandable).map((c, i) => {
            const horizontal = Math.abs(c.b[0] - c.a[0]) >= Math.abs(c.b[1] - c.a[1])
            const etq = c.tipo === "radio" ? t("Radio") : c.tipo === "diametro" ? t("Diámetro") : horizontal ? t("Ancho") : t("Alto")
            return (
              <div key={c.id} className="overflow-hidden rounded-[6px] border border-white/[0.08]">
                <Num etiqueta={`${etq} ${i + 1}`} valor={String(enU(longitudCota(doc, c)))} sufijo={sufijo} cambiar={(v) => {
                  const mm = deU(v)
                  if (!(mm > 0)) return setAviso("Escribe una medida mayor que cero.")
                  cambiar((d) => (c.par ? aplicarParametro(d, c.par, mm) : fijarLongitudCota(d, c.id, mm)))
                }} />
                <Num etiqueta="Nombre" valor={c.par ?? ""} sufijo="" cambiar={(v) => cambiar((d) => ligarParametro(d, c.id, v))} />
              </div>
            )
          })}
          {!(doc.cotas ?? []).some(esMandable) && <Nota>No hay cotas pegadas a figuras. Elige una figura y toca «Acotar lo elegido» en Cotas y guías, o pon una cota tocando nodos.</Nota>}
          {Object.entries(doc.parametros ?? {}).map(([nombre, valor]) => {
            const desfasada = (doc.cotas ?? []).some((c) => c.par === nombre && Math.abs(longitudCota(doc, c) - valor) > 0.01)
            return (
              <div key={nombre} className="flex items-center gap-1.5">
                <div className="min-w-0 flex-1 overflow-hidden rounded-[6px] border border-white/[0.08]">
                  <Num etiqueta={nombre} valor={String(enU(valor))} sufijo={sufijo} cambiar={(v) => {
                    const mm = deU(v)
                    if (!(mm > 0)) return setAviso("Escribe una medida mayor que cero.")
                    cambiar((d) => aplicarParametro(d, nombre, mm))
                  }} />
                  {desfasada && <p className="m-0 px-2 py-1 text-[11px] text-[#FBBF24]"><T>Una cota ya no mide esto (la moviste a mano). Vuelve a escribir el valor para igualarlas.</T></p>}
                </div>
                <button type="button" aria-label={t("Borrar el parámetro")} title={t("Borrar el parámetro")} onClick={() => cambiar((d) => quitarParametro(d, nombre))} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] bg-[#4A1D1D] text-[#FCA5A5] hover:bg-[#5C2424]">×</button>
              </div>
            )
          })}
        </Bloque>

        <Bloque titulo="Imagen para calcar">
          <Nota>Pon una foto o plano de fondo, ajústalo a su medida real y calca encima con las herramientas. La imagen no sale al CAM.</Nota>
          <input ref={entradaFondo} type="file" accept="image/*" className="hidden" onChange={(e) => { cargarFondo(e.target.files?.[0]); e.target.value = "" }} />
          <BotonPanel onClick={() => entradaFondo.current?.click()}>{fondo ? "Cambiar la imagen" : "Elegir una imagen"}</BotonPanel>
          {fondo && (
            <div className="flex flex-col gap-1.5">
              <Casilla activo={fondo.visible} cambiar={(v) => setFondo({ ...fondo, visible: v })}>
                <T>Mostrar la imagen</T>
              </Casilla>
              <label className="flex items-center gap-2 text-[12.5px] text-[#C9D2E0]">
                <span className="shrink-0">
                  <T>Visibilidad</T>
                </span>
                <input type="range" min={10} max={100} value={Math.round(fondo.op * 100)} onChange={(e) => setFondo({ ...fondo, op: Number(e.target.value) / 100 })} className="w-full accent-[#F07A1A]" />
              </label>
              <Num etiqueta="Ancho de la imagen" valor={String(enU(fondo.w))} sufijo={sufijo} cambiar={(v) => deU(v) > 0 && setFondo({ ...fondo, w: deU(v), h: (deU(v) * fondo.h) / fondo.w })} />
              <Num etiqueta="Posición X" valor={String(enU(fondo.x))} sufijo={sufijo} cambiar={(v) => setFondo({ ...fondo, x: deU(v) })} />
              <Num etiqueta="Posición Y" valor={String(enU(fondo.y))} sufijo={sufijo} cambiar={(v) => setFondo({ ...fondo, y: deU(v) })} />
              {!calibrando ? (
                <BotonPanel
                  onClick={() => {
                    setCalibrando(true)
                    setCalibPts([])
                    setCalibMm("")
                    setAviso("")
                  }}
                >
                  Calibrar con 2 puntos
                </BotonPanel>
              ) : (
                <div className="flex flex-col gap-1.5 rounded-[8px] bg-[#1C2431] p-2">
                  <Nota>{calibPts.length === 0 ? "Toca el primer punto en la imagen (una distancia que conozcas)." : calibPts.length === 1 ? "Ahora toca el segundo punto." : "Escribe cuánto mide en la vida real y aplica."}</Nota>
                  {calibPts.length === 2 && (
                    <>
                      <Num etiqueta="Distancia real" valor={calibMm} sufijo={sufijo} cambiar={setCalibMm} />
                      <BotonPanel onClick={aplicarCalibracion}>Aplicar escala</BotonPanel>
                    </>
                  )}
                  <BotonPanel
                    onClick={() => {
                      setCalibrando(false)
                      setCalibPts([])
                    }}
                  >
                    Cancelar
                  </BotonPanel>
                </div>
              )}
              <BotonPanel onClick={() => setFondo(null)} peligro>
                Quitar la imagen
              </BotonPanel>
            </div>
          )}
        </Bloque>

        <Bloque titulo="Guardar y abrir">
          <div className="grid grid-cols-2 gap-1.5">
            <BotonPanel onClick={() => descargarTexto(`${nombreArchivo}.hetna`, JSON.stringify(doc), "application/json")}>Guardar archivo</BotonPanel>
            <label className="cursor-pointer rounded-[8px] bg-[#2B3648] px-2 py-1.5 text-center text-[12.5px] font-semibold hover:bg-[#344158]">
              <T>Abrir archivo</T>
              <input type="file" accept=".hetna,.json" className="hidden" onChange={(e) => {
                abrirArchivoHetna(e.target.files?.[0])
                e.target.value = ""
              }} />
            </label>
          </div>
          <BotonPanel onClick={guardarEnNavegador}>Guardar en este navegador</BotonPanel>
          {guardados.length > 0 && (
            <ul className="flex max-h-[140px] flex-col gap-0.5 overflow-y-auto">
              {guardados.map((g) => (
                <li key={g.nombre} className="flex items-center gap-1.5 text-[12.5px]">
                  <button type="button" onClick={() => abrirGuardado(g.nombre)} className="min-w-0 flex-1 truncate rounded-[6px] px-1.5 py-1 text-left text-white/80 hover:bg-white/5">
                    {g.nombre}
                  </button>
                  <span className="text-[10.5px] text-[#8A97AB]">{g.fecha.slice(0, 10)}</span>
                  <button type="button" onClick={() => borrarGuardado(g.nombre)} aria-label={t("Borrar")} className="px-1 text-white/40 hover:text-[#FCA5A5]">
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
          <Nota>El archivo .hetna guarda todo el diseño (capas, curvas y hoja) para seguirlo después en cualquier equipo.</Nota>
          <div className="mt-1 rounded-[10px] border border-white/10 p-2">
            <p className="m-0 mb-1 text-[12px] font-semibold text-white">
              <T>En tu cuenta (nube)</T>
            </p>
            <ProyectosCam
              herramienta="vectores"
              oscuro
              obtener={() => (doc.formas.length ? { ...doc } : "Dibuja algo primero: el proyecto guarda tu diseño.")}
              aplicar={(d) => {
                const v = documentoValido(d)
                if (!v) return false
                cambiar(() => v)
                setSel([])
                setTimeout(() => ajustarVista(), 30)
                return true
              }}
            />
          </div>
        </Bloque>

        <Bloque titulo="Historial de cambios">
          <Nota>Cada cambio es un paso. Toca uno para volver a ese momento; los pasos de adelante se pueden rehacer mientras no hagas algo nuevo.</Nota>
          {(() => {
            const todos = [...pasado.current, doc, ...[...futuro.current].reverse()]
            const actual = pasado.current.length
            const describir = (i: number) => {
              if (i === 0) return t("Inicio")
              const a = todos[i - 1], b = todos[i]
              const dn = b.formas.length - a.formas.length
              if (dn > 0) return `+${dn} ${t("formas")}`
              if (dn < 0) return `${dn} ${t("formas")}`
              if ((b.cotas?.length || 0) !== (a.cotas?.length || 0) || (b.guias?.length || 0) !== (a.guias?.length || 0)) return t("Cotas o guías")
              if (b.capas !== a.capas) return t("Capas")
              return t("Cambio de forma o posición")
            }
            const desde = Math.max(0, todos.length - 30)
            return (
              <ul className="flex max-h-56 flex-col gap-0.5 overflow-y-auto">
                {todos
                  .map((_, i) => i)
                  .slice(desde)
                  .reverse()
                  .map((i) => (
                    <li key={i}>
                      <button
                        type="button"
                        onClick={() => irAPaso(i)}
                        aria-current={i === actual}
                        className={`flex w-full items-center justify-between rounded-[6px] px-2 py-1 text-left text-[12.5px] ${i === actual ? "bg-[#F07A1A]/25 font-semibold" : i > actual ? "text-white/40 hover:bg-white/5" : "hover:bg-white/5"}`}
                      >
                        <span>
                          {t(`Paso ${i}`)}
                        </span>
                        <span className="text-[11.5px] text-[#8A97AB]">{describir(i)}</span>
                      </button>
                    </li>
                  ))}
              </ul>
            )
          })()}
        </Bloque>

        <Bloque titulo="Archivo">
          <label className="cursor-pointer rounded-[8px] bg-[#2B3648] px-3 py-2 text-center text-[13px] font-semibold hover:bg-[#344158]">
            <T>Importar DXF, SVG, PDF o AI</T>
            <input type="file" accept=".dxf,.svg,.pdf,.ai" className="hidden" onChange={(e) => {
              importar(e.target.files?.[0])
              e.target.value = ""
            }} />
          </label>
          <div className="grid grid-cols-2 gap-1.5">
            <Num etiqueta="Resolución PNG" valor={pppPng} sufijo="ppp" cambiar={setPppPng} />
            <Chip activo={fondoPng} onClick={() => setFondoPng(!fondoPng)}>{fondoPng ? "Fondo blanco" : "Fondo transparente"}</Chip>
          </div>
          <BotonPanel onClick={descargarPNG}>Descargar PNG (transparente, 300 ppp)</BotonPanel>
          <div className="grid grid-cols-2 gap-1.5">
            <BotonPanel onClick={() => {
              const d = dibujoSalida()
              if (d) descargarTexto(`${nombreArchivo}.dxf`, dibujoDXF(d), "application/dxf")
            }}>Descargar DXF</BotonPanel>
            <BotonPanel onClick={() => {
              const d = dibujoSalida()
              if (d) descargarTexto(`${nombreArchivo}.svg`, dibujoSVG(d), "image/svg+xml")
            }}>Descargar SVG</BotonPanel>
          </div>
          <BotonPanel
            onClick={() => {
              if (!doc.formas.length || window.confirm(t("¿Empezar un diseño nuevo? Se borra el actual de este navegador."))) {
                cambiar(() => documentoNuevo())
                setSel([])
              }
            }}
          >
            Diseño nuevo
          </BotonPanel>
        </Bloque>

        </div>
      </aside>
      </PanelCtx.Provider>
      <style>{`.campo{width:100%;min-width:0;border-radius:8px;background:#1C2431;padding:6px 9px;font-size:13.5px;color:#fff;outline:none}.campo:focus{box-shadow:0 0 0 1px #C2560A}`}</style>
    </div>
  )

  function reemplazarPos(destino: { x?: number; y?: number; ancho?: number; alto?: number }) {
    const nuevas = ajustarCaja(formasSel, destino, proporcional)
    const m = new Map(nuevas.map((f) => [f.id, f]))
    cambiar((d) => ({ ...d, formas: d.formas.map((f) => m.get(f.id) || f) }))
  }
}

// ---------------------------------------------------------------------
// Piezas de la interfaz
// ---------------------------------------------------------------------

function zoomCentro(v: Vista, k: number, tam: { w: number; h: number }): Vista {
  const z = Math.min(200, Math.max(0.02, v.z * k))
  const f = z / v.z
  const sx = tam.w / 2, sy = tam.h / 2
  return { z, tx: sx - (sx - v.tx) * f, ty: sy - (sy - v.ty) * f }
}

function BotonBarra({ onClick, disabled, titulo, children, color }: { onClick: () => void; disabled?: boolean; titulo: string; children: React.ReactNode; color?: string }) {
  const t = useT()
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={t(titulo)}
      aria-label={t(titulo)}
      style={color ? { color: "#fff", backgroundColor: color } : undefined}
      className={`h-7 min-w-7 rounded-[7px] px-1.5 text-[15px] font-bold transition disabled:opacity-35 ${color ? "hover:brightness-125" : "text-[#C9D2E0] hover:bg-white/10"}`}
    >
      {children}
    </button>
  )
}

/** Interruptor pequeño (como Salida / Mostrar de LightBurn). */
function Interr({ activo, cambiar, titulo, color }: { activo: boolean; cambiar: () => void; titulo: string; color: string }) {
  const t = useT()
  return (
    <button type="button" role="switch" aria-checked={activo} title={t(titulo)} aria-label={t(titulo)} onClick={cambiar} className="mx-auto flex h-4 w-7 items-center rounded-full p-0.5 transition" style={{ background: activo ? color : "#2B3648" }}>
      <span className="h-3 w-3 rounded-full bg-white transition" style={{ transform: activo ? "translateX(12px)" : "none" }} />
    </button>
  )
}

/** Rama del árbol del proyecto (como el panel Proyecto de Aspire): flecha, color, nombre, cuenta y ojo. */
function Rama({ nombre, color, cuenta, abierta, alternar, ojo, alOjo, activa, alNombre, children }: { nombre: string; color: string; cuenta: number; abierta: boolean; alternar: () => void; ojo?: boolean; alOjo?: () => void; activa?: boolean; alNombre?: () => void; children?: React.ReactNode }) {
  const t = useT()
  return (
    <div className="flex flex-col">
      <div className={`flex items-center gap-1 px-1.5 py-0.5 ${activa ? "bg-[#38BDF8]/20" : ""}`}>
        <button type="button" aria-expanded={abierta} aria-label={t(nombre)} onClick={alternar} className="flex h-5 w-5 shrink-0 items-center justify-center text-white/60 hover:text-white">
          <svg width="9" height="9" viewBox="0 0 10 10" style={{ transform: abierta ? "rotate(90deg)" : "none", transition: "transform .15s" }}><path d="M3 1l5 4-5 4z" fill="currentColor" /></svg>
        </button>
        <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: color }} />
        <button type="button" onClick={alNombre ?? alternar} className="min-w-0 flex-1 truncate text-left font-semibold text-white">{t(nombre)}</button>
        <span className="text-[11px] text-[#8A97AB]">{cuenta}</span>
        {alOjo && (
          <button type="button" onClick={alOjo} title={ojo ? t("Ocultar") : t("Mostrar")} aria-label={ojo ? t("Ocultar") : t("Mostrar")} aria-pressed={!!ojo} className={`flex h-5 w-5 items-center justify-center rounded-[4px] hover:bg-white/10 ${ojo ? "text-[#FBBF24]" : "text-white/25"}`}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>
          </button>
        )}
      </div>
      {abierta && <div className="ml-[18px] flex flex-col border-l border-white/10 pl-1">{children}</div>}
    </div>
  )
}

function Casilla({ activo, cambiar, children }: { activo: boolean; cambiar: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="col-span-full flex cursor-pointer items-center justify-between gap-2 border-b border-white/[0.08] py-1 pl-2 pr-2 text-[12px] leading-tight text-[#C9D2E0] hover:bg-white/5">
      <span className="min-w-0">{children}</span>
      <input type="checkbox" checked={activo} onChange={(e) => cambiar(e.target.checked)} className="h-3.5 w-3.5 shrink-0 accent-[#F07A1A]" />
    </label>
  )
}

function Bloque({ titulo, children, abierto = false }: { titulo: string; children: React.ReactNode; abierto?: boolean }) {
  // Cada sección del panel es un botón que abre sus ajustes; "abierto" la abre sola (p. ej. al elegir algo)
  const [ver, setVer] = useState(abierto)
  const ctx = useContext(PanelCtx)
  const ref = useRef<HTMLElement>(null)
  const nombre = titulo.split(" · ")[0]
  const tab = TAB_DE[nombre]
  useEffect(() => {
    if (abierto) setVer(true)
  }, [abierto])
  // "Ir a…" del buscador: abre la sección y la deja a la vista
  useEffect(() => {
    if (ctx.n && ctx.abrir === nombre) {
      setVer(true)
      setTimeout(() => ref.current?.scrollIntoView({ block: "nearest" }), 30)
    }
  }, [ctx.n]) // eslint-disable-line react-hooks/exhaustive-deps
  const acento = COLOR_PESTANA[tab ?? ctx.pestana] ?? "#F07A1A"
  return (
    <section ref={ref} className={`flex flex-col gap-2 ${tab && tab !== ctx.pestana ? "hidden" : ""}`}>
      <button
        type="button"
        aria-expanded={ver}
        onClick={() => setVer((v) => !v)}
        className={`flex min-h-[34px] items-center gap-2 rounded-[4px] border-l-[3px] px-2 text-left text-[13px] font-bold ${ver ? "bg-[#2B3648] text-white" : "bg-[#1C2431] text-[#C9D2E0] hover:bg-[#263143]"}`}
        style={{ borderLeftColor: acento, backgroundImage: ver ? `linear-gradient(90deg, ${acento}22, transparent 70%)` : undefined }}
      >
        <svg aria-hidden="true" width="10" height="10" viewBox="0 0 10 10" style={{ color: acento, transform: ver ? "rotate(90deg)" : "none", transition: "transform .15s" }}>
          <path d="M3 1l5 4-5 4z" fill="currentColor" />
        </svg>
        <T>{titulo}</T>
      </button>
      {ver && <div className="flex flex-col gap-1.5 px-0.5 pb-2">{children}</div>}
    </section>
  )
}

function IcoBarra({ titulo, onClick, d, disabled, color }: { titulo: string; onClick: () => void; d: string; disabled?: boolean; color: string }) {
  const t = useT()
  // cada grupo de funciones tiene su color: se reconoce de un vistazo y se ve igual en tema claro y oscuro
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={t(titulo)}
      aria-label={t(titulo)}
      style={{ color: "#fff", backgroundColor: color }}
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[7px] transition hover:brightness-125 disabled:opacity-35"
    >
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={d} />
      </svg>
    </button>
  )
}

function Nota({ children }: { children: string }) {
  return (
    <p className="m-0 text-[11.5px] leading-snug text-[#8A97AB]">
      <T>{children}</T>
    </p>
  )
}

function Num({ etiqueta, valor, cambiar, sufijo }: { etiqueta: string; valor: string; cambiar: (v: string) => void; sufijo: string }) {
  // se escribe libre y se aplica al salir del campo o con Enter
  const [local, setLocal] = useState(valor)
  const [editando, setEditando] = useState(false)
  useEffect(() => {
    if (!editando) setLocal(valor)
  }, [valor, editando])
  return (
    <label className="col-span-full grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] items-stretch border-b border-white/[0.08] text-[12px] text-[#C9D2E0]">
      <span className="flex items-center py-1 pl-2 pr-1 leading-tight"><T>{etiqueta}</T></span>
      <span className="flex items-center border-l border-white/[0.08] bg-[#151B27] focus-within:bg-[#1C2635] focus-within:ring-1 focus-within:ring-inset focus-within:ring-[#F07A1A]">
        <input
          type="text"
          inputMode="decimal"
          value={local}
          onFocus={() => setEditando(true)}
          onChange={(e) => setLocal(e.target.value)}
          onBlur={() => {
            setEditando(false)
            if (local !== valor) cambiar(local)
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") (e.target as HTMLInputElement).blur()
          }}
          className="w-full min-w-0 bg-transparent px-2 py-1 font-mono text-[13px] text-white outline-none"
        />
        {sufijo && <span className="pr-2 text-[11.5px] text-[#8A97AB]">{sufijo}</span>}
      </span>
    </label>
  )
}

function BotonPanel({ onClick, children, peligro }: { onClick: () => void; children: string; peligro?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={`rounded-[8px] px-2 py-1.5 text-[12.5px] font-semibold ${peligro ? "bg-[#4A1D1D] text-[#FCA5A5] hover:bg-[#5C2424]" : "bg-[#2B3648] hover:bg-[#344158]"}`}>
      <T>{children}</T>
    </button>
  )
}

function Icono({ titulo, onClick, d }: { titulo: string; onClick: () => void; d: string }) {
  const t = useT()
  return (
    <button type="button" onClick={onClick} title={t(titulo)} aria-label={t(titulo)} className="flex h-10 items-center justify-center rounded-[8px] bg-[#1C2431] text-[#7DB4FF] transition hover:bg-[#2B3648] hover:text-white">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={d} />
      </svg>
    </button>
  )
}

function Chip({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={activo} className={`flex-1 rounded-[8px] px-2 py-1.5 text-[12.5px] font-semibold ${activo ? "bg-[#F07A1A] text-white" : "bg-[#1C2431] text-[#C9D2E0] hover:bg-[#252F3F]"}`}>
      {children}
    </button>
  )
}

const AYUDA: Partial<Record<Herramienta, string>> = {
  seleccionar: "Toca para elegir (Shift suma). Arrastra para mover; las asas cambian la medida y el círculo gira. Doble clic edita los nodos.",
  nodos: "Arrastra los nodos y manijas. Shift suma nodos; arrastra en vacío para marcar varios y muévelos juntos. Doble clic en la línea agrega un nodo; Supr lo borra.",
  mano: "Arrastra para mover la vista. También: barra espaciadora o botón de en medio. La rueda acerca y aleja.",
  linea: "Clic para cada punto. Enter o doble clic termina; clic en el primer punto la cierra. Retroceso quita el último.",
  curva: "Clic para un punto recto o clic y arrastra para una curva. Enter termina; clic en el primer punto la cierra.",
  rect: "Arrastra de esquina a esquina. Shift: cuadrado.",
  circulo: "Arrastra desde el centro.",
  elipse: "Arrastra de esquina a esquina. Shift: círculo.",
  poligono: "Arrastra desde el centro; el ángulo del arrastre gira la figura.",
  estrella: "Arrastra desde el centro; el ángulo del arrastre gira la figura.",
  arco: "Clic en el inicio, clic en el fin y clic en un punto por donde pasa.",
  texto: "Toca la hoja donde va el centro del texto.",
  medir: "Arrastra para medir distancia y ángulo.",
  recortar: "Toca el pedazo de línea que sobra entre dos cruces y se quita.",
  filete: "Toca una esquina: se redondea con el radio de «Redondear esquinas».",
  ranura: "Arrastra del centro de un extremo al centro del otro. El ancho se pone en el panel de la derecha.",
  cota: "Toca un punto, toca el otro y toca dónde quieres que quede la línea de la cota. Se queda dibujada pero no se maquina.",
  rectrot: "Toca los dos extremos de un lado y luego toca hasta dónde llega el ancho. Sirve para rectángulos en ángulo.",
  espiral: "Arrastra desde el centro: el largo del arrastre es el radio final. Vueltas y radio inicial en el panel de la derecha.",
  guia: "Toca para poner una línea de ayuda (vertical u horizontal, se elige en el panel). El cursor se pega a ella.",
  chaflan: "Toca una esquina recta: se corta en línea con la distancia del panel de la derecha.",
  extender: "Toca cerca del extremo de una línea abierta: se alarga hasta el primer vector que encuentre.",
  tijeras: "Toca la línea de un vector para cortarlo en ese punto (una forma cerrada queda abierta ahí).",
}

