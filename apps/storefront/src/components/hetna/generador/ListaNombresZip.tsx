"use client"

// "Varios nombres" en las herramientas gratis que hacen una pieza con un texto (letrero, placa
// redonda, letras 3D): el cliente escribe la lista, un nombre por renglón, y baja un ZIP con una
// carpeta por nombre, con los mismos ajustes que tiene en pantalla. Cada herramienta da su
// `generar(nombre)`, que devuelve los archivos de esa pieza (o lanza un error si no se puede).
import { strToU8, zipSync } from "fflate"
import { useState } from "react"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import { MAX_NOMBRES, nombresDeLista } from "@/lib/personalizacion"

export type ArchivoZip = { nombre: string; datos: string | ArrayBuffer | Uint8Array }

/** Nombre de carpeta seguro: sin acentos ni signos, y sin repetir (Ana, Ana-2…). */
export function carpetasDe(nombres: string[]): string[] {
  const usadas = new Map<string, number>()
  return nombres.map((n) => {
    const base = n.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40).toLowerCase() || "nombre"
    const k = (usadas.get(base) || 0) + 1
    usadas.set(base, k)
    return k > 1 ? `${base}-${k}` : base
  })
}

const aBytes = (d: ArchivoZip["datos"]) => (typeof d === "string" ? strToU8(d) : d instanceof Uint8Array ? d : new Uint8Array(d))

export function ListaNombresZip({ generar, prefijo, nota, oscuro = false, listo = true }: { generar: (nombre: string) => ArchivoZip[]; prefijo: string; nota?: string; oscuro?: boolean; listo?: boolean }) {
  const t = useT()
  const [abierto, setAbierto] = useState(false)
  const [texto, setTexto] = useState("")
  const [aviso, setAviso] = useState("")
  const [trabajando, setTrabajando] = useState(false)
  const nombres = nombresDeLista(texto)

  const bajar = async () => {
    setAviso("")
    if (!nombres.length) return setAviso(t("Escribe al menos un nombre."))
    if (nombres.length > MAX_NOMBRES) return setAviso(t(`Puedes pedir hasta ${MAX_NOMBRES} nombres de una vez.`))
    setTrabajando(true)
    const z: Record<string, Uint8Array> = {}
    const fallaron: string[] = []
    const carpetas = carpetasDe(nombres)
    for (let i = 0; i < nombres.length; i++) {
      // (un respiro entre pieza y pieza para que la página no se congele)
      await new Promise((r) => setTimeout(r, 0))
      try {
        const archivos = generar(nombres[i])
        if (!archivos.length) throw new Error("vacío")
        for (const a of archivos) z[`${carpetas[i]}/${a.nombre}`] = aBytes(a.datos)
      } catch {
        fallaron.push(nombres[i])
      }
    }
    setTrabajando(false)
    if (!Object.keys(z).length) return setAviso(t("No se pudo armar ningún nombre. Revisa la letra o las medidas."))
    z["LEEME.txt"] = strToU8(`HETNA: una carpeta por nombre (${nombres.length - fallaron.length}), con los ajustes que tenías en pantalla.\r\n`)
    const url = URL.createObjectURL(new Blob([zipSync(z) as BlobPart], { type: "application/zip" }))
    const a = document.createElement("a")
    a.href = url
    a.download = `${prefijo}-${nombres.length - fallaron.length}-nombres.zip`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
    if (fallaron.length) setAviso(t(`No entraron: ${fallaron.join(", ")}.`))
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
          <span className={`text-[12px] ${suave}`}>{t(`${nombres.length} / ${MAX_NOMBRES} nombres`)}</span>
          <button
            type="button"
            onClick={() => void bajar()}
            disabled={trabajando || !listo}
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
