"use client"

// En la liga privada del cliente: sus archivos, agregar los que falten, quién descargó sus planos y modelos (cada
// descarga queda registrada en HETNA) y el botón para borrarlos cuando la
// solicitud termina. Problema 4 de la auditoría.
import { T } from "@/components/hetna/i18n/Idioma"
import { useRouter } from "next/navigation"
import { useRef, useState, useTransition } from "react"

import { agregarArchivosSolicitud, borrarArchivosSolicitud, type ArchivoSubido, type VistaSolicitud } from "@/lib/cotizar/solicitud-taller"
import { EXTENSIONES_ARCHIVO, MAX_ARCHIVOS, MAX_MB_ARCHIVO } from "@/lib/fabricacion/opciones"
import { subirArchivo } from "@/lib/subir-archivo"

const fecha = (s: string) =>
  new Date(s).toLocaleDateString("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })

export default function ArchivosProtegidos({ token, s }: { token: string; s: VistaSolicitud }) {
  const router = useRouter()
  const [pendiente, iniciar] = useTransition()
  const [error, setError] = useState("")
  const a = s.archivos_protegidos
  const entrada = useRef<HTMLInputElement>(null)
  const [subiendo, setSubiendo] = useState("")
  const [listo, setListo] = useState("")
  const archivos = s.trabajo?.archivos || []
  const tiene = archivos.length > 0
  const libres = a?.libres || 0
  if (!a || (!tiene && !a.borrados_en && !libres)) return null

  const agregar = async (elegidos: File[]) => {
    if (!elegidos.length || subiendo) return
    setError("")
    setListo("")
    if (elegidos.length > libres) return setError(`Puedes agregar ${libres} ${libres === 1 ? "archivo" : "archivos"} más. Si tienes más, júntalos en un ZIP.`)
    const subidos: ArchivoSubido[] = []
    const fallas: string[] = []
    for (const f of elegidos) {
      const avance = (n: number) => setSubiendo(`${f.name} · ${n}%`)
      avance(0)
      try {
        subidos.push(await subirArchivo(f, avance))
      } catch (e) {
        fallas.push(`«${f.name}»: ${(e as Error)?.message || "No se pudo subir."}`)
      }
    }
    if (subidos.length) {
      const r = await agregarArchivosSolicitud(token, subidos)
      if (r.ok) setListo(`Listo, ya está en tu solicitud: ${subidos.map((x) => x.nombre).join(", ")}.`)
      else fallas.push(r.mensaje)
      router.refresh()
    }
    setSubiendo("")
    setError(fallas.join(" "))
  }

  const borrar = () => {
    if (!window.confirm("¿Borrar tus archivos para siempre? Nadie podrá volver a descargarlos, tampoco tú desde aquí.")) return
    iniciar(async () => {
      setError("")
      const r = await borrarArchivosSolicitud(token)
      if (!r.ok) return setError(r.mensaje)
      router.refresh()
    })
  }

  return (
    <section className="mt-6 rounded-2xl border border-[#E7E4DC] bg-white p-5 sm:p-6">
      <h2 className="text-lg font-extrabold text-[#142033]"><T>Tus archivos</T></h2>
      {a.borrados_en ? (
        <p className="mt-2 text-sm text-[#40403A]">
          <T>Se borraron el</T> {fecha(a.borrados_en)}: {a.borrados.join(", ")}<T>. Ya no se pueden descargar.</T>
        </p>
      ) : (
        <>
          {tiene && (
            <ul className="mt-3 flex flex-wrap gap-2 text-sm" data-testid="mis-archivos">
              {archivos.map((x) => (
                <li key={x.clave} className="max-w-full break-all rounded-lg bg-[#F4F2EC] px-3 py-1.5 font-semibold text-[#142033]">📄 {x.nombre}</li>
              ))}
            </ul>
          )}
          {libres > 0 && (
            <div className="mt-3 rounded-xl border-2 border-dashed border-[#C2560A]/50 bg-[#FFFAF5] p-4">
              <p className="font-bold text-[#142033]"><T>{tiene ? "¿Te faltó algún archivo?" : "¿Tienes tu diseño o una foto?"}</T></p>
              <p className="mt-0.5 text-sm text-[#40403A]">
                <T>Súbelo aquí (DXF, DWG, PDF, STL, STEP, fotos o ZIP): con él los talleres te cotizan con más precisión. Hasta</T> {MAX_ARCHIVOS} <T>archivos de</T> {MAX_MB_ARCHIVO} MB.
              </p>
              <input
                ref={entrada}
                type="file"
                multiple
                accept={EXTENSIONES_ARCHIVO.join(",")}
                className="hidden"
                data-testid="agregar-archivo-input"
                onChange={(e) => {
                  const xs = Array.from(e.target.files || [])
                  e.target.value = ""
                  void agregar(xs)
                }}
              />
              <button type="button" disabled={!!subiendo} onClick={() => entrada.current?.click()} className="mt-3 min-h-[44px] rounded-xl bg-[#C2560A] px-5 text-sm font-bold text-white disabled:opacity-60">
                <T>{subiendo ? "Subiendo…" : "Agregar archivo"}</T>
              </button>
              {subiendo && <p className="mt-2 truncate text-sm font-semibold text-[#17633A]">{subiendo}</p>}
            </div>
          )}
          {listo && <p className="mt-2 text-sm font-semibold text-[#1E7B3A]" role="status" data-testid="agregar-listo">✓ {listo}</p>}
          {tiene && <><p className="mt-3 text-sm text-[#40403A]">
            <T>Están en un almacenamiento privado. Mientras recibes propuestas, los descargan sólo los talleres que pueden
            cotizar tu solicitud, según los permisos que elegiste; en cuanto eliges una propuesta o la solicitud cierra,
            únicamente el taller elegido. Cada liga dura una hora y cada descarga queda registrada aquí.</T>
            {" "}<T>Se borran</T> {a.dias_conservacion} <T>días después de que la solicitud se cierra o se cancela.</T>
          </p>
          {a.descargas.length === 0 ? (
            <p className="mt-3 text-sm text-[#6B675C]"><T>Nadie ha descargado tus archivos todavía.</T></p>
          ) : (
            <ul className="mt-3 grid gap-1 text-sm text-[#40403A]">
              {a.descargas.slice(0, 30).map((d, i) => (
                <li key={i}>
                  <span className="text-xs text-[#6B675C]">{fecha(d.fecha)}</span> · <strong>{d.quien}</strong>{" "}
                  {d.accion === "vista" ? "vio" : "descargó"} {d.archivo}
                </li>
              ))}
            </ul>
          )}
          </>}
          {a.puede_borrar && (
            <button
              type="button"
              onClick={borrar}
              disabled={pendiente}
              className="mt-4 rounded-xl border border-[#B3261E] px-4 py-2 text-sm font-semibold text-[#B3261E] disabled:opacity-60"
            >
              {pendiente ? "Borrando…" : "Borrar mis archivos ahora"}
            </button>
          )}
          {error && <p className="mt-2 text-sm text-[#B3261E]" role="alert">{error}</p>}
        </>
      )}
    </section>
  )
}
