"use client"
import type React from "react"

// Cotizador del cliente (panel → /user/cotizar). Sube su archivo, ve la pieza,
// elige proceso, material, cantidad y acabado, y recibe un RANGO estimado al
// instante (lib/cotizador/estimador.ts, los mismos cálculos del Simulador 2.0
// de la app, con valores de referencia de HETNA). Con "Pedir propuestas" el
// archivo ya subido y los datos pasan a la licitación (FormSolicitudTaller) y
// los talleres mandan su precio real.
import { AvisoEnvioFueraMexico } from "@/components/hetna/AvisoEnvioFueraMexico"
import { T as Tr } from "@/components/hetna/i18n/Idioma"
import { T, useIdioma } from "@/components/hetna/i18n/Idioma"
import dynamic from "next/dynamic"
import { useEffect, useMemo, useRef, useState } from "react"

import { trackEstimadoVisto } from "@/lib/analytics/events"

import { type GeoCad, leerArchivoCad } from "@/lib/cotizador/archivo-cad"
import {
  ACABADOS,
  MATERIALES,
  type MaterialRef,
  SERVICIOS,
  type TipoMaquina,
  estimar,
  materialesPara,
  pesos,
  piezaAMano,
  piezaDeGeo,
} from "@/lib/cotizador/estimador"
import { LEYENDA_REFERENCIA, estimarLed, estimarMaquinado, metalDeNombre } from "@/lib/cotizador/referencias-dueno"
import { useConfigPrecios } from "@/lib/cotizador/config-precios"
import { conIva, cuConIva, cuRangoConIva, precioConExtra, precioParaMostrar, textoPeso } from "@/lib/cotizador/precio-mostrar"
import { MARGEN_TEXTO } from "@/lib/cotizador/hojas"
import { cantidadesVolumen, comentarioEnIdioma, fraseArchivo, lineaEstimado, pzas, cantidadEnIdioma, piezaEnIdioma } from "@/lib/cotizador/solicitud-texto"
import { useFormularioGuardado } from "@/lib/hetna/useFormularioGuardado"
import { EMPRESA } from "@/lib/hetna/empresa"
import { whatsappConTexto } from "@/lib/hetna/navegacion"
import { EXTENSIONES_ARCHIVO, MAX_MB_ARCHIVO } from "@/lib/fabricacion/opciones"
import type { ArchivoSubido } from "@/lib/cotizar/solicitud-taller"
import { subirArchivo } from "@/lib/subir-archivo"
import FormSolicitudTaller from "@/components/hetna/taller/FormSolicitudTaller"
import { MandarEstimado } from "@/components/hetna/cotizador/MandarEstimado"
import { PreciosFirmes } from "@/components/hetna/cotizador/PreciosFirmes"
import { medidaMm } from "@/lib/hetna/pulgadas"
import { PrecioUsd } from "@/components/hetna/moneda/PrecioUsd"
import { useTipoCambio } from "@/lib/moneda/useTipoCambio"
import { soloUsd } from "@/lib/moneda/formato"
import { useParams } from "next/navigation"

// Precio firme HETNA (5 dic 2026): servicios del cotizador que tienen precio firme
const SERVICIO_PF: Partial<Record<TipoMaquina, "laser" | "router" | "plasma" | "impresion3d">> = {
  laser_co2: "laser",
  router: "router",
  plasma: "plasma",
  impresora_3d: "impresion3d",
}

// El cliente piensa en medidas: ancho × alto (y profundidad si es 3D), no en "largo"
const ETIQ_MEDIDA = { largo: "Ancho", ancho: "Alto", alto: "Profundidad" } as const
// Ronda 5 (Luis, Carmen): en piezas planas el tercer campo es el espesor y
// escoge el material de ese grosor (antes decía "Profundidad · sólo 3D")
const ETIQ_MEDIDA_PLANA = { largo: "Ancho", ancho: "Alto", alto: "Espesor" } as const
// Maquinado: bloque de material (ronda 10, Raúl: "Ancho/Alto/Espesor" no era claro)
const ETIQ_MEDIDA_MAQ = { largo: "Largo", ancho: "Ancho", alto: "Alto" } as const
// Acabado del cotizador → opción de la solicitud (ronda 5: llegaba "Selecciona")
const ACABADO_SOLICITUD: Record<string, string> = {
  "": "Sin acabado (tal como sale de la máquina)",
  lijado: "Lijado",
  pulido: "Pulido",
  sellado: "Pintura o barniz",
  pintura: "Pintura o barniz",
}

const VisorCad = dynamic(() => import("@/components/hetna/visor/VisorCad").then((m) => m.VisorCad), { ssr: false })

const CAMPO = "h-11 w-full rounded-xl border border-[#E7E4DC] bg-white px-3 text-sm text-[#142033] outline-none focus:border-[#C2560A]"
const ETIQUETA = "mb-1 block text-[13px] font-semibold text-[#142033]"
const PASO = "flex items-center gap-2 text-[15px] font-extrabold text-[#142033]"
const NUM = "grid h-6 w-6 place-items-center rounded-full bg-[#142033] text-[12px] font-bold text-white"

const METALES_MAQUINADO = ["Aluminio 6061", "Aluminio 7075", "Acero 1018", "Acero inoxidable", "Latón", "Otro (lo indico abajo)"]

const mm = (v: number) => (v >= 100 ? Math.round(v) : Number(v.toFixed(2)))

// servicioInicial: el de /cotizar?servicio=... cuando tiene precio al instante
// (antes ?servicio=Corte plasma abría en Router + MDF).
// antesDeEnviar: talleres cerca y plazos, visibles antes del botón final en el celular (ronda 9, Carmen)
export function CotizadorCliente({ email, nombre, servicioInicial, antesDeEnviar }: { email?: string; nombre?: string; servicioInicial?: TipoMaquina | null; antesDeEnviar?: React.ReactNode }) {
  const entrada = useRef<HTMLInputElement>(null)
  const [archivo, setArchivo] = useState<File | null>(null)
  const [geo, setGeo] = useState<GeoCad | null>(null)
  const [leyendo, setLeyendo] = useState(false)
  const [aMano, setAMano] = useState(false)
  const [dims, setDims] = useState({ largo: "", ancho: "", alto: "" })
  const [complejidad, setComplejidad] = useState<"sencillo" | "normal" | "calado">("normal")
  const [servicio, setServicio] = useState<TipoMaquina>(servicioInicial || "router")
  // Ronda 13 (Beto): "Router CNC" venía marcado y se quedaba para acero. Hasta
  // que el cliente elige, se avisa que es sólo el punto de partida.
  const [servicioTocado, setServicioTocado] = useState(Boolean(servicioInicial))
  const [materialIdx, setMaterialIdx] = useState<number>(() => MATERIALES.findIndex((m) => m.nombre === "MDF 6 mm"))
  const [cantidad, setCantidad] = useState(1)
  const [acabado, setAcabado] = useState("")
  // ¿El cliente eligió el material a mano? Si no, se avisa cuál quedó (ronda 5, Luis: láser con MDF 6 mm)
  const [materialTocado, setMaterialTocado] = useState(false)
  // Letreros de acrílico con luz (ronda 3, dic 2026): el estimado no tiene precio
  // de LED, así que sólo se avisa y va escrito en la solicitud para el taller.
  const [conLed, setConLed] = useState(false)
  const [relleno, setRelleno] = useState(20)
  const [subiendo, setSubiendo] = useState<number | null>(null)
  const [subido, setSubido] = useState<ArchivoSubido | null>(null)
  const [pedir, setPedir] = useState(false)
  const [error, setError] = useState("")
  // Maquinado (fresado de metal): ronda 8 da rango de referencia (antes sin precio; ronda 4, Raúl:
  // llegó desde "Maquinado CNC" y le salió precio de corte en router)
  const [maquinado, setMaquinado] = useState(false)
  // Metal del maquinado (ronda 6, Raúl: no podía decir "aluminio" y el material
  // llegaba vacío a la solicitud). Sin precio: sólo viaja como texto.
  const [metalMaq, setMetalMaq] = useState("")

  // Lo capturado no se borra al salir y volver o al recargar (ronda 4: Beto y
  // Kevin). El archivo no se guarda; sin archivo, la solicitud se vuelve a abrir
  // y FormSolicitudTaller restaura lo que el cliente ya escribió.
  const guardable = useMemo(
    () => ({ aMano, dims, complejidad, servicio, materialIdx, cantidad, acabado, conLed, relleno, maquinado, metalMaq, pedir: pedir && !archivo }),
    [aMano, dims, complejidad, servicio, materialIdx, cantidad, acabado, conLed, relleno, maquinado, metalMaq, pedir, archivo]
  )
  useFormularioGuardado("cotizador-cliente", guardable, (g) => {
    setAMano(g.aMano)
    setDims(g.dims)
    setComplejidad(g.complejidad)
    // ?servicio=… de la liga manda sobre lo guardado
    if (!servicioInicial) setServicio(g.servicio)
    setMaterialIdx(g.materialIdx)
    setCantidad(Math.max(1, g.cantidad))
    setAcabado(g.acabado)
    setConLed(g.conLed)
    setRelleno(g.relleno)
    setMaquinado(g.maquinado)
    if (typeof g.metalMaq === "string") setMetalMaq(g.metalMaq)
    setPedir(g.pedir)
  }, { scroll: true })

  // Ronda 7 (Beto): al tocar "Por volumen" no se notaba el cambio; se lleva la vista a la cantidad
  const volumen = (n: number) => {
    setCantidad(n)
    const c = document.getElementById("cc-cantidad")
    c?.scrollIntoView({ block: "center", behavior: "smooth" })
  }
  const materiales = useMemo(() => materialesPara(servicio), [servicio])
  // Al pasar a láser de fibra o plasma el material era "Aluminio 3 mm", el primero
  // de la lista (ronda 4, Beto quería acero): ahora el primer acero
  const materialPorDefecto = servicio === "laser_fibra" || servicio === "plasma" ? materiales.find((m) => m.clave === "acero") || materiales[0] : materiales[0]
  const material: MaterialRef = MATERIALES[materialIdx] && materiales.includes(MATERIALES[materialIdx]) ? MATERIALES[materialIdx] : materialPorDefecto
  const es3d = servicio === "impresora_3d" || servicio === "router_3d"
  // Espesor escrito en una pieza plana → material de ese grosor (misma familia si existe).
  // Acepta pulgadas (ronda 6, Beto: escribió 1/4" y quedó "Acero cal. 14"); el
  // grosor nominal de la lista (6.4 para 1/4") se acepta con tolerancia.
  const espesorMm = medidaMm(dims.alto)
  const materialDeEspesor = (lista: MaterialRef[], esp: number | null, actual?: MaterialRef) => {
    if (!esp) return null
    const cerca = lista
      .map((m) => ({ m, d: Math.abs(m.espesor - esp) }))
      .filter((x) => x.d <= Math.max(0.6, esp * 0.08))
      .sort((a, b) => a.d - b.d || (a.m.clave === actual?.clave ? -1 : b.m.clave === actual?.clave ? 1 : 0))
    // Ronda 10: la misma familia gana dentro de la tolerancia (láser de fibra con
    // 6 mm elegía Aluminio 6 mm en vez de Acero 1/4", que es el de por defecto)
    const misma = cerca.find((x) => x.m.clave === actual?.clave)
    return (misma || cerca[0])?.m || null
  }
  const cambiarEspesor = (valor: string) => {
    if (es3d || materialTocado) return
    const elegido = materialDeEspesor(materiales, medidaMm(valor), material)
    if (elegido) setMaterialIdx(MATERIALES.indexOf(elegido))
  }
  // Al cambiar de proceso (router → fibra) el espesor ya escrito vuelve a elegir material
  useEffect(() => {
    if (es3d || materialTocado || !aMano) return
    const elegido = materialDeEspesor(materiales, espesorMm, material)
    if (elegido && elegido !== material) setMaterialIdx(MATERIALES.indexOf(elegido))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [servicio, espesorMm])

  const pieza = useMemo(() => {
    if (geo && !aMano) return piezaDeGeo(geo, archivo?.name || "pieza")
    const l = medidaMm(dims.largo) || 0, a = medidaMm(dims.ancho) || 0, h = medidaMm(dims.alto) || 0
    if (!(l > 0 && a > 0)) return null
    return piezaAMano(l, a, h, complejidad, servicio === "impresora_3d" || servicio === "router_3d")
  }, [geo, aMano, dims, complejidad, servicio, archivo])

  const cfg = useConfigPrecios()
  const est = useMemo(() => (pieza && material && !maquinado ? estimar({ servicio, pieza, material, cantidad, acabado, relleno, cfg }) : null), [pieza, material, servicio, cantidad, acabado, relleno, cfg, maquinado])

  // Ronda 8: rangos de referencia del dueño (LED y maquinado), referencias-dueno.ts
  const metalRef = metalDeNombre(metalMaq)
  const rangoMaq = useMemo(() => (maquinado && pieza && metalRef ? estimarMaquinado(pieza.largo, pieza.ancho, pieza.alto, metalRef, cantidad) : null), [maquinado, pieza, metalRef, cantidad])
  const vista = est?.ok ? precioParaMostrar(est, cantidad) : null
  const rangoLed = useMemo(() => (conLed && pieza ? estimarLed(pieza.largo, pieza.ancho, cantidad) : null), [conLed, pieza, cantidad])

  // Medición: una vez por visita, la primera vez que aparece un estimado
  const medido = useRef(false)
  useEffect(() => {
    if (medido.current || !est?.ok) return
    medido.current = true
    trackEstimadoVisto(servicio, Boolean(geo && !aMano))
  }, [est, servicio, geo, aMano])

  const elegirArchivo = async (f: File | undefined) => {
    if (!f) return
    setError("")
    if (f.size > MAX_MB_ARCHIVO * 1024 * 1024) {
      setError(`El archivo pesa más de ${MAX_MB_ARCHIVO} MB. Comprímelo en ZIP o mándalo por la solicitud normal.`)
      return
    }
    setArchivo(f)
    setSubido(null)
    setPedir(false)
    setAMano(false)
    setLeyendo(true)
    try {
      const g = await leerArchivoCad(f)
      setGeo(g)
      if (!g) setError("No pude leer la geometría de ese archivo. Puedes dar las medidas a mano y de todos modos adjuntarlo a la solicitud.")
      else if (g.tipo === "3d") setServicio((s) => (s === "impresora_3d" || s === "router_3d" ? s : "impresora_3d"))
    } catch {
      setGeo(null)
      setError("No pude leer ese archivo. Da las medidas a mano.")
    } finally {
      setLeyendo(false)
    }
  }

  // Sube el archivo al bucket (una vez) y abre la licitación ya llena
  const pedirPropuestas = async () => {
    setError("")
    if (archivo && !subido) {
      setSubiendo(0)
      try {
        const s = await subirArchivo(archivo, setSubiendo)
        setSubido(s)
      } catch (e) {
        setError((e as Error).message || "No se pudo subir el archivo.")
        setSubiendo(null)
        return
      }
      setSubiendo(null)
    }
    setPedir(true)
    setTimeout(() => document.getElementById("licitacion")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50)
  }

  const srv = SERVICIOS.find((s) => s.clave === servicio)!
  const medidasTexto = pieza ? `${mm(pieza.largo)} × ${mm(pieza.ancho)}${pieza.alto ? ` × ${mm(pieza.alto)}` : ""} mm` : ""
  const geoTexto = geo
    ? geo.tipo === "3d"
      ? `${mm(geo.largo)} × ${mm(geo.ancho)} × ${mm(geo.alto)} mm, ${geo.volumen_cm3.toFixed(1)} cm³`
      : `${mm(geo.largo)} × ${mm(geo.ancho)} mm, ${(geo.corte_mm / 1000).toFixed(2)} m de corte, ${geo.contornos} contornos`
    : medidasTexto

  const idioma = useIdioma()
  const esAcrilico = /acr[ií]lico/i.test(material?.nombre || "")
  // Ronda 11 (Luis, Diego): con LED el número grande y el c/u ya incluyen el LED
  const ledActivo = conLed && esAcrilico && rangoLed ? rangoLed : null
  const vistaTotal = est?.ok ? precioConExtra(est, ledActivo, cantidad) : null
  const vistaLed = ledActivo ? precioParaMostrar(ledActivo, cantidad) : null
  const cuMaq = rangoMaq ? cuRangoConIva(rangoMaq.min, rangoMaq.max, cantidad) : null
  // Ronda 18 (Diego): en /us el resumen final sólo traía MXN; ahora va primero en USD.
  const localeUsd = (useParams() as { locale?: string } | null)?.locale
  const tcUsd = useTipoCambio(localeUsd)
  const usdTotal = vistaTotal ? soloUsd(vistaTotal.totalConIva, localeUsd, tcUsd) : null
  const resumenEstimado = vistaTotal && usdTotal
    ? `≈ ${usdTotal} USD (${pesos(vistaTotal.totalConIva)} MXN with VAT${ledActivo ? ", LED included" : ""})`
    : vistaTotal
    ? `≈ ${pesos(vistaTotal.totalConIva)} ${idioma === "en" ? "MXN with VAT" : "MXN con IVA"} (≈ ${pesos(vistaTotal.cuConIva)} ${idioma === "en" ? "each" : "c/u"})${ledActivo ? (idioma === "en" ? ", LED included" : ", con LED") : ""}`
    : undefined
  const textoWhatsApp = est?.ok
    ? `Hola HETNA, tengo una duda sobre este estimado: ${pzas(cantidad)} de ${material.nombre} en ${srv.nombre}${medidasTexto ? `, ${medidasTexto}` : ""}, ${pesos(est.min)} – ${pesos(est.max)} MXN sin IVA.`
    : `Hola HETNA, quiero cotizar maquinado CNC (fresado de metal)${medidasTexto ? ` de ${medidasTexto}` : ""}, ${pzas(cantidad)}.`
  const descripcionMaquinado = `${cantidad} ${cantidad === 1 ? "pieza" : "piezas"} de maquinado CNC (fresado de metal).${medidasTexto ? ` Medidas: ${medidasTexto}.` : ""} ${fraseArchivo(!!archivo)} ${metalMaq ? `Material: ${metalMaq}.` : "Material: lo indico en el campo Material."}${rangoMaq ? ` Referencia HETNA: ${pesos(conIva(rangoMaq.min))} – ${pesos(conIva(rangoMaq.max))} MXN con IVA; el taller da el precio final.` : ""}`
  const descripcionSolicitud = est?.ok && vistaTotal
    ? `${cantidad} ${cantidad === 1 ? "pieza" : "piezas"} de ${material.nombre} en ${srv.nombre}${acabado ? `, acabado: ${ACABADOS.find((a) => a.clave === acabado)?.nombre.toLowerCase()}` : ""}.${ledActivo ? " Letrero con iluminación LED (tira por el contorno, fuente y armado)." : ""} ${geoTexto ? `Medidas: ${geoTexto}. ` : ""}${lineaEstimado(vistaTotal, pesos, vistaLed)} ${fraseArchivo(!!archivo)}`
    : ""
    ? `${cantidad} ${cantidad === 1 ? "pieza" : "piezas"} de ${material.nombre} en ${srv.nombre}${acabado ? `, acabado: ${ACABADOS.find((a) => a.clave === acabado)?.nombre.toLowerCase()}` : ""}.${conLed && esAcrilico ? " Letrero con iluminación LED (tira por el contorno, fuente y armado)." : ""} ${geoTexto ? `Medidas: ${geoTexto}. ` : ""}Estimado HETNA de referencia: ${pesos(est.min)} – ${pesos(est.max)} MXN en total, sin IVA (${pesos(est.precioPieza)} por pieza sin IVA). ${archivo ? "El archivo va adjunto." : "Sin archivo por ahora; las medidas van arriba."}${conLed && esAcrilico && rangoLed ? ` LED de referencia: ${pesos(rangoLed.min)} – ${pesos(rangoLed.max)} MXN sin IVA por ${cantidad === 1 ? "la pieza" : `las ${cantidad} piezas`}. Total aproximado corte + LED: ${pesos(est.min + rangoLed.min)} – ${pesos(est.max + rangoLed.max)} MXN sin IVA (${pesos((est.min + rangoLed.min) * 1.16)} – ${pesos((est.max + rangoLed.max) * 1.16)} con IVA).` : ""}`
    : ""

  return (
    <div className="grid gap-5">
      <div className="grid gap-6 rounded-2xl border border-[#E7E4DC] bg-white p-5 sm:p-7">
        {/* 1. Pieza */}
        <fieldset className="grid gap-3">
          <legend className={PASO}><span className={NUM}>1</span> <T>Tu pieza</T></legend>
          <div className="flex flex-wrap items-center gap-2">
            <input ref={entrada} type="file" accept={EXTENSIONES_ARCHIVO.map((e) => `.${e}`).join(",")} className="hidden" onChange={(e) => elegirArchivo(e.target.files?.[0])} />
            <button type="button" onClick={() => entrada.current?.click()} className={`rounded-xl px-4 py-2.5 text-sm hover:bg-[#FDEEE1] ${aMano && !archivo ? "border border-[#E7E4DC] font-semibold text-[#40403A]" : "border-2 border-[#C2560A] font-bold text-[#C2560A]"}`}>
              <Tr>{archivo ? `📄 ${archivo.name}` : "Subir DXF, SVG, STL, OBJ o STEP"}</Tr>
            </button>
            <button type="button" onClick={() => {
              setAMano((v) => !v)
              if (!aMano) {
                setGeo(null)
                // Ronda 18 (gaby): los campos salían fuera de la vista
                window.setTimeout(() => { const c = document.getElementById("cc-largo"); c?.scrollIntoView({ behavior: "smooth", block: "center" }); c?.focus({ preventScroll: true }) }, 60)
              }
            }} className={`rounded-xl border px-3 py-2.5 text-sm font-semibold ${aMano ? "border-[#C2560A] bg-[#FDEEE1] text-[#C2560A]" : "border-[#E7E4DC] text-[#40403A]"}`}>
              <T>Dar medidas a mano</T>
            </button>
            {leyendo && <span className="text-sm text-[#6B675C]"><T>Leyendo el archivo…</T></span>}
          </div>
          <p className="text-xs text-[#6B675C]"><T>Hasta</T> {MAX_MB_ARCHIVO} <T>MB. El archivo se lee aquí en tu navegador; sólo se sube cuando pides propuestas.</T></p>
          <p className="text-xs text-[#6B675C]"><T>¿Plano en PDF o DWG? Da las medidas a mano y súbelo en la solicitud (siguiente paso).</T></p>
          {geo && !aMano && (
            <div className="grid gap-2">
              <VisorCad geo={geo} alto={260} oscuro />
              <p className="text-sm text-[#40403A]"><Tr>{geoTexto}</Tr></p>
              {geo.avisos.map((a) => (
                <p key={a} className="text-xs text-[#B45309]">⚠ <Tr>{a}</Tr></p>
              ))}
            </div>
          )}
          {aMano && (
            <div className="grid gap-3">
              <div className="grid grid-cols-3 items-end gap-2">
                {(["largo", "ancho", "alto"] as const).map((k) => (
                  <div key={k}>
                    <label className={ETIQUETA} htmlFor={`cc-${k}`}><Tr>{(maquinado ? ETIQ_MEDIDA_MAQ : es3d ? ETIQ_MEDIDA : ETIQ_MEDIDA_PLANA)[k]}</Tr> <T>(mm)</T></label>
                    <input
                      id={`cc-${k}`}
                      className={CAMPO}
                      inputMode="decimal"
                      value={dims[k]}
                      onChange={(e) => {
                        const v = e.target.value.replace(",", ".")
                        setDims({ ...dims, [k]: v })
                        if (k === "alto") cambiarEspesor(v)
                      }}
                      placeholder={k === "alto" ? (es3d ? "100" : "6") : "300"}
                    />
                  </div>
                ))}
              </div>
              <div>
                <label className={ETIQUETA}><T>¿Qué tanto corte lleva?</T></label>
                <div className="flex flex-wrap gap-2">
                  {([["sencillo", "Sencillo (sólo el contorno)"], ["normal", "Normal"], ["calado", "Calado o celosía"]] as const).map(([v, t]) => (
                    <button key={v} type="button" onClick={() => setComplejidad(v)} className={`rounded-full border px-3 py-1.5 text-sm ${complejidad === v ? "border-[#C2560A] bg-[#FDEEE1] font-bold text-[#C2560A]" : "border-[#E7E4DC] text-[#40403A]"}`}><Tr>{t}</Tr></button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </fieldset>

        {/* 2. Proceso */}
        <fieldset className="grid gap-3">
          <legend className={PASO}><span className={NUM}>2</span> <T>Proceso</T></legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {SERVICIOS.map((s) => (
              <button key={s.clave} type="button" aria-pressed={!maquinado && servicio === s.clave} onClick={() => { setServicio(s.clave); setServicioTocado(true); setMaquinado(false); setPedir(false) }} className={`rounded-xl border px-3 py-2.5 text-left transition ${!maquinado && servicio === s.clave ? "border-[#C2560A] bg-[#FDEEE1] ring-1 ring-[#C2560A]" : "border-[#E7E4DC] bg-white hover:border-[#C2560A]"}`}>
                <span className="block text-sm font-bold text-[#142033]"><Tr>{s.emoji}</Tr> <Tr>{s.nombre}</Tr></span>
                <span className="block text-[11px] leading-snug text-[#6B675C]"><T>{s.descripcion}</T></span>
              </button>
            ))}
            <button type="button" aria-pressed={maquinado} onClick={() => { setMaquinado(true); setServicioTocado(true); setPedir(false) }} className={`rounded-xl border px-3 py-2.5 text-left transition ${maquinado ? "border-[#C2560A] bg-[#FDEEE1] ring-1 ring-[#C2560A]" : "border-[#E7E4DC] bg-white hover:border-[#C2560A]"}`}>
              <span className="block text-sm font-bold text-[#142033]">⚙️ <T>Maquinado CNC (metal)</T></span>
              <span className="block text-[11px] leading-snug text-[#6B675C]"><T>Fresado de piezas de aluminio o acero en centro de maquinado o torno</T></span>
            </button>
          </div>
          {!maquinado && servicio === "router" && (!servicioTocado || /acero|inox|alumin|metal|lámina|lamina/i.test(material.nombre)) && (
            <p className="rounded-xl bg-[#FFF4EA] px-3 py-2 text-[13px] text-[#5A3A12]" data-testid="aviso-proceso">
              <T>{servicioTocado ? "Para metal conviene otro proceso:" : "Router CNC está marcado sólo como punto de partida. ¿Tu pieza es de metal?"}</T>{" "}
              <button type="button" onClick={() => { setServicio("laser_fibra"); setServicioTocado(true) }} className="min-h-[32px] font-semibold text-[#C2560A] underline"><T>⚡ Láser de fibra</T></button>{" · "}
              <button type="button" onClick={() => { setServicio("plasma"); setServicioTocado(true) }} className="min-h-[32px] font-semibold text-[#C2560A] underline"><T>🔥 Plasma</T></button>{" · "}
              <button type="button" onClick={() => { setMaquinado(true); setServicioTocado(true) }} className="min-h-[32px] font-semibold text-[#C2560A] underline"><T>⚙️ Maquinado</T></button>
            </p>
          )}
          {servicio === "impresora_3d" && (
            <label className="flex items-center gap-3 text-sm text-[#40403A]">
              <T>Relleno</T> <Tr>{relleno}</Tr> %
              <input type="range" min={5} max={100} step={5} value={relleno} onChange={(e) => setRelleno(Number(e.target.value))} className="flex-1 accent-[#C2560A]" />
            </label>
          )}
        </fieldset>

        {/* 3–5. Material, cantidad, acabado */}
        {!maquinado && (
        <fieldset className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className={ETIQUETA} htmlFor="cc-material"><span className={`${NUM} mr-1 inline-grid`}>3</span> <T>Material</T></label>
            <select id="cc-material" className={CAMPO} value={MATERIALES.indexOf(material)} onChange={(e) => { setMaterialIdx(Number(e.target.value)); setMaterialTocado(true) }}>
              {materiales.map((m) => (
                <option key={m.nombre} value={MATERIALES.indexOf(m)}>{m.nombre}</option>
              ))}
            </select>
            {/* El espacio queda reservado: al elegir material la página ya no salta (ronda 10) */}
            <span className="mt-1 block min-h-[40px] text-[13px] text-[#6B675C]" aria-hidden={materialTocado || undefined}>
              {!materialTocado && <><T>Calculado con</T> <Tr>{material.nombre}</Tr><T>. Cámbialo si tu pieza es de otro material o grosor.</T></>}
            </span>
          </div>
          <div>
            <label className={ETIQUETA} htmlFor="cc-cantidad"><span className={`${NUM} mr-1 inline-grid`}>4</span> <T>Cantidad</T></label>
            <div className="flex gap-1">
              <input id="cc-cantidad" className={CAMPO} inputMode="numeric" value={cantidad} onChange={(e) => setCantidad(Math.max(1, Number(e.target.value.replace(/\D/g, "")) || 1))} />
              {[1, 10, 50].map((n) => (
                <button key={n} type="button" aria-pressed={cantidad === n} aria-label={`${n} ${n === 1 ? "pieza" : "piezas"}`} onClick={() => setCantidad(n)} className={`min-h-[40px] min-w-[40px] touch-manipulation rounded-xl border px-2 text-xs font-semibold hover:border-[#C2560A] ${cantidad === n ? "border-[#C2560A] bg-[#FDEEE1] text-[#C2560A]" : "border-[#E7E4DC] text-[#40403A]"}`}>{n}</button>
              ))}
            </div>
          </div>
          <div>
            <label className={ETIQUETA} htmlFor="cc-acabado"><span className={`${NUM} mr-1 inline-grid`}>5</span> <T>Acabado</T></label>
            <select id="cc-acabado" className={CAMPO} value={acabado} onChange={(e) => setAcabado(e.target.value)}>
              {ACABADOS.map((a) => (
                <option key={a.clave} value={a.clave}>{a.nombre}</option>
              ))}
            </select>
          </div>
        </fieldset>
        )}

        {maquinado && (
          <div className="grid gap-3 rounded-2xl border-2 border-[#142033] bg-[#F8F7F2] p-5">
            <p className="text-[15px] font-bold text-[#142033]"><T>Maquinado (fresado de metal): rango de referencia al instante.</T></p>
            <p className="text-sm text-[#40403A]"><T>Da las medidas del bloque (largo, ancho y alto) y elige aluminio o acero. El precio final depende de la tolerancia y las operaciones: manda tu plano (PDF, DWG o STEP) y los talleres te cotizan.</T></p>
            <div>
              <label className={ETIQUETA} htmlFor="cc-metal-maq"><T>Material</T></label>
              <select id="cc-metal-maq" className={`${CAMPO} max-w-[320px]`} value={metalMaq} onChange={(e) => setMetalMaq(e.target.value)}>
                <option value="">{"Elige el metal (opcional)"}</option>
                {METALES_MAQUINADO.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            <div>
              <label className={ETIQUETA} htmlFor="cc-cantidad-maq"><T>Cantidad</T></label>
              <input id="cc-cantidad-maq" className={`${CAMPO} max-w-[160px]`} inputMode="numeric" value={cantidad} onChange={(e) => setCantidad(Math.max(1, Number(e.target.value.replace(/\D/g, "")) || 1))} />
            </div>
            {rangoMaq ? (
              <div className="rounded-xl bg-white p-4" data-testid="rango-maquinado">
                <p className="text-[26px] font-extrabold leading-none text-[#142033]">{pesos(rangoMaq.min)} – {pesos(rangoMaq.max)} <span className="text-[13px] font-bold text-[#6B675C]">MXN</span></p><PrecioUsd mxn={rangoMaq.min} hasta={rangoMaq.max} />
                <p className="mt-1 text-sm text-[#40403A]"><T>por</T> {cantidad} <Tr>{cantidad === 1 ? "pieza" : "piezas"}</Tr> <T>· material, fresado y preparación · sin IVA ni envío</T></p>
                {/* Ronda 10: c/u y con IVA, igual que el router */}
                <p className="mt-1 text-sm font-semibold text-[#142033]" data-testid="maq-con-iva"><T>Con IVA:</T> {pesos(conIva(rangoMaq.min))} – {pesos(conIva(rangoMaq.max))} · {cuMaq && cuMaq.ancho ? <>{pesos(cuMaq.min)} – {pesos(cuMaq.max)}</> : <>≈ {pesos(cuMaq!.centro)}</>} <T>c/u con IVA</T></p>
                <p className="mt-1 text-xs text-[#40403A]"><b><T>Qué mueve el rango:</T></b> <T>la tolerancia (±0.1 mm cuesta más que ±0.5 mm), cuántas operaciones lleva (caras, barrenos, roscas, cajas) y el metal. Con tu plano el taller da el precio exacto.</T></p>
                <p className="mt-1 text-xs text-[#6B675C]"><T>{LEYENDA_REFERENCIA}</T></p>
              </div>
            ) : (
              <p className="text-xs text-[#6B675C]">{metalMaq && !metalRef ? <T>Ese metal lo cotiza el taller directamente.</T> : <T>Con medidas y metal (aluminio o acero) te damos un rango de referencia.</T>}</p>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" onClick={pedirPropuestas} disabled={subiendo !== null || pedir} className="rounded-xl bg-[#C2560A] px-5 py-3 text-[15px] font-bold text-white hover:bg-[#A84A08] disabled:opacity-60">
                <Tr>{subiendo !== null ? `Subiendo archivo… ${subiendo}%` : pedir ? "Llena tus datos abajo ↓" : "Pedir propuestas de maquinado"}</Tr>
              </button>
              <a href={whatsappConTexto(EMPRESA.whatsapp, textoWhatsApp)} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-[#137A3D] underline"><T>¿Dudas? Escríbenos por WhatsApp</T></a>
            </div>
          </div>
        )}

        {esAcrilico && !maquinado && (
          <label className="flex items-start gap-2 rounded-xl bg-[#FFFFFF] px-4 py-3 text-sm text-[#40403A]">
            <input type="checkbox" checked={conLed} onChange={(e) => {
              // Ronda 13 (Luis): al marcar LED la página saltaba ~290 px. La casilla se queda donde estaba.
              const el = e.currentTarget
              const antes = el.getBoundingClientRect().top
              setConLed(el.checked)
              requestAnimationFrame(() => requestAnimationFrame(() => {
                const d = el.getBoundingClientRect().top - antes
                if (Math.abs(d) > 2) window.scrollBy({ top: d, behavior: "instant" as ScrollBehavior })
              }))
            }} className="mt-0.5 accent-[#C2560A]" />
            <span>
              <T>¿Lleva iluminación LED?</T>{" "}
              <span className="text-[#6B675C]"><T>Tira LED por el contorno, fuente y armado. Se suma al corte en el total y va en tu solicitud.</T></span>
              {rangoLed && (
                <span className="mt-1 block font-semibold text-[#142033]" data-testid="rango-led">
                  <T>LED:</T> {pesos(conIva(rangoLed.min))} – {pesos(conIva(rangoLed.max))} MXN <T>con IVA por</T> {cantidad === 1 ? <T>la pieza</T> : <><T>las</T> {cantidad} <T>piezas</T></>} <PrecioUsd mxn={conIva(rangoLed.min)} hasta={conIva(rangoLed.max)} enLinea /> <span className="font-normal text-[#6B675C]"><T>Ya va sumado al total de abajo. El LED cuesta lo mismo por pieza a cualquier cantidad (sin descuento por volumen). {LEYENDA_REFERENCIA}</T></span>
                </span>
              )}
            </span>
          </label>
        )}

        {error && (
          <p className="rounded-xl bg-[#FDECEA] px-4 py-3 text-sm text-[#B3261E]">
            <Tr>{error}</Tr>
            {archivo && !subido && /subir/i.test(error) && (
              <button type="button" onClick={pedirPropuestas} className="ml-2 min-h-[36px] rounded-lg border border-[#B3261E] px-3 font-semibold"><T>Reintentar</T></button>
            )}
          </p>
        )}

        {/* Resultado */}
        {maquinado ? null : !pieza ? (
          <p className="rounded-xl bg-[#FFFFFF] px-4 py-3 text-sm text-[#40403A]"><T>Sube tu archivo o escribe las medidas y aquí aparece el estimado al instante.</T></p>
        ) : !est || !est.ok ? (
          <p className="rounded-xl bg-[#FFF1E6] px-4 py-3 text-sm text-[#C2560A]"><Tr>{est && !est.ok ? est.motivo : "Completa los datos."}</Tr></p>
        ) : (
          <div className="rounded-2xl border-2 border-[#142033] bg-[#F8F7F2] p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#6B675C]"><T>Estimado HETNA · referencia, no es un precio final</T></p>
            <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
              <div>
                {/* Ronda 10: la misma regla que /cotizar/router-cnc (lib/cotizador/precio-mostrar.ts):
                    número principal = punto medio con IVA, junto al c/u con IVA; el rango, secundario */}
                <p className="text-[30px] font-extrabold leading-none text-[#142033]" data-testid="total-con-iva">≈ {pesos(vistaTotal!.totalConIva)} <span className="text-[14px] font-bold text-[#6B675C]">MXN <T>con IVA</T>{ledActivo ? <> · <T>con LED</T></> : null}</span></p><PrecioUsd mxn={vistaTotal!.totalConIva} />
                <p className="mt-1 text-sm text-[#40403A]" data-testid="cu-con-iva">
                  <b><T>Total por</T> {cantidad} <Tr>{cantidad === 1 ? "pieza" : "piezas"}</Tr></b> · ≈ {pesos(vistaTotal!.cuConIva)} MXN <T>c/u con IVA · sin envío</T> <PrecioUsd mxn={vistaTotal!.cuConIva} enLinea />
                </p>
                <p className="mt-0.5 text-sm text-[#40403A]"><T>Puede variar entre</T> {pesos(vistaTotal!.minConIva)} <T>y</T> {pesos(vistaTotal!.maxConIva)} MXN <T>con IVA según el taller</T></p>
                {ledActivo && vistaLed && vista && (
                  <p className="mt-1 text-sm text-[#40403A]" data-testid="total-led"><T>Desglose con IVA:</T> <T>corte</T> ≈ {pesos(vista.totalConIva)} + <T>LED</T> ≈ {pesos(vistaLed.totalConIva)} <span className="text-[#6B675C]">(<T>LED de</T> {pesos(vistaLed.minConIva)} <T>a</T> {pesos(vistaLed.maxConIva)}, <T>según tamaño de fuente y armado</T>)</span></p>
                )}
              </div>
              <div className="text-right text-sm text-[#40403A]">
                <p>⏱ <Tr>{est.tiempoPiezaMin < 1 ? `${Math.round(est.tiempoPiezaMin * 60)} s` : `${est.tiempoPiezaMin.toFixed(1)} min`}</Tr> <T>de máquina por pieza</T></p>
                {est.hojas > 0 && <p>📐 {est.piezasPorHoja >= 1 ? <><Tr>{Math.floor(est.piezasPorHoja)}</Tr> <T>por hoja ·</T></> : <T>En secciones unidas ·</T>} <Tr>{est.hojas}</Tr> <Tr>{est.hojas === 1 ? "hoja" : "hojas"}</Tr> <T>de</T> <Tr>{material.nombre}</Tr></p>}
                {est.hojas > 0 && est.piezasPorHoja >= 1 && <p className="text-xs text-[#6B675C]"><Tr>{`(${MARGEN_TEXTO})`}</Tr></p>}
                {est.gramos > 0 && <p>⚖️ ≈ <Tr>{textoPeso(est.gramos)}</Tr> <T>{cantidad > 1 ? "en total" : "de material"}</T>{cantidad > 1 && <> (<Tr>{textoPeso(est.gramos / cantidad)}</Tr> <T>c/u</T>)</>}</p>}
              </div>
            </div>
            <p className="mt-2 text-xs text-[#6B675C]"><T>Tiempo:</T> <Tr>{est.explicacion}</Tr><T>. Costos de referencia de talleres en México; cada taller cotiza con los suyos.</T></p>
            <AvisoEnvioFueraMexico className="mt-2" />
            {est.avisos.map((a) => (
              <p key={a} className="mt-1 text-xs text-[#B45309]">⚠ <Tr>{a}</Tr></p>
            ))}
            {cantidadesVolumen(cantidad).length > 0 && (
              <p className="mt-3 flex flex-wrap items-center gap-x-1 gap-y-1 text-xs text-[#40403A]">
                <T>{ledActivo ? "Por volumen (c/u con IVA, corte + LED):" : "Por volumen (c/u con IVA):"}</T><Tr>{" "}</Tr>
                {[...new Set([...cantidadesVolumen(cantidad), cantidad])].sort((a, b) => a - b).map((n) => {
                  let e = n === cantidad ? est : estimar({ servicio, pieza, material, cantidad: n, acabado, relleno, cfg })
                  const tuyo = n === cantidad
                  // Ronda 12 (Lupita): la tabla de volumen no incluía el LED. Se suma el LED medio por pieza.
                  const ledCu = ledActivo ? (ledActivo.min + ledActivo.max) / 2 / Math.max(1, cantidad) : 0
                  if (e.ok && ledCu) e = { ...e, total: e.total + ledCu * n }
                  return e.ok ? <button key={n} type="button" aria-current={tuyo || undefined} onClick={() => volumen(n)} className={`touch-manipulation mr-1 min-h-[32px] rounded-lg px-1 hover:text-[#C2560A] ${tuyo ? "bg-[#FDEEE1] font-bold text-[#B34D07]" : "underline decoration-dotted"}`}><Tr>{pzas(n)}</Tr> ≈ {pesos(cuConIva(e.total, n))} MXN c/u<PrecioUsd mxn={cuConIva(e.total, n)} enLinea />{tuyo ? <> <T>(tu pedido)</T></> : null}</button> : null
                })}
              </p>
            )}
            <div className="mt-4 mb-24 flex flex-wrap items-center gap-3 md:mb-0">
              <button type="button" onClick={pedirPropuestas} disabled={subiendo !== null || pedir} className="rounded-xl bg-[#C2560A] px-5 py-3 text-[15px] font-bold text-white hover:bg-[#A84A08] disabled:opacity-60">
                <Tr>{subiendo !== null ? `Subiendo archivo… ${subiendo}%` : pedir ? "Llena tus datos abajo ↓" : "Pedir propuestas a talleres"}</Tr>
              </button>
              <p className="text-xs text-[#6B675C]"><T>Gratis. Los talleres verificados de HETNA te mandan su precio y tiempo real; tú eliges y pagas protegido por HETNA.</T></p>
            </div>
            <a href={whatsappConTexto(EMPRESA.whatsapp, textoWhatsApp)} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-[40px] items-center gap-1 text-sm font-semibold text-[#137A3D] underline"><T>¿Dudas? Escríbenos por WhatsApp</T></a>
            {/* Precio firme: sólo con archivo leído (medidas reales) */}
            {geo && !aMano && SERVICIO_PF[servicio] && (
              <PreciosFirmes
                servicio={SERVICIO_PF[servicio]!}
                medidas={{ largo: geo.largo, ancho: geo.ancho, alto: geo.tipo === "3d" ? geo.alto : 0, corte_mm: geo.corte_mm, perforaciones: geo.perforaciones, volumen_cm3: geo.volumen_cm3 }}
                cantidad={cantidad}
                archivo={archivo}
                subido={subido}
                alSubir={setSubido}
                email={email}
                nombre={nombre}
              />
            )}
            {!pedir && (
              <MandarEstimado
                key={`${servicio}|${material.nombre}|${cantidad}|${Math.round(est.min)}`}
                servicio={srv.nombre}
                material={material.nombre}
                largoMm={pieza.largo}
                anchoMm={pieza.ancho}
                cantidad={cantidad}
                min={est.min}
                max={est.max}
                emailInicial={email}
              />
            )}
          </div>
        )}
      </div>

      {pedir && maquinado && (
        <div id="licitacion" className="grid gap-3">
          <h2 className="text-[20px] font-bold text-[#1B1B18]"><T>Pide propuestas de maquinado</T></h2>
          <p className="text-sm text-[#4A4943]"><T>{archivo ? "Tu archivo y los datos de tu pieza ya van puestos; falta tu contacto y dónde lo entregamos." : "Los datos de tu pieza ya van puestos; sube tu plano si lo tienes y pon tus datos de contacto."}</T></p>
          {antesDeEnviar && <div className="lg:hidden">{antesDeEnviar}</div>}
          <FormSolicitudTaller
            servicioInicial="Maquinado"
            necesidadInicial="Pieza terminada"
            prellenado={{
              pieza: geo && !aMano ? pieza?.nombre || piezaEnIdioma("Pieza maquinada", idioma === "en") : piezaEnIdioma("Pieza maquinada", idioma === "en"),
              medidas: geoTexto || undefined,
              proceso: "Maquinado",
              material: metalMaq || undefined,
              archivos: subido ? [{ ...subido, geo: geoTexto }] : [],
              cantidad: cantidadEnIdioma(cantidad, idioma === "en"),
              descripcion: comentarioEnIdioma(descripcionMaquinado, idioma === "en"),
            }}
            resumenEstimado={rangoMaq ? `${pesos(conIva(rangoMaq.min))} – ${pesos(conIva(rangoMaq.max))} ${idioma === "en" ? "MXN with VAT" : "MXN con IVA"}` : undefined}
          />
        </div>
      )}

      {pedir && !maquinado && est?.ok && (
        <div id="licitacion" className="grid gap-3">
          <h2 className="text-[20px] font-bold text-[#1B1B18]"><T>Pide propuestas a los talleres</T></h2>
          <p className="text-sm text-[#4A4943]"><T>{archivo ? "Tu archivo y los datos de tu pieza ya van puestos; falta tu contacto y dónde lo entregamos." : "Los datos de tu pieza ya van puestos; falta tu contacto y dónde lo entregamos."}</T></p>
          {antesDeEnviar && <div className="lg:hidden">{antesDeEnviar}</div>}
          <FormSolicitudTaller
            // El formulario ya tiene "Corte láser de fibra" (ronda 7, Beto: llegaba "Corte láser" = CO2)
            servicioInicial={servicio === "laser_fibra" ? "Corte láser de fibra" : srv.solicitud}
            etiquetaServicio={servicio === "laser_fibra" ? "Corte láser de fibra (metal)" : undefined}
            necesidadInicial="Cortar piezas"
            prellenado={{
              // Sin archivo no se repiten las medidas ("Pieza 200×150 mm · 200 × 150 mm", ronda 4)
              pieza: geo && !aMano ? pieza!.nombre : piezaEnIdioma("Pieza a la medida", idioma === "en"),
              medidas: geoTexto,
              // La solicitud sólo tiene "Corte láser": el material dice que es de fibra (ronda 3, dic 2026)
              material: servicio === "laser_fibra" ? `${material.nombre} (láser de fibra)` : material.nombre,
              proceso: servicio === "laser_fibra" ? "Corte láser de fibra" : srv.solicitud,
              archivos: subido ? [{ ...subido, geo: geoTexto }] : [],
              cantidad: cantidadEnIdioma(cantidad, idioma === "en"),
              descripcion: comentarioEnIdioma(descripcionSolicitud, idioma === "en"),
              acabado: ACABADO_SOLICITUD[acabado],
            }}
            resumenEstimado={resumenEstimado}
          />
          {(email || nombre) && <p className="text-xs text-[#6B675C]"><T>Sesión de</T> {nombre || email}<T>: la solicitud quedará en Mis solicitudes de fabricación.</T></p>}
        </div>
      )}
    </div>
  )
}
