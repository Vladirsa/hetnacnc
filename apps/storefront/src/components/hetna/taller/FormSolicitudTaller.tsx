"use client"
import { AceptaTerminos } from "@/components/hetna/AceptaTerminos"
import { usePais } from "@/lib/hetna/con-pais"
import { AvisoEnvioFueraMexico } from "@/components/hetna/AvisoEnvioFueraMexico"
import { validacionEnEspanol } from "@/lib/hetna/validacion-es"

import { T } from "@/components/hetna/i18n/Idioma"
import { EVENTO as EVENTO_UBICACION } from "@/lib/ubicacion/useUbicacion"
import { EVENTO_ELEGIR_TALLER } from "@/lib/cotizar/elegir-taller"
import { aviso3d, linea3d } from "@/lib/cotizador/datos-3d"
import { estadoDesdeUs } from "@/lib/cotizador/estado-cliente"
import dynamic from "next/dynamic"
import { useEffect, useRef, useState } from "react"

import { PrivacidadSolicitud } from "./PrivacidadSolicitud"
import { TarjetaAfiliacion } from "@/components/hetna/cuenta/TarjetaAfiliacion"

import type { GeoCad } from "@/lib/cotizador/archivo-cad"
import { procesoDe } from "@/lib/cotizador/revision-archivo"
import { RevisionArchivo } from "@/components/hetna/cotizar/RevisionArchivo"
import { LeerFotoIA } from "./LeerFotoIA"
import type { LecturaFoto } from "@/lib/cotizar/acciones"

import {
  ACABADOS,
  TOLERANCIAS,
  EXTENSIONES_ARCHIVO,
  MAX_ARCHIVOS,
  MAX_MB_ARCHIVO,
  NECESIDADES,
  TIENE_ARCHIVO,
} from "@/lib/fabricacion/opciones"
import { type AfiliacionNueva, type ArchivoSubido, enviarSolicitudTaller } from "@/lib/cotizar/solicitud-taller"
import { trackSolicitudFabricacion } from "@/lib/analytics/events"
import { permiteRastreo } from "@/lib/hetna/consentimiento"
import { leerOrigen } from "@/lib/hetna/origen-visita"
import { haySesionCliente } from "@/lib/data/customer"
import { buscarCP } from "@/lib/envios/cotizar"
import { ligaWhatsApp } from "@/lib/hetna/empresa"
import { PrecioFirmeDeArchivo } from "@/components/hetna/cotizador/PrecioFirmeDeArchivo"
import { tomarArchivoGrandeParaFabricar, tomarArchivoParaFabricar, tomarArchivosParaFabricar } from "@/lib/generador/aCotizador"
import { type MedidaPieza, leerCantidad, medirArchivo } from "@/lib/hetna/estimado"
import { subirArchivo } from "@/lib/subir-archivo"
import { DONDE_VA, QUIEN_MATERIAL, SIN_MEDIDAS, faltaParaCotizar, medidasCompletas, textoDatosTecnicos } from "@/lib/cotizar/medidas-obligatorias"
import { DIAS_CONSERVACION_ARCHIVOS, DIAS_SOLICITUD_ABIERTA, PLAZO_PRIMERA_RESPUESTA } from "@/lib/hetna/promesas"
import { SERVICIOS_SOLICITUD } from "@/lib/trabajos/servicios"
import { claveDe } from "@/lib/hetna/formulario-guardado"
import { estimar, materialesPara, pesos, piezaDeGeo, tipoDeServicio } from "@/lib/cotizador/estimador"
import { PARTES, type ParteProyecto, type PartesProyecto, descripcionCon, esParte, textoPartes } from "@/lib/cotizador/partes-proyecto"
import { useConfigPrecios } from "@/lib/cotizador/config-precios"
import { REGIMENES_FISCALES, USOS_CFDI, descripcionConProceso, opcionArchivoInicial, textoFactura } from "@/lib/cotizador/solicitud-texto"
import { useFormularioDomGuardado, useFormularioGuardado } from "@/lib/hetna/useFormularioGuardado"

// "Corte láser de fibra" (metal) va junto a "Corte láser"; el backend lo guarda como texto
const SERVICIOS = SERVICIOS_SOLICITUD.flatMap((s) => (s === "Corte láser" ? [s, "Corte láser de fibra"] : [s]))

const ESTADOS = [
  "Aguascalientes", "Baja California", "Baja California Sur", "Campeche", "Chiapas", "Chihuahua",
  "Ciudad de México", "Coahuila", "Colima", "Durango", "Estado de México", "Guanajuato", "Guerrero",
  "Hidalgo", "Jalisco", "Michoacán", "Morelos", "Nayarit", "Nuevo León", "Oaxaca", "Puebla",
  "Querétaro", "Quintana Roo", "San Luis Potosí", "Sinaloa", "Sonora", "Tabasco", "Tamaulipas",
  "Tlaxcala", "Veracruz", "Yucatán", "Zacatecas",
]

const CAMPO =
  "h-11 w-full rounded-xl border border-[#E7E4DC] bg-white px-3 text-sm text-[#142033] outline-none focus:border-[#C2560A]"
const ETIQUETA = "mb-1 block text-[13px] font-semibold text-[#142033]"
const PASO = "flex items-center gap-2 text-[15px] font-extrabold text-[#142033]"
const NUM = "grid h-6 w-6 place-items-center rounded-full bg-[#142033] text-[12px] font-bold text-white"

// Un archivo en la lista: subiendo (con avance), listo (con su clave) o con error.
// El visor carga three.js sólo cuando hay un modelo 3D que mostrar
const VisorCad = dynamic(() => import("@/components/hetna/visor/VisorCad").then((m) => m.VisorCad), { ssr: false })

type Pendiente = {
  id: string
  nombre: string
  tamano: number
  avance: number
  subido?: ArchivoSubido
  error?: string
  // El archivo, para "Reintentar" cuando la subida falla (ronda 9, Paola: 502 sin salida)
  archivo?: File
  // Lo que se leyó del archivo en el navegador (DXF, SVG, STL u OBJ)
  geo?: string
  // Plano o modelo leído en el navegador, para el visor
  cad?: GeoCad
  verCad?: boolean
  // El cliente decide: lo ve cualquier taller que pueda cotizar o sólo el que elija
  soloElegido?: boolean
}

// Datos que llegan ya llenos desde una herramienta de Diseñar (botón
// "Fabrícamelo"): el archivo generado se sube solo y los campos vienen puestos.
/** "MDF 6 mm" → 6: el mismo grueso con que el generador revisó el archivo (ronda 11, Paola). */
const espesorDeMaterial = (m?: string) => {
  const x = /(\d+(?:\.\d+)?)\s*mm/i.exec(m || "")
  return x ? Number(x[1]) : undefined
}

export type Prellenado = {
  pieza: string // nombre de la pieza, p. ej. "Caja con bisagras de armario"
  medidas?: string
  material?: string
  archivo?: string // ruta relativa (/mx/disenar/...) de donde bajar el DXF
  nombreArchivo?: string
  // "producto": viene de "Fabrícalo con un taller" en la ficha de un diseño de la tienda
  desde?: string
  proceso?: string // "Corte láser", "Router CNC"…
  // Desde el estimador del cliente (/user/cotizar): el archivo ya está en el
  // bucket (no se vuelve a subir), la cantidad y la descripción vienen puestas
  // y el archivo no se baja de ninguna ruta.
  archivos?: (ArchivoSubido & { geo?: string })[]
  cantidad?: string
  descripcion?: string
  // Del cotizador (ronda 5, Carmen y Luis): el acabado y la fecha llegaban vacíos
  acabado?: string
  fecha?: string
  // "Repetir pedido" desde Mis piezas: folio de la solicitud original
  repiteFolio?: string
  // Texto personalizado escrito en el generador (?texto=…), p. ej. el nombre del adorno
  texto?: string
  // Ronda 13: peso o volumen real de una pieza 3D (?gramos=…, ?volumen_cm3=…)
  gramos?: number
  volumenCm3?: number
  // Proyecto de muebles: estimado del corte con su tablero (sin IVA), calculado por hojas en el generador
  estimado?: { min: number; max: number }
  // Del mismo proyecto: metros de canto, cuántos muebles y si lleva herrajes (lo demás que el taller puede cotizar)
  partes?: PartesProyecto
}

// Qué cubre el estimado: que no se confunda con el precio de la cocina instalada
// Estimado por partes: lo que el cliente pide que el taller cotice además del corte y el tablero
const QUE_INCLUYE_CORTE = "El estimado es solo del corte CNC (maquila) con el tablero de referencia. No incluye canto, herrajes, armado, instalación, flete ni electrodomésticos: márcalos abajo y el taller te los cotiza aparte."
const QUE_INCLUYE_PIEZA = "Incluye: el corte y el material de referencia. No incluye armado, instalación ni flete."


// Con ?servicio=… el tipo de proyecto ya se sabe (ronda 3: Raúl llegó desde
// Maquinado y el paso 1 no traía nada elegido)
// RFC: 3 (moral) o 4 (física) letras, fecha AAMMDD y 3 de homoclave
const rfcValido = (r: string) => /^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/.test(r.trim().toUpperCase())

const NECESIDAD_POR_SERVICIO: Record<string, string> = {
  "Corte CNC": "Cortar piezas",
  "Corte láser": "Cortar piezas",
  "Corte láser de fibra": "Cortar piezas",
  "Corte plasma": "Cortar piezas",
  "Fresado de madera": "Cortar piezas",
  Grabado: "Grabar o marcar",
  Maquinado: "Pieza terminada",
  "Fresado de metal": "Pieza terminada",
  "Impresión 3D": "Pieza terminada",
  "Diseño CAD/CAM": "Diseño",
}

// La descripción automática del estimado decía "No tengo archivo" aunque luego
// el cliente eligiera boceto o foto (ronda 3, Beto). En la ronda 5 (Luis) al
// volver a cambiar de opción el texto se quedaba en "Adjunto boceto o foto":
// ahora se regenera desde cualquiera de las frases automáticas.
const FRASE_ARCHIVO = /(No tengo archivo|Sin archivo por ahora|Adjunto boceto o foto|Adjunto el archivo|Adjunto una referencia|Sólo tengo medidas|Necesito que diseñen la pieza); las medidas van arriba\./
const FRASE_POR_OPCION: Record<string, string> = {
  "Tengo archivo profesional": "Adjunto el archivo",
  "Tengo boceto o foto": "Adjunto boceto o foto",
  "Tengo idea o referencia": "Adjunto una referencia",
  "Sólo tengo medidas": "Sólo tengo medidas",
  "No tengo archivo, necesito diseño": "Necesito que diseñen la pieza",
}
export const descripcionConArchivo = (texto: string, tiene: string) =>
  texto.replace(FRASE_ARCHIVO, `${FRASE_POR_OPCION[tiene] || "Sin archivo por ahora"}; las medidas van arriba.`)

const pesoLegible = (b: number) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.ceil(b / 1024)} KB`)

export default function FormSolicitudTaller({
  taller: tallerProp,
  nombreTaller: nombreTallerProp,
  servicioInicial,
  necesidadInicial,
  descripcionInicial,
  materialInicial,
  prellenado,
  alEnviar,
  etiquetaServicio,
  resumenEstimado,
}: {
  /** Ronda 11: "≈ $X con IVA (≈ $Y c/u)" que se repite junto al botón final. */
  resumenEstimado?: string
  /** Cómo se ve el servicio en el resumen cuando el valor de la lista es más general (láser de fibra → "Corte láser"). */
  etiquetaServicio?: string
  taller?: string
  nombreTaller?: string
  servicioInicial?: string
  necesidadInicial?: string
  /** Texto con el que empieza "Comentarios" (p. ej. lo que se buscó en la tienda sin resultados). */
  descripcionInicial?: string
  /** Material ya elegido en el cotizador rápido (prellena el campo Material). */
  materialInicial?: string
  prellenado?: Prellenado
  /** Se llama cuando la solicitud quedó registrada (p. ej. el directorio avisa a la empresa). */
  alEnviar?: (d: { folio: string; servicio: string; material: string; cantidad: string; ciudad: string; estado_mx: string }) => void
}) {
  const [estado, setEstado] = useState<"listo" | "enviando" | "ok" | "error">("listo")
  const [mensaje, setMensaje] = useState("")
  const [folio, setFolio] = useState("")
  const [eligeHetna, setEligeHetna] = useState(false)
  // Factura sin sesión (ronda 4, Raúl): cada taller emite su CFDI; los datos van en el comentario
  const [facturaInvitado, setFacturaInvitado] = useState(false)
  const [rfc, setRfc] = useState("")
  // La fecha se muestra en dd/mm/aaaa aunque el navegador esté en inglés (ronda 4, Carmen)
  const [fechaTexto, setFechaTexto] = useState("")
  // Alta rápida con número de afiliado: sólo se ofrece sin sesión
  const [conSesion, setConSesion] = useState(true)
  // Desmarcada: el formulario promete "Sin registro"; quien quiere la cuenta la marca.
  const [crearCuenta, setCrearCuenta] = useState(false)
  const [afiliacion, setAfiliacion] = useState<AfiliacionNueva | null>(null)
  useEffect(() => {
    haySesionCliente().then(setConSesion).catch(() => setConSesion(false))
  }, [])
  // Resumen para el mensaje de WhatsApp de después: la solicitud ya quedó
  // registrada con todos sus datos, el WhatsApp sólo la acompaña.
  const [resumen, setResumen] = useState("")
  const cfgPrecios = useConfigPrecios()
  const necesidadPuesta =
    NECESIDADES.some((n) => n.valor === necesidadInicial)
      ? necesidadInicial!
      : // Un modelo para imprimir en 3D no se «corta»: sale como pieza terminada
        prellenado?.proceso === "Impresión 3D"
        ? "Pieza terminada"
        : prellenado
          ? "Cortar piezas"
          : (servicioInicial && NECESIDAD_POR_SERVICIO[servicioInicial]) || ""
  const [necesidad, setNecesidad] = useState<string>(necesidadPuesta)
  // Si ya viene el tipo de proyecto (del estimado o del servicio), el paso 1 se
  // resume en una línea con "Cambiar" en vez de volver a preguntarlo
  const [verTipos, setVerTipos] = useState(!necesidadPuesta)
  // Un estimado sin archivo (archivos: []) no es "archivo profesional": que el cliente elija
  // Ronda 11 (Fernando, Beto): sin archivo real ya no marca "archivo profesional"
  const [tieneArchivo, setTieneArchivo] = useState<string>(opcionArchivoInicial(prellenado))
  // Ronda 13 (Carmen): "Cotizar con este taller" recargaba la página y borraba
  // todo. Ahora la lista avisa con el evento EVENTO_ELEGIR_TALLER y el
  // formulario sólo cambia a quién se envía, sin perder lo escrito.
  const [elegido, setElegido] = useState<{ handle: string; nombre: string } | null>(null)
  const taller = elegido?.handle || tallerProp
  const nombreTaller = elegido?.nombre || nombreTallerProp
  useEffect(() => {
    const g = (e: Event) => {
      const d = (e as CustomEvent<{ handle: string; nombre: string; atendido?: boolean }>).detail
      if (!d?.handle) return
      d.atendido = true
      setElegido({ handle: d.handle, nombre: d.nombre })
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    }
    window.addEventListener(EVENTO_ELEGIR_TALLER, g)
    return () => window.removeEventListener(EVENTO_ELEGIR_TALLER, g)
  }, [])
  const quitarElegido = () => {
    setElegido(null)
    const u = new URL(window.location.href)
    u.searchParams.delete("taller")
    window.history.replaceState(window.history.state, "", u.toString())
  }
  // Ruta del archivo generado cuando no se pudo bajar: se muestra el enlace
  const [archivoNoBajo, setArchivoNoBajo] = useState<string>("")
  // Solicitud corta: ya trae estimado, herramienta o servicio. Lo opcional
  // (privacidad, acuerdo de confidencialidad, redes, licitación, cuenta) se pliega.
  const corta = Boolean(prellenado || servicioInicial || necesidadInicial)

  // Lo escrito no se pierde al ir a otra página y volver con «Atrás» (ronda 3)
  const formRef = useRef<HTMLFormElement>(null)
  const claveForm = claveDe("solicitud", tallerProp, servicioInicial, necesidadInicial, prellenado?.pieza, prellenado?.medidas, prellenado?.material, prellenado?.cantidad, descripcionInicial)
  // estimado por partes: el canto y los herrajes van marcados si el diseño los lleva
  const [partes, setPartes] = useState<ParteProyecto[]>(() => [
    ...(prellenado?.partes?.cantoM ? (["canto"] as const) : []),
    ...(prellenado?.partes?.herrajes ? (["herrajes"] as const) : []),
  ])
  const [controlados, setControlados] = useState({ necesidad: "", tieneArchivo: "", cp: "", ciudad: "", estadoMx: "", crearCuenta: false, abiertaOtros: false, partes: partes as string[] })
  const [archivos, setArchivos] = useState<Pendiente[]>(() =>
    (prellenado?.archivos || []).map((a, i) => ({ id: `ini-${i}`, nombre: a.nombre, tamano: a.tamano, avance: 100, subido: a, geo: a.geo }))
  )
  const entrada = useRef<HTMLInputElement>(null)
  // Proceso elegido en el formulario (para la revisión del archivo: el agujero
  // mínimo no es igual en láser, router o plasma)
  const procesoElegido = () =>
    (typeof document !== "undefined" ? (document.getElementById("servicio") as HTMLSelectElement | null)?.value : "") || servicioInicial || prellenado?.proceso || ""
  const medidasRef = useRef<HTMLInputElement>(null)
  const archivoPrellenado = useRef(false)
  const [cp, setCp] = useState("")
  // En /us: ZIP de EUA y estado libre (ronda 3: rechazaba el ZIP 78205 con un error en español)
  const pais = usePais()
  const enEua = pais === "us"
  const [ciudad, setCiudad] = useState("")
  const [estadoMx, setEstadoMx] = useState("")
  const [avisoCp, setAvisoCp] = useState("")
  // Con taller elegido: ¿también quiere propuestas de otros? (si no, es privada)
  const [abiertaOtros, setAbiertaOtros] = useState(false)
  const guardadoControlados = useFormularioGuardado(claveForm, controlados, (g) => {
    if (g.necesidad) setNecesidad(g.necesidad)
    if (g.tieneArchivo) setTieneArchivo(g.tieneArchivo)
    if (g.cp) setCp(g.cp)
    if (g.ciudad) setCiudad(g.ciudad)
    if (g.estadoMx) setEstadoMx(g.estadoMx)
    setCrearCuenta(g.crearCuenta)
    setAbiertaOtros(g.abiertaOtros)
    setPartes(g.partes.filter(esParte))
    setControlados(g)
  })
  useEffect(() => {
    setControlados({ necesidad, tieneArchivo, cp, ciudad, estadoMx, crearCuenta, abiertaOtros, partes })
  }, [necesidad, tieneArchivo, cp, ciudad, estadoMx, crearCuenta, abiertaOtros, partes])
  // Ronda 10 (Luis): el borrador guardado traía la descripción y el acabado de
  // antes, sin el LED ni el pulido que venían del cotizador. Lo que manda el
  // cotizador gana sobre el borrador.
  const guardadoDom = useFormularioDomGuardado(claveForm, formRef, {
    excluir: ["cp", "ciudad", "estado_mx", "abierta", ...(prellenado?.descripcion ? ["descripcion"] : []), ...(prellenado?.acabado ? ["acabado"] : [])],
    alRestaurar: (g) => setEligeHetna(g.hetna_elige === true),
  })
  // Si el cliente cambia LED, acabado o cantidad en el cotizador con la solicitud
  // ya abierta, el texto y el acabado se actualizan (eran defaultValue y no cambiaban).
  const descPrevia = useRef(prellenado?.descripcion)
  useEffect(() => {
    const nueva = prellenado?.descripcion
    const desc = document.getElementById("descripcion") as HTMLTextAreaElement | null
    if (desc && nueva && nueva !== descPrevia.current && (!desc.value || desc.value === descPrevia.current || desc.value === descripcionConArchivo(descPrevia.current || "", tieneArchivo))) desc.value = descripcionConArchivo(nueva, tieneArchivo)
    descPrevia.current = nueva
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prellenado?.descripcion])
  useEffect(() => {
    const a = prellenado?.acabado
    const sel = document.getElementById("acabado") as HTMLSelectElement | null
    if (sel && a && (ACABADOS as readonly string[]).includes(a)) sel.value = a
  }, [prellenado?.acabado])
  // Al elegir boceto o archivo se corrige "No tengo archivo" en la descripción
  useEffect(() => {
    const desc = document.getElementById("descripcion") as HTMLTextAreaElement | null
    if (desc) desc.value = descripcionConArchivo(desc.value, tieneArchivo)
  }, [tieneArchivo])
  // Medidas de la pieza (área y metros de corte) para el estimado por taller
  // de TalleresCerca; se avisan por el evento "hetna:pieza" junto con la cantidad.
  const medida = useRef<MedidaPieza | null>(null)
  const cantidadRef = useRef<HTMLInputElement>(null)
  // Ronda 12 (Diego): en /us no aplica la factura mexicana (CFDI)
  const [enUs, setEnUs] = useState(false)
  useEffect(() => setEnUs(window.location.pathname.startsWith("/us")), [])
  // Ronda 12 (Ana): al cambiar la cantidad a "20 piezas" el estimado seguía en 1 pieza.
  const [cantidadTexto, setCantidadTexto] = useState<string>(prellenado?.cantidad || "1")
  const avisarPieza = (cantidadTexto?: string) => {
    const cantidad = leerCantidad(cantidadTexto ?? cantidadRef.current?.value ?? "1")
    // El material va también: el taller puede tener un precio distinto para cada uno ("Mis precios")
    const material = (document.getElementById("material") as HTMLInputElement | null)?.value || ""
    window.dispatchEvent(new CustomEvent("hetna:pieza", { detail: { medida: medida.current, cantidad, material } }))
  }
  // el archivo que llegó de una herramienta: con él se buscan precios firmes (pagar ya)
  const [archivoHerramienta, setArchivoHerramienta] = useState<File | null>(null)
  const medir = (f: File) =>
    medirArchivo(f).then((m) => {
      medida.current = m
      avisarPieza()
    })

  // Con el código postal se llenan ciudad y estado, y se avisa a la lista de
  // "talleres cerca de ti" (TalleresCerca) para que se ordene por cercanía.
  const cambiarCp = async (v: string) => {
    const limpio = v.replace(/\D/g, "").slice(0, 5)
    setCp(limpio)
    setAvisoCp("")
    if (limpio.length !== 5 || enEua) return
    const r = await buscarCP(limpio)
    if (!r.ok) {
      setAvisoCp(r.mensaje)
      return
    }
    const municipio = r.info.municipio || r.info.ciudad
    // Ronda 21 (raul): al autocompletar, lo que aparece arriba (talleres cercanos)
    // empujaba el formulario ~270 px y el correo caía en «Empresa». Se guarda la
    // posición del campo CP en pantalla y se compensa el desplazamiento.
    const campo = document.getElementById("cp")
    const antes = campo?.getBoundingClientRect().top
    setCiudad(municipio)
    setEstadoMx(r.info.estado)
    window.dispatchEvent(new CustomEvent(EVENTO_UBICACION, { detail: { cp: limpio, municipio, estado: r.info.estado } }))
    if (campo && antes !== undefined) {
      const fijar = () => {
        const delta = campo.getBoundingClientRect().top - antes
        if (Math.abs(delta) > 2) window.scrollBy(0, delta)
      }
      requestAnimationFrame(() => requestAnimationFrame(fijar))
      window.setTimeout(fijar, 400)
    }
  }

  // El archivo que generó la herramienta se baja y se sube como si el
  // cliente lo hubiera elegido (sólo rutas de este sitio, nunca externas).
  useEffect(() => {
    if (!prellenado || archivoPrellenado.current || prellenado.archivos?.length) return
    // Generadores que calculan en el navegador: dejan el archivo en sessionStorage
    const guardado = tomarArchivoParaFabricar()
    if (guardado) {
      archivoPrellenado.current = true
      elegirArchivos([guardado])
      medir(guardado)
      setArchivoHerramienta(guardado)
      return
    }
    // Los grandes (STL de litofanías y relieves) y los proyectos con varios
    // archivos (piezas, ZIP y planos del Cotizador) llegan por IndexedDB
    if (prellenado.pieza && !prellenado.archivo) {
      archivoPrellenado.current = true
      tomarArchivosParaFabricar().then(async (varios) => {
        if (varios.length) {
          elegirArchivos(varios)
          const medible = varios.find((f) => /\.(dxf|svg|stl|obj)$/i.test(f.name))
          if (varios.length === 1 && medible) {
            medir(medible)
            setArchivoHerramienta(medible)
          }
          return
        }
        const g = await tomarArchivoGrandeParaFabricar()
        if (!g) return
        elegirArchivos([g])
        medir(g)
        setArchivoHerramienta(g)
      })
      return
    }
    const ruta = prellenado.archivo
    if (!ruta || !ruta.startsWith("/") || ruta.startsWith("//")) return
    archivoPrellenado.current = true
    const nombre = prellenado?.nombreArchivo || `hetna-${(prellenado?.pieza || "pieza").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.dxf`
    fetch(ruta)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error("no se pudo bajar"))))
      .then((b) => {
        const f = new File([b], nombre, { type: b.type || "application/dxf" })
        elegirArchivos([f])
        medir(f)
      })
      .catch(() => setArchivoNoBajo(ruta))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prellenado])

  const opcionArchivo = TIENE_ARCHIVO.find((t) => t.valor === tieneArchivo)
  // Ya hay archivo (traído del estimado o de una herramienta): no se vuelve a
  // preguntar "¿tienes archivo?" ni se muestra la zona grande para subir
  const conArchivo = archivos.some((a) => !a.error)
  // Medidas obligatorias (dic 2026): si ningún archivo se pudo medir, el cliente da
  // sus medidas y material, o pide el dibujo al taller. Lo que viene de una
  // herramienta de HETNA (prellenado) ya trae sus datos.
  const archivoMedido = Boolean(prellenado) || archivos.some((a) => a.geo && !a.error)
  const [pideDibujo, setPideDibujo] = useState(false)
  const archivoTraido = Boolean(prellenado) && conArchivo
  const subiendo = archivos.some((a) => !a.subido && !a.error)
  // Ronda 13 (Ana, Kevin, Mariana, Paola): «Tu archivo» salía vacío porque la
  // opción "Sólo tengo medidas" (o un borrador guardado) escondía la lista. Con
  // archivo traído, la opción es "archivo profesional" y la lista siempre se ve.
  useEffect(() => {
    if (archivoTraido && !TIENE_ARCHIVO.find((t) => t.valor === tieneArchivo)?.pideArchivo) setTieneArchivo("Tengo archivo profesional")
  }, [archivoTraido, tieneArchivo])

  // La IA leyó una foto o un boceto: llena los campos (el cliente los revisa).
  // Sólo pisa un campo si está vacío, menos la descripción, que se completa.
  const llenarDesdeFoto = (l: LecturaFoto) => {
    const poner = (id: string, valor: string | null | undefined, siempre = false) => {
      const el = document.getElementById(id) as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null
      if (!el || !valor) return
      if (!siempre && el.value.trim()) return
      el.value = valor
    }
    const desc = document.getElementById("descripcion") as HTMLTextAreaElement | null
    if (desc) {
      const ia = `${l.pieza}. ${l.descripcion}`.trim()
      desc.value = desc.value.trim() ? `${desc.value.trim()}\n\n${ia}` : ia
    }
    poner("material", l.material)
    poner("medidas", l.medidas ? `${l.medidas}${l.medidas_aproximadas ? " (aprox.)" : ""}` : null)
    poner("cantidad", l.cantidad)
    if (l.proceso && SERVICIOS.includes(l.proceso as (typeof SERVICIOS)[number])) poner("servicio", l.proceso)
    if (l.acabado && ACABADOS.includes(l.acabado)) poner("acabado", l.acabado)
    if (!tieneArchivo) setTieneArchivo("Tengo boceto o foto")
  }

  const subirPendiente = (id: string, f: File) => {
    const poner = (cambio: Partial<Pendiente>) =>
      setArchivos((xs) => xs.map((a) => (a.id === id ? { ...a, ...cambio } : a)))
    poner({ error: undefined, avance: 0, archivo: undefined })
    subirArchivo(f, (n) => poner({ avance: n }))
      .then((subido) => poner({ subido, avance: 100 }))
      .catch((e: Error) => poner({ error: e.message || "No se pudo subir el archivo.", archivo: f }))
  }

  const elegirArchivos = (lista: FileList | File[] | null) => {
    if (!lista) return
    const libres = MAX_ARCHIVOS - archivos.filter((a) => !a.error).length
    const nuevos = Array.from(lista).slice(0, Math.max(0, libres))
    for (const f of nuevos) {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`
      const ext = "." + (f.name.split(".").pop() || "").toLowerCase()
      const base: Pendiente = { id, nombre: f.name, tamano: f.size, avance: 0 }
      if (!EXTENSIONES_ARCHIVO.includes(ext)) {
        setArchivos((xs) => [...xs, { ...base, error: "Ese tipo de archivo no se acepta." }])
        continue
      }
      if (f.size > MAX_MB_ARCHIVO * 1024 * 1024) {
        setArchivos((xs) => [...xs, { ...base, error: `Pesa más de ${MAX_MB_ARCHIVO} MB.` }])
        continue
      }
      setArchivos((xs) => [...xs, base])
      subirPendiente(id, f)
      // Vista previa de medidas: se lee aquí mismo, sin mandar nada.
      if (/\.(dxf|svg|stl|obj|step|stp)$/i.test(f.name)) {
        Promise.all([import("@/lib/cotizador/archivo-cad"), import("@/lib/cotizador/revision-archivo")])
          .then(async ([{ leerArchivoCad }, rev]) => ({ g: await leerArchivoCad(f), rev }))
          .then(({ g, rev }) => {
            if (!g || !(g.largo > 0)) return
            const mm = (n: number) => (n >= 100 ? Math.round(n) : Math.round(n * 10) / 10).toLocaleString("es-MX")
            const lam = g.lamina?.esLamina ? g.lamina : null
            const texto = lam
              ? `Lámina de ${mm(lam.espesor)} mm · ${lam.dobleces.length} ${lam.dobleces.length === 1 ? "doblez" : "dobleces"}${lam.radioInteriorMin != null ? ` (radio int. ${mm(lam.radioInteriorMin)} mm)` : ""} · extendida ${mm(lam.areaPlana / 100)} cm² · ${(lam.corte / 1000).toLocaleString("es-MX", { maximumFractionDigits: 2 })} m de corte${lam.barrenos ? ` · ${lam.barrenos} barrenos` : ""} · ${mm(g.largo)} × ${mm(g.ancho)} × ${mm(g.alto)} mm`
              : g.tipo === "3d"
                ? `${mm(g.largo)} × ${mm(g.ancho)} × ${mm(g.alto)} mm${g.volumen_cm3 ? ` · ${mm(g.volumen_cm3)} cm³` : ""}`
                : `${mm(g.largo)} × ${mm(g.ancho)} mm · ${(g.corte_mm / 1000).toLocaleString("es-MX", { maximumFractionDigits: 2 })} m de corte` +
        (g.grabado_mm ? ` · ${(g.grabado_mm / 1000).toLocaleString("es-MX", { maximumFractionDigits: 2 })} m de grabado` : "") +
                  (g.perforaciones ? ` · ${g.perforaciones} perforaciones` : "")
            // La revisión automática del archivo viaja con las medidas: así el
            // taller ve de una vez si el archivo trae contornos abiertos, textos...
            const malos = rev.puntosRevision(g, { proceso: rev.procesoDe(procesoElegido()), espesor_mm: espesorDeMaterial(prellenado?.material), textosDeAnotacion: prellenado?.desde === "cajas" }).filter((p) => p.nivel !== "ok")
            const conRevision = malos.length ? `${texto} · revisión: ${rev.resumenRevision(malos)}` : `${texto} · archivo revisado sin problemas`
            // (antes llamaba a un `poner` que aquí no existe: el error se tragaba en el
            // catch y nunca salían las medidas ni el estimado del archivo; ronda 10)
            setArchivos((xs) => xs.map((a) => (a.id === id ? { ...a, geo: conRevision, cad: g, verCad: true } : a)))
            const campo = medidasRef.current
            if (campo && !campo.value.trim()) campo.value = g.tipo === "3d" ? `${mm(g.largo)} × ${mm(g.ancho)} × ${mm(g.alto)} mm` : `${mm(g.largo)} × ${mm(g.ancho)} mm`
          })
          .catch(() => {})
      }
    }
    if (entrada.current) entrada.current.value = ""
  }

  const quitar = (id: string) => setArchivos((xs) => xs.filter((a) => a.id !== id))

  const textoDePartes = () => (prellenado?.estimado ? textoPartes(partes, prellenado.partes || {}) : "")
  const enviar = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (subiendo) {
      setEstado("error")
      setMensaje("Espera a que terminen de subir tus archivos.")
      return
    }
    const fd = new FormData(e.currentTarget)
    const v = (k: string) => String(fd.get(k) || "").trim()
    const falta = faltaParaCotizar({ medidas: v("medidas"), material: v("material"), archivoMedido, pideDibujo })
    if (falta) {
      setEstado("error")
      setMensaje(
        falta === "medidas"
          ? "Faltan las medidas: escribe largo y ancho con su unidad (ej. 30 x 20 cm, espesor 6 mm). Si no las sabes, marca «No sé las medidas»."
          : "Falta el material (ej. MDF 6 mm, acrílico, acero). Si no lo sabes, escribe «no sé» y el taller te recomienda."
      )
      const campo = document.getElementById(falta) as HTMLInputElement | null
      campo?.scrollIntoView({ block: "center", behavior: "smooth" })
      campo?.focus({ preventScroll: true })
      return
    }
    setEstado("enviando")
    const rastreo = permiteRastreo()
    const r = await enviarSolicitudTaller({
      rastreo,
      origen: leerOrigen(),
      crear_cuenta: !conSesion && crearCuenta,
      taller,
      abierta: !taller || abiertaOtros,
      necesidad,
      tiene_archivo: tieneArchivo,
      archivos: archivos.flatMap((a) => (a.subido ? [{ ...a.subido, ...(a.soloElegido ? { solo_elegido: true } : {}) }] : [])),
      nombre: v("nombre"),
      email: v("email"),
      whatsapp: v("whatsapp"),
      ciudad: v("ciudad"),
      estado_mx: enEua ? estadoDesdeUs(v("estado_mx")) : v("estado_mx"),
      cp,
      // Sin medidas y pidió el dibujo: el taller lo ve escrito y sabe que primero va el plano
      medidas: pideDibujo && !archivoMedido && !medidasCompletas(v("medidas")) ? [v("medidas"), SIN_MEDIDAS].filter(Boolean).join(" · ") : v("medidas"),
      acabado: v("acabado"),
      tolerancia: v("tolerancia"),
      orden_compra: v("orden_compra") || undefined,
      con_factura: fd.get("con_factura") === "1",
      hetna_elige: fd.get("hetna_elige") === "1",
      tope_precio: v("tope_precio") || undefined,
      repite_folio: prellenado?.repiteFolio || undefined,
      // Medidas leídas de los archivos en el navegador
      medidas_archivo: archivos
        .filter((a) => a.geo && a.subido)
        .map((a) => `${a.nombre}: ${a.geo}`)
        .join(" | ")
        .slice(0, 400),
      frecuencia: v("frecuencia"),
      presupuesto: v("presupuesto"),
      acepta_envio: v("acepta_envio"),
      servicio: v("servicio"),
      material: v("material"),
      cantidad: v("cantidad"),
      fecha: v("fecha"),
      descripcion: descripcionCon(v("descripcion"), [textoDePartes(), textoDatosTecnicos({ material_de: v("dt_material_de"), lugar: v("dt_lugar"), uso: v("dt_uso"), detalles: v("dt_detalles") }), facturaInvitado && !conSesion ? textoFactura(v("rfc"), v("razon_social"), { regimen: v("regimen_fiscal"), uso: v("uso_cfdi"), cp: v("cp_fiscal") }) : ""]),
      archivo_url: v("archivo_url"),
      sitio_web: v("sitio_web"),
      // Licitaciones 3.0: privacidad y modalidad (PrivacidadSolicitud)
      empresa: v("empresa"),
      modalidad: v("modalidad"),
      solo_verificados: v("solo_verificados") === "1",
      privacidad: v("privacidad"),
      difundir_redes: v("difundir_redes") !== "0",
      invitados: v("invitados"),
    })
    if (r.ok) {
      guardadoControlados.borrar()
      guardadoDom.borrar()
      if (rastreo) trackSolicitudFabricacion(r.folio || "", v("servicio") || necesidad)
      alEnviar?.({
        folio: r.folio || "",
        servicio: v("servicio") || necesidad,
        material: v("material"),
        cantidad: v("cantidad"),
        ciudad: v("ciudad"),
        estado_mx: v("estado_mx"),
      })
      setFolio(r.folio || "")
      setAfiliacion(r.afiliacion || null)
      setResumen(
        [necesidad, v("cantidad") && `${v("cantidad")}`, v("material") && `en ${v("material")}`, v("ciudad") || v("estado_mx")]
          .filter(Boolean)
          .join(", ")
      )
      setEstado("ok")
    } else {
      setEstado("error")
      setMensaje(r.mensaje)
    }
  }

  if (estado === "ok") {
    return (
      <div className="rounded-2xl border border-[#E7E4DC] bg-white p-8 text-center">
        <p className="text-2xl">✓</p>
        <h3 className="mt-2 text-xl font-extrabold text-[#142033]"><T>Recibimos tu solicitud</T></h3>
        {folio && <p className="mt-1 font-semibold text-[#C2560A]"><T>Folio</T> <T>{folio}</T></p>}
        {afiliacion && <TarjetaAfiliacion afiliacion={afiliacion} />}
        <p className="mx-auto mt-2 max-w-md text-[#6B675C]">
          <T>Te enviamos un correo con una liga privada. Ahí verás las propuestas</T>
          <T>{nombreTaller ? ` de ${nombreTaller}` : " de los talleres"}</T> <T>conforme lleguen, las comparas y eliges la que más te convenga.</T>
        </p>
        <p className="mx-auto mt-2 max-w-md text-sm font-semibold text-[#17633A]"><T>Primeras propuestas en</T> {PLAZO_PRIMERA_RESPUESTA}<T>; tu solicitud queda abierta</T> {DIAS_SOLICITUD_ABIERTA} <T>días.</T></p>
        <ol className="mx-auto mt-5 grid max-w-md gap-2 text-left text-sm text-[#40403A]">
          <li><strong className="text-[#142033]">1.</strong> <T>Los talleres que hacen ese trabajo la reciben y te mandan precio y tiempo.</T></li>
          <li><strong className="text-[#142033]">2.</strong> <T>Si a un taller le falta un dato, te escribimos por correo o WhatsApp.</T></li>
          <li><strong className="text-[#142033]">3.</strong> <T>Eliges, pagas dentro de HETNA y el taller empieza a producir.</T></li>
        </ol>
        <a
          href={ligaWhatsApp(
            `Hola HETNA, acabo de enviar la solicitud ${folio || ""}${resumen ? ` (${resumen})` : ""}. Quiero darle seguimiento.`
          )}
          target="_blank"
          rel="noreferrer"
          className="mt-6 inline-flex items-center justify-center rounded-xl bg-[#1FA855] px-5 py-3 text-sm font-semibold text-white hover:brightness-110"
        >
          <T>Darle seguimiento por WhatsApp</T>
        </a>
        <p className="mt-2 text-xs text-[#6B675C]"><T>Opcional: tu solicitud ya quedó registrada con todos sus datos.</T></p>
      </div>
    )
  }

  const cajaCuenta = (
    <label className="flex items-start gap-2 rounded-xl border border-[#F2C98F] bg-[#FFF8EE] p-3 text-sm text-[#40403A] sm:col-span-2">
      <input
        type="checkbox"
        checked={crearCuenta}
        onChange={(e) => setCrearCuenta(e.target.checked)}
        className="mt-1 accent-[#C2560A]"
      />
      <span>
        <b className="text-[#142033]"><T>Crear mi cuenta gratis con estos datos</T></b> <T>y recibir mi número de afiliado HETNA,
        más</T> <b><T>$100 de descuento</T></b> <T>en mi primera compra. Sólo tendré que elegir mi contraseña.</T>
      </span>
    </label>
  )

  const chip = (activo: boolean) =>
    `rounded-xl border px-3 py-2.5 text-left transition ${
      activo ? "border-[#C2560A] bg-[#FDEEE1] ring-1 ring-[#C2560A]" : "border-[#E7E4DC] bg-white hover:border-[#C2560A]"
    }`

  return (
    <>
    {/* Precio firme: si un taller ya tiene precio para este archivo, se paga en ese momento */}
    <PrecioFirmeDeArchivo archivo={archivoHerramienta} proceso={prellenado?.proceso} cantidad={Number(cantidadTexto) || 1} />
    <form {...validacionEnEspanol} ref={formRef} onSubmit={enviar} className="grid min-w-0 gap-7 rounded-2xl border border-[#E7E4DC] bg-white p-5 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:p-7 lg:pb-7">
      {nombreTaller && (
        <p className="rounded-xl bg-[#FFFFFF] px-4 py-3 text-sm text-[#40403A]">
          <T>{elegido ? "Se enviará a" : "Cotizando con"}</T> <strong className="text-[#142033]"><T>{nombreTaller}</T></strong>
          {elegido && (
            <button type="button" onClick={quitarElegido} className="ml-2 min-h-[32px] font-semibold text-[#C2560A] underline"><T>Cambiar</T></button>
          )}
        </p>
      )}
      {prellenado?.desde === "producto" && !prellenado.archivos?.length && (
        <div className="rounded-xl border-2 border-[#19B374] bg-[#E7F5EC] px-4 py-3 text-sm text-[#0F5F36]">
          <strong className="text-[#0F7A4A]"><T>Diseño de la tienda:</T></strong> <T>{prellenado.pieza}</T>
          {prellenado.medidas && <> · <T>{prellenado.medidas}</T></>}
          {prellenado.material && <> · <T>{prellenado.material}</T></>}<T>. Si ya compraste el archivo, súbelo abajo; si no, el taller lo verá en la tienda y lo
          incluirá en su propuesta. Revisa la cantidad, pon tu ciudad y envía.</T>
        </div>
      )}
      {/* Rango de referencia con el archivo traído de un generador (ronda 9, Paola y Mariana:
          "Fabrícamelo" no daba ninguna cifra). Sólo con un plano 2D leído y un proceso con precio. */}
      {prellenado?.estimado && (
        <div className="rounded-xl border-2 border-[#142033] bg-[#F8F7F2] px-4 py-3 text-sm text-[#142033]" data-testid="rango-archivo">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#6B675C]"><T>Estimado HETNA · referencia, no es precio final</T></p>
          <p className="mt-1 text-[20px] font-extrabold">{pesos(prellenado.estimado.min * 1.16)} – {pesos(prellenado.estimado.max * 1.16)} <span className="text-xs font-bold text-[#6B675C]">MXN <T>con IVA</T></span></p>
          <p className="text-xs text-[#40403A]"><T>Con</T> <T>{prellenado.material || "el material del diseño"}</T>, <T>las piezas acomodadas en hojas</T> · {pesos(prellenado.estimado.min)} – {pesos(prellenado.estimado.max)} <T>sin IVA. Los talleres te mandan su precio real.</T></p>
          <p className="mt-1.5 text-xs font-semibold text-[#142033]"><T>{QUE_INCLUYE_CORTE}</T></p>
          <fieldset className="mt-3 border-t border-[#E7E4DC] pt-2.5" data-testid="partes-proyecto" aria-describedby="partes-ayuda">
            <legend className="text-xs font-semibold text-[#142033]"><T>¿Qué más quieres que te cotice el taller?</T></legend>
            <p id="partes-ayuda" className="text-[11px] text-[#6B675C]"><T>Le pedimos al taller el precio de cada parte por separado.</T></p>
            <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
              {PARTES.map((x) => (
                <label key={x.id} className="flex min-h-[36px] cursor-pointer items-center gap-2 rounded-lg border border-[#E7E4DC] bg-white px-2.5 py-1.5 text-xs text-[#142033] has-[:checked]:border-[#142033] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#142033]">
                  <input type="checkbox" name="partes" value={x.id} className="h-4 w-4 accent-[#142033]" checked={partes.includes(x.id)} onChange={(e) => setPartes((ps) => (e.target.checked ? [...ps, x.id] : ps.filter((y) => y !== x.id)))} />
                  <span><b><T>{x.nombre}</T>{x.dato(prellenado.partes || {}) && <> (<T>{x.dato(prellenado.partes || {})}</T>)</>}</b> <span className="text-[#6B675C]">· <T>{x.nota(prellenado.partes || {})}</T></span></span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      )}
      {prellenado && !prellenado.estimado && !prellenado.archivos?.length && (() => {
        const cad = archivos.find((a) => a.cad && a.cad.tipo !== "3d" && !a.error)?.cad
        // melamina, triplay y aglomerado van en router aunque no venga el proceso (salía "MDF 3 mm" de láser)
        const porMaterial = /melamina|triplay|aglomerado/i.test(prellenado.material || "") ? "Corte CNC" : "Corte láser"
        const srv = tipoDeServicio(prellenado.proceso || servicioInicial || porMaterial) || "laser_co2"
        if (!cad || srv === "impresora_3d" || srv === "router_3d") return null
        const mats = materialesPara(srv)
        const nom = (prellenado.material || "").toLowerCase()
        const mat = mats.find((m) => nom && m.nombre.toLowerCase().includes(nom.split(" ")[0]) && (!m.espesor || nom.includes(String(m.espesor)))) || mats.find((m) => nom && m.nombre.toLowerCase().includes(nom.split(" ")[0]))
        // Sin material reconocido no afirmamos "MDF 3 mm" (ronda 11, Paola): se calcula con el
        // primero de la lista y se dice que es sólo de referencia.
        const supuesto = !mat
        const matUsado = mat || mats[0]
        if (!matUsado) return null
        const nPiezas = Math.max(1, leerCantidad(cantidadTexto || "1") || 1)
        const e = estimar({ servicio: srv, pieza: piezaDeGeo(cad, prellenado.pieza || "Pieza"), material: matUsado, cantidad: nPiezas, cfg: cfgPrecios })
        if (!e.ok) return null
        return (
          <div className="rounded-xl border-2 border-[#142033] bg-[#F8F7F2] px-4 py-3 text-sm text-[#142033]" data-testid="rango-archivo">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#6B675C]"><T>Estimado HETNA · referencia, no es precio final</T></p>
            <p className="mt-1 text-[20px] font-extrabold">{pesos(e.min * 1.16)} – {pesos(e.max * 1.16)} <span className="text-xs font-bold text-[#6B675C]">MXN <T>con IVA</T></span></p>
            {nPiezas > 1 && <p className="text-xs font-semibold text-[#142033]"><T>Total por</T> {nPiezas} <T>piezas</T> · ≈ {pesos((e.min * 1.16) / nPiezas)} – {pesos((e.max * 1.16) / nPiezas)} <T>c/u con IVA</T></p>}
            <p className="text-xs text-[#40403A]"><T>{supuesto ? "Calculado como" : "Con"}</T> <T>{matUsado.nombre}</T>{supuesto && <T> (aún no eliges material: el tuyo puede cambiar el precio)</T>} · {pesos(e.min)} – {pesos(e.max)} <T>sin IVA. Los talleres te mandan su precio real.</T></p>
            <p className="mt-1.5 text-xs font-semibold text-[#142033]"><T>{QUE_INCLUYE_PIEZA}</T></p>
          </div>
        )
      })()}
      {prellenado && !(prellenado.desde === "producto" && !prellenado.archivos?.length) && (
        // "Ya viene cargado" sólo si de verdad llegó un archivo: desde la
        // calculadora sin archivo antes lo decía y luego lo pedía (prueba 2, dic 2026)
        <div className="rounded-xl border-2 border-[#19B374] bg-[#E7F5EC] px-4 py-3 text-sm text-[#0F5F36]">
          <strong className="text-[#0F7A4A]"><T>{conArchivo ? (prellenado.archivos?.length ? "Tu archivo ya viene cargado:" : "Tu diseño ya viene cargado:") : "Tus datos ya vienen llenos:"}</T></strong> <T>{prellenado.pieza}</T>
          {prellenado.medidas && <> · <T>{prellenado.medidas}</T></>}
          {prellenado.material && <> · <T>{prellenado.material}</T></>}
          {prellenado.texto && <> · <T>Texto:</T> <b>«{prellenado.texto}»</b></>}
          {conArchivo ? (
            <T>{prellenado.archivos?.length
              ? ". Revisa la cantidad, pon tu ciudad y envía: el archivo que subiste va adjunto a tu solicitud."
              : ". Revisa la cantidad, pon tu ciudad y envía: tu diseño va adjunto a tu solicitud (lo ves abajo en «Tu archivo»)."}</T>
          ) : (
            <T>. Revisa la cantidad, sube tu archivo si lo tienes (o descríbela), pon tu ciudad y envía.</T>
          )}
          {/impresi[oó]n 3d/i.test(prellenado.proceso || "") && <span className="mt-1 block text-[13px]"><T>{aviso3d(prellenado)}</T></span>}
        </div>
      )}

      {/* 1. Qué necesitas */}
      <fieldset className="grid gap-3">
        <legend className={PASO}>
          <span className={NUM}>1</span> <T>¿Qué tipo de proyecto es?</T>
        </legend>
        {!verTipos && necesidad ? (
          <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-[#40403A]">
            <span className="rounded-lg bg-[#FDEEE1] px-3 py-1.5 font-semibold text-[#142033]"><T>{necesidad}</T></span>
            {servicioInicial && <span className="text-[#6B675C]"><T>· Servicio:</T> <T>{etiquetaServicio || servicioInicial}</T></span>}
            <button type="button" onClick={() => setVerTipos(true)} className="font-semibold text-[#C2560A] underline">
              <T>Cambiar</T>
            </button>
          </p>
        ) : (
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {NECESIDADES.map((n) => (
            <button
              type="button"
              key={n.valor}
              aria-pressed={necesidad === n.valor}
              onClick={() => {
                const nueva = necesidad === n.valor ? "" : n.valor
                setNecesidad(nueva)
                // Ronda 8 (Luis): la lista seguía abierta después de elegir
                if (nueva) setVerTipos(false)
              }}
              className={chip(necesidad === n.valor)}
            >
              <span className="block text-sm font-bold text-[#142033]"><T>{n.valor}</T></span>
              <span className="block text-xs text-[#6B675C]"><T>{n.detalle}</T></span>
            </button>
          ))}
        </div>
        )}
      </fieldset>

      {/* 2. Archivo */}
      <fieldset className="grid gap-3">
        <legend className={PASO}>
          <span className={NUM}>2</span> <T>{archivoTraido ? "Tu archivo" : "¿Tienes archivo o diseño?"}</T>
        </legend>
        <div className={`mt-3 grid gap-2 sm:grid-cols-2 ${archivoTraido ? "hidden" : ""}`}>
          {TIENE_ARCHIVO.map((t) => (
            <button
              type="button"
              key={t.valor}
              aria-pressed={tieneArchivo === t.valor}
              onClick={() => setTieneArchivo(tieneArchivo === t.valor ? "" : t.valor)}
              className={chip(tieneArchivo === t.valor)}
            >
              <span className="block text-sm font-bold text-[#142033]"><T>{t.valor}</T></span>
              <span className="block text-xs text-[#6B675C]"><T>{t.detalle}</T></span>
            </button>
          ))}
        </div>

        {!prellenado && !conArchivo && tieneArchivo !== "Tengo archivo profesional" && <LeerFotoIA alLeer={llenarDesdeFoto} adjuntar={(f) => elegirArchivos([f])} />}

        {opcionArchivo && !opcionArchivo.pideArchivo && !(prellenado && conArchivo) && (
          <p className="rounded-xl bg-[#FFFFFF] px-4 py-3 text-sm text-[#40403A]">
            <T>{tieneArchivo === "Sólo tengo medidas"
              ? "Perfecto. Revisa las medidas, el material y la cantidad abajo; el taller te cotiza con eso y, si hace falta, te pide el dibujo."
              : "Sin problema. Descríbela lo mejor que puedas abajo (para qué sirve, medidas, dónde va). Los talleres que también diseñan te cotizan el diseño junto con la fabricación."}</T>
          </p>
        )}

        {archivoNoBajo && !conArchivo && (
          <p className="rounded-xl border border-[#E7E4DC] bg-[#FFFFFF] px-4 py-3 text-sm text-[#40403A]">
            <T>Tu diseño generado:</T>{" "}
            <a href={archivoNoBajo} target="_blank" rel="noopener" className="font-semibold text-[#C2560A] underline">{prellenado?.nombreArchivo || <T>Ver / descargar</T>}</a>
            <span className="block text-xs text-[#6B675C]"><T>No se pudo adjuntar solo. Descárgalo y súbelo aquí, o envía así: el enlace va en tu solicitud.</T></span>
          </p>
        )}

        {(archivoTraido || !opcionArchivo || opcionArchivo.pideArchivo) && (
          <div className="grid gap-2">
            {archivoTraido && (
              <label htmlFor="archivos" className="cursor-pointer justify-self-start text-sm font-semibold text-[#C2560A] hover:underline">
                <T>+ Agregar otro archivo</T>
              </label>
            )}
            <label
              htmlFor="archivos"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                elegirArchivos(e.dataTransfer.files)
              }}
              className={`${archivoTraido ? "hidden" : "flex"} cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-[#D9D5CA] bg-[#FFFFFF] px-4 py-6 text-center hover:border-[#C2560A]`}
            >
              <span className="text-sm font-bold text-[#142033]"><T>Sube tu archivo o fotos</T></span>
              <span className="text-xs text-[#6B675C]">
                <T>DXF, DWG, SVG, AI, PDF, STL, STEP, fotos o ZIP · hasta</T> {MAX_ARCHIVOS} <T>archivos de</T> {MAX_MB_ARCHIVO} <T>MB</T>
              </span>
              <span className="mt-2 rounded-lg bg-[#142033] px-4 py-2 text-xs font-semibold text-white"><T>Elegir archivos</T></span>
            </label>
            <input
              ref={entrada}
              id="archivos"
              type="file"
              multiple
              accept={EXTENSIONES_ARCHIVO.join(",")}
              className="sr-only"
              onChange={(e) => elegirArchivos(e.target.files)}
            />
            {archivos.length > 0 && (
              <ul className="grid gap-2">
                {archivos.map((a) => (
                  <li key={a.id} className="min-w-0 max-w-full overflow-hidden rounded-xl border border-[#E7E4DC] text-sm">
                    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2">
                    <span className="min-w-0 flex-1 basis-40">
                      <span className="block break-all font-semibold text-[#142033] sm:truncate"><T>{a.nombre}</T></span>
                      {a.error ? (
                        <span className="block text-xs text-[#B3261E]">
                          <T>{a.error}</T>
                          {a.archivo && (
                            <button type="button" onClick={() => subirPendiente(a.id, a.archivo!)} className="ml-2 min-h-[32px] rounded-lg border border-[#B3261E] px-2 font-semibold"><T>Reintentar</T></button>
                          )}
                        </span>
                      ) : a.subido ? (
                        <span className="block text-xs text-[#2E7D32]"><T>Listo ·</T> {pesoLegible(a.tamano)}</span>
                      ) : (
                        <span className="mt-1 block h-1.5 overflow-hidden rounded bg-[#FFFFFF]">
                          <span className="block h-full bg-[#C2560A] transition-all" style={{ width: `${a.avance}%` }} />
                        </span>
                      )}
                    </span>
                    {a.geo && !a.error && (
                      <span className="hidden shrink-0 rounded-lg bg-[#FFFFFF] px-2 py-1 text-xs font-semibold text-[#142033] sm:block">📐 <T>{a.geo}</T></span>
                    )}
                    {!a.error && (
                      <select
                        aria-label={`Quién ve ${a.nombre}`}
                        value={a.soloElegido ? "elegido" : "todos"}
                        onChange={(e) => setArchivos((xs) => xs.map((x) => (x.id === a.id ? { ...x, soloElegido: e.target.value === "elegido" } : x)))}
                        className="w-full min-w-0 max-w-full rounded-lg sm:w-auto sm:max-w-[46%] sm:shrink-0 border border-[#E7E4DC] bg-white px-2 py-1 text-xs text-[#142033]"
                      >
                        <option value="todos">Lo ven los talleres que cotizan</option>
                        <option value="elegido">Sólo el taller que elija</option>
                      </select>
                    )}
                    {a.cad && !a.error && (
                      <button
                        type="button"
                        onClick={() => setArchivos((xs) => xs.map((x) => (x.id === a.id ? { ...x, verCad: !x.verCad } : x)))}
                        className="text-xs font-semibold text-[#C2560A] hover:underline"
                      >
                        <T>{a.verCad ? "Ocultar" : "Ver pieza"}</T>
                      </button>
                    )}
                    <button type="button" onClick={() => quitar(a.id)} className="text-xs font-semibold text-[#6B675C] hover:text-[#B3261E]">
                      <T>Quitar</T>
                    </button>
                    </div>
                    {a.cad && a.verCad && !a.error && (
                      <div className="min-w-0 max-w-full overflow-hidden break-words px-3 pb-3">
                        <VisorCad geo={a.cad} alto={240} />
                        <p className="mt-1 text-xs text-[#6B675C]"><T>Revisa que sea la pieza correcta: así la verá el taller al cotizar.</T></p>
                        <div className="mt-2">
                          <RevisionArchivo geo={a.cad} proceso={procesoDe(procesoElegido())} espesor_mm={espesorDeMaterial(prellenado?.material)} textosDeAnotacion={prellenado?.desde === "cajas"} />
                        </div>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <p className="text-xs text-[#6B675C]">
              <T>Tus archivos se guardan en un almacenamiento privado: los descargan sólo los talleres que pueden cotizar tu trabajo,
              según los permisos que elijas, y en tu solicitud ves quién los descargó. Se borran</T> {DIAS_CONSERVACION_ARCHIVOS} <T>días
              después de que se cierra.</T>
            </p>
          </div>
        )}
      </fieldset>

      {/* 3. Detalles */}
      <fieldset className="grid gap-3">
        <legend className={PASO}>
          <span className={NUM}>3</span> <T>Detalles de la pieza</T>
        </legend>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={ETIQUETA} htmlFor="descripcion"><T>Comentarios: describe tu pieza o proyecto *</T></label>
            <textarea
              id="descripcion"
              name="descripcion"
              required
              minLength={10}
              maxLength={3000}
              rows={3}
              placeholder="Ej. 50 letreros de MDF de 30 x 20 cm con el logo grabado, para la entrada de una tienda"
              defaultValue={
                prellenado?.descripcion
                  ? prellenado.descripcion
                  : prellenado
                  ? `Pieza diseñada con las herramientas de HETNA: ${prellenado.pieza}${prellenado.medidas ? `, ${prellenado.medidas}` : ""}${prellenado.material ? `, en ${prellenado.material}` : ""}.${prellenado.texto ? ` Texto personalizado: «${prellenado.texto}».` : ""}${linea3d(prellenado) ? ` ${linea3d(prellenado)}` : ""}${prellenado.archivos?.length || prellenado.archivo ? " El archivo de corte va adjunto; sólo necesito que la corten." : ""}`
                  : descripcionInicial
                  ? `Busco: ${descripcionInicial.slice(0, 200)}. `
                  : undefined
              }
              className="max-h-40 w-full resize-y rounded-xl border border-[#E7E4DC] bg-white p-3 text-sm text-[#142033] outline-none focus:border-[#C2560A]"
            />
          </div>
          <div>
            <label className={ETIQUETA} htmlFor="material"><T>Material</T>{!archivoMedido && !pideDibujo && <span className="text-[#B3261E]"> *</span>}</label>
            <input id="material" name="material" className={CAMPO} onChange={() => avisarPieza()} placeholder={/impresi[oó]n 3d/i.test(`${prellenado?.proceso || ""} ${servicioInicial || ""}`) ? "PLA, PETG, ABS, resina…" : "MDF 6 mm, acrílico, acero, aluminio…"} defaultValue={prellenado?.material ?? materialInicial} />
          </div>
          <div>
            <label className={ETIQUETA} htmlFor="cantidad"><T>Cantidad</T></label>
            <input ref={cantidadRef} id="cantidad" name="cantidad" className={CAMPO} placeholder="Ej. 1 pieza, 50 piezas" defaultValue={prellenado ? prellenado.cantidad || "1 pieza" : undefined} onChange={(e) => { setCantidadTexto(e.target.value); avisarPieza(e.target.value) }} />
          </div>
          <div>
            <label className={ETIQUETA} htmlFor="medidas"><T>{archivoMedido ? "Medidas" : "Medidas: largo × ancho × espesor"}</T>{!archivoMedido && !pideDibujo && <span className="text-[#B3261E]"> *</span>}</label>
            <input ref={medidasRef} id="medidas" name="medidas" className={CAMPO} placeholder="Ej. 30 x 20 cm, espesor 6 mm" defaultValue={prellenado?.medidas} aria-required={!archivoMedido && !pideDibujo} />
            {!archivoMedido && (
              <>
                <span className="mt-1 block text-xs text-[#6B675C]"><T>Con medidas exactas el taller te da un precio real, no al tanteo. De una foto sola no se pueden sacar.</T></span>
                <label className="mt-1.5 flex cursor-pointer items-start gap-2 text-[13px] text-[#142033]">
                  <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#C2560A]" checked={pideDibujo} onChange={(e) => setPideDibujo(e.target.checked)} />
                  <span><T>No sé las medidas: necesito que el taller me haga el dibujo con medidas antes de fabricar</T></span>
                </label>
              </>
            )}
          </div>
          <div>
            <label className={ETIQUETA} htmlFor="servicio"><T>Proceso (si lo sabes)</T></label>
            <select
              id="servicio"
              name="servicio"
              className={CAMPO}
              // El comentario que escribió el estimado sigue al proceso elegido
              // (ronda 4: decía "en Router CNC" con Maquinado elegido)
              onChange={(e) => {
                const desc = document.getElementById("descripcion") as HTMLTextAreaElement | null
                if (desc) desc.value = descripcionConProceso(desc.value, e.target.value)
              }}
              defaultValue={servicioInicial && SERVICIOS.includes(servicioInicial) ? servicioInicial : prellenado?.proceso && SERVICIOS.includes(prellenado.proceso) ? prellenado.proceso : ""}
            >
              <option value="">No sé, que me recomienden</option>
              {/* Ronda 12: desde la calculadora de router llegaba "Corte CNC" y no se reconocía */}
              {SERVICIOS.map((s) => (
                <option key={s} value={s}>{s === "Corte CNC" ? "Corte CNC (router)" : s}</option>
              ))}
            </select>
          </div>
          {/* Sin archivo medible (foto, boceto o nada): lo que el taller necesita saber y la
              imagen no dice. Opcional; va al final de la descripción (textoDatosTecnicos). */}
          {!archivoMedido && (
            <fieldset className="sm:col-span-2 rounded-xl border border-[#E7E4DC] bg-[#FBFAF7] p-4">
              <legend className="px-1 text-sm font-bold text-[#142033]"><T>Datos para que el taller cotice bien (opcional)</T></legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={ETIQUETA} htmlFor="dt_material_de"><T>¿Quién pone el material?</T></label>
                  <select id="dt_material_de" name="dt_material_de" className={CAMPO} defaultValue="">
                    <option value="">Selecciona</option>
                    {QUIEN_MATERIAL.map((x) => <option key={x} value={x}>{x}</option>)}
                  </select>
                </div>
                <div>
                  <label className={ETIQUETA} htmlFor="dt_lugar"><T>¿Dónde va a estar la pieza?</T></label>
                  <select id="dt_lugar" name="dt_lugar" className={CAMPO} defaultValue="">
                    <option value="">Selecciona</option>
                    {DONDE_VA.map((x) => <option key={x} value={x}>{x}</option>)}
                  </select>
                </div>
                <div>
                  <label className={ETIQUETA} htmlFor="dt_uso"><T>¿Para qué se usa?</T></label>
                  <input id="dt_uso" name="dt_uso" className={CAMPO} maxLength={160} placeholder="Ej. decoración, soporte que carga 20 kg, pieza de máquina" />
                </div>
                <div>
                  <label className={ETIQUETA} htmlFor="dt_detalles"><T>¿Lleva perforaciones, roscas, dobleces o grabado?</T></label>
                  <input id="dt_detalles" name="dt_detalles" className={CAMPO} maxLength={160} placeholder='Ej. 4 perforaciones de 1/4", logo grabado' />
                </div>
              </div>
            </fieldset>
          )}
          {/* Lo opcional, plegado: con todo abierto la solicitud después del estimado
              medía ~10 000 px en celular (prueba 2 con 20 celulares, dic 2026).
              Los campos plegados se envían igual. */}
          <details className="group sm:col-span-2 rounded-xl border border-[#E7E4DC] bg-white" open={necesidad === "Producción por volumen"}>
            <summary className="cursor-pointer list-none px-4 py-3 text-sm font-bold text-[#142033]">
              <span className="text-[#C2560A] group-open:hidden">+ </span><span className="hidden text-[#C2560A] group-open:inline">− </span>
              <T>Más detalles (opcional): acabado, tolerancia, fecha, frecuencia, presupuesto</T>
            </summary>
            <div className="grid gap-4 px-4 pb-4 sm:grid-cols-2">
              <div>
                <label className={ETIQUETA} htmlFor="acabado"><T>Acabado</T></label>
                <select id="acabado" name="acabado" className={CAMPO} defaultValue={prellenado?.acabado && ACABADOS.includes(prellenado.acabado as (typeof ACABADOS)[number]) ? prellenado.acabado : ""}>
                  <option value="">Selecciona</option>
                  {ACABADOS.map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={ETIQUETA} htmlFor="tolerancia"><T>Tolerancia</T></label>
                <select id="tolerancia" name="tolerancia" className={CAMPO} defaultValue="">
                  <option value="">Selecciona</option>
                  {TOLERANCIAS.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={ETIQUETA} htmlFor="fecha"><T>¿Para cuándo lo necesitas?</T></label>
                <input
                  id="fecha"
                  name="fecha"
                  type="date"
                  lang="es-MX"
                  className={CAMPO}
                  defaultValue={prellenado?.fecha || undefined}
                  onChange={(e) => {
                    const [a, m, d] = e.target.value.split("-")
                    setFechaTexto(a && m && d ? `${d}/${m}/${a}` : "")
                  }}
                />
                {fechaTexto && <span className="mt-1 block text-xs text-[#6B675C]"><T>Elegiste el</T> {fechaTexto} <T>(día/mes/año)</T></span>}
              </div>
              <div>
                <label className={ETIQUETA} htmlFor="frecuencia"><T>¿Cada cuánto lo necesitas?</T></label>
                <select id="frecuencia" name="frecuencia" className={CAMPO} defaultValue="">
                  <option value="">Selecciona</option>
                  <option>Una sola vez</option>
                  <option>Cada mes</option>
                  <option>Producción recurrente</option>
                </select>
              </div>
              <div>
                <label className={ETIQUETA} htmlFor="presupuesto"><T>Presupuesto aproximado (opcional)</T></label>
                <input id="presupuesto" name="presupuesto" className={CAMPO} placeholder="Ej. $3,000 MXN" />
              </div>
              <div className="sm:col-span-2">
                <label className={ETIQUETA} htmlFor="archivo_url"><T>¿Tus archivos están en la nube? Pega la liga (opcional)</T></label>
                <input
                  id="archivo_url"
                  name="archivo_url"
                  type="url"
                  className={CAMPO}
                  placeholder="Google Drive, Dropbox o WeTransfer"
                />
              </div>
              {/* «Que HETNA elija por mí» (lib/hetna-elige en el backend). Sólo si la solicitud es abierta a varios talleres */}
              {(!taller || abiertaOtros) && (
                <div className="sm:col-span-2 rounded-xl border border-[#E7E4DC] bg-[#FFFFFF] p-3">
                  <label className="flex items-start gap-2 text-sm text-[#40403A]">
                    <input type="checkbox" name="hetna_elige" value="1" className="mt-1 accent-[#C2560A]" onChange={(e) => setEligeHetna(e.target.checked)} />
                    <span>
                      <b className="text-[#142033]"><T>Que HETNA elija por mí.</T></b> <T>Cuando lleguen propuestas, te mandamos la que mejor equilibra precio, tiempo y
                      cumplimiento del taller. Tú sólo confirmas y pagas.</T>
                    </span>
                  </label>
                  {eligeHetna && (
                    <div className="mt-2 pl-6">
                      <label className={ETIQUETA} htmlFor="tope_precio"><T>Lo más que quieres pagar (opcional, los talleres no lo ven)</T></label>
                      <input id="tope_precio" name="tope_precio" inputMode="numeric" className={CAMPO} placeholder="Ej. 3000" />
                    </div>
                  )}
                </div>
              )}
              {/* Empresas (estrategia 2.4): orden de compra y factura con los datos de Mi empresa */}
              <div>
                <label className={ETIQUETA} htmlFor="orden_compra"><T>Orden de compra (opcional)</T></label>
                <input id="orden_compra" name="orden_compra" className={CAMPO} maxLength={60} placeholder="Ej. OC-2026-0154" />
              </div>
            </div>
          </details>
        </div>
      </fieldset>

      {/* 4. Entrega y contacto */}
      <fieldset className="grid gap-3">
        <legend className={PASO}>
          <span className={NUM}>4</span> <T>Entrega y contacto</T>
        </legend>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          {/* Ronda 13 (Marisol): el nombre va primero y marcado como obligatorio */}
          <div>
            <label className={ETIQUETA} htmlFor="nombre"><T>Tu nombre *</T></label>
            <input id="nombre" name="nombre" required className={CAMPO} autoComplete="name" />
          </div>
          <div>
            <label className={ETIQUETA} htmlFor="cp"><T>Código postal de entrega</T></label>
            <input id="cp" name="cp" className={CAMPO} inputMode="numeric" placeholder="5 dígitos" value={cp} onChange={(e) => cambiarCp(e.target.value)} autoComplete="postal-code" />
            <span className="mt-1 block text-xs text-[#6B675C]"><T>{avisoCp || (enEua ? "ZIP de 5 dígitos." : "Con él te mostramos los talleres más cercanos.")}</T></span>
          </div>
          <div>
            <label className={ETIQUETA} htmlFor="ciudad"><T>Ciudad de entrega</T></label>
            <input id="ciudad" name="ciudad" className={CAMPO} autoComplete="address-level2" value={ciudad} onChange={(e) => setCiudad(e.target.value)} />
          </div>
          <div>
            <label className={ETIQUETA} htmlFor="estado_mx"><T>Estado</T></label>
            {enEua ? (
              <input id="estado_mx" name="estado_mx" className={CAMPO} autoComplete="address-level1" value={estadoMx} onChange={(e) => setEstadoMx(e.target.value)} />
            ) : (
              <select id="estado_mx" name="estado_mx" className={CAMPO} value={estadoMx} onChange={(e) => setEstadoMx(e.target.value)}>
                <option value="">Selecciona</option>
                {ESTADOS.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            )}
          </div>
          {enEua && <AvisoEnvioFueraMexico className="sm:col-span-2" />}
          <div>
            <label className={ETIQUETA} htmlFor="acepta_envio"><T>¿Aceptas envío por paquetería?</T></label>
            <select id="acepta_envio" name="acepta_envio" className={CAMPO} defaultValue="Sí">
              <option>Sí</option>
              <option value="No">No, prefiero recoger o que me lo entreguen</option>
            </select>
          </div>
          <div>
            <label className={ETIQUETA} htmlFor="empresa"><T>Empresa (opcional)</T></label>
            <input id="empresa" name="empresa" className={CAMPO} autoComplete="organization" />
          </div>
          <div>
            <label className={ETIQUETA} htmlFor="email"><T>Correo *</T></label>
            <input id="email" name="email" type="email" required className={CAMPO} autoComplete="email" />
            <span className="mt-1 block text-xs text-[#6B675C]"><T>Ahí te llega la liga para ver y comparar propuestas.</T></span>
          </div>
          <div>
            <label className={ETIQUETA} htmlFor="whatsapp"><T>WhatsApp</T></label>
            <input id="whatsapp" name="whatsapp" type="tel" className={CAMPO} autoComplete="tel" placeholder={enEua ? "+1 10 digits" : "10 dígitos"} defaultValue={enEua ? "+1 " : undefined} />
            <span className="mt-1 block text-xs text-[#6B675C]"><T>Para avisarte más rápido si falta algún dato.</T></span>
          </div>
          {taller && (
            <label className="flex items-start gap-2 text-sm text-[#40403A] sm:col-span-2">
              <input type="checkbox" name="abierta" value="1" checked={abiertaOtros} onChange={(e) => setAbiertaOtros(e.target.checked)} className="mt-1 accent-[#C2560A]" />
              <T>También quiero recibir propuestas de otros talleres de la red para comparar.</T>
            </label>
          )}
          {/* Factura a la vista (ronda 5). Va DESPUÉS del contacto: al marcarla, sus campos
              empujaban el CP y lo que se escribía caía en el RFC (ronda 7, Raúl) */}
              {!conSesion && !enUs && (
            <div className="sm:col-span-2 rounded-xl border border-[#E7E4DC] bg-[#FFFFFF] p-3">
              {/* Ronda 21 (raul): la casilla de 13 px no respondía al primer toque; toda la fila es tocable */}
              <label className="flex min-h-[44px] cursor-pointer items-start gap-3 py-1 text-sm text-[#40403A]">
                <input type="checkbox" checked={facturaInvitado} style={{ width: 22, height: 22 }} onChange={(e) => setFacturaInvitado(e.target.checked)} className="mt-1 accent-[#C2560A]" />
                <span>
                  <b className="text-[#142033]"><T>Necesito factura (CFDI)</T></b>{" "}
                  <T>La emite el taller que haga tu trabajo con los datos que pongas aquí.</T>
                </span>
              </label>
              {facturaInvitado && (
                <div className="mt-2 grid gap-3 pl-6 sm:grid-cols-2">
                  <div>
                    {/* Ronda 10: con factura marcada, RFC y razón social ya no dicen "opcional" */}
                    <label className={ETIQUETA} htmlFor="rfc"><T>RFC *</T></label>
                    <input id="rfc" name="rfc" required className={CAMPO} maxLength={13} autoComplete="off" autoCapitalize="characters" placeholder="XAXX010101000" aria-describedby="rfc-aviso" onChange={(e) => setRfc(e.target.value)} />
                    {/* Aviso, no bloquea: el RFC es opcional (ronda 7, Raúl: aceptaba "64000") */}
                    {rfc.trim() && !rfcValido(rfc) && (
                      <span id="rfc-aviso" className="mt-1 block text-xs text-[#8A4B00]"><T>Revisa el RFC: son 12 caracteres (empresa) o 13 (persona), por ejemplo XAXX010101000.</T></span>
                    )}
                  </div>
                  <div>
                    <label className={ETIQUETA} htmlFor="razon_social"><T>Razón social *</T></label>
                    <input id="razon_social" name="razon_social" required className={CAMPO} maxLength={160} autoComplete="organization" />
                  </div>
                  {/* CFDI 4.0: régimen, uso y CP fiscal son obligatorios (ronda 13, Luis y Raúl) */}
                  <div>
                    <label className={ETIQUETA} htmlFor="regimen_fiscal"><T>Régimen fiscal *</T></label>
                    <select id="regimen_fiscal" name="regimen_fiscal" required className={CAMPO} defaultValue="">
                      <option value=""><T>Selecciona</T></option>
                      {REGIMENES_FISCALES.map((r) => <option key={r} value={r}>{r}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={ETIQUETA} htmlFor="uso_cfdi"><T>Uso de CFDI *</T></label>
                    <select id="uso_cfdi" name="uso_cfdi" required className={CAMPO} defaultValue="">
                      <option value=""><T>Selecciona</T></option>
                      {USOS_CFDI.map((u) => <option key={u} value={u}>{u}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={ETIQUETA} htmlFor="cp_fiscal"><T>CP fiscal *</T></label>
                    <input id="cp_fiscal" name="cp_fiscal" required pattern="[0-9]{5}" className={CAMPO} inputMode="numeric" maxLength={5} autoComplete="off" placeholder="5 dígitos" />
                  </div>
                </div>
              )}
            </div>
          )}
          {conSesion && !enUs && (
            <div className="sm:col-span-2 rounded-xl border border-[#E7E4DC] bg-[#FFFFFF] p-3">
              <label className="flex items-start gap-2 text-sm text-[#40403A]">
                <input type="checkbox" name="con_factura" value="1" className="mt-1 accent-[#C2560A]" />
                <span>
                  <T>Necesito factura (CFDI) con los datos de</T><T>{" "}</T>
                  <a href="/mx/user/empresa" target="_blank" className="font-semibold text-[#C2560A] underline"><T>Mi empresa</T></a>
                  <T>. La emite el taller que haga tu trabajo.</T>
                </span>
              </label>
            </div>
          )}
          {!conSesion && !corta && cajaCuenta}
          <input type="text" name="sitio_web" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
        </div>
      </fieldset>

      {/* 5. Privacidad (Licitaciones 3.0). Con solicitud corta (ya trae estimado o
          servicio) va plegada junto con la cuenta: la solicitud medía de 4,000 a
          7,000 px en celular (ronda 3). Plegada se envía igual, con lo de siempre. */}
      {corta ? (
        <details className="group rounded-xl border border-[#E7E4DC] bg-white">
          <summary className="cursor-pointer list-none px-4 py-3 text-sm font-bold text-[#142033]">
            <span className="text-[#C2560A] group-open:hidden">+ </span><span className="hidden text-[#C2560A] group-open:inline">− </span>
            <T>Más opciones (opcional): privacidad, acuerdo de confidencialidad, redes, licitación y cuenta</T>
          </summary>
          <div className="grid gap-4 px-4 pb-4">
            <PrivacidadSolicitud dirigida={!!taller && !abiertaOtros} estado={estadoMx} />
            {!conSesion && cajaCuenta}
          </div>
        </details>
      ) : (
        <fieldset className="grid gap-3">
          <legend className={PASO}>
            <span className={NUM}>5</span> <T>Privacidad: tú decides qué se ve</T>
          </legend>
          <div className="mt-3">
            <PrivacidadSolicitud dirigida={!!taller && !abiertaOtros} estado={estadoMx} />
          </div>
        </fieldset>
      )}

      {/* Ronda 11 (Beto, Raúl): el estimado se repite junto al botón final */}
      {resumenEstimado && (
        <p className="m-0 rounded-xl border border-[#142033] bg-white px-3 py-2 text-[14px] font-semibold text-[#142033]" data-testid="resumen-estimado">
          <T>Tu estimado:</T> {resumenEstimado}
        </p>
      )}
      {/* Ronda 10: a quién llega, junto al botón (antes sólo en la lista de talleres) */}
      <p className="m-0 rounded-xl bg-[#FFFFFF] px-3 py-2 text-[13px] text-[#40403A]" data-testid="se-enviara-a">
        <b className="text-[#142033]"><T>Se enviará a:</T></b>{" "}
        {taller ? (
          <><T>{nombreTaller || "este taller"}</T>{abiertaOtros ? <T> y a otros talleres verificados de la red</T> : null}.</>
        ) : (
          <><T>los talleres verificados de la red que hacen este trabajo</T>{enEua ? <>. The shops are in Mexico; shipping to the US is confirmed in the proposal</> : <>{estadoMx ? <>, <T>y, si hay en tu estado, primero los de</T> <T>{estadoMx}</T></> : null}. <T>Si no hay taller en tu zona, HETNA puede fabricarlo y enviártelo.</T></>}</>
        )}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={estado === "enviando" || subiendo}
          className="rounded-xl bg-[#C2560A] px-6 py-3 font-semibold text-white hover:brightness-110 disabled:opacity-60"
        >
          <T>{estado === "enviando"
            ? "Enviando…"
            : subiendo
              ? "Subiendo archivos…"
              : taller
                ? "Solicitar cotización"
                : "Enviar y recibir propuestas"}</T>
        </button>
        <span className="text-xs text-[#6B675C]">
          <T>Es gratis y sin compromiso. Tu correo y WhatsApp sólo los ve HETNA: los talleres reciben lo que tú permitas en la privacidad, nunca tus datos sin tu autorización.</T>
        </span>
      </div>
      <AceptaTerminos />
      {estado === "error" && <p className="text-sm text-[#B3261E]"><T>{mensaje}</T></p>}
    </form>
    </>
  )
}
