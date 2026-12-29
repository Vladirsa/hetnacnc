"use client"

// El Excel del mueble: uno para la maderería (corte y compras, sin precios) y otro para el taller, con
// sus costos. Se activa con la misma descarga que los demás archivos. Se arma en el navegador
// (lib/muebles/excelMueble.ts).
import { useState } from "react"

import { bajarArchivo } from "@/components/hetna/generador/editor/base"
import { T, useT } from "@/components/hetna/i18n/Idioma"
import { type BaseCobro, sumarCobros } from "@/lib/muebles/cobros"
import type { DatosExcel } from "@/lib/muebles/excelMueble"

import { useVenta } from "./PrecioCliente"

type Datos = Omit<DatosExcel, "cobros" | "margen" | "iva">
type Props = {
  /** se pide hasta el clic, para no armar la lista en cada cambio del diseño */
  datos: () => Datos
  /** los cobros que ya sumó el editor; sin esto se leen los guardados, con `base` */
  venta?: Pick<DatosExcel, "cobros" | "margen" | "iva">
  base?: BaseCobro
  archivo: string
  pagado: boolean
}

const BOTON = "min-h-[44px] rounded-[8px] bg-[#1C2431] px-2 py-2 text-[12.5px] font-semibold text-white hover:bg-[#243045] disabled:opacity-40"

export function ExcelMueble({ datos, venta, base = { muebles: 1, metros: 0, metrosCubierta: 0 }, archivo, pagado }: Props) {
  const t = useT()
  const guardada = useVenta()
  const [aviso, setAviso] = useState("")
  const bajar = async (conCostos: boolean) => {
    setAviso("")
    try {
      const { excelDeMueble } = await import("@/lib/muebles/excelMueble")
      const v = venta ?? { cobros: sumarCobros(guardada.guardado, base), margen: guardada.venta.margen, iva: guardada.venta.iva }
      const libro = excelDeMueble({ ...datos(), ...v }, conCostos)
      bajarArchivo(`${archivo}-${conCostos ? "costos" : "madereria"}.xlsx`, libro as BlobPart, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
      setAviso(conCostos ? "Listo. Lleva tus costos y tu ganancia: no lo mandes al cliente." : "Listo. No lleva precios: lo puedes mandar a la maderería.")
    } catch {
      setAviso("No se pudo armar el Excel. Vuelve a intentarlo.")
    }
  }
  return (
    <div className="flex flex-col gap-1.5" data-testid="excel-mueble">
      <span className="text-[12.5px] font-semibold text-white"><T>Excel</T></span>
      <div className="grid grid-cols-2 gap-1.5">
        {([[false, "Para la maderería", "Corte y compras, sin precios"], [true, "Con mis costos", "Además costos, ganancia e IVA"]] as const).map(([con, texto, detalle]) => (
          <button key={texto} type="button" onClick={() => bajar(con)} disabled={!pagado} title={pagado ? undefined : t("Se activa al descargar los archivos de corte.")} className={BOTON} data-testid={con ? "excel-costos" : "excel-madereria"}>
            <T>{texto}</T>
            <span className="block text-[11px] font-normal text-[#8A97AB]"><T>{detalle}</T></span>
          </button>
        ))}
      </div>
      {aviso && <span role="status" className="text-[12px] leading-snug text-[#8A97AB]" data-testid="excel-aviso"><T>{aviso}</T></span>}
    </div>
  )
}
