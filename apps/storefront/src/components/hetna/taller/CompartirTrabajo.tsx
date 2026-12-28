"use client"

// «¿Nos dejas mostrar cómo quedó?»: el cliente, con su pedido ya entregado, sube
// sus fotos y da permiso para la galería de Trabajos reales. HETNA las revisa
// antes de publicar y él las puede retirar cuando quiera.
import { useState } from "react"
import { useRouter } from "next/navigation"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import { compartirTrabajo, retirarTrabajo, subirFotoTrabajo, type VistaSolicitud } from "@/lib/cotizar/solicitud-taller"
import { reducirFoto } from "@/lib/imagenes/reducir"

const BOTON = "rounded-xl bg-[#C2560A] px-5 py-2.5 font-semibold text-white disabled:opacity-50"

export default function CompartirTrabajo({ token, s }: { token: string; s: VistaSolicitud }) {
  const t = useT()
  const router = useRouter()
  const c = s.compartir
  const [abierto, setAbierto] = useState(false)
  const [fotos, setFotos] = useState<{ id: string; vista: string }[]>([])
  const [permiso, setPermiso] = useState(false)
  const [ciudad, setCiudad] = useState(false)
  const [ocupado, setOcupado] = useState<"" | "subiendo" | "enviando">("")
  const [confirmar, setConfirmar] = useState(false)
  const [error, setError] = useState("")
  if (!c) return null

  const agregar = async (lista: FileList | null) => {
    if (!lista?.length) return
    setError("")
    setOcupado("subiendo")
    try {
      for (const archivo of Array.from(lista).filter((a) => a.type.startsWith("image/")).slice(0, c.max - fotos.length)) {
        const vista = await reducirFoto(archivo)
        const r = await subirFotoTrabajo(token, vista)
        if (!r.ok) {
          setError(r.mensaje)
          break
        }
        setFotos((f) => [...f, { id: r.id, vista }])
      }
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setOcupado("")
    }
  }
  const enviar = async () => {
    setError("")
    setOcupado("enviando")
    const r = await compartirTrabajo(token, { fotos: fotos.map((f) => f.id), permiso, ciudad })
    setOcupado("")
    if (!r.ok) return setError(r.mensaje)
    setAbierto(false)
    setFotos([])
    setPermiso(false)
    router.refresh()
  }
  const retirar = async () => {
    setError("")
    setOcupado("enviando")
    const r = await retirarTrabajo(token)
    setOcupado("")
    setConfirmar(false)
    if (!r.ok) return setError(r.mensaje)
    router.refresh()
  }

  if (c.estado !== "ninguno" && !abierto) {
    return (
      <section className="mt-4 rounded-2xl border border-[#1E7B3A]/30 bg-[#EEF6EE] p-5" data-testid="compartir-trabajo">
        <p className="font-extrabold text-[#1F5A2B]"><T>{c.estado === "publicado" ? "Tu pieza ya está en Trabajos reales" : "Recibimos tus fotos"}</T></p>
        <p className="mt-1 text-sm text-[#1F5A2B]"><T>{c.estado === "publicado" ? "Gracias por dejarnos mostrarla. Si cambias de opinión, retírala aquí." : "Las revisamos y, si todo está bien, salen en Trabajos reales. No aparece tu nombre."}</T></p>
        <div className="mt-2 flex flex-wrap items-center gap-4 text-sm font-semibold">
          <button type="button" disabled={!!ocupado} onClick={() => setAbierto(true)} className="text-[#142033] underline"><T>Cambiar las fotos</T></button>
          {confirmar ? (
            <>
              <button type="button" disabled={!!ocupado} onClick={retirar} className="text-[#B3261E] underline"><T>Sí, retirar y borrar las fotos</T></button>
              <button type="button" onClick={() => setConfirmar(false)} className="text-[#142033] underline"><T>No, dejarlas</T></button>
            </>
          ) : (
            <button type="button" disabled={!!ocupado} onClick={() => setConfirmar(true)} className="text-[#B3261E] underline"><T>Retirar mi permiso</T></button>
          )}
        </div>
        {error && <p role="alert" className="mt-2 text-sm text-[#B3261E]"><T>{error}</T></p>}
      </section>
    )
  }

  return (
    <section className="mt-4 rounded-2xl border border-[#E7E4DC] bg-white p-5 sm:p-6" data-testid="compartir-trabajo">
      <h2 className="text-lg font-extrabold text-[#142033]"><T>¿Nos dejas mostrar cómo quedó?</T></h2>
      <p className="mt-1 text-sm text-[#6B675C]"><T>Sube una foto de tu pieza para nuestra página de Trabajos reales. Es opcional y no cambia nada de tu pedido.</T></p>
      {!abierto ? (
        <button type="button" onClick={() => setAbierto(true)} className="mt-3 rounded-xl border border-[#C2560A] px-4 py-2 font-semibold text-[#B34D07]"><T>Subir fotos de mi pieza</T></button>
      ) : (
        <div className="mt-4 grid gap-4">
          <div className="flex flex-wrap gap-3">
            {fotos.map((f) => (
              <span key={f.id} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={f.vista} alt="" className="h-20 w-20 rounded-lg object-cover" />
                <button type="button" aria-label={t("Quitar foto")} onClick={() => setFotos((x) => x.filter((y) => y.id !== f.id))} className="absolute -right-2 -top-2 h-7 w-7 rounded-full bg-[#142033] text-sm font-bold text-white">×</button>
              </span>
            ))}
            {fotos.length < c.max && (
              <label className="flex h-20 w-28 cursor-pointer items-center justify-center rounded-lg border-2 border-dashed border-[#D9D5C9] px-2 text-center text-sm font-semibold text-[#142033] focus-within:border-[#C2560A]">
                <T>{ocupado === "subiendo" ? "Subiendo…" : "+ Agregar foto"}</T>
                <input type="file" accept="image/*" multiple disabled={!!ocupado} className="sr-only" onChange={(e) => { agregar(e.target.files); e.target.value = "" }} />
              </label>
            )}
          </div>
          <p className="text-xs text-[#6B675C]"><T>Que no salgan personas, direcciones, placas ni logotipos que no sean tuyos.</T></p>
          {c.ciudad && (
            <label className="flex items-start gap-2 text-sm text-[#142033]">
              <input type="checkbox" checked={ciudad} onChange={(e) => setCiudad(e.target.checked)} className="mt-1 accent-[#C2560A]" />
              <span><T>Mostrar también mi ciudad</T> ({c.ciudad})</span>
            </label>
          )}
          <label className="flex items-start gap-2 text-sm text-[#142033]">
            <input type="checkbox" checked={permiso} onChange={(e) => setPermiso(e.target.checked)} className="mt-1 accent-[#C2560A]" />
            <span><T>{c.permiso}</T></span>
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" disabled={!permiso || !fotos.length || !!ocupado} onClick={enviar} className={BOTON}><T>{ocupado === "enviando" ? "Enviando…" : "Enviar fotos"}</T></button>
            <button type="button" disabled={!!ocupado} onClick={() => setAbierto(false)} className="text-sm font-semibold text-[#142033] underline"><T>Ahora no</T></button>
          </div>
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-[#B3261E]"><T>{error}</T></p>}
    </section>
  )
}
