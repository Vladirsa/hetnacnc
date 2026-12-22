"use client"

// Recorte (Un mueble → Hojas): cuando una pieza se daña en el taller, se marca y
// se vuelve a cortar sólo ella, con el mismo número que ya lleva. Si cabe en un
// retazo guardado, va ahí. El archivo no se cobra otra vez: es del mismo diseño.
import { useState } from "react"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import type { AcomodoMueble } from "@/lib/muebles/estudio"

import { HojasAcomodadas } from "./HojasAcomodadas"

type Marcada = { indice: number; numero: number; nombre: string; medida: string }

type Props = {
  marcadas: Marcada[]
  /** la pieza que está seleccionada ahora (para marcarla desde aquí), si no está ya marcada */
  elegida: Marcada | null
  alMarcar: (indice: number) => void
  alQuitar: (indice: number) => void
  alLimpiar: () => void
  /** el acomodo sólo de las piezas marcadas */
  recorte: AcomodoMueble | null
  hoja: { largo: number; ancho: number }
  sel: number | null
  alElegir: (indice: number) => void
  /** ¿ya se pagaron los archivos de corte de este diseño? */
  pagado: boolean
  /** el DXF del recorte (con o sin el rótulo del material) */
  dxf: (conRotulo: boolean) => string | null
  nombreArchivo: string
  /** manda el DXF al CAM; devuelve si se pudo */
  alCam: (dxf: string) => Promise<boolean>
}

export function RecortePiezas({ marcadas, elegida, alMarcar, alQuitar, alLimpiar, recorte, hoja, sel, alElegir, pagado, dxf, nombreArchivo, alCam }: Props) {
  const t = useT()
  const [aviso, setAviso] = useState<string | null>(null)
  const descargar = () => {
    const contenido = dxf(true)
    if (!contenido) return
    const url = URL.createObjectURL(new Blob([contenido], { type: "application/dxf" }))
    const a = document.createElement("a")
    a.href = url
    a.download = `${nombreArchivo}-recorte.dxf`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
  }
  const cam = async () => {
    const contenido = dxf(false)
    if (!contenido) return
    setAviso((await alCam(contenido)) ? null : "No se pudo pasar al CAM. Descarga el DXF y súbelo en el CAM 2D.")
  }
  const enRetazos = recorte?.enRetazos.length || 0
  const hojasNuevas = recorte?.hojas.length || 0

  return (
    <section className="mt-6 rounded-[12px] border border-[#F25C54]/30 bg-[#F25C54]/[0.04] p-4" aria-label={t("Volver a cortar piezas dañadas")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="m-0 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#FF9A94]">
          <T>¿Se dañó una pieza?</T>
        </h3>
        {marcadas.length > 0 && (
          <button type="button" onClick={alLimpiar} className="min-h-[30px] rounded-[7px] border border-white/15 px-2.5 text-[11px] text-white/60 transition hover:border-white/45 hover:text-white">
            <T>Quitar todas</T>
          </button>
        )}
      </div>

      {elegida ? (
        <button type="button" onClick={() => alMarcar(elegida.indice)} className="mt-2 min-h-[38px] rounded-[9px] border border-[#F25C54]/60 px-3 text-left text-[12.5px] font-semibold text-[#FF9A94] transition hover:bg-[#F25C54]/10">
          {t("Volver a cortar la")} #{elegida.numero} · <T>{elegida.nombre}</T> <span className="font-mono font-normal text-white/50">{elegida.medida}</span>
        </button>
      ) : (
        !marcadas.length && (
          <p className="m-0 mt-2 text-[12.5px] text-white/55">
            <T>Toca la pieza en la hoja de arriba y márcala aquí: se vuelve a cortar sólo esa, con su mismo número.</T>
          </p>
        )
      )}

      {marcadas.length > 0 && (
        <>
          <ul className="m-0 mt-3 flex list-none flex-col gap-1 p-0">
            {marcadas.map((p) => (
              <li key={p.indice} className="flex items-center justify-between gap-2 text-[12.5px]">
                <span className="min-w-0 flex-1 truncate text-white/75">
                  <span className="font-mono text-white">#{p.numero}</span> · <T>{p.nombre}</T> <span className="font-mono text-white/45">{p.medida}</span>
                </span>
                <button type="button" onClick={() => alQuitar(p.indice)} className="min-h-[30px] shrink-0 rounded-[7px] border border-white/15 px-2 text-[11px] text-white/60 transition hover:border-white/45 hover:text-white" aria-label={`${t("Quitar")} #${p.numero}`}>
                  <T>Quitar</T>
                </button>
              </li>
            ))}
          </ul>

          {recorte && (
            <>
              <p className="m-0 mb-3 mt-3 text-[12px] text-white/60">
                {recorte.noCaben.length > 0 ? (
                  <span className="text-[#FBD3B5]">
                    <T>No caben en esta hoja:</T> {recorte.noCaben.join(", ")}
                  </span>
                ) : hojasNuevas === 0 ? (
                  <T>Todo cabe en tus retazos guardados: no abres hoja nueva.</T>
                ) : (
                  <>
                    {t("Necesitas")} {hojasNuevas} {t(hojasNuevas === 1 ? "hoja nueva" : "hojas nuevas")}
                    {enRetazos > 0 ? ` ${t("y")} ${enRetazos} ${t(enRetazos === 1 ? "retazo guardado" : "retazos guardados")}` : ""}.
                  </>
                )}
              </p>
              <HojasAcomodadas acomodo={recorte} hoja={hoja} retazos={[]} sel={sel} alElegir={alElegir} />
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={descargar} disabled={!pagado} className="min-h-[40px] rounded-[9px] bg-[#F07A1A] px-3.5 text-[12.5px] font-bold text-[#0B0E13] transition hover:bg-[#FF8B2E] disabled:bg-white/10 disabled:text-white/45">
                  <T>Descargar el recorte (DXF)</T>
                </button>
                <button type="button" onClick={cam} disabled={!pagado} className="min-h-[40px] rounded-[9px] border border-white/20 px-3.5 text-[12.5px] font-semibold text-white/85 transition hover:border-white/50 disabled:opacity-40">
                  <T>Abrir el recorte en el CAM</T>
                </button>
              </div>
              <p className="m-0 mt-2 text-[11px] leading-snug text-white/40">
                <T>{pagado ? "El recorte no se cobra: es del diseño que ya pagaste." : "Primero descarga los archivos de corte de este diseño; el recorte sale sin costo extra."}</T>
              </p>
              {aviso && (
                <p className="m-0 mt-2 text-[12px] text-[#FBD3B5]" role="alert">
                  <T>{aviso}</T>
                </p>
              )}
            </>
          )}
        </>
      )}
    </section>
  )
}
