"use client"

// Ventana "Personalizar" (como en AliExpress): por cada campo que pide el
// taller, su imagen de referencia, su nombre con * si es obligatorio, la
// explicación y el cuadro con contador (0/6), las opciones con miniatura (tipo
// de letra) o la subida de imagen (JPEG o PNG de hasta 10 MB). "Guardar"
// revisa que esté completo; el servidor lo vuelve a revisar al agregarlo.
import { useEffect, useRef, useState } from "react"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import { type ConfigPersonalizacion, MAX_MB_IMAGEN, type Respuestas, faltaEn } from "@/lib/personalizacion"
import { subirArchivo } from "@/lib/subir-archivo"

export function VentanaPersonalizar({ config, inicial, cerrar, guardar }: { config: ConfigPersonalizacion; inicial: Respuestas; cerrar: () => void; guardar: (r: Respuestas) => void }) {
  const t = useT()
  const [r, setR] = useState<Respuestas>(inicial)
  const [error, setError] = useState("")
  const [subiendo, setSubiendo] = useState<Record<string, number>>({})
  const caja = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && cerrar()
    window.addEventListener("keydown", esc)
    const antes = document.body.style.overflow
    document.body.style.overflow = "hidden"
    caja.current?.focus()
    return () => {
      window.removeEventListener("keydown", esc)
      document.body.style.overflow = antes
    }
  }, [cerrar])

  const poner = (id: string, v: Respuestas[string]) => {
    setR((x) => ({ ...x, [id]: v }))
    setError("")
  }

  const subir = async (id: string, f?: File | null) => {
    if (!f) return
    if (!/^image\/(jpeg|png)$/.test(f.type)) return setError(t("Sube una imagen JPEG o PNG."))
    if (f.size > MAX_MB_IMAGEN * 1024 * 1024) return setError(`${t("La imagen puede pesar hasta")} ${MAX_MB_IMAGEN} MB.`)
    setSubiendo((s) => ({ ...s, [id]: 0 }))
    try {
      const g = await subirArchivo(f, (n) => setSubiendo((s) => ({ ...s, [id]: n })), "personalizacion")
      poner(id, { clave: g.clave, nombre: g.nombre })
    } catch (e) {
      setError(e instanceof Error ? e.message : t("No se pudo subir la imagen."))
    } finally {
      setSubiendo((s) => {
        const c = { ...s }
        delete c[id]
        return c
      })
    }
  }

  const alGuardar = () => {
    if (Object.keys(subiendo).length) return setError(t("Espera a que termine de subir la imagen."))
    const falta = faltaEn(config, r)
    if (falta) return setError(t(falta))
    guardar(r)
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 sm:items-center" role="dialog" aria-modal="true" aria-label={t("Personalizar")} onClick={(e) => e.target === e.currentTarget && cerrar()}>
      <div ref={caja} tabIndex={-1} className="flex max-h-[92dvh] w-full max-w-[640px] flex-col rounded-t-[16px] bg-white outline-none sm:rounded-[16px]">
        <div className="flex items-center justify-between border-b border-[#E7E4DC] px-5 py-4">
          <h2 className="m-0 text-[20px] font-bold text-[#1B1B18]"><T>Personalizar</T></h2>
          <button type="button" onClick={cerrar} aria-label={t("Cerrar")} className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F4F2EC] text-[18px] text-[#4A4943] hover:bg-[#E7E4DC]">×</button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {config.dias ? (
            <p className="mb-4 rounded-[8px] bg-[#FFF7EC] px-3 py-2 text-[13px] text-[#7A4A12]">
              <T>El taller lo elabora en</T> {config.dias} <T>{config.dias === 1 ? "día" : "días"}</T> <T>después de tu pago, antes de enviarlo.</T>
            </p>
          ) : null}
          {config.campos.map((c) => {
            const v = r[c.id]
            const texto = typeof v === "string" ? v : ""
            return (
              <div key={c.id} className="mb-5">
                {c.imagen && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.imagen} alt="" className="mb-3 max-h-[260px] w-auto max-w-full rounded-[10px] border border-[#E7E4DC] object-contain" loading="lazy" />
                )}
                <p className="m-0 text-[15px] font-bold text-[#1B1B18]">
                  {c.obligatorio && <span className="text-[#C2410C]">*</span>}
                  <T>{c.etiqueta}</T>
                </p>
                {c.ayuda && <p className="mb-2 mt-0.5 text-[13px] text-[#6B6A63]"><T>{c.ayuda}</T></p>}
                {c.tipo === "texto" && (
                  <div className="mt-1.5 flex items-center rounded-[10px] border border-[#D9D5CC] px-3 focus-within:border-[#C2560A]">
                    <input
                      value={texto}
                      maxLength={c.max || 30}
                      onChange={(e) => poner(c.id, e.target.value)}
                      placeholder={t("Escribe aquí tu texto")}
                      className="h-11 min-w-0 flex-1 bg-transparent text-[15px] outline-none"
                      aria-label={c.etiqueta}
                    />
                    <span className="shrink-0 pl-2 text-[12px] text-[#6B6A63]">{texto.length} / {c.max || 30}</span>
                  </div>
                )}
                {c.tipo === "opcion" && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {(c.opciones || []).map((o) => {
                      const activa = texto === o.nombre
                      return (
                        <button
                          key={o.nombre}
                          type="button"
                          onClick={() => poner(c.id, activa && !c.obligatorio ? "" : o.nombre)}
                          aria-pressed={activa}
                          className={`flex flex-col items-center gap-1 rounded-[10px] border-2 p-1.5 text-[12.5px] font-semibold ${activa ? "border-[#C2560A] bg-[#FFF3EC] text-[#9A3F06]" : "border-[#E7E4DC] text-[#4A4943] hover:border-[#C9C5BA]"}`}
                        >
                          {o.imagen && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={o.imagen} alt="" className="h-[72px] w-[72px] rounded-[6px] object-cover" loading="lazy" />
                          )}
                          <span className="px-1.5 py-0.5"><T>{o.nombre}</T></span>
                        </button>
                      )
                    })}
                  </div>
                )}
                {c.tipo === "imagen" && (
                  <div className="mt-2">
                    {v && typeof v === "object" ? (
                      <div className="flex items-center gap-3 rounded-[10px] border border-[#CFE6D7] bg-[#EEF7F0] px-3 py-2.5 text-[14px]">
                        <span className="min-w-0 flex-1 truncate font-semibold text-[#17633A]">✓ {v.nombre}</span>
                        <button type="button" onClick={() => poner(c.id, undefined)} className="text-[13px] font-semibold text-[#9B3225]"><T>Quitar</T></button>
                      </div>
                    ) : (
                      <label className="flex h-[120px] w-[160px] cursor-pointer flex-col items-center justify-center gap-1 rounded-[10px] border border-dashed border-[#C9C5BA] bg-[#F8F7F3] text-[13px] text-[#6B6A63] hover:border-[#C2560A]">
                        <span className="text-[26px]">🖼️</span>
                        {c.id in subiendo ? `${subiendo[c.id]} %` : <T>Subir imagen</T>}
                        <input type="file" accept="image/jpeg,image/png" className="hidden" onChange={(e) => { void subir(c.id, e.target.files?.[0]); e.target.value = "" }} />
                      </label>
                    )}
                    <p className="mt-1 text-[12px] text-[#6B6A63]"><T>JPEG o PNG de hasta 10 MB. Sólo la ve el taller que lo hace.</T></p>
                  </div>
                )}
              </div>
            )
          })}
        </div>
        <div className="border-t border-[#E7E4DC] px-5 py-3">
          {error && <p role="alert" className="mb-2 mt-0 rounded-[8px] bg-[#FDECEA] px-3 py-2 text-[13px] text-[#9B3225]">{error}</p>}
          <p className="mb-2 mt-0 text-[11.5px] text-[#6B6A63]"><T>Revisa la ortografía: el taller lo hace tal como lo escribas.</T></p>
          <button type="button" onClick={alGuardar} className="w-full rounded-[10px] bg-[#C2560A] py-3 text-[16px] font-bold text-white hover:bg-[#A84A08]">
            <T>Guardar</T>
          </button>
        </div>
      </div>
    </div>
  )
}
