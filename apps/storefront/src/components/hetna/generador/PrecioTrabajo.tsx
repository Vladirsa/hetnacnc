"use client"

// Precio aproximado + cantidad + «Mandar a fabricar» para los generadores que no
// salen de un solo DXF: impresión 3D (Modelos 3D, letras impresas) y trabajos con
// varios materiales (letras 3D en caja). Hermano de PrecioFabricar. Nació porque
// las herramientas más abiertas no decían cuánto cuesta (dic 2026: 195 aperturas,
// 0 solicitudes). Es una referencia: los talleres dan su precio final.
import { T } from "@/components/hetna/i18n/Idioma"
import { useState } from "react"

import { type EntradaPrecioEnVivo, pesos, usePrecioSuma } from "@/components/hetna/cotizar/usePrecioEnVivo"
import { useAvisarPrecio } from "@/components/hetna/estudio/useAvisarPrecio"

const IVA = 1.16

type Props = {
  /** Lo que lleva UNA pieza o UN juego; vacío = todavía no hay diseño */
  entradas: EntradaPrecioEnVivo[]
  /** En qué se calculó: "en PLA", "en MDF 6 mm y acrílico 3 mm" */
  detalle: string
  /** Manda el trabajo a la solicitud. `nota`: el precio que vio el cliente. Devuelve false si no se pudo. */
  fabricar: (cantidad: number, nota: string) => boolean
  /** Página de fondo blanco (Modelos 3D); si no, el estudio oscuro */
  claro?: boolean
  /** La pieza se está rearmando: el precio se queda a la vista, pero todavía no se manda */
  ocupado?: boolean
}

export function PrecioTrabajo({ entradas, detalle, fabricar, claro = false, ocupado = false }: Props) {
  const [cantidad, setCantidad] = useState(1)
  const [aviso, setAviso] = useState("")
  const { precio, cargando } = usePrecioSuma(entradas.map((e) => ({ ...e, cantidad: e.cantidad * cantidad })), 500)
  const linea = useAvisarPrecio(!!precio)
  if (!entradas.length) return null

  const rango = precio ? `${pesos(precio.minimo * IVA)} – ${pesos(precio.maximo * IVA)}` : ""
  const tenue = claro ? "text-[#6B6A63]" : "text-[#9AA6B8]"
  const mandar = () => {
    setAviso("")
    const nota = precio ? `Precio aproximado que vi en HETNA: ${rango} con IVA incluido, sin envío (${cantidad} ${cantidad === 1 ? "pieza" : "piezas"}, ${detalle}).` : ""
    if (!fabricar(cantidad, nota)) setAviso("El archivo es muy grande para mandarlo. Descárgalo y súbelo en la solicitud.")
  }

  return (
    <div
      data-testid="precio-trabajo"
      className={`flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 ${claro ? "rounded-[12px] border border-[#F2C9A5] bg-[#FFF8F1] text-[#1B1B18]" : "border-t border-[#1F2937] bg-[#121923] text-[#E6EBF2]"}`}
    >
      <div ref={linea} className={`flex min-w-0 flex-col ${cargando ? "opacity-60" : ""}`}>
        <span className={`text-[11px] font-semibold uppercase tracking-wide ${claro ? "text-[#8A3D06]" : "text-[#9AA6B8]"}`}><T>¿Cuánto cuesta que te lo hagan?</T></span>
        {precio ? (
          <>
            <b className="text-[18px] leading-tight">{rango}</b>
            <span className={`text-[12px] ${tenue}`}>
              <T>Con IVA, sin envío</T> · <T>{detalle}</T>
              {cantidad > 1 && <> · ≈ {pesos((precio.recomendado * IVA) / cantidad)} <T>c/u</T></>}
            </span>
          </>
        ) : (
          <span className={`text-[13px] ${tenue}`}><T>{cargando ? "Calculando…" : "Sin estimado: el taller te da su precio."}</T></span>
        )}
      </div>
      <div className="ml-auto flex items-center gap-2">
        <label className={`flex items-center gap-1.5 text-[12.5px] ${tenue}`}>
          <T>Cantidad</T>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={10000}
            value={cantidad}
            onChange={(e) => setCantidad(Math.max(1, Math.min(10000, Math.round(Number(e.target.value) || 1))))}
            // 16 px: con menos, el iPhone acerca la página al tocar el campo
            className={`h-10 w-16 rounded-[8px] border px-2 text-[16px] ${claro ? "border-[#E7E4DC] bg-white text-[#1B1B18]" : "border-[#2A3546] bg-[#0F151E] text-white"}`}
          />
        </label>
        <button type="button" onClick={mandar} disabled={ocupado} className="flex min-h-[40px] items-center justify-center rounded-[10px] bg-[#FF6A1A] px-4 text-[14.5px] font-extrabold text-white hover:bg-[#E65C12] disabled:opacity-60">
          <T>Mandar a fabricar</T>
        </button>
      </div>
      {aviso && <p className={`m-0 w-full text-[12.5px] ${claro ? "text-[#8A1C1C]" : "text-[#F6B8AE]"}`}><T>{aviso}</T></p>}
    </div>
  )
}
