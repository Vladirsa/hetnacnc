"use client"

import { mensajeAmable } from "@/lib/hetna/accion-vieja"
import { T as Tr } from "@/components/hetna/i18n/Idioma"
import { T, useT } from "@/components/hetna/i18n/Idioma"
import { useEffect, useMemo, useRef, useState } from "react"
import dynamic from "next/dynamic"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { FORMATOS, rutaArchivo, type ArgCajas, type EsquemaCajas } from "@/lib/hetna/cajas"
import { BloquePublicidad } from "./BloquePublicidad"
import { SimulacionPropia, useFabricacion, VistaZonas } from "@/components/hetna/estudio/FabricacionPropia"
import { BarraDeshacer, VistaMedir } from "@/components/hetna/estudio/VistaMedir"
import { leerSVG } from "@/lib/generador/vectores"

// Interfaz HETNA para un generador de Boxes.py, dentro del 2D Studio oscuro
// (mismo aspecto que la caja con juntas): parámetros a la izquierda, plano de
// corte a la derecha con zoom y arrastre, y descargas y "Fabrícamelo" fijos al
// pie del panel. En el celular el plano va arriba y fijo.
// La vista previa es el SVG que devuelve disenar/cajas/archivo/generar; se
// vuelve a pedir medio segundo después del último cambio. Boxes.py sólo da
// planos 2D: aquí no hay vista 3D.

type Valores = Record<string, string | number | boolean>

// Presets de material: espesor típico y kerf sugerido (mm)
const MATERIALES = [
  { nombre: "MDF 3 mm", thickness: 3, burn: 0.1 },
  { nombre: "MDF 6 mm", thickness: 6, burn: 0.12 },
  { nombre: "MDF 9 mm", thickness: 9, burn: 0.15 },
  { nombre: "Triplay 6 mm", thickness: 6, burn: 0.15 },
  { nombre: "Acrílico 3 mm", thickness: 3, burn: 0.08 },
  { nombre: "Acrílico 5 mm", thickness: 5, burn: 0.1 },
]

const inicial = (e: EsquemaCajas): Valores => {
  const v: Valores = {}
  for (const g of e.grupos) for (const a of g.args) if (a.default !== null && a.default !== undefined) v[a.nombre] = a.default as string | number | boolean
  return v
}

// Sólo va en la liga lo que difiere del valor de fábrica: Boxes.py usa ese
// mismo valor cuando no lo recibe. Con las 82 medidas de UniversalBox la liga
// pasaba de 1,700 caracteres y el servidor respondía 502 (dic 2026).
const aQuery = (v: Valores, base: Valores = {}) => {
  const q = new URLSearchParams()
  for (const [k, x] of Object.entries(v)) {
    if (k in base && String(x) === String(base[k])) continue
    q.set(k, typeof x === "boolean" ? (x ? "1" : "0") : String(x))
  }
  return q
}

// three.js sólo se descarga al abrir la pestaña Vista 3D
const Piezas3D = dynamic(() => import("./Piezas3D"), {
  ssr: false,
  loading: () => <div className="absolute inset-0 grid place-items-center text-[14px] text-[#8A97AB]"><T>Cargando la vista 3D…</T></div>,
})

// Todos los formatos que entrega Boxes.py, con para qué sirve cada uno
const FORMATOS_TODOS: { id: string; nombre: string; para: string; ext: string; nota?: string }[] = [
  { id: "dxf", nombre: "DXF", para: "Router CNC, plasma, Aspire, Fusion, VCarve y la mayoría de los programas.", ext: "dxf" },
  { id: "svg", nombre: "SVG", para: "Láser con Inkscape, Illustrator o RDWorks.", ext: "svg" },
  { id: "lbrn2", nombre: "LightBurn", para: "Abre directo en LightBurn, con capas listas.", ext: "lbrn2" },
  { id: "pdf", nombre: "PDF", para: "Imprimir a escala 100% o mandar a un taller.", ext: "pdf" },
  { id: "plt", nombre: "PLT (HPGL)", para: "Plotter de corte de vinil o cartón y algunos láseres.", ext: "plt" },
  { id: "ps", nombre: "PostScript", para: "Programas de imprenta y algunos plotters.", ext: "ps" },
  { id: "svg_Ponoko", nombre: "SVG Ponoko", para: "Formato del servicio de corte Ponoko.", ext: "svg" },
  {
    id: "gcode",
    nombre: "G-code",
    para: "G-code genérico en pulgadas, sin encendido de láser ni husillo.",
    ext: "gcode",
    nota: "Revísalo antes de usar. Para tu máquina, mejor DXF a G-code de HETNA.",
  },
]


// Otros diseños a la mano (los tipos de makercase y la caja propia en 3D)
const OTROS: { id: string; nombre: string }[] = [
  { id: "SlidingLidBox", nombre: "Tapa corrediza" },
  { id: "HingeBox", nombre: "Con bisagra" },
  { id: "SlidingDrawer", nombre: "Cajonera" },
  { id: "TypeTray", nombre: "Divisiones a medida" },
  { id: "StackableBin", nombre: "Apilable" },
  { id: "RegularBox", nombre: "Poligonal" },
  { id: "FlexBox", nombre: "Curva" },
  { id: "TwoPiece", nombre: "Dos piezas" },
]

// Diseños del catálogo con una versión propia de HETNA (otro motor, mismas
// medidas) que sí se arma en 3D. No son estas mismas piezas armadas.
const VERSION_HETNA: Record<string, { tipo: string; texto: string }> = {
  SlidingDrawer: { tipo: "cajonera", texto: "Ver una cajonera armada en 3D (versión HETNA) →" },
  SlidingLidBox: { tipo: "corrediza", texto: "Ver una caja de tapa corrediza armada en 3D (versión HETNA) →" },
  HingeBox: { tipo: "bisagra", texto: "Ver una caja con bisagra armada en 3D (versión HETNA) →" },
  StackableBin: { tipo: "apilable", texto: "Ver un contenedor apilable armado en 3D (versión HETNA) →" },
  TypeTray: { tipo: "abierta", texto: "Ver un organizador con divisiones a medida en 3D (versión HETNA) →" },
  ClosedBox: { tipo: "cerrada", texto: "Ver una caja cerrada armada en 3D (versión HETNA) →" },
  OpenBox: { tipo: "abierta", texto: "Ver una caja abierta armada en 3D (versión HETNA) →" },
  TwoPiece: { tipo: "sobrepuesta", texto: "Ver una caja con tapa armada en 3D (versión HETNA) →" },
}

// Medidas que llegan en la liga (?x=&y=&h=&thickness=&outside=): sólo las
// que este generador tiene, para seguir con la caja que el usuario ya traía
const LLEGAN = ["x", "y", "h", "thickness", "outside"]

// Interruptor propio: importarlo de estudio3d/Controles metería three.js
// (~100 kB) en esta página, que no tiene vista 3D
const Interruptor = ({ etiqueta, activo, cambiar }: { etiqueta: string; activo: boolean; cambiar: (v: boolean) => void }) => (
  <button type="button" onClick={() => cambiar(!activo)} aria-pressed={activo} className="flex items-center justify-between gap-3 text-left">
    <span className="text-[13.5px] text-[#E6EBF2]"><T>{etiqueta}</T></span>
    <span className={`relative h-5 w-9 shrink-0 rounded-full transition ${activo ? "bg-[#C2560A]" : "bg-[#2B3648]"}`}>
      <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition ${activo ? "left-[18px]" : "left-0.5"}`} />
    </span>
  </button>
)

const campoOscuro =
  "w-full rounded-[8px] bg-[#1C2431] px-2.5 py-2 text-[14px] font-semibold text-white outline-none focus:ring-1 focus:ring-[#C2560A]"

const Campo = ({ a, valor, cambiar }: { a: ArgCajas; valor: string | number | boolean | undefined; cambiar: (v: string | number | boolean) => void }) => {
  const tr = useT()
  const id = `arg-${a.nombre}`
  if (a.tipo === "bool") return <Interruptor etiqueta={a.etiqueta} activo={Boolean(valor)} cambiar={cambiar} />
  if (a.opciones) {
    return (
      <label htmlFor={id} className="flex flex-col gap-1 text-[12.5px] text-[#C9D2E0]" title={a.ayuda && tr(a.ayuda)}>
        <T>{a.etiqueta}</T>
        <select id={id} value={String(valor ?? "")} onChange={(e) => cambiar(e.target.value)} className={campoOscuro + " text-ellipsis pr-8 text-[13px]"}>
          {a.opciones.map((o) => (
            // sin la letra de código de Boxes.py ("h Canto…" -> "Canto…")
            <option key={o.valor} value={o.valor} className="bg-[#1C2431]">
              {String(o.valor).length === 1 && String(o.nombre).startsWith(`${o.valor} `) ? tr(String(o.nombre).slice(2)) : tr(o.nombre)}
            </option>
          ))}
        </select>
      </label>
    )
  }
  const esNum = a.tipo === "int" || a.tipo === "float"
  return (
    <label htmlFor={id} className="flex min-w-0 flex-col gap-1 text-[12.5px] text-[#C9D2E0]" title={a.ayuda && tr(a.ayuda)}>
      <T>{a.etiqueta}</T>
      <input
        id={id}
        type="text"
        inputMode={esNum ? "decimal" : "text"}
        value={String(valor ?? "")}
        onChange={(e) => cambiar(esNum ? e.target.value.replace(",", ".") : e.target.value)}
        className={campoOscuro}
      />
    </label>
  )
}

const Boton = ({ href, children, tipo = "secundario", titulo, descarga }: { href: string; children: React.ReactNode; tipo?: "primario" | "secundario" | "verde"; titulo?: string; descarga?: boolean }) => (
  <a
    href={href}
    title={titulo}
    {...(descarga ? { download: true } : { target: "_blank", rel: "noopener noreferrer" })}
    className={`flex-1 rounded-[8px] px-2 py-2 text-center text-[13px] font-semibold text-white ${
      tipo === "primario" ? "bg-[#C2560A] hover:bg-[#A84A08]" : tipo === "verde" ? "bg-[#16794F] hover:bg-[#12623F]" : "bg-[#2B3648] hover:bg-[#344158]"
    }`}
  >
    {children}
  </a>
)

export const GeneradorCajas = ({ esquema, locale }: { esquema: EsquemaCajas; locale: string }) => {
  const tr = useT()
  const [valores, setValores] = useState<Valores>(() => inicial(esquema))
  const [material, setMaterial] = useState<string>("")
  const [vista, setVista] = useState<string>("")
  const [svgCrudo, setSvgCrudo] = useState<string>("") // tal cual sale, para la vista 3D
  const [pestana, setPestana] = useState<"plano" | "3d" | "medir" | "sim">("plano")
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [abiertos, setAbiertos] = useState<Record<number, boolean>>({ 0: true, 1: true })
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Medidas que trae la liga desde la caja con juntas u otro generador
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    const existen = new Set(esquema.grupos.flatMap((g) => g.args.map((a) => a.nombre)))
    const nuevos: Valores = {}
    for (const k of LLEGAN) {
      const v = q.get(k)
      if (v !== null && v !== "" && existen.has(k) && /^[0-9.]+$/.test(v)) nuevos[k] = k === "outside" ? v === "1" : v
    }
    // Lo demás que el usuario ya había cambiado (queda en la liga, abajo): al
    // volver de Fabrícamelo con "atrás" la caja sigue igual (ronda 10)
    const tipos = new Map(esquema.grupos.flatMap((g) => g.args.map((a) => [a.nombre, a] as const)))
    q.forEach((v, k) => {
      const a = tipos.get(k)
      if (!a || LLEGAN.includes(k) || v.length > 80) return
      if (a.tipo === "bool") nuevos[k] = v === "1"
      else if (a.opciones) { if (a.opciones.some((o) => String(o.valor) === v)) nuevos[k] = v }
      else if (a.tipo === "int" || a.tipo === "float") { if (/^-?[0-9.]+$/.test(v)) nuevos[k] = v }
      else nuevos[k] = v
    })
    const m = q.get("material")
    if (m && MATERIALES.some((x) => x.nombre === m)) setMaterial(m)
    if (Object.keys(nuevos).length) setValores((p) => ({ ...p, ...nuevos }))
  }, [esquema])

  // Lo que cambió respecto al diseño original se guarda en la liga, sin recargar
  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        const base = inicial(esquema)
        const q = new URLSearchParams()
        for (const [k, v] of Object.entries(valores)) {
          if (String(v) === String(base[k] ?? "")) continue
          q.set(k, typeof v === "boolean" ? (v ? "1" : "0") : String(v))
        }
        if (material) q.set("material", material)
        const qs = q.toString()
        window.history.replaceState(window.history.state, "", `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`)
      } catch {
        /* sin liga, el diseño se queda como esté */
      }
    }, 500)
    return () => window.clearTimeout(t)
  }, [valores, material, esquema])

  const query = useMemo(() => aQuery(valores, inicial(esquema)).toString(), [valores, esquema])

  // Vista previa en vivo (se espera medio segundo tras el último cambio)
  useEffect(() => {
    if (temporizador.current) clearTimeout(temporizador.current)
    temporizador.current = setTimeout(async () => {
      setCargando(true)
      setError(null)
      try {
        const r = await fetch(rutaArchivo(locale, "generar", esquema.id, `formato=svg&${query}`))
        if (!r.ok) {
          const j = await r.json().catch(() => ({}))
          throw new Error(j.error || "No se pudo generar con esos valores.")
        }
        // Sólo para verlo en el estudio oscuro: cortes en naranja, cortes
        // interiores en azul y líneas de grosor fijo en pantalla. Las descargas
        // no pasan por aquí: salen tal cual del servicio.
        const crudo = await r.text()
        setSvgCrudo(crudo)
        const svg = crudo
          .replace(/stroke="rgb\(0,0,0\)"/g, 'stroke="#FF7A2E"')
          .replace(/stroke="rgb\(0,0,255\)"/g, 'stroke="#5FA8F5"')
          .replace(/stroke-width="[^"]*"/g, 'stroke-width="1.3" vector-effect="non-scaling-stroke"')
        const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }))
        // suelta el plano anterior: si no, cada cambio deja uno en memoria
        setVista((viejo) => {
          if (viejo) URL.revokeObjectURL(viejo)
          return url
        })
      } catch (e) {
        setError(mensajeAmable(e, "No se pudo generar."))
      } finally {
        setCargando(false)
      }
    }, 500)
    return () => {
      if (temporizador.current) clearTimeout(temporizador.current)
    }
  }, [esquema.id, query, locale])

  // ---- Zoom y arrastre del plano (rueda, ratón, uno o dos dedos) ----
  const cajaRef = useRef<HTMLDivElement>(null)
  const [cam, setCam] = useState({ x: 0, y: 0, k: 1 })
  const camRef = useRef(cam)
  camRef.current = cam
  const punteros = useRef(new Map<number, { x: number; y: number }>())
  const gesto = useRef<{ dist: number; k: number; cx: number; cy: number; vx: number; vy: number } | null>(null)
  const desdeCentro = (x: number, y: number) => {
    const c = cajaRef.current?.getBoundingClientRect()
    return c ? [x - c.left - c.width / 2, y - c.top - c.height / 2] : [0, 0]
  }
  const zoomEn = (k: number, px: number, py: number) => {
    const b = camRef.current
    const nk = Math.min(40, Math.max(0.3, k))
    const r = nk / b.k
    setCam({ k: nk, x: px - (px - b.x) * r, y: py - (py - b.y) * r })
  }
  useEffect(() => {
    const el = cajaRef.current
    if (!el) return
    const onRueda = (e: WheelEvent) => {
      e.preventDefault()
      const [px, py] = desdeCentro(e.clientX, e.clientY)
      zoomEn(camRef.current.k * Math.pow(1.0018, -e.deltaY), px, py)
    }
    el.addEventListener("wheel", onRueda, { passive: false })
    return () => el.removeEventListener("wheel", onRueda)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const empezarGesto = () => {
    const ps = [...punteros.current.values()]
    const v = camRef.current
    if (ps.length >= 2) {
      const [a, b] = ps
      const [cx, cy] = desdeCentro((a.x + b.x) / 2, (a.y + b.y) / 2)
      gesto.current = { dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, k: v.k, cx, cy, vx: v.x, vy: v.y }
    } else if (ps.length === 1) gesto.current = { dist: 0, k: v.k, cx: ps[0].x, cy: ps[0].y, vx: v.x, vy: v.y }
    else gesto.current = null
  }

  const cambiar = (nombre: string) => (v: string | number | boolean) => setValores((p) => ({ ...p, [nombre]: v }))

  const elegirMaterial = (m: (typeof MATERIALES)[number]) => {
    setMaterial(m.nombre)
    setValores((p) => ({ ...p, thickness: m.thickness, burn: m.burn }))
  }

  // El plano como Dibujo (mm) para la simulación y la revisión para fabricar. El servicio ya
  // descuenta el kerf con «burn» del material: aquí no se compensa otra vez.
  const dibujoFab = useMemo(() => {
    if (!svgCrudo || error || typeof DOMParser === "undefined") return null
    try {
      const d = leerSVG(svgCrudo)
      return d.trazos.length ? d : null
    } catch {
      return null
    }
  }, [svgCrudo, error])
  const materialFab = material || `MDF ${Number(valores.thickness) || 3} mm`
  const fab = useFabricacion(dibujoFab, materialFab, { kerfPropio: true })
  useEffect(() => {
    if (fab.verZonas) setPestana("plano")
  }, [fab.verZonas])
  const medidas = ["x", "y", "h"].map((k) => valores[k]).filter((v) => v !== undefined && v !== "").join(" × ")
  const fabricar = `/${locale}/cotizar?${new URLSearchParams({
    desde: "cajas",
    // en español también desde /us: lo lee el taller
    pieza: esquema.nombreEs ?? esquema.nombre,
    medidas: medidas ? `${medidas} mm` : "",
    // sin material elegido: MDF del espesor puesto, para que el estimado de
    // /cotizar use un material de lista (decía "espesor 3 mm" y no daba precio)
    material: material || `MDF ${valores.thickness ?? 3} mm`,
    proceso: "Corte láser",
    cantidad: "1 caja",
    archivo: rutaArchivo(locale, "generar", esquema.id, `formato=dxf&${query}`),
  }).toString()}`
  // medidas para pasar a otro diseño
  const llevar = new URLSearchParams()
  for (const k of LLEGAN) if (valores[k] !== undefined && valores[k] !== "") llevar.set(k, typeof valores[k] === "boolean" ? (valores[k] ? "1" : "0") : String(valores[k]))
  const conMedidas = llevar.toString() ? `?${llevar.toString()}` : ""

  return (
    <div className="flex min-h-[calc(100dvh-3.5rem)] flex-col bg-[#0D1015] text-white lg:flex-row">
      <aside className="order-2 flex w-full flex-col gap-4 border-t border-[#1F2937] bg-[#111722] p-4 lg:sticky lg:top-[var(--alto-barra,3.5rem)] lg:order-none lg:max-h-[calc(100dvh-var(--alto-barra,3.5rem))] lg:w-[300px] lg:shrink-0 xl:w-[330px] lg:overflow-y-auto lg:border-r lg:border-t-0">
        <div className="flex flex-col gap-2">
          <LocalizedClientLink href="/disenar/caja-con-juntas" className="self-start text-[12px] font-semibold text-[#F28A3C] hover:underline">
            <T>← Caja con juntas (con vista 3D)</T>
          </LocalizedClientLink>
          {/* Diseños con una versión propia de HETNA armada en 3D */}
          {VERSION_HETNA[esquema.id] && (
            <LocalizedClientLink
              href={`/disenar/caja-con-juntas?tipo=${VERSION_HETNA[esquema.id].tipo}${llevar.toString() ? `&${llevar.toString()}` : ""}`}
              className="flex items-center gap-2 rounded-[10px] border border-[#C2560A]/60 bg-[#C2560A]/15 px-3 py-2 text-[12.5px] font-semibold text-white hover:border-[#F28A3C]"
            >
              <T>{VERSION_HETNA[esquema.id].texto}</T>
            </LocalizedClientLink>
          )}
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] bg-[#C2560A]/20 text-[#F28A3C]" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
                <path d="M12 2l9 5v10l-9 5-9-5V7z" />
                <path d="M12 22V12M21 7l-9 5-9-5" />
              </svg>
            </span>
            <div className="min-w-0">
              <h1 className="m-0 text-[16px] font-bold leading-tight"><Tr>{esquema.nombre}</Tr></h1>
              {/* Sin repetir el nombre cuando la descripción es igual (ronda 12, Paola) */}
              {(esquema.descripcion || "").trim().toLowerCase() !== esquema.nombre.trim().toLowerCase() && (
                <p className="m-0 text-[12px] text-[#8A97AB]"><Tr>{esquema.descripcion || "Caja para corte láser y router"}</Tr></p>
              )}
            </div>
          </div>
        </div>

        <section className="flex flex-col gap-2 rounded-[12px] border border-[#1F2937] bg-[#0F151E] p-3">
          <h2 className="m-0 text-[13px] font-bold"><T>Material</T></h2>
          <div className="flex flex-wrap gap-1.5">
            {MATERIALES.map((m) => (
              <button
                key={m.nombre}
                type="button"
                aria-pressed={material === m.nombre}
                onClick={() => elegirMaterial(m)}
                className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${material === m.nombre ? "bg-[#C2560A] text-white" : "bg-[#1C2431] text-[#C9D2E0] hover:bg-[#243045] hover:text-white"}`}
              >
                <Tr>{m.nombre}</Tr>
              </button>
            ))}
          </div>
          <p className="m-0 text-[11.5px] leading-snug text-[#8A97AB]"><T>Mide tu tablero con vernier y corrige el espesor abajo: el MDF &quot;de 3&quot; suele medir 2.7 a 2.9 mm.</T></p>
        </section>

        <form onSubmit={(e) => e.preventDefault()} className="flex flex-col gap-3">
          {esquema.grupos.map((g, i) => (
            <fieldset key={g.titulo} className="m-0 rounded-[12px] border border-[#1F2937] bg-[#0F151E] p-3">
              <legend className="sr-only"><T>{g.titulo}</T></legend>
              <button
                type="button"
                onClick={() => setAbiertos((p) => ({ ...p, [i]: !p[i] }))}
                className="flex w-full items-center justify-between text-left text-[13px] font-bold text-white"
                aria-expanded={Boolean(abiertos[i])}
              >
                <T>{g.titulo}</T>
                <span aria-hidden="true" className={`text-[#8A97AB] transition ${abiertos[i] ? "rotate-90" : ""}`}>
                  ▸
                </span>
              </button>
              {abiertos[i] && (
                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  {g.args.map((a) => (
                    <div key={a.nombre} className={a.tipo === "bool" || a.opciones || a.tipo === "texto" ? "col-span-2" : ""}>
                      <Campo a={a} valor={valores[a.nombre]} cambiar={cambiar(a.nombre)} />
                    </div>
                  ))}
                </div>
              )}
            </fieldset>
          ))}
        </form>

        <section className="flex flex-col gap-2">
          <h2 className="m-0 text-[11.5px] font-bold uppercase tracking-wide text-[#8A97AB]"><T>Otros diseños · con tus medidas</T></h2>
          <div className="flex flex-wrap gap-1.5">
            {OTROS.filter((o) => o.id !== esquema.id).map((o) => (
              <LocalizedClientLink
                key={o.id}
                href={`/disenar/cajas/${o.id}${conMedidas}`}
                className="rounded-full border border-dashed border-[#2B3648] px-2.5 py-1 text-[11.5px] font-semibold text-[#C9D2E0] hover:border-[#F28A3C] hover:text-white"
              >
                <Tr>{o.nombre}</Tr>
              </LocalizedClientLink>
            ))}
            <LocalizedClientLink href="/disenar/cajas" className="rounded-full border border-dashed border-[#C2560A]/60 px-2.5 py-1 text-[11.5px] font-bold text-[#F28A3C] hover:border-[#F28A3C]">
              <T>Ver los 170+</T>
            </LocalizedClientLink>
          </div>
        </section>

        <div className="tema-estudio rounded-[12px]">
          <BloquePublicidad compacto />
        </div>

        <p className="m-0 text-[11.5px] text-[#5B6880]">
          <T>Motor:</T><Tr>{" "}</Tr>
          <a href="https://github.com/florianfesti/boxes" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#8A97AB] hover:underline">
            <T>Boxes.py</T>
          </a><Tr>{" "}</Tr>
          <T>(GPL-3.0), sin modificar. Interfaz y conexión con talleres: HETNA.</T>
        </p>

        {/* Descargas y venta siempre a la mano, al pie del panel (celular; en escritorio van en la columna derecha) */}
        <div className="sticky bottom-0 z-10 -mx-4 -mb-4 mt-auto flex flex-col lg:hidden gap-2 border-t border-[#1F2937] bg-[#111722] px-4 pb-4 pt-3 shadow-[0_-8px_16px_rgba(0,0,0,0.35)]">
          <div className="grid grid-cols-4 gap-1.5">
            {FORMATOS.map((f) => (
              <Boton key={f.id} tipo="secundario" titulo={tr(f.para)} descarga href={rutaArchivo(locale, "generar", esquema.id, `formato=${f.id}&descargar=1&${query}`)}>
                <Tr>{f.nombre}</Tr>
              </Boton>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-2">
            <a href={fabricar} className="rounded-[8px] bg-[#16794F] px-2 py-2 text-center text-[13px] font-semibold text-white hover:bg-[#12623F]">
              <T>Mandar a fabricar</T>
            </a>
          </div>
        </div>
      </aside>

      {/* Plano de corte: arriba y fijo en el celular */}
      <section
        className={`order-1 flex flex-col bg-[#0D1015] lg:static lg:order-none lg:h-auto lg:min-h-[60vh] lg:flex-1 ${
          pestana === "sim" ? "" : "sticky top-14 z-10 h-[34vh] max-h-[300px] lg:max-h-none"
        }`}
      >
        <div className="flex items-center gap-1 border-b border-[#1F2937] bg-[#0F141C] px-2 py-1.5 text-[12.5px] text-[#8A97AB]">
          <div className="mr-auto flex gap-1" data-sin-deshacer>
            {(
              [
                ["plano", "Plano 2D"],
                ["3d", "Vista 3D"],
                ...(dibujoFab ? ([["medir", "Medir"]] as const) : []),
                ...(dibujoFab ? ([["sim", "Simulación"]] as const) : []),
              ] as const
            ).map(([id, txt]) => (
              <button
                key={id}
                type="button"
                aria-pressed={pestana === id}
                onClick={() => setPestana(id)}
                className={`whitespace-nowrap rounded-[8px] px-2.5 py-1.5 text-[13px] font-semibold ${
                  pestana === id ? "bg-[#C2560A]/20 text-[#F28A3C] ring-1 ring-[#C2560A]/50" : "text-[#C9D2E0] hover:bg-[#1C2431]"
                }`}
              >
                <Tr>{txt}</Tr>
              </button>
            ))}
          </div>
          <BarraDeshacer />
          {pestana === "plano" &&
            (
              [
                ["Ajustar", () => setCam({ x: 0, y: 0, k: 1 })],
                ["+", () => zoomEn(cam.k * 1.3, 0, 0)],
                ["−", () => zoomEn(cam.k / 1.3, 0, 0)],
              ] as const
            ).map(([t, fn]) => (
              <button key={t} type="button" onClick={fn} aria-label={tr(t === "+" ? "Acercar" : t === "−" ? "Alejar" : t)} className="rounded-[7px] px-2.5 py-1 hover:bg-[#1C2431] hover:text-white">
                <Tr>{t}</Tr>
              </button>
            ))}
        </div>
        {pestana === "medir" && dibujoFab && <VistaMedir dibujo={dibujoFab} className="min-h-0 flex-1 rounded-none border-0" />}
        {pestana === "sim" && dibujoFab && (
          <div className="flex-1 overflow-y-auto">
            <SimulacionPropia dibujo={dibujoFab} material={materialFab} />
          </div>
        )}
        {pestana === "3d" && (
          <div className="relative flex-1">
            {svgCrudo && !error ? (
              <Piezas3D svg={svgCrudo} espesor={Number(valores.thickness) || 3} />
            ) : (
              <div className="absolute inset-0 grid place-items-center p-6 text-center text-[14px] text-[#8A97AB]"><Tr>{error || "Dibujando…"}</Tr></div>
            )}
          </div>
        )}
        <div
          ref={cajaRef}
          className={`${pestana === "plano" ? "" : "hidden"} hoja-estudio relative flex-1 cursor-grab touch-none select-none overflow-hidden active:cursor-grabbing`}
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
              const [cx, cy] = desdeCentro((a.x + b.x) / 2, (a.y + b.y) / 2)
              const nk = Math.min(40, Math.max(0.3, (g.k * Math.hypot(a.x - b.x, a.y - b.y)) / g.dist))
              const r = nk / g.k
              setCam({ k: nk, x: cx - (g.cx - g.vx) * r, y: cy - (g.cy - g.vy) * r })
            } else if (ps.length === 1) setCam({ ...camRef.current, x: g.vx + ps[0].x - g.cx, y: g.vy + ps[0].y - g.cy })
          }}
          onPointerUp={(e) => {
            punteros.current.delete(e.pointerId)
            empezarGesto()
          }}
          onPointerCancel={(e) => {
            punteros.current.delete(e.pointerId)
            empezarGesto()
          }}
          onDoubleClick={() => setCam({ x: 0, y: 0, k: 1 })}
        >
          {fab.verZonas && fab.revision && dibujoFab && !error && (
            <div className="vista-clara absolute inset-0 z-[1] flex flex-col gap-2 overflow-auto bg-white p-4" onPointerDown={(e) => e.stopPropagation()}>
              <VistaZonas dibujo={dibujoFab} revision={fab.revision} />
              <button type="button" onClick={() => fab.setVerZonas(false)} className="self-start text-[13px] font-semibold text-[#B34D07] hover:underline">
                <T>Volver al plano</T>
              </button>
            </div>
          )}
          {vista && !error && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={vista}
              alt={tr(`Plano de corte de ${esquema.nombre}`)}
              draggable={false}
              className={`pointer-events-none absolute inset-0 h-full w-full object-contain p-6 transition-opacity ${cargando ? "opacity-50" : "opacity-100"}`}
              style={{ transform: `translate(${cam.x}px, ${cam.y}px) scale(${cam.k})`, transformOrigin: "center" }}
            />
          )}
          {error && (
            <div className="absolute inset-0 grid place-items-center p-6">
              <div className="max-w-[420px] rounded-[12px] bg-[#3A1C1C] p-4 text-center text-[14px] text-[#F6B8AE]">
                <strong className="text-white"><T>No se pudo dibujar.</T></strong> <Tr>{error}</Tr> <T>Revisa que las medidas sean mayores que varias veces el espesor.</T>
              </div>
            </div>
          )}
          {cargando && !vista && <div className="absolute inset-0 grid place-items-center text-[14px] text-[#8A97AB]"><T>Dibujando…</T></div>}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[#1F2937] bg-[#0F141C] px-4 py-2 text-[12.5px] text-[#8A97AB]">
          {medidas && (
            <span>
              <T>Medidas:</T> <b className="text-white"><Tr>{medidas}</Tr> <T>mm</T></b>
            </span>
          )}
          {valores.thickness !== undefined && (
            <span>
              <T>Espesor:</T> <b className="text-white">{String(valores.thickness)} <T>mm</T></b>
            </span>
          )}
          {!error && !cargando && <span className="rounded-full bg-[#12301F] px-2 py-0.5 text-[11.5px] font-bold text-[#9BE3B8]"><T>Listo para cortar</T></span>}
        </div>
      </section>

      {/* Exportar y fabricar */}
      <aside
        aria-label={tr("Exportar y fabricar")}
        className="order-3 flex w-full flex-col gap-4 border-t border-[#1F2937] bg-[#111722] p-4 lg:sticky lg:top-[var(--alto-barra,3.5rem)] lg:order-none lg:max-h-[calc(100dvh-var(--alto-barra,3.5rem))] lg:w-[280px] lg:shrink-0 lg:overflow-y-auto lg:border-l lg:border-t-0 xl:w-[300px]"
      >
        <h2 className="m-0 text-[12px] font-bold uppercase tracking-[0.08em] text-[#8A97AB]"><T>Exportar y fabricar</T></h2>
        <div className="flex flex-col">
          <h3 className="m-0 text-[15px] font-bold text-white"><T>Archivos de corte</T></h3>
          <p className="m-0 mt-1 text-[13px] text-[#8A97AB]"><T>Con tus medidas y tu material. Haz una prueba de encaje en un recorte antes de cortar todo.</T></p>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
            {FORMATOS_TODOS.filter((f) => !esquema.formatos?.length || esquema.formatos.includes(f.id)).map((f) => (
              <a
                key={f.id}
                href={rutaArchivo(locale, "generar", esquema.id, `formato=${f.id}&descargar=1&${query}`)}
                download
                className="flex flex-col gap-1 rounded-[12px] border border-[#2B3648] bg-[#1C2431] p-3.5 hover:border-[#F28A3C]"
              >
                <span className="flex items-center justify-between text-[15px] font-bold text-white">
                  <Tr>{f.nombre}</Tr>
                  <span className="text-[11px] font-semibold text-[#8A97AB]">.<Tr>{f.ext}</Tr></span>
                </span>
                <span className="text-[12.5px] leading-snug text-[#C9D2E0]"><Tr>{f.para}</Tr></span>
                {f.nota && <span className="text-[11.5px] leading-snug text-[#F2D29B]"><T>{f.nota}</T></span>}
              </a>
            ))}
          </div>
          <div className="mt-4 flex flex-col gap-2 rounded-[12px] border border-[#C2560A]/50 bg-[#C2560A]/10 p-4">
            <span className="text-[15px] font-bold"><T>¿No tienes máquina?</T></span>
            <span className="text-[13px] text-[#F2D29B]"><T>Un taller de HETNA te la corta y te la envía: el archivo, las medidas y el material ya van llenos.</T></span>
            <div className="flex max-w-[420px] gap-2 lg:flex-col">
              <a href={fabricar} className="flex-1 rounded-[8px] bg-[#16794F] px-3 py-2 text-center text-[13px] font-semibold text-white hover:bg-[#12623F]">
                <T>Mandar a fabricar</T>
              </a>
              <LocalizedClientLink href="/cam/subir" className="flex-1 rounded-[8px] bg-[#2B3648] px-3 py-2 text-center text-[13px] font-semibold text-white hover:bg-[#344158]">
                <T>DXF a G-code</T>
              </LocalizedClientLink>
            </div>
          </div>
        </div>
        <p className="m-0 text-[12px] leading-relaxed text-[#8A97AB]">
          <T>DXF para router o plasma; SVG o LightBurn para láser. ¿Router sin CAM? Pásalo a</T><Tr>{" "}</Tr>
          <LocalizedClientLink href="/cam/subir" className="font-semibold text-[#F28A3C] hover:underline">
            <T>DXF a G-code</T>
          </LocalizedClientLink>
          <T>.</T>
        </p>
        {fab.panel}
      </aside>
    </div>
  )
}
