"use client"

// "Varios nombres" en las herramientas gratis que hacen una pieza con un texto (letrero, placa
// redonda, letras 3D): el cliente escribe la lista, un nombre por renglón, y baja un ZIP con una
// carpeta por nombre, con los mismos ajustes que tiene en pantalla. Cada herramienta da su
// `generar(nombre)` (null mientras no carga la letra), que devuelve los archivos de esa pieza o
// lanza un error con el motivo. La lista y el armado están en lib/generador/zip-nombres.
import { useState } from "react"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import { descargar } from "@/components/hetna/estudio3d/Controles"
import { type ArchivoZip, MAX_NOMBRES_ZIP, armarZipNombres, nombresDeTexto, problemaDeLista } from "@/lib/generador/zip-nombres"

export type { ArchivoZip }

export function ListaNombresZip({ generar, prefijo, nota, oscuro = false }: { generar: ((nombre: string) => ArchivoZip[]) | null; prefijo: string; nota?: string; oscuro?: boolean }) {
  const t = useT()
  const [abierto, setAbierto] = useState(false)
  const [texto, setTexto] = useState("")
  const [aviso, setAviso] = useState("")
  const [trabajando, setTrabajando] = useState(false)
  const nombres = nombresDeTexto(texto)

  const bajar = async () => {
    setAviso("")
    const problema = problemaDeLista(nombres)
    if (problema) return setAviso(t(problema))
    if (!generar) return
    setTrabajando(true)
    try {
      const r = await armarZipNombres(nombres, generar, () => new Promise((ok) => setTimeout(ok, 0)))
      const motivos = r.fallaron.map((f) => `${f.nombre}${f.motivo ? ` (${t(f.motivo)})` : ""}`).join(", ")
      if (!r.hechos.length) return setAviso(`${t("No se pudo armar ningún nombre.")} ${motivos}`)
      // fflate sólo se baja al usarlo; sin comprimir y fuera del hilo de la página (los STL pesan MB)
      const { strToU8, zip } = await import("fflate")
      const z: Record<string, Uint8Array> = {}
      for (const [ruta, d] of Object.entries(r.archivos)) z[ruta] = typeof d === "string" ? strToU8(d) : d instanceof Uint8Array ? d : new Uint8Array(d)
      z["LEEME.txt"] = strToU8(t(`HETNA: una carpeta por nombre (${r.hechos.length}), con los ajustes que tenías en pantalla.`) + "\r\n")
      const datos = await new Promise<Uint8Array>((ok, mal) => zip(z, { level: 0 }, (e, d) => (e ? mal(e) : ok(d))))
      descargar(`${prefijo}-${r.hechos.length}-nombres.zip`, new Blob([datos as BlobPart], { type: "application/zip" }), "application/zip")
      if (r.fallaron.length) setAviso(`${t("No entraron:")} ${motivos}`)
    } catch {
      setAviso(t("No se pudo armar el ZIP. Prueba con menos nombres."))
    } finally {
      setTrabajando(false)
    }
  }

  const caja = oscuro ? "border-[#2B3648] bg-[#1C2431] text-white" : "border-[#E7E4DC] bg-white text-[#1B1B18]"
  const suave = oscuro ? "text-[#8A97AB]" : "text-[#6B6A63]"
  return (
    <div className={`rounded-[12px] border p-3 ${caja}`} data-testid="lista-nombres-zip">
      <label className="flex cursor-pointer items-center gap-2 text-[14px] font-semibold">
        <input type="checkbox" checked={abierto} onChange={(e) => setAbierto(e.target.checked)} />
        <T>Varios nombres: un archivo por nombre (ZIP)</T>
      </label>
      {abierto && (
        <div className="mt-2 flex flex-col gap-2">
          {nota && <span className={`text-[12px] ${suave}`}><T>{nota}</T></span>}
          <textarea
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            rows={5}
            placeholder={t("Un nombre por renglón")}
            className={`w-full rounded-[8px] border px-3 py-2 text-[15px] outline-none focus:border-[#C2560A] ${oscuro ? "border-[#2B3648] bg-[#141B26] text-white" : "border-[#E7E4DC] bg-white"}`}
            aria-label={t("Nombres, uno por renglón")}
          />
          <span className={`text-[12px] ${suave}`}>{t(`${nombres.length} / ${MAX_NOMBRES_ZIP} nombres`)}</span>
          <button
            type="button"
            onClick={() => void bajar()}
            disabled={trabajando || !generar}
            className="rounded-[8px] bg-[#C2560A] px-4 py-2 text-[14px] font-semibold text-white hover:bg-[#A84A08] disabled:opacity-60"
          >
            {trabajando ? t("Armando…") : t(`Descargar ZIP (${nombres.length})`)}
          </button>
          {aviso && <span role="alert" className="text-[13px] text-[#C2410C]">{aviso}</span>}
        </div>
      )}
    </div>
  )
}
