"use client"

// El mueble en 3D para SketchUp: DAE para las versiones de pago y STL para la gratis. Es uno de los
// archivos del diseño: se activa con la misma descarga que ya se cobra (o va incluido en el plan).
// El archivo se arma en el navegador (lib/generador/modelo3d.ts).
import { useState } from "react"

import { bajarArchivo } from "@/components/hetna/generador/editor/base"
import { T, useT } from "@/components/hetna/i18n/Idioma"
import type { PiezaModelo, Tramo } from "@/lib/generador/modelo3d"
import type { Accesorio } from "@/lib/generador/componentes"

type Props = { mueble: { piezas: PiezaModelo[]; accesorios?: Accesorio[] }; tramos?: Tramo[]; nombre: string; archivo: string; pagado: boolean }

const BOTON = "min-h-[44px] rounded-[8px] bg-[#1C2431] px-2 py-2 text-[12.5px] font-semibold text-white hover:bg-[#243045] disabled:opacity-40"

export function ModeloSketchUp({ mueble, tramos, nombre, archivo, pagado }: Props) {
  const t = useT()
  const [aviso, setAviso] = useState("")
  const bajar = async (tipo: "dae" | "stl") => {
    setAviso("")
    try {
      const { cuerposDeMueble, daeDeMueble, stlDeMueble } = await import("@/lib/generador/modelo3d")
      const cuerpos = cuerposDeMueble(mueble, tramos)
      if (tipo === "dae") bajarArchivo(`${archivo}.dae`, daeDeMueble(cuerpos, nombre), "model/vnd.collada+xml")
      else bajarArchivo(`${archivo}.stl`, stlDeMueble(cuerpos), "model/stl")
      setAviso(tipo === "dae" ? "Listo. En SketchUp: Archivo → Importar y elige el archivo DAE." : "Listo. En SketchUp impórtalo y elige milímetros como unidad.")
    } catch {
      setAviso("No se pudo armar el modelo 3D. Vuelve a intentarlo.")
    }
  }
  return (
    <div className="flex flex-col gap-1.5" data-testid="modelo-sketchup">
      <span className="text-[12.5px] font-semibold text-white"><T>Modelo 3D para SketchUp</T></span>
      <div className="grid grid-cols-2 gap-1.5">
        {([["dae", "Bajar DAE", "SketchUp Go, Pro y Studio"], ["stl", "Bajar STL", "SketchUp gratis: sólo la forma"]] as const).map(([tipo, texto, detalle]) => (
          <button key={tipo} type="button" onClick={() => bajar(tipo)} disabled={!pagado || !mueble.piezas.length} title={pagado ? undefined : t("Se activa al descargar los archivos de corte.")} className={BOTON} data-testid={`modelo-${tipo}`}>
            <T>{texto}</T>
            <span className="block text-[11px] font-normal text-[#8A97AB]"><T>{detalle}</T></span>
          </button>
        ))}
      </div>
      <span role="status" className="text-[12px] leading-snug text-[#8A97AB]" data-testid="modelo-aviso">
        <T>{aviso || (pagado ? "Lo que cambies en SketchUp no regresa a este diseño ni a los archivos de corte." : "Se activa al descargar los archivos de corte.")}</T>
      </span>
    </div>
  )
}
