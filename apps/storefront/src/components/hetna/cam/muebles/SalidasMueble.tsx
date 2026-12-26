"use client"

// Salidas del mueble (Un mueble → paso 4, «Corte y cotizar»): mandar a maquilar, archivos
// de corte, CAM, presupuesto, planos, etiquetas y el paso al Cuarto completo.
// Salió tal cual de EstudioMuebles.tsx; los cobros y descargas siguen viviendo allá.
import Link from "next/link"
import { useState } from "react"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import { NOTA_EQUIVALENCIA, tieneEquivalenteEnCuarto } from "@/lib/generador/muebleACuarto"
import { precioCreditosTexto } from "@/lib/hetna/precio-credito"
import { textoCreditos } from "@/lib/hetna/precios-diseno"
import type { HojaCam } from "@/lib/muebles/hojasCam"

import { HojasAlCam } from "./HojasAlCam"

type Props = {
  ok: boolean
  plantilla: string
  locale: string
  cobrando: boolean
  pagado: boolean
  costo: number
  aviso: { texto: string; login?: boolean; creditos?: boolean } | null
  maquilar: () => void
  descargar: () => void
  /** las hojas para maquinarlas una por una (vacío hasta tener los archivos de corte) */
  hojasCam: HojaCam[]
  nombreArchivo: string
  fresa: number
  /** lleva al precio al cliente, donde está el botón que manda la cotización al Cotizador */
  alCotizar: () => void
  alPlanos: () => void
  alEtiquetas: () => void
  alCuarto: () => void
  alAvanzado: () => void
}

export function SalidasMueble({ ok, plantilla, locale, cobrando, pagado, costo, aviso, maquilar, descargar, hojasCam, nombreArchivo, fresa, alCotizar, alPlanos, alEtiquetas, alCuarto, alAvanzado }: Props) {
  const t = useT()
  const [verHojas, setVerHojas] = useState(false)
  return (
    <div className="flex flex-col gap-2 border-b border-white/[0.08] p-4">
      <button type="button" onClick={maquilar} disabled={!ok} className="rounded-[10px] bg-[#F07A1A] px-4 py-3 text-[13px] font-bold uppercase tracking-[0.18em] text-[#0B0E13] shadow-[0_0_24px_rgba(240,122,26,.35)] transition hover:bg-[#FF8B2E] disabled:opacity-40">
        <T>Mandar a maquilar</T>
      </button>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={descargar} disabled={!ok || cobrando} className="rounded-[10px] border border-white/15 px-3 py-2.5 text-[12px] font-semibold text-white/85 transition hover:border-white/40 disabled:opacity-40">
          {cobrando ? t("Cobrando…") : pagado ? t("Descargar DXF") : `${t("Archivos de corte")} · ${textoCreditos(costo)} (${precioCreditosTexto(costo)})`}
        </button>
        <button type="button" onClick={() => setVerHojas(!verHojas)} aria-expanded={verHojas} disabled={!pagado || !hojasCam.length} title={pagado ? undefined : t("Se activa al descargar los archivos de corte.")} className="rounded-[10px] border border-white/15 px-3 py-2.5 text-[12px] font-semibold text-white/85 transition hover:border-white/40 disabled:opacity-35">
          <T>Abrir en el CAM</T> {verHojas ? "▴" : "▾"}
        </button>
      </div>
      {pagado && verHojas && <HojasAlCam hojas={hojasCam} nombre={nombreArchivo} fresa={fresa} />}
      <div className="grid grid-cols-3 gap-2">
        <button type="button" onClick={alCotizar} disabled={!ok} title={t("Se crea en tu Cotizador con folio y liga para tu cliente.")} className="rounded-[10px] border border-white/15 px-2 py-2 text-[11.5px] font-semibold text-white/85 transition hover:border-white/40 disabled:opacity-40" data-testid="ir-a-cotizar">
          <T>Cotizar al cliente</T>
        </button>
        <button type="button" onClick={alPlanos} disabled={!ok} className="rounded-[10px] border border-white/15 px-2 py-2 text-[11.5px] font-semibold text-white/85 transition hover:border-white/40 disabled:opacity-40">
          <T>Planos PDF</T>
        </button>
        <button type="button" onClick={alEtiquetas} disabled={!ok} className="rounded-[10px] border border-white/15 px-2 py-2 text-[11.5px] font-semibold text-white/85 transition hover:border-white/40 disabled:opacity-40">
          <T>Etiquetas PDF</T>
        </button>
      </div>
      {!pagado && !aviso && (
        // Se avisa antes de tocar, no hasta el error (prueba 2 con 20 celulares, dic 2026)
        <p className="m-0 text-[11.5px] leading-snug text-white/55">
          <T>Diseñar es libre. Los archivos de corte se descargan con tu cuenta gratis y créditos.</T>{" "}
          <T>«Abrir en el CAM» se activa cuando ya tienes esos archivos.</T>
        </p>
      )}
      {aviso && (
        <p role="status" className="m-0 text-[12px] leading-snug text-[#F6B8AE]">
          <T>{aviso.texto}</T>{" "}
          {aviso.login && <Link href={`/${locale}/login?volver=${encodeURIComponent(typeof window !== "undefined" ? window.location.pathname + window.location.search : `/${locale}/cam/muebles`)}`} className="underline"><T>Iniciar sesión</T></Link>}
          {aviso.creditos && <Link href={`/${locale}/user/creditos`} className="underline"><T>Comprar créditos</T></Link>}
        </p>
      )}
      {tieneEquivalenteEnCuarto(plantilla) && (
        <button type="button" onClick={alCuarto} disabled={!ok} className="rounded-[10px] border border-white/15 px-3 py-2 text-[12px] font-semibold text-white/85 transition hover:border-white/40 disabled:opacity-40" title={t("Lo pasa al Cuarto completo con sus medidas, frente, repisas, cajones y color. Ahí lo mueves, le cambias piezas y lo juntas con otros muebles. El zoclo, el grosor y el diseño del frente son los del proyecto del cuarto.")}>
          <T>Meterlo al Cuarto completo</T> <span aria-hidden="true">→</span>
        </button>
      )}
      {tieneEquivalenteEnCuarto(plantilla) && NOTA_EQUIVALENCIA[plantilla] && (
        <p className="m-0 text-[11.5px] leading-snug text-white/50"><T>{NOTA_EQUIVALENCIA[plantilla]}</T></p>
      )}
      <p className="m-0 text-[11.5px] leading-snug text-white/40">
        <T>Diseñar y cotizar con talleres es gratis.</T>{" "}
        <button type="button" onClick={alAvanzado} className="text-white/60 underline hover:text-white"><T>Editar pieza por pieza</T></button>
      </p>
    </div>
  )
}
