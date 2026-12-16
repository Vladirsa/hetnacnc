"use client"
import { AvisoEnvioFueraMexico } from "@/components/hetna/AvisoEnvioFueraMexico"
import { validacionEnEspanol } from "@/lib/hetna/validacion-es"
import { ElegirArchivo } from "@/components/hetna/ElegirArchivo"

import { T } from "@/components/hetna/i18n/Idioma"
import { PrecioUsd } from "@/components/hetna/moneda/PrecioUsd"
import dynamic from "next/dynamic"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useFormularioDomGuardado, useFormularioGuardado } from "@/lib/hetna/useFormularioGuardado"
import { useParams } from "next/navigation"

import type { GeoCad } from "@/lib/cotizador/archivo-cad"
import { procesoDe } from "@/lib/cotizador/revision-archivo"
import { calcularHojas, SEPARACION, textoHojas } from "@/lib/cotizador/hojas"
import AcomodoHoja from "./AcomodoHoja"
import { RevisionArchivo } from "./RevisionArchivo"

import { nuevoEventoEstimado, trackEstimadoInstantaneo } from "@/lib/analytics/events"
import { permiteRastreo } from "@/lib/hetna/consentimiento"
import { acabadosReferencia, cotizarLead, precioEnVivo, type AcabadoReferencia, type CotizarLeadInput, type PrecioEnVivo } from "@/lib/cotizar/acciones"
import { mandarAFabricar } from "@/lib/generador/aCotizador"
import { EMPRESA } from "@/lib/hetna/empresa"
import { PLAZO_PRIMERA_RESPUESTA } from "@/lib/hetna/promesas"
import { whatsappConTexto } from "@/lib/hetna/navegacion"
import { conIva, cuConIva } from "@/lib/cotizador/precio-mostrar"

type Props = {
  servicio: CotizarLeadInput["servicio"]
  tituloServicio: string
  materiales: string[]
  // Impresión 3D se cobra por volumen: pide también la altura.
  pideAlto?: boolean
  // Una pregunta más que cambia el precio: el calibre en plasma, la calidad
  // en impresión 3D. `campo` es el nombre que espera el API.
  opcion?: { campo: "calibre" | "calidad"; etiqueta: string; valores: string[]; inicial?: string }
  // Servicio con el que se abre el formulario de propuestas de talleres
  // (/cotizar?servicio=...), para quien quiere precio formal y no estimado.
  servicioSolicitud?: string
}

// El visor (y three.js) se cargan sólo cuando alguien sube su archivo
const VisorCad = dynamic(() => import("@/components/hetna/visor/VisorCad").then((m) => m.VisorCad), { ssr: false })
// Las medidas se capturan en mm, igual que en /cotizar (prueba 2 con 20 celulares,
// dic 2026: aquí eran cm y allá mm). El precio en el servidor sigue en cm.
const mmTexto = (mm: number, min = 1) => String(Math.max(min, Math.round(mm * 10) / 10))
const aCm = (v: unknown) => Number(v) / 10

type Estado =
  | { paso: "form" }
  | { paso: "cargando" }
  | { paso: "resultado"; min: number; max: number; volumenAlto: boolean; whatsappUrl: string }
  | { paso: "error"; mensaje: string }

const formatoMXN = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 })

export const CalculadoraLead = ({ servicio, tituloServicio, materiales, pideAlto, opcion, servicioSolicitud }: Props) => {
  const [estado, setEstado] = useState<Estado>({ paso: "form" })
  const [medidas, setMedidas] = useState({ ancho: "", largo: "", alto: "" })
  const [pieza, setPieza] = useState<{ nombre: string; geo: GeoCad } | null>(null)
  const [avisoArchivo, setAvisoArchivo] = useState("")
  const { locale } = useParams<{ locale: string }>()
  // Lo que el cliente ya capturó y su archivo: pasan tal cual a la solicitud
  // formal, para que no lo vuelva a escribir ni a subir.
  const archivoRef = useRef<File | null>(null)
  const piezaRef = useRef<{ nombre: string; geo: GeoCad } | null>(null)
  const capturado = useRef<{ material: string; medidas: string; cantidad: number } | null>(null)

  // Precio en vivo: se recalcula (con una pausa corta) cada vez que cambia
  // material, medidas, opción o cantidad. No pide correo.
  const formRef = useRef<HTMLFormElement>(null)
  const [vivo, setVivo] = useState<PrecioEnVivo | null>(null)
  const [cantidadVivo, setCantidadVivo] = useState(1)
  // Acomodo en hoja de 1.22 × 2.44 m (estrategia 3.2): láser, router y plasma
  const [hojas, setHojas] = useState("")
  const [acomodo, setAcomodo] = useState<{ pzL: number; pzA: number; matL?: number; matA?: number; sep: number; orilla: number } | null>(null)
  // Acabados con precio de referencia de los talleres (estrategia 2.1)
  const [acabados, setAcabados] = useState<AcabadoReferencia[]>([])
  useEffect(() => {
    if (servicio === "impresion_3d") return
    acabadosReferencia().then(setAcabados).catch(() => {})
  }, [servicio])
  const [calculandoVivo, setCalculandoVivo] = useState(false)
  // 0 piezas daba el formulario sin precio y sin decir por qué (ronda 4, Fernando)
  const [avisoCantidad, setAvisoCantidad] = useState("")
  // Sin archivo: qué tanto corte lleva la figura (ronda 5, Marisol: un calado costaba igual que un rectángulo)
  const [complejidad, setComplejidad] = useState<"sencillo" | "normal" | "calado">("normal")
  const complejidadRef = useRef(complejidad)
  complejidadRef.current = complejidad
  // Factura (ronda 5): viaja a la solicitud formal; la emite el taller
  const [conFactura, setConFactura] = useState(false)
  const pausa = useRef<ReturnType<typeof setTimeout> | null>(null)
  const turno = useRef(0)
  const recalcular = useCallback(() => {
    if (pausa.current) clearTimeout(pausa.current)
    pausa.current = setTimeout(async () => {
      const f = formRef.current
      if (!f) return
      const d = new FormData(f)
      const ancho = aCm(d.get("ancho")), largo = aCm(d.get("largo")), cantidad = Number(d.get("cantidad"))
      const alto = pideAlto ? aCm(d.get("alto")) : 0
      setAvisoCantidad(String(d.get("cantidad") ?? "").trim() !== "" && !(cantidad >= 1) ? "Pon al menos 1 pieza." : "")
      if (!(ancho > 0 && largo > 0 && cantidad > 0) || (pideAlto && !(alto > 0))) {
        setVivo(null)
        return
      }
      const s = SEPARACION[servicio]
      const hojaDe = (h?: { largo: number; ancho: number }) => {
        setAcomodo(s ? { pzL: largo * 10, pzA: ancho * 10, matL: h?.largo, matA: h?.ancho, sep: s.sep, orilla: s.orilla } : null)
        return s ? textoHojas(calcularHojas({ pzL: largo * 10, pzA: ancho * 10, piezas: cantidad, sep: s.sep, orilla: s.orilla, matL: h?.largo, matA: h?.ancho })) : ""
      }
      setHojas(hojaDe())
      const mio = ++turno.current
      setCalculandoVivo(true)
      const r = await precioEnVivo({
        servicio,
        material: String(d.get("material") || ""),
        ancho,
        largo,
        ...(pideAlto ? { alto } : {}),
        ...(opcion ? { [opcion.campo]: String(d.get(opcion.campo) || "") } : {}),
        cantidad,
        ...datosArchivo(ancho),
        ...(piezaRef.current || servicio === "impresion_3d" ? {} : { complejidad: complejidadRef.current }),
        acabados: d.getAll("acabados").map(String),
      })
      if (mio !== turno.current) return // llegó una respuesta vieja
      setCalculandoVivo(false)
      setVivo(r)
      setCantidadVivo(Math.max(1, Math.round(cantidad)))
      // "Caben N por hoja" con la hoja del material que usó el precio (melamina,
      // acrílico y tablas de madera no miden 1.22 × 2.44): así cuadra con la
      // línea "Material" del desglose.
      // Si la pieza no cabe, el desglose ya dice en cuántas secciones se hace
      if (r?.hoja?.secciones) { setHojas(""); setAcomodo(null) }
      else if (r?.hoja) setHojas(hojaDe(r.hoja))
    }, 350)
  }, [servicio, pideAlto, opcion])
  useEffect(() => {
    recalcular()
  }, [medidas, recalcular])

  // Lo capturado no se pierde al ir a otra página y volver con «Atrás» (ronda 3:
  // a Fernando se le borraba). El archivo no se guarda: se vuelve a elegir. No se
  // borra al recibir el estimado: es un cálculo, no un envío, y al volver de la
  // solicitud formal el cliente quiere ajustar medidas o cantidad (caduca a las 2 h).
  const claveForm = `calc:${servicio}:${tituloServicio}`
  useFormularioGuardado(claveForm, medidas, setMedidas, { scroll: true })
  // Ronda 6: la complejidad también vuelve al recargar (antes regresaba a "normal").
  const complejidadGuardable = useMemo(() => ({ complejidad }), [complejidad])
  const restaurarComplejidad = useCallback((g: { complejidad: string }) => {
    if (g.complejidad === "sencillo" || g.complejidad === "normal" || g.complejidad === "calado") {
      complejidadRef.current = g.complejidad
      setComplejidad(g.complejidad)
    }
  }, [])
  useFormularioGuardado(`${claveForm}:complejidad`, complejidadGuardable, restaurarComplejidad)
  useFormularioDomGuardado(claveForm, formRef, { excluir: ["ancho", "largo", "alto"], alRestaurar: () => recalcular() })

  // Metros de corte y volumen reales del archivo, a la escala de las medidas
  // capturadas (si el cliente cambió el ancho, se escalan en proporción).
  // Sin esto el precio salía con el rectángulo completo o la caja del modelo.
  const datosArchivo = (anchoCm: number) => {
    const g = piezaRef.current?.geo
    if (!g || !(g.ancho > 0)) return {}
    // Lámina doblada (STEP): corte y barrenos de la lámina extendida, más sus dobleces
    const lam = g.lamina?.esLamina && (servicio === "plasma" || servicio === "laser_co2" || servicio === "laser_fibra") ? g.lamina : null
    if (lam) {
      const kl = (anchoCm * 10) / Math.sqrt(lam.areaPlana)
      return { corte_mm: Math.round(lam.corte * kl), perforaciones: lam.barrenos + 1, dobleces: lam.dobleces.length }
    }
    const k = (anchoCm * 10) / g.ancho
    return {
      ...(g.corte_mm > 0 ? { corte_mm: Math.round(g.corte_mm * k), perforaciones: Math.max(1, g.contornos + g.perforaciones) } : {}),
      ...(g.tipo === "3d" && g.volumen_cm3 > 0 ? { volumen_cm3: Math.round(g.volumen_cm3 * k ** 3 * 10) / 10 } : {}),
    }
  }

  // Lee el archivo en el navegador (no se sube): lo muestra y toma sus medidas
  const elegirArchivo = async (f: File | undefined) => {
    setAvisoArchivo("")
    if (!f) return
    if (f.size > 40 * 1024 * 1024) return setAvisoArchivo("El archivo pasa de 40 MB. Captura las medidas a mano.")
    const esStep = /\.(step|stp)$/i.test(f.name)
    if (esStep) setAvisoArchivo("Leyendo el STEP… la primera vez tarda unos segundos.")
    try {
      const { leerArchivoCad } = await import("@/lib/cotizador/archivo-cad")
      const geo = await leerArchivoCad(f)
      if (esStep) setAvisoArchivo("")
      if (!geo || !(geo.largo > 0) || !(geo.ancho > 0)) {
        setPieza(null)
        piezaRef.current = null
        return setAvisoArchivo("No pude leer ese archivo. Sirven DXF, SVG, STL, OBJ y STEP; o captura las medidas a mano.")
      }
      setPieza({ nombre: f.name, geo })
      piezaRef.current = { nombre: f.name, geo }
      archivoRef.current = f
      // Lámina doblada (estrategia 3.1): el corte se cobra por la lámina extendida
      const lam = geo.lamina?.esLamina && (servicio === "plasma" || servicio === "laser_co2" || servicio === "laser_fibra") ? geo.lamina : null
      if (lam) {
        const lado = Math.sqrt(lam.areaPlana)
        setMedidas({ ancho: mmTexto(lado), largo: mmTexto(lado), alto: "" })
        const n = lam.dobleces.length
        setAvisoArchivo(
          `Lámina de ${lam.espesor} mm${n ? ` con ${n} ${n === 1 ? "doblez" : "dobleces"}` : ""}: el precio de corte usa el área de la lámina extendida (${Math.round(lam.areaPlana / 100).toLocaleString("es-MX")} cm², como un cuadro de ${mmTexto(lado)} × ${mmTexto(lado)} mm).${n ? " Los dobleces los cotiza el taller." : ""}`
        )
      } else {
        setMedidas({ ancho: mmTexto(geo.ancho), largo: mmTexto(geo.largo), alto: geo.tipo === "3d" ? mmTexto(geo.alto, 0.1) : "" })
      }
      if (pideAlto && geo.tipo !== "3d") setAvisoArchivo("Es un plano 2D: captura la altura de la pieza.")
    } catch (e) {
      setPieza(null)
      setAvisoArchivo(esStep && e instanceof Error && e.message ? e.message : "No pude leer ese archivo. Captura las medidas a mano.")
    }
  }

  const enviar = async (formData: FormData) => {
    setEstado({ paso: "cargando" })
    const ancho = aCm(formData.get("ancho"))
    const largo = aCm(formData.get("largo"))
    const cantidad = Number(formData.get("cantidad"))
    const piezasMes = formData.get("piezas_mes") ? Number(formData.get("piezas_mes")) : undefined
    const alto = pideAlto ? aCm(formData.get("alto")) : 0
    capturado.current = {
      material: String(formData.get("material") || ""),
      medidas: `${formData.get("ancho")} × ${formData.get("largo")}${alto ? ` × ${formData.get("alto")}` : ""} mm`,
      cantidad,
    }

    const rastreo = permiteRastreo()
    const eventoId = nuevoEventoEstimado()
    const r = await cotizarLead({
      rastreo,
      evento_id: eventoId,
      servicio,
      material: String(formData.get("material") || ""),
      ancho,
      largo,
      ...(pideAlto ? { alto } : {}),
      ...datosArchivo(ancho),
      ...(piezaRef.current || servicio === "impresion_3d" ? {} : { complejidad }),
      ...(opcion ? { [opcion.campo]: String(formData.get(opcion.campo) || "") } : {}),
      cantidad,
      piezas_mes_estimado: piezasMes,
      email: String(formData.get("email") || ""),
      nombre: String(formData.get("nombre") || "") || undefined,
      ciudad: typeof window !== "undefined" ? window.location.pathname.split("/").pop() : undefined,
    })

    if (!r.ok) {
      setEstado({ paso: "error", mensaje: r.mensaje })
      return
    }
    if (rastreo) trackEstimadoInstantaneo(servicio, eventoId)
    setEstado({
      paso: "resultado",
      min: r.estimado.minimo,
      max: r.estimado.maximo,
      volumenAlto: r.volumenAlto,
      whatsappUrl: r.whatsappUrl,
    })
  }

  // Mensaje de WhatsApp con todo lo capturado: servicio, material, medidas,
  // cantidad, archivo y el estimado que vio (prueba 2 con 20 celulares, dic
  // 2026: el mensaje llegaba sin material ni cantidad y había que preguntar todo).
  const mensajeWhatsApp = () => {
    const d = formRef.current ? new FormData(formRef.current) : null
    const material = String(d?.get("material") || "").trim()
    const cantidad = Number(d?.get("cantidad") || 0)
    const partes = [`Hola HETNA CNC, quiero cotizar ${tituloServicio.toLowerCase()}`]
    if (material) partes.push(`en ${material}`)
    if (medidas.ancho && medidas.largo)
      partes.push(`de ${medidas.ancho} x ${medidas.largo}${pideAlto && medidas.alto ? ` x ${medidas.alto}` : ""} mm`)
    if (cantidad > 0) partes.push(`${cantidad} pieza${cantidad === 1 ? "" : "s"}`)
    let texto = partes.join(", ") + "."
    if (pieza) texto += ` Tengo el archivo ${pieza.nombre}.`
    const est = estado.paso === "resultado" ? { min: estado.min, max: estado.max } : vivo ? { min: vivo.minimo, max: vivo.maximo } : null
    if (est) texto += ` La calculadora me dio un estimado de ${formatoMXN(est.min)} a ${formatoMXN(est.max)}.`
    return whatsappConTexto(EMPRESA.whatsapp, texto)
  }

  // Precio formal: abre la solicitud con material, medidas, cantidad y (si lo
  // subió) el archivo ya puestos. Sin archivo, o si es muy grande para pasarlo
  // así, se abre la solicitud con los datos y el cliente lo sube ahí.
  const pedirFormal = async () => {
    // Ronda 10: sin haber mandado el correo, `capturado` estaba vacío y la
    // solicitud se abría sin medidas ni material. Se leen del formulario.
    const fd = formRef.current ? new FormData(formRef.current) : null
    const vivoCapturado = fd && fd.get("ancho") && fd.get("largo")
      ? {
          material: String(fd.get("material") || ""),
          medidas: `${fd.get("ancho")} × ${fd.get("largo")}${pideAlto && fd.get("alto") ? ` × ${fd.get("alto")}` : ""} mm`,
          cantidad: Math.max(1, Math.round(Number(fd.get("cantidad")) || 1)),
        }
      : null
    const cantidadTexto = (n: number) => (locale === "us" ? (n === 1 ? "1 part" : n + " parts") : n === 1 ? "1 pieza" : n + " piezas")
    const c = vivoCapturado || capturado.current
    const pieza = c ? `${c.cantidad} ${c.cantidad === 1 ? "pieza" : "piezas"} en ${tituloServicio}` : tituloServicio
    const f = archivoRef.current
    if (f) {
      const datos = await f.arrayBuffer().catch(() => null)
      if (datos && mandarAFabricar(f.name, datos, locale, { pieza, medidas: c?.medidas, material: c?.material, proceso: servicioSolicitud, cantidad: c ? cantidadTexto(c.cantidad) : undefined })) return
    }
    const q = new URLSearchParams({ desde: "cotizador", pieza })
    // Los acabados elegidos viajan a la solicitud (los talleres que los hacen la reciben primero)
    const elegidos = formRef.current ? new FormData(formRef.current).getAll("acabados").map(String) : []
    const nombres = acabados.filter((a) => elegidos.includes(a.clave)).map((a) => a.nombre)
    // Ronda 12 (Raúl/Luis): desde router-cnc se perdían el estimado y la complejidad, y llegaba como "Corte CNC"
    const complejidadTexto = servicio === "impresion_3d" ? "" : `Complejidad: ${complejidad === "calado" ? "calado / mucho detalle" : complejidad}.`
    // Ronda 13 (Fernando): el comentario empezaba con texto interno. Ahora describe la
    // pieza y la referencia va al final, marcada como lo que vio el cliente.
    const piezaTexto = `${pieza}${c?.medidas ? ` de ${c.medidas}` : ""}${c?.material ? ` en ${c.material}` : ""}.`
    const estimadoTexto = vivo ? `Precio de referencia que vio el cliente en HETNA: ${formatoMXN(vivo.total)} MXN con IVA (no es tu cotización).` : ""
    const nota = [piezaTexto, nombres.length ? `Acabados: ${nombres.join(", ")}.` : "", complejidadTexto, conFactura ? "Necesito factura (CFDI)." : "", estimadoTexto].filter(Boolean).join(" ")
    if (nota) q.set("nota", nota)
    if (servicioSolicitud) q.set("servicio", servicioSolicitud)
    if (c?.medidas) q.set("medidas", c.medidas)
    // Ronda 11 (Fernando): coticé 4 piezas y la solicitud decía "1 pieza"
    if (c?.cantidad) q.set("cantidad", cantidadTexto(c.cantidad))
    if (c?.material) q.set("material", c.material)
    window.location.href = `/${locale}/cotizar?${q.toString()}`
  }

  if (estado.paso === "resultado") {
    return (
      <div className="bg-white border border-[#E7E4DC] rounded-[14px] p-6 flex flex-col gap-4">
        <p className="m-0 text-[13px] font-semibold uppercase tracking-wide text-[#6B6A63]"><T>Tu estimado</T></p>
        <p className="m-0 text-[32px] font-bold text-[#1B1B18]">
          {formatoMXN(estado.min)} – {formatoMXN(estado.max)}
        </p>
        <PrecioUsd mxn={estado.min} hasta={estado.max} />
        {servicio === "impresion_3d" && (
          // Ronda 13 (Paola): una esfera en espiral de pocos gramos salía como bloque lleno
          <p className="m-0 rounded-[10px] bg-[#FFF4EA] px-3 py-2 text-[13px] text-[#5A3A12]"><T>Calculado como pieza sólida con el relleno indicado. Si tu pieza es hueca o en modo espiral (como los adornos del generador), cuesta menos: el taller la cotiza con su peso real.</T></p>
        )}
        <p className="m-0 text-[13px] text-[#6B6A63]">
          <T>Precio aproximado. Te mandamos este estimado a tu correo también.</T>
        </p>
        {estado.volumenAlto && (
          <div className="bg-[#FDEEE1] border border-[#F2A65A] rounded-[10px] p-4 flex flex-col gap-1.5">
            <p className="m-0 text-[14px] font-bold text-[#B34D07]"><T>¿Pedido recurrente de alto volumen?</T></p>
            <p className="m-0 text-[13.5px] text-[#1B1B18]">
              <T>Con ese volumen, puede convenirte más tener tu propia máquina en vez de maquilar cada mes.
              Pregúntanos por nuestras máquinas CNC disponibles.</T>
            </p>
          </div>
        )}
        {/* El estimado es para decidir; el precio formal lo dan los talleres. */}
        <button
          type="button"
          onClick={pedirFormal}
          className="inline-flex items-center justify-center bg-[#C2560A] hover:bg-[#A84A08] text-white font-semibold px-5 py-3 rounded-[10px] text-[15px]"
        >
          <T>Pedir precio formal a talleres</T>
        </button>
        <a
          href={estado.whatsappUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center justify-center border border-[#E7E4DC] text-[#1B1B18] font-semibold px-5 py-3 rounded-[10px] text-[15px] hover:border-[#C2560A]"
        >
          <T>Preguntar por WhatsApp</T>
        </a>
      </div>
    )
  }

  return (
    <form
      {...validacionEnEspanol}
      ref={formRef}
      onChange={recalcular}
      action={enviar}
      className="bg-white border border-[#E7E4DC] rounded-[14px] p-6 flex flex-col gap-4"
    >
      <p className="m-0 text-[15px] font-bold text-[#1B1B18]"><T>Calcula tu precio de</T> <T>{tituloServicio}</T></p>
      {/* WhatsApp también arriba: abajo se movía cuando aparecía el precio en vivo
          y el toque caía en otro lado (ronda 4, Gaby) */}
      <a
        href={mensajeWhatsApp()}
        onClick={(e) => {
          e.currentTarget.href = mensajeWhatsApp()
        }}
        target="_blank"
        rel="noopener noreferrer"
        className="-mt-2 inline-flex min-h-[40px] items-center self-start text-[13.5px] font-semibold text-[#137A3D] underline"
      >
        <T>¿Prefieres WhatsApp? Escríbenos con tus medidas</T>
      </a>

      <div id="archivo-calculadora" className="flex flex-col gap-2 scroll-mt-24 rounded-[10px] border border-dashed border-[#C9C4B8] bg-[#FFFFFF] p-3">
        <div className="flex flex-col gap-1.5 text-[13.5px] font-medium text-[#1B1B18]">
          <T>¿Tienes el archivo de tu pieza? Súbelo para verla y tomar sus medidas (opcional)</T>
          <ElegirArchivo
            accept=".dxf,.svg,.stl,.obj,.step,.stp"
            aria-label="Archivo de tu pieza"
            onChange={(e) => elegirArchivo(e.target.files?.[0])}
          />
        </div>
        <span className="text-[12px] text-[#6B6A63]"><T>DXF, SVG, STL, OBJ o STEP (lámina con dobleces). Se lee en tu navegador: no se sube ni se guarda.</T> <T>¿Plano en PDF o DWG? Captura las medidas y súbelo al pedir precio formal.</T></span>
        {pieza && (
          <>
            <VisorCad geo={pieza.geo} alto={260} />
            <span className="text-[12px] text-[#6B6A63]">
              <T>{pieza.nombre}</T><T>: llené las medidas con las de tu pieza. Revísalas y cámbialas si hace falta.</T>
            </span>
          </>
        )}
        {pieza?.geo.avisos.slice(0, 2).map((a) => (
          <span key={a} className="text-[12px] text-[#B34D07]"><T>{a}</T></span>
        ))}
        {pieza && <RevisionArchivo geo={pieza.geo} proceso={procesoDe(`${servicio} ${tituloServicio}`)} />}
        {avisoArchivo && <span className="text-[12.5px] text-[#B34D07]"><T>{avisoArchivo}</T></span>}
      </div>

      <label className="flex flex-col gap-1.5 text-[13.5px] font-medium text-[#1B1B18]">
        <T>Material</T>
        <select name="material" required className="border border-[#E7E4DC] rounded-[8px] px-3 py-2.5 text-[14px]">
          {materiales.map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1.5 text-[13.5px] font-medium text-[#1B1B18]">
          <T>Ancho (mm)</T>
          <input name="ancho" type="number" min={1} step="0.1" inputMode="decimal" required value={medidas.ancho} onChange={(e) => setMedidas({ ...medidas, ancho: e.target.value })} className="border border-[#E7E4DC] rounded-[8px] px-3 py-2.5 text-[14px]" />
        </label>
        <label className="flex flex-col gap-1.5 text-[13.5px] font-medium text-[#1B1B18]">
          <T>Alto (mm)</T>
          <input name="largo" type="number" min={1} step="0.1" inputMode="decimal" required value={medidas.largo} onChange={(e) => setMedidas({ ...medidas, largo: e.target.value })} className="border border-[#E7E4DC] rounded-[8px] px-3 py-2.5 text-[14px]" />
        </label>
      </div>

      {pideAlto && (
        <label className="flex flex-col gap-1.5 text-[13.5px] font-medium text-[#1B1B18]">
          <T>Profundidad (mm)</T>
          <input name="alto" type="number" min={0.1} step="0.1" inputMode="decimal" required value={medidas.alto} onChange={(e) => setMedidas({ ...medidas, alto: e.target.value })} className="border border-[#E7E4DC] rounded-[8px] px-3 py-2.5 text-[14px]" />
        </label>
      )}

      {opcion && (
        <label className="flex flex-col gap-1.5 text-[13.5px] font-medium text-[#1B1B18]">
          <T>{opcion.etiqueta}</T>
          <select name={opcion.campo} defaultValue={opcion.inicial} className="border border-[#E7E4DC] rounded-[8px] px-3 py-2.5 text-[14px]">
            {opcion.valores.map((v) => (
              <option key={v} value={v}>{v}</option>
            ))}
          </select>
        </label>
      )}

      {acabados.length > 0 && (
        <fieldset className="flex flex-col gap-1.5">
          <legend className="text-[13.5px] font-medium text-[#1B1B18]"><T>Acabados (opcional)</T></legend>
          {acabados.map((a) => (
            <label key={a.clave} className="flex items-center gap-2 text-[13.5px] text-[#40403A]">
              <input type="checkbox" name="acabados" value={a.clave} className="accent-[#C2560A]" />
              <span>
                <T>{a.nombre}</T> <span className="text-[#6B6A63]">· +${a.tarifa.toLocaleString("es-MX")} <T>por pieza</T></span>
              </span>
            </label>
          ))}
          <span className="text-[11.5px] text-[#7A776E]"><T>Precio de referencia de los talleres que lo hacen; el final va en su propuesta.</T></span>
        </fieldset>
      )}

      <label className="flex flex-col gap-1.5 text-[13.5px] font-medium text-[#1B1B18]">
        <T>Cantidad de piezas</T>
        <input name="cantidad" type="number" min={1} step="1" defaultValue={1} required aria-invalid={avisoCantidad ? true : undefined} className="border border-[#E7E4DC] rounded-[8px] px-3 py-2.5 text-[14px]" />
        {avisoCantidad && <span className="text-[12.5px] text-[#B34D07]" role="alert"><T>{avisoCantidad}</T></span>}
      </label>

      {servicio !== "impresion_3d" && !pieza && (
        <fieldset className="flex flex-col gap-1.5">
          <legend className="text-[13.5px] font-medium text-[#1B1B18]"><T>¿Qué tanto corte lleva tu figura?</T></legend>
          <div className="flex flex-wrap gap-2">
            {([["sencillo", "Sencillo (sólo el contorno)"], ["normal", "Normal"], ["calado", "Calado o celosía"]] as const).map(([v, t]) => (
              <button
                key={v}
                type="button"
                aria-pressed={complejidad === v}
                onClick={() => {
                  complejidadRef.current = v
                  setComplejidad(v)
                  recalcular()
                }}
                className={`min-h-[40px] rounded-full border px-3 py-1.5 text-[13.5px] ${complejidad === v ? "border-[#C2560A] bg-[#FDEEE1] font-bold text-[#C2560A]" : "border-[#E7E4DC] text-[#40403A]"}`}
              >
                <T>{t}</T>
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <PanelPrecioVivo p={vivo} calculando={calculandoVivo} hojas={hojas} acomodo={acomodo} cantidad={cantidadVivo} onPedir={servicioSolicitud ? pedirFormal : undefined} />

      <label className="flex flex-col gap-1.5 text-[13.5px] font-medium text-[#1B1B18]">
        <T>¿Lo necesitas seguido? Piezas al mes aprox. (opcional)</T>
        <input name="piezas_mes" type="number" min={0} step="1" className="border border-[#E7E4DC] rounded-[8px] px-3 py-2.5 text-[14px]" />
      </label>

      {/* El precio ya salió arriba sin correo: el correo es sólo para recibirlo
          (ronda 5, Marisol: "Tu correo" junto a "Ver mi precio" la asustó) */}
      <div className="rounded-[10px] bg-[#FFFFFF] px-3 py-2 text-[13px] text-[#40403A]">
        <b className="text-[#1B1B18]"><T>Tu precio aparece en el recuadro naranja en cuanto pones las medidas, sin correo ni cuenta.</T></b>{" "}
        <T>Deja tu correo sólo si quieres recibir el estimado y pedir precio formal a talleres.</T>
      </div>

      <label className="flex items-start gap-2 rounded-[10px] border border-[#E7E4DC] bg-[#FFFFFF] p-3 text-[13.5px] text-[#40403A]">
        <input type="checkbox" checked={conFactura} onChange={(e) => setConFactura(e.target.checked)} className="mt-1 accent-[#C2560A]" />
        <span>
          <b className="text-[#142033]"><T>Necesito factura (CFDI)</T></b> <T>La emite el taller que haga tu trabajo; el precio de arriba ya incluye IVA.</T>
        </span>
      </label>

      <label className="flex flex-col gap-1.5 text-[13.5px] font-medium text-[#1B1B18]">
        <T>Tu correo (para recibir el estimado)</T>
        <input name="email" type="email" required className="border border-[#E7E4DC] rounded-[8px] px-3 py-2.5 text-[14px]" />
      </label>

      <label className="flex flex-col gap-1.5 text-[13.5px] font-medium text-[#1B1B18]">
        <T>Nombre (opcional)</T>
        <input name="nombre" type="text" className="border border-[#E7E4DC] rounded-[8px] px-3 py-2.5 text-[14px]" />
      </label>

      {estado.paso === "error" && (
        <p className="m-0 text-[13.5px] text-[#B34D07]"><T>{estado.mensaje}</T></p>
      )}

      <button
        type="submit"
        disabled={estado.paso === "cargando"}
        className="inline-flex items-center justify-center bg-[#142033] hover:bg-[#1E2E4A] disabled:opacity-60 text-white font-semibold px-5 py-3 rounded-[10px] text-[15px]"
      >
        <T>{estado.paso === "cargando" ? "Enviando…" : "Recibir mi estimado por correo y pedir precio formal"}</T>
      </button>
      {/* Para quien prefiere no llenar formularios: el mensaje ya trae el servicio
          y las medidas que capturó (prueba con 20 celulares, dic 2026). */}
      <a
        href={mensajeWhatsApp()}
        // El href se arma otra vez al tocar: material y cantidad viven en el
        // formulario (no en el estado) y pudieron cambiar desde el último render.
        onClick={(e) => {
          e.currentTarget.href = mensajeWhatsApp()
        }}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center justify-center gap-2 rounded-[10px] border border-[#1FA855] px-5 py-3 text-[15px] font-semibold text-[#137A3D]"
      >
        <T>Prefiero cotizar por WhatsApp</T>
      </a>
    </form>
  )
}

/** Precio que cambia en vivo: rango, cómo se calculó y precio por volumen. */
function PanelPrecioVivo({ p, calculando, hojas, acomodo, cantidad = 1, onPedir }: { p: PrecioEnVivo | null; calculando: boolean; hojas?: string; acomodo?: { pzL: number; pzA: number; matL?: number; matA?: number; sep: number; orilla: number } | null; cantidad?: number; onPedir?: () => void }) {
  if (!p) return null
  // Regla única (lib/cotizador/precio-mostrar.ts): total con IVA y c/u con IVA
  const cu = cuConIva(p.recomendado, cantidad)
  const pesos = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: n < 100 ? 2 : 0 })
  // Ronda 8 (Fernando): el material salía dos veces (línea del desglose y
  // recuadro de acomodo). Si hay recuadro, la línea del desglose se quita y su
  // costo se muestra en el recuadro.
  const lineaMaterial = hojas ? p.calculo.find((l) => l.startsWith("Material: caben")) : undefined
  const costoMaterial = lineaMaterial?.match(/(\$[\d,.]+) de material/)?.[1]
  const calculo = lineaMaterial ? p.calculo.filter((l) => l !== lineaMaterial) : p.calculo
  return (
    <div className={`rounded-[12px] border border-[#F2C9A5] bg-[#FFF8F1] p-4 flex flex-col gap-3 transition-opacity ${calculando ? "opacity-40" : ""}`} aria-live="polite">
      <div>
        <p className="m-0 text-[12px] font-semibold uppercase tracking-wide text-[#8A3D06]"><T>{calculando ? "Calculando…" : "Precio estimado al momento"}</T></p>
        {/* Ronda 6: un solo número destacado, con IVA; el rango sin IVA queda secundario */}
        <p className={`m-0 text-[28px] font-extrabold leading-tight ${calculando ? "text-[#9A978E]" : "text-[#1B1B18]"}`}>
          {calculando ? "…" : pesos(p.total)} <span className="text-[13px] font-semibold text-[#6B6A63]">MXN <T>con IVA</T></span>
        </p>
        {!calculando && (
          <p className="m-0 text-[14px] font-semibold text-[#1B1B18]" data-testid="cu-con-iva">
            ≈ {pesos(cu)} <T>c/u con IVA</T> <PrecioUsd mxn={cu} enLinea /> · {cantidad} <T>{cantidad === 1 ? "pieza" : "piezas"}</T>
          </p>
        )}
        {!calculando && <PrecioUsd mxn={p.total} />}
        <p className="m-0 text-[12.5px] text-[#6B6A63]">
          <T>Son</T> {pesos(p.recomendado)} <T>+ IVA</T> {pesos(p.iva)}. <T>Puede variar entre</T> {pesos(p.minimo * (p.total / p.recomendado))} <T>y</T> {pesos(p.maximo * (p.total / p.recomendado))} <T>con IVA según el taller.</T>
        </p>
      </div>
      <AvisoEnvioFueraMexico />
      {calculo.length > 0 && (
        <div>
          <p className="m-0 text-[12.5px] font-bold text-[#1B1B18]"><T>Cómo se calcula</T></p>
          <ul className="m-0 mt-1 pl-4 text-[12.5px] text-[#40403A] list-disc flex flex-col gap-0.5">
            {calculo.map((l) => (
              <li key={l}>
                {l.includes("Sube tu archivo para medir el corte real") ? (
                  <>
                    <T>{l.replace(/\.?\s*Sube tu archivo para medir el corte real\.?$/, ".")}</T>{" "}
                    {/* Ronda 5 (Marisol): era texto plano y quiso tocarlo */}
                    <a href="#archivo-calculadora" className="font-semibold text-[#C2560A] underline"><T>Sube tu archivo para medir el corte real</T></a>
                  </>
                ) : (
                  <T>{l}</T>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {hojas && (
        <p className="m-0 rounded-[8px] bg-white px-3 py-2 text-[12.5px] text-[#40403A]">
          <b className="text-[#1B1B18]"><T>Material:</T></b> <T>{hojas}</T>.
          {costoMaterial && (
            <>
              {" "}
              <T>Se cobra sólo la parte de hoja que usan tus piezas:</T> {costoMaterial} <T>de material, ya incluido.</T>
            </>
          )}
        </p>
      )}
      {hojas && acomodo && (
        <AcomodoHoja {...acomodo} />
      )}
      {p.por_volumen.length > 1 && (
        <div>
          <p className="m-0 text-[12.5px] font-bold text-[#1B1B18]"><T>Precio por pieza según la cantidad (con IVA)</T></p>
          <table className="mt-1 w-full text-[12.5px] text-[#40403A]">
            <tbody>
              {p.por_volumen.map((v) => (
                <tr key={v.cantidad} aria-current={v.cantidad === cantidad ? "true" : undefined} className={`border-t border-[#F2E2D2] first:border-t-0 ${v.cantidad === cantidad ? "bg-[#FDEEE1] font-bold" : ""}`}>
                  <td className="py-1">{v.cantidad} <T>{v.cantidad === 1 ? "pieza" : "piezas"}</T>{v.cantidad === cantidad ? <span className="ml-1 text-[11px] text-[#B34D07]"><T>(tu pedido)</T></span> : null}</td>
                  <td className="py-1 text-right font-semibold text-[#1B1B18]">{pesos(cuConIva(v.total, v.cantidad))} c/u<PrecioUsd mxn={cuConIva(v.total, v.cantidad)} enLinea /></td>
                  <td className="py-1 text-right text-[#6B6A63]">{pesos(conIva(v.total))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {onPedir && !calculando && (
        <button type="button" onClick={onPedir} data-testid="pedir-con-datos" className="min-h-[44px] rounded-[10px] bg-[#C2560A] px-4 text-[15px] font-semibold text-white hover:bg-[#A84A08]">
          <T>Pedir propuestas con estos datos</T>
        </button>
      )}
      <p className="m-0 text-[11.5px] text-[#7A776E]">
        <T>Estimado con tarifas de referencia de la red, sin envío. El precio final lo dan los talleres en sus propuestas (material, acabado y envío incluidos o no, según cada uno).</T>
      </p>
      {/* Plazo: sólo lo que HETNA puede prometer (ronda 3, dic 2026: "no dice cuándo") */}
      <p className="m-0 text-[12px] text-[#40403A]">
        <b className="text-[#1B1B18]"><T>Plazo:</T></b> <T>primeras propuestas de talleres en</T> <T>{PLAZO_PRIMERA_RESPUESTA}</T><T>; cada taller indica en su propuesta cuántos días tarda en fabricarlo.</T>
      </p>
    </div>
  )
}
