"use client"

// Diseñar → ver precio → mandar a fabricar en un paso (estrategia 2.6).
// Toma el DXF que acaba de generar la herramienta, lo revisa (revisión del
// archivo, 1.1), muestra el precio en vivo con la cantidad (1.2) y lo manda a
// la solicitud de fabricación con el archivo ya cargado.
import { T } from "@/components/hetna/i18n/Idioma"
import { useEffect, useMemo, useRef, useState } from "react"
import { useParams } from "next/navigation"

import { RevisionArchivo } from "@/components/hetna/cotizar/RevisionArchivo"
import { puntosRevision } from "@/lib/cotizador/revision-archivo"
import { leerDxf, type GeoCad } from "@/lib/cotizador/archivo-cad"
import { pesos, usePrecioEnVivo } from "@/components/hetna/cotizar/usePrecioEnVivo"
import { useAvisarPrecio } from "@/components/hetna/estudio/useAvisarPrecio"
import { mandarAFabricar, precioMDF, procesoDeServicio } from "@/lib/generador/aCotizador"
import { calcularHojas, SEPARACION, textoHojas } from "@/lib/cotizador/hojas"

type Props = {
  /** DXF generado (en mm) */
  dxf: string
  nombreArchivo: string
  pieza: string
  medidas?: string
  maquina: "laser" | "router"
  /** Espesor del material en mm, para elegir el material de la tarifa */
  espesorMm?: number
  /** Barra delgada debajo de la vista 3D (computadora). En el panel tapaba
   *  los controles del diseño (Vlado, 23 nov 2026). */
  barra?: boolean
  /** Qué necesita el taller además de cortar (p. ej. "corte + grabado") */
  trabajo?: string
  /** Proceso a prellenar (p. ej. "Grabado"); si falta, se deduce de la máquina */
  proceso?: string
  /** Texto personalizado (letrero, nombres): viaja a la solicitud */
  texto?: string
}


const IVA = 1.16

export function PrecioFabricar({ dxf, nombreArchivo, pieza, medidas, maquina, espesorMm, barra = false, trabajo, proceso, texto }: Props) {
  const { locale } = useParams<{ locale: string }>()
  const [cantidad, setCantidad] = useState(1)
  const [aviso, setAviso] = useState("")
  // La hoja "por revisar" debe poder cerrarse: X, tocar fuera, Escape o scroll.
  const hojaRef = useRef<HTMLDetailsElement>(null)
  const [hojaAbierta, setHojaAbierta] = useState(false)
  useEffect(() => {
    if (!hojaAbierta) return
    const cerrar = () => setHojaAbierta(false)
    const fuera = (e: PointerEvent) => {
      if (hojaRef.current && !hojaRef.current.contains(e.target as Node)) cerrar()
    }
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") cerrar() }
    const y0 = window.scrollY
    const scroll = () => { if (Math.abs(window.scrollY - y0) > 40) cerrar() }
    document.addEventListener("pointerdown", fuera)
    document.addEventListener("keydown", tecla)
    window.addEventListener("scroll", scroll, { passive: true })
    return () => {
      document.removeEventListener("pointerdown", fuera)
      document.removeEventListener("keydown", tecla)
      window.removeEventListener("scroll", scroll)
    }
  }, [hojaAbierta])

  const geo: GeoCad | null = useMemo(() => {
    try {
      return dxf ? leerDxf(dxf) : null
    } catch {
      return null
    }
  }, [dxf])

  const { servicio, material } = precioMDF(maquina, espesorMm)
  // Lo que ve el cliente y llega a la solicitud: el MDF que eligió, no la categoría
  // de tarifa ("Acrílico, cuero, tela u otro" para 6 mm; ronda 11, Kevin y Paola).
  const materialLegible = espesorMm ? `MDF ${espesorMm} mm` : material
  const { precio, cargando } = usePrecioEnVivo(
    geo && geo.largo > 0 && geo.ancho > 0
      ? { servicio, material, ancho: Math.max(1, Math.round(geo.ancho) / 10), largo: Math.max(1, Math.round(geo.largo) / 10), cantidad: Math.max(1, cantidad) }
      : null,
    400,
  )

  // embudo: «vio el precio» (Letreros y Cajas salían siempre en 0; dic 2026)
  const linea = useAvisarPrecio(!!precio)

  if (!geo) return null

  const fabricar = () => {
    setAviso("")
    const ok = mandarAFabricar(`${nombreArchivo}.dxf`, dxf, locale, {
      pieza: cantidad > 1 ? `${cantidad} × ${pieza}` : pieza,
      texto,
      medidas,
      material: materialLegible,
      proceso: proceso || procesoDeServicio(servicio),
      // Ronda 5 (Ana): la placa llegaba como "sólo que la corten" y sin el precio que ya vio
      nota: [
        `Pieza diseñada con las herramientas de HETNA: ${pieza}${medidas ? `, ${medidas}` : ""}.`,
        trabajo || "El archivo de corte va adjunto; sólo necesito que la corten.",
        precio ? `Precio aproximado que vi en HETNA: ${pesos(precio.minimo * IVA)} – ${pesos(precio.maximo * IVA)} con IVA incluido (${cantidad} ${cantidad === 1 ? "pieza" : "piezas"}).` : "",
      ].filter(Boolean).join(" "),
    })
    if (!ok) setAviso("El archivo es muy grande para mandarlo. Descárgalo y súbelo en la solicitud.")
  }

  if (barra) {
    const puntos = puntosRevision(geo, { proceso: maquina, espesor_mm: espesorMm })
    const problemas = puntos.filter((p) => p.nivel === "problema").length
    const revisar = puntos.filter((p) => p.nivel === "revisar").length
    return (
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#1F2937] bg-[#121923] px-4 py-2.5 text-[#E6EBF2]" data-testid="barra-fabricar">
        <div ref={linea} className={`flex items-baseline gap-2 ${cargando ? "opacity-60" : ""}`}>
          <span className="text-[11px] font-semibold uppercase tracking-wide text-[#9AA6B8]"><T>Precio aprox.</T></span>
          {precio ? (
            <>
              <b className="text-[18px] text-white">
                {pesos(precio.minimo * IVA)} – {pesos(precio.maximo * IVA)}
              </b>
              <span className="text-[12px] text-[#9AA6B8]">
                <T>IVA incluido</T><T>{cantidad > 1 ? ` · ≈ ${pesos((precio.recomendado * IVA) / cantidad)} c/u` : ""}</T>
              </span>
            </>
          ) : (
            <span className="text-[13px] text-[#9AA6B8]"><T>{cargando ? "Calculando…" : "Sin estimado"}</T></span>
          )}
        </div>
        <label className="flex items-center gap-2 text-[12.5px] text-[#C9D2E0]">
          <T>Cantidad</T>
          <input
            type="number"
            min={1}
            max={10000}
            value={cantidad}
            onChange={(e) => setCantidad(Math.max(1, Math.min(10000, Math.round(Number(e.target.value) || 1))))}
            className="h-9 w-20 rounded-[8px] border border-[#2A3546] bg-[#0F151E] px-2.5 text-[14px] text-white"
          />
        </label>
        {/* Revisión del archivo y hojas de material: se abren al tocar */}
        <details
          ref={hojaRef}
          className="relative"
          open={hojaAbierta}
          onToggle={(e) => setHojaAbierta((e.currentTarget as HTMLDetailsElement).open)}
        >
          <summary
            className={`cursor-pointer list-none rounded-full border px-3 py-1.5 text-[12.5px] font-semibold ${
              problemas ? "border-[#7A2A22] text-[#F6B8AE]" : revisar ? "border-[#6B5A2A] text-[#F2D29B]" : "border-[#245236] text-[#9FE0B5]"
            }`}
          >
            <T>{problemas ? `⚠ ${problemas === 1 ? "1 cosa por corregir" : `${problemas} cosas por corregir`}` : revisar ? `• ${revisar} por revisar` : "✓ Archivo revisado"}</T>
          </summary>
          <div className="fixed inset-x-3 bottom-[calc(80px+env(safe-area-inset-bottom))] z-[70] max-h-[60vh] overflow-y-auto sm:absolute sm:inset-x-auto sm:bottom-full sm:left-0 sm:z-20 sm:mb-2 sm:max-h-none sm:w-[340px] flex flex-col gap-2 rounded-[12px] border border-[#F2C9A5] bg-[#FFF8F1] p-3 text-[#1B1B18] shadow-xl">
            <button
              type="button"
              aria-label="Cerrar"
              onClick={() => setHojaAbierta(false)}
              className="ml-auto flex h-9 w-9 items-center justify-center rounded-full border border-[#E5D3C0] bg-white text-[18px] font-bold leading-none text-[#1B1B18]"
            >
              ×
            </button>
            {geo.largo > 0 && (
              <p className="m-0 rounded-[8px] bg-white px-3 py-2 text-[13px] text-[#1B1B18]">
                <b className="text-[#1B1B18]"><T>Material:</T></b><T>{" "}</T>
                <T>{textoHojas(calcularHojas({ pzL: geo.largo, pzA: geo.ancho, piezas: cantidad, ...SEPARACION[servicio] }))}</T>.
              </p>
            )}
            <RevisionArchivo geo={geo} proceso={maquina} espesor_mm={espesorMm} />
            <p className="m-0 text-[11.5px] text-[#7A776E]">
              <T>Estimado de referencia en</T> {materialLegible}<T>, sin envío. Al mandarlo, el archivo va cargado y los talleres te dan su precio final; tú eliges.</T>
            </p>
          </div>
        </details>
        <button
          type="button"
          onClick={fabricar}
          className="ml-auto flex min-h-[40px] items-center justify-center rounded-[10px] bg-[#FF6A1A] px-5 text-[14.5px] font-extrabold text-white hover:bg-[#E65C12]"
        >
          <T>Mandar a fabricar</T>
        </button>
        {aviso && <p className="m-0 w-full text-[12.5px] text-[#F6B8AE]"><T>{aviso}</T></p>}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3 rounded-[12px] border border-[#F2C9A5] bg-[#FFF8F1] p-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div ref={linea}>
          <p className="m-0 text-[12px] font-semibold uppercase tracking-wide text-[#8A3D06]"><T>Precio para fabricarlo</T></p>
          {precio ? (
            <p className={`m-0 text-[24px] font-extrabold leading-tight text-[#1B1B18] ${cargando ? "opacity-60" : ""}`}>
              {pesos(precio.minimo * IVA)} – {pesos(precio.maximo * IVA)} <span className="text-[13px] font-semibold text-[#6B6A63]"><T>IVA incluido</T></span>
            </p>
          ) : (
            <p className="m-0 text-[14px] text-[#6B6A63]"><T>{cargando ? "Calculando…" : "Sin estimado para este diseño"}</T></p>
          )}
          {precio && cantidad > 1 && (
            <p className="m-0 text-[12px] text-[#6B6A63]">≈ {pesos((precio.recomendado * IVA) / cantidad)} <T>cada uno, IVA incluido</T></p>
          )}
        </div>
        <label className="flex flex-col gap-1 text-[12.5px] font-medium text-[#1B1B18]">
          <T>Cantidad</T>
          <input
            type="number"
            min={1}
            max={10000}
            value={cantidad}
            onChange={(e) => setCantidad(Math.max(1, Math.min(10000, Math.round(Number(e.target.value) || 1))))}
            className="w-24 rounded-[8px] border border-[#E7E4DC] bg-white px-3 py-2 text-[14px]"
          />
        </label>
      </div>
      {geo.largo > 0 && (
        <p className="m-0 rounded-[8px] bg-white px-3 py-2 text-[12.5px] text-[#40403A]">
          <b className="text-[#1B1B18]"><T>Material:</T></b><T>{" "}</T>
          <T>{textoHojas(calcularHojas({ pzL: geo.largo, pzA: geo.ancho, piezas: cantidad, ...SEPARACION[servicio] }))}</T>.
        </p>
      )}
      <RevisionArchivo geo={geo} proceso={maquina} espesor_mm={espesorMm} />
      <button
        type="button"
        onClick={fabricar}
        className="flex w-full items-center justify-center gap-2 rounded-[10px] bg-[#FF6A1A] py-3.5 text-[15px] font-extrabold text-white hover:bg-[#E65C12]"
      >
        <T>Mandar a fabricar</T>
      </button>
      {aviso && <p className="m-0 text-[13px] text-[#8A1C1C]"><T>{aviso}</T></p>}
      <p className="m-0 text-[11.5px] text-[#7A776E]">
        <T>Estimado de referencia en</T> {materialLegible}<T>, sin envío. Al mandarlo, el archivo va cargado y los talleres te dan su precio final; tú eliges.</T>
      </p>
    </div>
  )
}
