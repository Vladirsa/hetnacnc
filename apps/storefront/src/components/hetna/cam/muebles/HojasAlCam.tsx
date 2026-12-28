"use client"

// «Al CAM, hoja por hoja» (Un mueble): cada hoja se abre en el CAM 2D con su grosor, desde su
// esquina y con las operaciones puestas (lib/muebles/hojaAlCam.ts). Una hoja = un programa.
import { useState } from "react"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import { avisarUso } from "@/lib/generador/uso"
import { mandarHojaAlCam } from "@/lib/muebles/hojaAlCam"
import { avisosDeHerrajes } from "@/lib/muebles/trabajoCam"
import type { HojaCam } from "@/lib/muebles/hojasCam"

type Props = {
  hojas: HojaCam[]
  nombre: string
  fresa: number
  /** Lo que va arriba del botón de cada hoja (su grosor, cuando el archivo no lo trae) */
  antes?: (i: number) => React.ReactNode
  /** Hojas que todavía no se pueden abrir */
  espera?: (i: number) => boolean
}

const LLAVE = "hetna_hoja_cam_acostada"
const leerAcostada = () => {
  try {
    return window.localStorage.getItem(LLAVE) === "1"
  } catch {
    return false
  }
}

export function HojasAlCam({ hojas, nombre, fresa, antes, espera }: Props) {
  const t = useT()
  const [acostada, setAcostada] = useState(leerAcostada)
  const [abriendo, setAbriendo] = useState<number | null>(null)
  const [fallo, setFallo] = useState(false)
  if (!hojas.length) return null
  const capas = new Set(hojas.flatMap((h) => h.trazos.map((x) => x.capa || "")))
  const abajo = [...capas].some((c) => /_ABAJO$/.test(c)), canto = [...capas].some((c) => /^CANTO_D/.test(c))
  // revisión de herrajes: barrenos, cazoletas o ranuras que no caben en el grosor de su hoja
  const herrajes = [...new Set(hojas.flatMap((h) => avisosDeHerrajes(h)))]
  const girar = (v: boolean) => {
    setAcostada(v)
    try {
      window.localStorage.setItem(LLAVE, v ? "1" : "0")
    } catch {
      // sin permiso de guardar: vale mientras la página siga abierta
    }
  }
  const abrir = async (i: number) => {
    setAbriendo(i)
    const ok = await mandarHojaAlCam(hojas[i], { nombre, fresa, parada: !acostada })
    if (ok) avisarUso("cam")
    setFallo(!ok)
    setAbriendo(null)
  }
  return (
    <div className="flex flex-col gap-2 rounded-[10px] border border-white/15 p-3" data-testid="hojas-al-cam">
      <p className="m-0 text-[12.5px] leading-snug text-white/75">
        <T>Cada hoja es un programa. Se abre con barrenos, ranuras y cortes ya puestos a su profundidad.</T>
      </p>
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {hojas.map((h, i) => {
          // «Melamina blanca 18 mm · hoja 1 de 4»: primero lo que cambia de un renglón a otro
          const [material, cual = ""] = h.nombre.split(" · ")
          const esHoja = /^(hoja|retazo)/.test(cual)
          return (
          <li key={i}>
            {antes?.(i)}
            <button type="button" onClick={() => void abrir(i)} disabled={abriendo !== null || !!espera?.(i)} className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-[8px] border border-white/15 px-3 py-1.5 text-left transition hover:border-[#F07A1A] disabled:opacity-50">
              <span className="min-w-0">
                <span className="block text-[12.5px] font-semibold text-white"><T>{esHoja ? cual[0].toUpperCase() + cual.slice(1) : h.nombre}</T></span>
                <span className="block text-[11px] text-white/55">{esHoja && <><T>{material}</T> · </>}{h.piezas} {t(h.piezas === 1 ? "pieza" : "piezas")}</span>
              </span>
              <span className="shrink-0 text-[12.5px] font-bold text-[#F07A1A]">{abriendo === i ? t("Abriendo…") : <><T>Al CAM</T> →</>}</span>
            </button>
          </li>
          )
        })}
      </ul>
      <label className="flex min-h-[36px] cursor-pointer items-center gap-2 text-[12px] text-white/70">
        <input type="checkbox" checked={acostada} onChange={(e) => girar(e.target.checked)} className="h-4 w-4 accent-[#F07A1A]" />
        <T>Mi mesa recibe la hoja acostada (el largo en X)</T>
      </label>
      <p className="m-0 text-[11px] leading-snug text-white/55">
        <T>El cero va en la esquina de la hoja.</T> <T>Revisa la fresa y simula antes de cortar.</T>
        {abajo && <> <T>Los barrenos de la cara de abajo no van en el programa: voltea esas piezas y hazlos aparte.</T></>}
        {canto && <> <T>Los barrenos del canto se hacen con taladro y guía.</T></>}
      </p>
      {herrajes.length > 0 && (
        <ul data-testid="avisos-herrajes" className="m-0 flex list-none flex-col gap-1 rounded-[8px] bg-[#2a1a0c] p-2 text-[11.5px] leading-snug text-[#F6C79B]">
          {herrajes.map((a) => <li key={a}>⚠ <T>{a}</T></li>)}
        </ul>
      )}
      <p className="m-0 text-[11px] leading-snug text-white/55" data-testid="nota-piel">
        <T>Las piezas chicas (menos de 0.12 m²) van con piel de cebolla: se les dejan 0.4 mm y se sueltan en la última pasada. Se puede cambiar en la operación de corte.</T>
      </p>
      {fallo && <p role="alert" className="m-0 text-[12px] text-[#F6B8AE]"><T>No se pudo pasar al CAM. Descarga el DXF y súbelo en el CAM 2D.</T></p>}
    </div>
  )
}
