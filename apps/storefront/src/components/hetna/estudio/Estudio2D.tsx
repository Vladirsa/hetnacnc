"use client"

// Pantalla común de los generadores nuevos del 2D Studio (celosías, bisagra
// viva, QR, rebanado y los que sigan):
//
//   ┌ panel ─────────┐┌ vista: ajustar · acercar · alejar ───────────────┐
//   │ título         ││                                                   │
//   │ controles      ││        dibujo en mm (rueda = zoom, arrastra)      │
//   │ descargar      ││                                                   │
//   └────────────────┘└ barra: ancho × alto · trazos · largo de corte ───┘
//
// La herramienta sólo arma el Dibujo (lib/generador/geo2d); aquí se ve, se
// mide y se descarga en DXF, SVG o PDF, o se manda a cotizar o a fabricar.
import { T } from "@/components/hetna/i18n/Idioma"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useParams } from "next/navigation"
import dynamic from "next/dynamic"

import { Aviso, Boton, Interruptor, Seccion } from "@/components/hetna/estudio3d/Controles"
import { anidar, hojasComoDibujo, separarPiezas } from "@/lib/generador/anidado"
import { type PedidoPrecio, PrecioEstudio } from "@/components/hetna/estudio/PrecioEstudio"
import { MandarDisenoCorreo } from "@/components/hetna/estudio/MandarDisenoCorreo"
import { type ContextoCotizacion, mandarAFabricar, precioMDF, procesoDeServicio } from "@/lib/generador/aCotizador"
import { cajaDibujo, largoCorte } from "@/lib/generador/geo2d"
import { dibujoDXF, dibujoSVG, type Dibujo } from "@/lib/generador/vectores"
import { capaFinal } from "@/lib/generador/capas"
import { compensarKerf, type Maquina2D, materialDeTexto, materialFab, revisar } from "@/lib/generador/fabricacion"
import { RevisionFabricacion } from "@/components/hetna/estudio/RevisionFabricacion"
import { CAPA_OPERACION, dibujoPorOperacion, esDeRouter, MAQUINA_INICIO, velocidadesDe } from "@/lib/generador/simulacion"
import { BotonesCam } from "@/components/hetna/generador/BotonesCam"
import { useTemaClaro, useTinta } from "@/lib/hetna/tema-estudio"
import { ReglaMm } from "@/components/hetna/estudio/ReglaMm"
import { SelectorCama } from "@/components/hetna/estudio3d/SelectorCama"
import { cabePlano, camaPara, useCamaElegida } from "@/lib/hetna/cama-elegida"
import { CAMAS_PLANAS } from "@/lib/hetna/mesa-3d"

// marcar: línea de guía que se raya (no se corta), p. ej. dónde va la capa de arriba en el mapa topográfico
const COLORES: Record<string, string> = { corte: "#FF7A2E", grabado: "#5FA8F5", interior: "#FFB067", doblez: "#5FA8F5", marcar: "#9BE3B8", hoja: "#3A4658", guia: "#3A4658", texto: "#9BE3B8" }

function descargar(nombre: string, contenido: string, tipo: string) {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }))
  const a = document.createElement("a")
  a.href = url
  a.download = nombre
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const f = (x: number) => String(Math.round(x * 100) / 100)

// Simulación del corte con capas: se carga al abrir su pestaña
const SimulacionCorte = dynamic(() => import("@/components/hetna/estudio/SimulacionCorte"), {
  ssr: false,
  loading: () => <div className="grid flex-1 place-items-center p-6 text-[14px] text-[#8A97AB]">Preparando la simulación…</div>,
})
// colores de capa en el DXF cuando se descarga por operación
const ACI_OPERACION = Object.fromEntries(Object.values(CAPA_OPERACION).map((c) => [c.capa, c.aci]))
// el orden de corte no depende de las velocidades: con las de referencia basta
const VEL_REFERENCIA = velocidadesDe(MAQUINA_INICIO)

// Hojas comunes para "Acomodar en hojas" (mm)
const HOJAS = [
  { nombre: "Láser 600 × 400", ancho: 600, alto: 400 },
  { nombre: "Láser 900 × 600", ancho: 900, alto: 600 },
  { nombre: "Láser 1300 × 900", ancho: 1300, alto: 900 },
  { nombre: "MDF 1220 × 2440", ancho: 2440, alto: 1220 },
]

export function Estudio2D({
  titulo,
  acento,
  subtitulo,
  icono,
  panel,
  dibujo: dibujoOriginal,
  archivo,
  avisos = [],
  datos = [],
  pieza,
  material,
  cotizar,
  precio,
  sinHojas = false,
  descargas,
  vacio,
  vista3D,
  nombre3D = "Armado 3D",
  plano,
  sinAcomodo = false,
  renombrarCapa,
  stl,
  camBloqueado,
  alCotizar,
  medidasFabricar,
  cantidadFabricar,
  textoFabricar,
  kerfPropio = false,
}: {
  titulo: string
  acento?: string
  subtitulo: string
  icono: React.ReactNode
  panel: React.ReactNode
  dibujo: Dibujo | null
  // nombre del archivo sin extensión
  archivo: string
  avisos?: string[]
  datos?: [string, string][]
  // para Fabrícamelo (texto que lee el taller, no una clave del Cotizador)
  pieza: string
  // texto personalizado del diseño (nombres, letrero): viaja a la solicitud en ?texto=
  textoFabricar?: string
  /** la herramienta ya descuenta el kerf en sus medidas (no se ofrece compensarlo otra vez) */
  kerfPropio?: boolean
  material?: string
  // servicio, tipo y material (claves del Cotizador) ya elegidos en la
  // herramienta: el Cotizador abre con ellos y Fabrícamelo con el servicio
  cotizar?: ContextoCotizacion
  // precio aproximado en vivo del trabajo (si la herramienta sabe servicio y material)
  precio?: PedidoPrecio
  // las líneas de "hoja" no se exportan
  sinHojas?: boolean
  // reemplaza los botones de descarga (p. ej. descarga con créditos); recibe la función que exporta
  descargas?: (exportar: (tipo: "dxf" | "svg" | "pdf") => void) => React.ReactNode
  // mensaje cuando todavía no hay dibujo
  vacio?: React.ReactNode
  // vista del objeto armado: si viene, es la vista principal y el 2D queda en otra pestaña
  vista3D?: React.ReactNode
  // nombre de la pestaña de la vista 3D
  nombre3D?: string
  // plano técnico (pestaña aparte), p. ej. el de los engranes
  plano?: React.ReactNode
  // la herramienta trae su propio acomodo en hojas (se oculta el de aquí)
  sinAcomodo?: boolean
  // nombre de capa en el archivo (plantillas del cliente para su CAM)
  renombrarCapa?: (capa: string) => string
  // si la pieza también sale en 3D, se puede mandar al Laboratorio CAM 3-5 ejes
  stl?: () => ArrayBuffer | null | Promise<ArrayBuffer | null>
  // mensaje cuando todavía no se puede mandar al CAM (p. ej. falta pagar la descarga)
  camBloqueado?: string
  // la herramienta manda su propio paquete al Cotizador (p. ej. muebles: cada pieza
  // con su cantidad en vez del acomodo entero como una sola pieza; ronda 5)
  alCotizar?: () => void
  /** Medidas reales de lo diseñado (p. ej. el mueble), en vez de las hojas del acomodo */
  medidasFabricar?: string
  /** Cantidad de piezas, p. ej. "14 piezas" */
  cantidadFabricar?: string
}) {
  // herramienta: el slug de /disenar/[herramienta], para "Mándamelo por correo"
  // (el servidor rechaza un slug que no está en su lista)
  const { locale, herramienta: herramientaSlug } = useParams<{ locale: string; herramienta?: string }>()
  const cajaRef = useRef<HTMLDivElement>(null)
  const [vista, setVista] = useState<{ x: number; y: number; k: number }>({ x: 0, y: 0, k: 1 })
  // dedos (o ratón) sobre la vista: uno arrastra, dos hacen zoom
  const punteros = useRef(new Map<number, { x: number; y: number }>())
  const gesto = useRef<{ dist: number; k: number; cx: number; cy: number; vx: number; vy: number } | null>(null)
  const vistaRef = useRef(vista)
  vistaRef.current = vista
  const [aviso, setAviso] = useState("")
  const [pestana, setPestana] = useState<"3d" | "2d" | "plano" | "sim">(vista3D ? "3d" : "2d")

  // ---- Acomodar en hojas: las piezas del dibujo, con copias, en hojas de
  // material (mismo motor que la herramienta Anidado). Sirve para saber
  // cuántas hojas se necesitan y para cotizar.
  const [acomodo, setAcomodo] = useState(false)
  const [hojaSel, setHojaSel] = useState(0)
  const [copias, setCopias] = useState(1)
  const anidado = useMemo(() => {
    if (!acomodo || !dibujoOriginal) return null
    const limpio = { ...dibujoOriginal, trazos: dibujoOriginal.trazos.filter((t) => t.capa !== "hoja" && t.capa !== "guia") }
    if (!limpio.trazos.length) return null
    const partes = separarPiezas(limpio)
    return anidar(
      partes.map((d, i) => ({ id: `p${i}`, nombre: `Pieza ${i + 1}`, dibujo: d, cantidad: copias })),
      { hoja: HOJAS[hojaSel], separacion: 3, margen: 5, girar: true }
    )
  }, [acomodo, dibujoOriginal, hojaSel, copias])
  const dibujo = useMemo<Dibujo | null>(() => {
    if (!anidado || !anidado.hojas.length) return dibujoOriginal
    const d = hojasComoDibujo(anidado, HOJAS[hojaSel], 40)
    return { ...d, trazos: d.trazos.map((t) => ({ ...t, capa: t.capa === "HOJA" ? "hoja" : t.capa === "CORTE" ? "corte" : t.capa })) }
  }, [anidado, dibujoOriginal, hojaSel])

  const paraExportar = useMemo(() => {
    if (!dibujo) return null
    return { ...dibujo, trazos: dibujo.trazos.filter((t) => t.capa !== "hoja" && t.capa !== "guia" && !(sinHojas && t.capa === "hoja")) }
  }, [dibujo, sinHojas])

  // Simulación del corte: sólo para trabajos de láser (no con barrenos o ranuras de router)
  const conSimulacion = !!paraExportar?.trazos.length && !esDeRouter(paraExportar)
  const en3D = !!vista3D && pestana === "3d"
  const enPlano = !!plano && pestana === "plano"
  const enSim = conSimulacion && pestana === "sim"
  const pestanas: ["3d" | "2d" | "plano" | "sim", string][] = [
    ...(vista3D ? [["3d", nombre3D] as ["3d", string]] : []),
    ["2d", vista3D ? "Piezas 2D" : "Vista 2D"],
    ...(plano ? [["plano", "Plano técnico"] as ["plano", string]] : []),
    ...(conSimulacion ? [["sim", "Simulación"] as ["sim", string]] : []),
  ]
  // descargar en el orden de la simulación con capas CORTE / GRABADO / MARCADO (no si la
  // herramienta pone sus propios nombres de capa)
  const capasPropias = !!renombrarCapa || !!paraExportar?.trazos.some((t) => t.capa.includes("@"))
  const [porOperacion, setPorOperacion] = useState(false)
  const usarOperacion = porOperacion && !capasPropias && conSimulacion

  // ---- Revisión para fabricar (lib/generador/fabricacion): material, zonas
  // delgadas, agujeros chicos, holgura y compensación de kerf
  const maquina2D: Maquina2D = cotizar?.servicio === "router" || (paraExportar ? esDeRouter(paraExportar) : false) ? "router" : "laser"
  const [fab, setFab] = useState(() => materialDeTexto(material))
  useEffect(() => setFab(materialDeTexto(material)), [material])
  const [kerf, setKerf] = useState(() => materialFab(materialDeTexto(material).id).kerf)
  const [compensar, setCompensar] = useState(false)
  const [verZonas, setVerZonas] = useState(false)
  const usarKerf = compensar && maquina2D === "laser" && !kerfPropio && !/l[aá]mina|acero|alumin|metal/i.test(material || "")
  // lámina de metal (plasma, fibra): sus reglas son otras; la revisión es para madera, acrílico y cartón
  const esMetal = /l[aá]mina|acero|alumin|metal/i.test(material || "")
  const revision = useMemo(
    () => (!esMetal && paraExportar && paraExportar.trazos.length ? revisar(paraExportar, { material: fab.id, espesor: fab.espesor, maquina: maquina2D }) : null),
    [paraExportar, fab, maquina2D, esMetal],
  )
  // lo que va al archivo: kerf compensado (si se pidió) y capas con el nombre final
  const conCapas = useCallback(
    (base: Dibujo) =>
      usarOperacion ? dibujoPorOperacion(base, VEL_REFERENCIA) : { ...base, trazos: base.trazos.map((t) => ({ ...t, capa: renombrarCapa ? renombrarCapa(t.capa) : capaFinal(t.capa) })) },
    [renombrarCapa, usarOperacion],
  )
  const alArchivo = useMemo(() => (paraExportar ? conCapas(usarKerf ? compensarKerf(paraExportar, kerf) : paraExportar) : null), [paraExportar, conCapas, usarKerf, kerf])
  // al taller va sin compensar: el taller aplica el kerf de su máquina
  const alTaller = useMemo(() => (paraExportar ? (usarKerf ? conCapas(paraExportar) : alArchivo) : null), [paraExportar, usarKerf, conCapas, alArchivo])
  const dxf = (d: Dibujo) => dibujoDXF(d, usarOperacion ? ACI_OPERACION : undefined)
  const b = useMemo(() => (dibujo && dibujo.trazos.length ? cajaDibujo(dibujo.trazos) : null), [dibujo])
  const medidas = useMemo(() => (paraExportar && paraExportar.trazos.length ? cajaDibujo(paraExportar.trazos) : null), [paraExportar])
  // Precio en vivo: lo que dice la herramienta más las medidas de UNA pieza del
  // dibujo (sin acomodo); con acomodo en hojas, por las copias pedidas
  // Sin precio propio, referencia en MDF (el grueso que diga `material`, o 3 mm) en la
  // máquina del contexto: Fabrícamelo de adornos y otros generadores no daba ninguna
  // cifra (ronda 11, Ana).
  const precioUsado = useMemo<PedidoPrecio | undefined>(() => {
    if (precio) return precio
    if (material && !/mdf|madera|triplay/i.test(material)) return undefined
    const mm = Number(/(\d+(?:\.\d+)?)\s*mm/i.exec(material || "")?.[1]) || 3
    const p = precioMDF(cotizar?.servicio === "router" ? "router" : "laser", mm)
    return { servicio: p.servicio, material: p.material }
  }, [precio, material, cotizar?.servicio])
  const entradaPrecio = useMemo(() => {
    const precio = precioUsado
    if (!precio || !dibujoOriginal) return null
    const corte = dibujoOriginal.trazos.filter((t) => t.capa === "corte")
    if (!corte.length) return null
    const b = cajaDibujo(corte)
    return {
      servicio: precio.servicio,
      material: precio.material,
      calibre: precio.calibre,
      ancho: Math.round(precio.anchoMm ?? b.x1 - b.x0) / 10,
      largo: Math.round(precio.largoMm ?? b.y1 - b.y0) / 10,
      cantidad: Math.max(1, Math.round((precio.cantidad ?? 1) * (acomodo ? copias : 1))),
      corte_mm: Math.round(precio.corte_mm ?? largoCorte(corte)),
      // un perforado por contorno cerrado que no es el de afuera
      perforaciones: precio.perforaciones ?? Math.max(0, corte.filter((t) => t.cerrado).length - 1),
    }
  }, [precioUsado, dibujoOriginal, acomodo, copias])
  const largo = useMemo(() => (paraExportar ? largoCorte(paraExportar.trazos.filter((t) => t.capa !== "grabado" && !t.capa.startsWith("BARRENO") && !t.capa.startsWith("CANTO") && t.capa !== "ETIQUETA" && !t.capa.startsWith("RANURA"))) : 0), [paraExportar])

  // Al cambiar el tamaño del dibujo, se vuelve a ajustar a la vista
  const clave = b ? `${Math.round(b.x1 - b.x0)}x${Math.round(b.y1 - b.y0)}` : ""
  useEffect(() => setVista({ x: 0, y: 0, k: 1 }), [clave])

  // trazos más oscuros si el fondo es blanco (botón ☀️/🌙 de la barra)
  const tinta = useTinta()
  const claro = useTemaClaro()
  // cuadrícula con regla en mm detrás del dibujo (0 en la esquina de abajo a la izquierda del dibujo)
  const [regla, setRegla] = useState(true)
  const svg = useMemo(() => {
    if (!dibujo || !b) return null
    const mar = Math.max(b.x1 - b.x0, b.y1 - b.y0) * 0.06 + 2
    const W = b.x1 - b.x0 + 2 * mar
    const H = b.y1 - b.y0 + 2 * mar
    const X = (x: number) => f(x - b.x0 + mar)
    const Y = (y: number) => f(H - mar - (y - b.y0))
    const camino = (pts: [number, number][], cerrado: boolean) => pts.map(([x, y], j) => `${j ? "L" : "M"}${X(x)} ${Y(y)}`).join("") + (cerrado ? "Z" : "")
    // Lo grabado se rellena como una sola figura (par-impar): así los huecos
    // de un contorno se ven vacíos, como quedarán grabados.
    const grabado = dibujo.trazos.filter((t) => t.capa === "grabado" && t.cerrado)
    const paths = [
      grabado.length ? (
        <path key="grabado" d={grabado.map((t) => camino(t.pts, true)).join("")} fill={tinta(COLORES.grabado) + "88"} stroke={tinta(COLORES.grabado)} strokeWidth={1} vectorEffect="non-scaling-stroke" fillRule="evenodd" />
      ) : null,
      ...dibujo.trazos
        .filter((t) => !(t.capa === "grabado" && t.cerrado))
        .map((t, i) => {
          const col = COLORES[t.capa] || (t.capa === "ETIQUETA" ? "#9BE3B8" : t.capa.startsWith("RANURA") ? "#F5C451" : t.capa.startsWith("BARRENO") ? (t.capa.includes("_ABAJO") ? "#B58CFF" : "#5FA8F5") : t.capa.startsWith("CANTO") ? "#9BE3B8" : COLORES.corte)
          return <path key={i} d={camino(t.pts, t.cerrado)} fill="none" stroke={tinta(col)} strokeWidth={t.capa === "hoja" ? 1 : 1.3} vectorEffect="non-scaling-stroke" strokeDasharray={t.capa === "doblez" || t.capa === "guia" || t.capa === "marcar" ? "6 4" : undefined} />
        }),
    ]
    // zonas por revisar (sólo sobre el dibujo original, no sobre el acomodo en hojas)
    const marcas =
      verZonas && revision && !acomodo
        ? [...revision.delgadas, ...revision.chicos].map((z, i) => {
            const r = Math.max(z.ancho, z.alto) / 2 + Math.max(2, (b.x1 - b.x0) * 0.01)
            // el círculo ayuda a encontrar zonas chicas; una zona grande ya se ve sola
            const chica = Math.max(z.ancho, z.alto) < 0.15 * Math.max(b.x1 - b.x0, b.y1 - b.y0)
            return (
              <g key={`z${i}`}>
                <path d={camino(z.contorno, true)} fill="#E5484D" fillOpacity={0.55} stroke="none" />
                {chica && <circle cx={X(z.x)} cy={Y(z.y)} r={f(r)} fill="none" stroke="#E5484D" strokeWidth={2} vectorEffect="non-scaling-stroke" />}
              </g>
            )
          })
        : []
    return { W, H, paths: [...paths, ...marcas], mar, ancho: b.x1 - b.x0, alto: b.y1 - b.y0 }
  }, [dibujo, b, tinta, verZonas, revision, acomodo])

  // (memorizada: no se vuelve a armar en cada arrastre o zoom)
  const reglaSvg = useMemo(() => (svg && regla ? <ReglaMm W={svg.W} H={svg.H} mar={svg.mar} ancho={svg.ancho} alto={svg.alto} claro={claro} /> : null), [svg, regla, claro])

  const exportar = (tipo: "dxf" | "svg" | "pdf") => {
    if (!alArchivo?.trazos.length) return
    if (tipo === "dxf") return descargar(`${archivo}.dxf`, dxf(alArchivo), "application/dxf")
    if (tipo === "svg") return descargar(`${archivo}.svg`, dibujoSVG(alArchivo, "corte"), "image/svg+xml")
    const w = window.open("", "_blank")
    if (!w) return setAviso("Permite las ventanas emergentes para imprimir el PDF.")
    w.document.write(
      `<!doctype html><title>${archivo}</title><style>@page{margin:5mm}body{margin:0}</style>` +
        `<p style="font:12px sans-serif">Imprime al 100% (sin "ajustar a la página"). Medidas en mm.</p>` +
        dibujoSVG(alArchivo, "corte"),
    )
    w.document.close()
    w.focus()
    setTimeout(() => w.print(), 300)
  }

  // Zoom hacia un punto de la vista (px desde su centro): lo que está bajo
  // el cursor o entre los dedos se queda en su lugar.
  const zoomEn = (k: number, px: number, py: number, base = vistaRef.current) => {
    const nk = Math.min(40, Math.max(0.3, k))
    const r = nk / base.k
    setVista({ k: nk, x: px - (px - base.x) * r, y: py - (py - base.y) * r })
  }
  const desdeCentro = (x: number, y: number) => {
    const c = cajaRef.current?.getBoundingClientRect()
    return c ? [x - c.left - c.width / 2, y - c.top - c.height / 2] : [0, 0]
  }

  // La rueda va con un oyente no pasivo: así hace zoom sin mover la página
  useEffect(() => {
    const el = cajaRef.current
    if (!el) return
    const onRueda = (e: WheelEvent) => {
      e.preventDefault()
      const [px, py] = desdeCentro(e.clientX, e.clientY)
      const v = vistaRef.current
      zoomEn(v.k * Math.pow(1.0018, -e.deltaY), px, py)
    }
    el.addEventListener("wheel", onRueda, { passive: false })
    return () => el.removeEventListener("wheel", onRueda)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const empezarGesto = () => {
    const ps = [...punteros.current.values()]
    const v = vistaRef.current
    if (ps.length >= 2) {
      const [a, b] = ps
      const [cx, cy] = desdeCentro((a.x + b.x) / 2, (a.y + b.y) / 2)
      gesto.current = { dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, k: v.k, cx, cy, vx: v.x, vy: v.y }
    } else if (ps.length === 1) {
      gesto.current = { dist: 0, k: v.k, cx: ps[0].x, cy: ps[0].y, vx: v.x, vy: v.y }
    } else gesto.current = null
  }

  const ancho = medidas ? medidas.x1 - medidas.x0 : 0
  const alto = medidas ? medidas.y1 - medidas.y0 : 0
  // ¿cabe en la cama? (la misma cama elegida en todos los visores; en automático, láser o CNC,
  // que es donde se cortan los dibujos planos)
  const elegida = useCamaElegida()
  const cama2D = useMemo(() => {
    if (!medidas) return null
    const { cama, auto } = camaPara(elegida, { x: ancho, y: alto, z: 0 }, CAMAS_PLANAS)
    return { auto, cabe: cabePlano(cama, ancho, alto) }
  }, [medidas, ancho, alto, elegida])

  return (
    <div className="flex min-h-[calc(100dvh-3.5rem)] flex-col bg-[#0D1015] text-white lg:flex-row">
      <aside className="order-2 flex w-full flex-col gap-4 [&_button]:scroll-mt-[40vh] [&_select]:scroll-mt-[40vh] border-t border-[#1F2937] lg:order-none lg:border-t-0 bg-[#111722] p-4 lg:sticky lg:top-[var(--alto-barra,3.5rem)] lg:max-h-[calc(100dvh-var(--alto-barra,3.5rem))] lg:w-[300px] lg:shrink-0 lg:overflow-y-auto lg:border-b-0 lg:border-r xl:w-[330px]">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] bg-[#C2560A]/20 text-[#F28A3C]">{icono}</span>
          <div className="min-w-0">
            <h1 className="m-0 text-[16px] font-bold">
              <T>{titulo}</T> {acento && <span className="text-[#F28A3C]">{acento}</span>}
            </h1>
            <p className="m-0 text-[12px] text-[#8A97AB]"><T>{subtitulo}</T></p>
          </div>
        </div>

        {panel}

        {avisos.map((a) => (
          <Aviso key={a}>{a}</Aviso>
        ))}
      </aside>

      {/* En el celular la vista va arriba y fija: se ve cada cambio del panel */}
      {/* Ronda 21 (kevin): la vista fija de 34vh tapaba «Maquinar en CAM 2D» y la cama al bajar; más baja en el celular */}
      <section className={`order-1 flex flex-col bg-[#0D1015] lg:static lg:order-none lg:h-auto lg:max-h-none lg:min-h-[60vh] lg:min-w-0 lg:flex-1 ${enSim ? "relative" : "sticky top-14 z-10 h-[26vh] max-h-[230px] sm:h-[34vh] sm:max-h-[300px]"}`}>
        <div className="flex items-center gap-1 overflow-x-auto border-b border-[#1F2937] bg-[#0F141C] px-3 py-2 text-[12.5px] text-[#8A97AB]">
          {pestanas.length > 1 ? (
            <div className="mr-auto flex gap-1" role="tablist">
              {pestanas.map(([id, t]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={pestana === id}
                  onClick={() => setPestana(id)}
                  className={`whitespace-nowrap rounded-[7px] px-2.5 py-1 font-semibold ${pestana === id ? "bg-[#1C2431] text-white ring-1 ring-[#C2560A]" : "text-[#8A97AB] hover:text-white"}`}
                >
                  <T>{t}</T>
                </button>
              ))}
            </div>
          ) : (
            <span className="mr-auto font-semibold text-[#C9D2E0]"><T>Vista 2D</T></span>
          )}
          {!en3D && !enPlano && !enSim && (
            <button type="button" onClick={() => setRegla((r) => !r)} aria-pressed={regla} className="whitespace-nowrap rounded-[7px] px-2.5 py-1 hover:bg-[#1C2431] hover:text-white">
              <T>{regla ? "Ocultar regla" : "Regla mm"}</T>
            </button>
          )}
          {(en3D || enPlano || enSim ? [] : [
            ["Ajustar", () => setVista({ x: 0, y: 0, k: 1 })],
            ["Acercar", () => zoomEn(vista.k * 1.3, 0, 0)],
            ["Alejar", () => zoomEn(vista.k / 1.3, 0, 0)],
          ]).map(([t, fn]) => (
            <button key={t as string} type="button" onClick={fn as () => void} className="whitespace-nowrap rounded-[7px] px-2.5 py-1 hover:bg-[#1C2431] hover:text-white">
              <T>{t as string}</T>
            </button>
          ))}
        </div>
        {en3D && <div className="relative flex min-h-0 flex-1 flex-col">{vista3D}</div>}
        {enPlano && <div className="relative flex min-h-0 flex-1 flex-col">{plano}</div>}
        {enSim && paraExportar && (
          <SimulacionCorte dibujo={paraExportar} material={material} porOperacion={porOperacion} cambiarPorOperacion={setPorOperacion} bloqueado={capasPropias} precio={entradaPrecio} />
        )}
        <div
          ref={cajaRef}
          className={`hoja-estudio relative flex-1 cursor-grab touch-none select-none overflow-hidden active:cursor-grabbing ${en3D || enPlano || enSim ? "hidden" : ""}`}
          onPointerDown={(e) => {
            ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
            punteros.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
            empezarGesto()
          }}
          onPointerMove={(e) => {
            if (!punteros.current.has(e.pointerId)) return
            punteros.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
            const g = gesto.current
            if (!g) return
            const ps = [...punteros.current.values()]
            if (ps.length >= 2 && g.dist) {
              const [a, b] = ps
              const base = { k: g.k, x: g.vx, y: g.vy }
              const [cx, cy] = desdeCentro((a.x + b.x) / 2, (a.y + b.y) / 2)
              const nk = Math.min(40, Math.max(0.3, (g.k * Math.hypot(a.x - b.x, a.y - b.y)) / g.dist))
              const r = nk / base.k
              setVista({ k: nk, x: cx - (g.cx - base.x) * r, y: cy - (g.cy - base.y) * r })
            } else if (ps.length === 1) {
              setVista({ ...vistaRef.current, x: g.vx + ps[0].x - g.cx, y: g.vy + ps[0].y - g.cy })
            }
          }}
          onPointerUp={(e) => {
            punteros.current.delete(e.pointerId)
            empezarGesto()
          }}
          onPointerCancel={(e) => {
            punteros.current.delete(e.pointerId)
            empezarGesto()
          }}
          onDoubleClick={() => setVista({ x: 0, y: 0, k: 1 })}
        >
          {svg ? (
            <svg
              viewBox={`0 0 ${f(svg.W)} ${f(svg.H)}`}
              className="absolute inset-0 h-full w-full p-6"
              style={{ transform: `translate(${vista.x}px, ${vista.y}px) scale(${vista.k})`, transformOrigin: "center" }}
              role="img"
              aria-label={`Vista previa: ${titulo}`}
            >
              {reglaSvg}
              {svg.paths}
            </svg>
          ) : (
            <div className="absolute inset-0 grid place-items-center p-6 text-center text-[14px] text-[#8A97AB]"><T>{vacio || "Ajusta los valores del panel."}</T></div>
          )}
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-1 border-t border-[#1F2937] bg-[#0F141C] px-4 py-2 text-[12.5px] text-[#8A97AB]">
          {medidas && (
            <span>
              <T>Medidas:</T> <b className="text-white">{Math.round(ancho * 10) / 10} × {Math.round(alto * 10) / 10} <T>mm</T></b>
            </span>
          )}
          {cama2D && (
            <SelectorCama elegida={elegida} auto={cama2D.auto} className="text-[12.5px] text-[#8A97AB] [&_select]:text-white">
              <b className={cama2D.cabe ? "text-[#30A46C]" : "text-[#E5484D]"}><T>{cama2D.cabe ? "Cabe" : "No cabe"}</T></b>
            </SelectorCama>
          )}
          {paraExportar && (
            <span>
              <T>Trazos:</T> <b className="text-white">{paraExportar.trazos.length}</b>
            </span>
          )}
          {largo > 0 && (
            <span>
              <T>Corte:</T> <b className="text-white"><T>{largo >= 1000 ? `${(largo / 1000).toFixed(2)} m` : `${Math.round(largo)} mm`}</T></b>
            </span>
          )}
          {datos.map(([t, v]) => (
            <span key={t}>
              {t}: <b className="text-white">{v}</b>
            </span>
          ))}
        </div>
      </section>

      {/* Derecha (computadora): exportar y fabricar, como el panel de salida de un
          programa de dibujo. En el celular va después de los parámetros, como antes. */}
      <aside
        aria-label="Exportar y fabricar"
        className="order-3 flex w-full flex-col gap-4 [&_button]:scroll-mt-[40vh] [&_select]:scroll-mt-[40vh] bg-[#111722] px-4 pb-4 lg:order-none lg:sticky lg:top-[var(--alto-barra,3.5rem)] lg:max-h-[calc(100dvh-var(--alto-barra,3.5rem))] lg:w-[280px] lg:shrink-0 lg:overflow-y-auto lg:border-l lg:border-[#1F2937] lg:pt-4 xl:w-[300px]"
      >
        <h2 className="m-0 hidden text-[12px] font-bold uppercase tracking-wide text-[#8A97AB] lg:block"><T>Exportar y fabricar</T></h2>
        {aviso && <Aviso tipo="error">{aviso}</Aviso>}

        <section className={`flex flex-col gap-2 rounded-[12px] border border-[#1F2937] bg-[#0F151E] p-3 ${sinAcomodo ? "hidden" : ""}`}>
          <Interruptor etiqueta="Acomodar en hojas" activo={acomodo} cambiar={setAcomodo} />
          {acomodo && (
            <>
              <div className="grid grid-cols-2 gap-1.5">
                {HOJAS.map((h, i) => (
                  <button
                    key={h.nombre}
                    type="button"
                    aria-pressed={hojaSel === i}
                    onClick={() => setHojaSel(i)}
                    className={`rounded-[8px] px-2 py-1.5 text-[11.5px] font-semibold ${hojaSel === i ? "bg-[#243045] text-white ring-1 ring-[#C2560A]" : "bg-[#1C2431] text-[#C9D2E0] hover:bg-[#243045]"}`}
                  >
                    {h.nombre}
                  </button>
                ))}
              </div>
              <label className="flex items-center justify-between gap-2 text-[12.5px] text-[#C9D2E0]">
                <T>Copias de cada pieza</T>
                <span className="flex items-center rounded-[8px] bg-[#1C2431]">
                  <button type="button" aria-label="Menos copias" onClick={() => setCopias((c) => Math.max(1, c - 1))} className="px-2.5 py-1 text-[15px] hover:text-white">−</button>
                  <span className="w-8 text-center font-semibold text-white">{copias}</span>
                  <button type="button" aria-label="Más copias" onClick={() => setCopias((c) => Math.min(200, c + 1))} className="px-2.5 py-1 text-[15px] hover:text-white">+</button>
                </span>
              </label>
              {anidado && (
                <p className="m-0 rounded-[8px] bg-[#C2560A]/10 px-2.5 py-2 text-[12px] leading-snug text-[#F2D29B]">
                  {anidado.totalPiezas} <T>piezas en</T> <b className="text-white">{anidado.hojas.length} <T>{anidado.hojas.length === 1 ? "hoja" : "hojas"}</T></b> <T>de</T> {HOJAS[hojaSel].nombre.replace(/^\S+ /, "")} <T>mm · aprovechamiento</T><T>{" "}</T>
                  <b className="text-white">{Math.round(anidado.aprovechamiento * 100)}%</b>
                  {anidado.noCaben.length > 0 && <span className="mt-1 block text-[#F6B8AE]"><T>No caben en esta hoja:</T> <T>{anidado.noCaben.slice(0, 3).join(", ")}</T><T>. Elige una hoja más grande.</T></span>}
                </p>
              )}
            </>
          )}
        </section>

        {revision && (
          <RevisionFabricacion
            revision={revision}
            maquina={maquina2D}
            kerfPropio={kerfPropio}
            compensar={compensar}
            cambiarCompensar={setCompensar}
            kerf={kerf}
            cambiarKerf={setKerf}
            cambiarMaterial={(id) => {
              setFab((x) => ({ ...x, id }))
              setKerf(materialFab(id).kerf)
            }}
            cambiarEspesor={(espesor) => setFab((x) => ({ ...x, espesor }))}
            verZonas={verZonas}
            cambiarVerZonas={(v) => {
              setVerZonas(v)
              if (v) setPestana("2d")
            }}
            enAcomodo={acomodo}
          />
        )}
        <Seccion titulo="Descargar" nota={descargas ? undefined : "Gratis, sin cuenta · no gasta créditos."}>
          {descargas ? (
            descargas(exportar)
          ) : (
            <div className="flex gap-2">
              <Boton tipo="primario" onClick={() => exportar("dxf")}><T>DXF</T></Boton>
              <Boton onClick={() => exportar("svg")}><T>SVG</T></Boton>
              <Boton onClick={() => exportar("pdf")}><T>PDF</T></Boton>
            </div>
          )}
          {usarKerf && (
            <p className="m-0 flex flex-wrap items-center gap-x-2 text-[12px] text-[#8A97AB]">
              <T>{`Con kerf compensado (${kerf} mm).`}</T>
              <button type="button" onClick={() => setCompensar(false)} className="font-semibold text-[#F28A3C] hover:underline">
                <T>Quitar</T>
              </button>
            </p>
          )}
          {usarOperacion && (
            <p className="m-0 flex flex-wrap items-center gap-x-2 text-[12px] text-[#8A97AB]">
              <T>En el orden de la simulación, con capas CORTE · GRABADO · MARCADO.</T>
              <button type="button" onClick={() => setPorOperacion(false)} className="font-semibold text-[#F28A3C] hover:underline">
                <T>Quitar</T>
              </button>
            </p>
          )}
        </Seccion>
        <Seccion titulo="¿No tienes máquina?" nota="Un taller de HETNA te lo corta y te lo manda.">
          {entradaPrecio && <PrecioEstudio entrada={entradaPrecio} unidad={precioUsado?.unidad} />}
          <div className="flex gap-2">
            <Boton
              tipo="verde"
              onClick={() => {
                if (!paraExportar?.trazos.length) return
                const medidasTxt = medidasFabricar || (anidado?.hojas.length
                  ? `${anidado.hojas.length} ${anidado.hojas.length === 1 ? "hoja" : "hojas"} de ${HOJAS[hojaSel].ancho} × ${HOJAS[hojaSel].alto} mm (${anidado.totalPiezas} piezas, ${Math.round(anidado.aprovechamiento * 100)}% aprovechado)`
                  : `${Math.round(ancho)} × ${Math.round(alto)} mm`)
                if (!mandarAFabricar(`${archivo}.dxf`, dxf(alTaller!), locale, { pieza, texto: textoFabricar, medidas: medidasTxt, material, proceso: procesoDeServicio(cotizar?.servicio) || (precioUsado ? procesoDeServicio(precioUsado.servicio as ContextoCotizacion["servicio"]) : undefined), ...(cantidadFabricar ? { nota: `${pieza}. Cantidad: ${cantidadFabricar}.` } : {}) }))
                  setAviso("El archivo es muy grande para mandarlo así. Descárgalo y súbelo en la solicitud.")
              }}
            >
              <T>Mandar a fabricar</T>
            </Boton>
            <Boton
              onClick={() => {
                if (alCotizar) return alCotizar()
                if (!paraExportar?.trazos.length) return
                // Precio de cliente: la solicitud de /cotizar con medidas y piezas puestas
                // (antes abría la app del taller, con margen y "Mi taller").
                const medidasTxt = medidasFabricar || `${Math.round(ancho)} × ${Math.round(alto)} mm`
                if (!mandarAFabricar(`${archivo}.dxf`, dxf(alTaller!), locale, { pieza, texto: textoFabricar, medidas: medidasTxt, material, proceso: procesoDeServicio(cotizar?.servicio) || (precioUsado ? procesoDeServicio(precioUsado.servicio as ContextoCotizacion["servicio"]) : undefined), nota: `${pieza}. Medidas: ${medidasTxt}${cantidadFabricar ? `. Cantidad: ${cantidadFabricar}` : ""}. Quiero el precio del corte.` }))
                  setAviso("El archivo es muy grande para mandarlo así. Descárgalo y súbelo en la solicitud.")
              }}
            >
              <T>Cotizar</T>
            </Boton>
          </div>
          <p className="mt-2 text-[12px] text-[#5B6B82]">
            <T>Cotizar abre la solicitud con tus medidas y piezas puestas: los talleres de HETNA te mandan su precio para que compares.</T>
          </p>
          {herramientaSlug && (
            <MandarDisenoCorreo
              herramienta={herramientaSlug}
              archivo={archivo}
              servicio={procesoDeServicio(cotizar?.servicio)}
              // la descarga de pago no viaja por correo
              dxf={descargas || camBloqueado ? undefined : () => (alArchivo?.trazos.length ? dxf(alArchivo) : null)}
              precio={entradaPrecio}
            />
          )}
        </Seccion>
        {/* El CAM va después de fabricar: «Mandar a fabricar» y el precio quedaban escondidos bajo él (ronda 13, Kevin) */}
        <Seccion titulo="Maquinar en tu router o láser" nota="Se abre en el CAM de HETNA: eliges máquina y fresa y bajas el G-code.">
          {camBloqueado ? (
            <span className="text-[12px] text-[#8A97AB]">{camBloqueado}</span>
          ) : (
            <BotonesCam nombre={archivo} dxf={() => (alArchivo?.trazos.length ? dxf(alArchivo) : null)} stl={stl} />
          )}
        </Seccion>
        <p className="m-0 mt-auto text-[11.5px] text-[#5B6880]"><T>Todo se calcula en tu navegador. Medidas en milímetros.</T></p>
      </aside>

    </div>
  )
}

