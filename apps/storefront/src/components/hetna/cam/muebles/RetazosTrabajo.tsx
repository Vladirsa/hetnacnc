"use client"

// Retazos (Un mueble → Hojas): lo que sobra de cada hoja de este trabajo y el
// inventario «Mis retazos» del taller. Se guarda en este navegador.
import { useEffect, useMemo, useState } from "react"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import { LLAVE_RETAZOS, type Retazo, type RetazoGuardado, agregarRetazos, areaRetazosM2, quitarRetazo, retazosValidos } from "@/lib/muebles/retazos"

const VERDE = "#19B374"

/** Los retazos de una hoja, dibujados dentro de su SVG (mismas unidades: mm, con el origen abajo). */
export function RetazosEnHoja({ retazos, altoHoja }: { retazos: Retazo[]; altoHoja: number }) {
  return (
    <>
      {retazos.map((r, i) => (
        <g key={i} pointerEvents="none">
          <rect x={r.x} y={altoHoja - r.y - r.h} width={r.w} height={r.h} fill={VERDE} fillOpacity={0.1} stroke={VERDE} strokeOpacity={0.8} strokeWidth={4} strokeDasharray="22 16" />
          <text x={r.x + r.w / 2} y={altoHoja - r.y - r.h / 2 + 14} textAnchor="middle" fontSize={40} fontFamily="ui-monospace, monospace" fill={VERDE}>
            {r.largo} × {r.ancho}
          </text>
        </g>
      ))}
    </>
  )
}

function leer(): RetazoGuardado[] {
  try {
    return retazosValidos(JSON.parse(window.localStorage.getItem(LLAVE_RETAZOS) || "[]"))
  } catch {
    return []
  }
}

export function RetazosTrabajo({ retazos, origen }: { retazos: Retazo[]; origen: string }) {
  const t = useT()
  const [inventario, setInventario] = useState<RetazoGuardado[]>([])
  const [guardado, setGuardado] = useState<string | null>(null)
  const [fallo, setFallo] = useState(false)
  useEffect(() => setInventario(leer()), [])
  // la «firma» del trabajo: si el acomodo cambia, se puede volver a guardar
  const firma = useMemo(() => retazos.map((r) => `${r.material}|${r.hoja}|${r.largo}x${r.ancho}`).join(";"), [retazos])

  const escribir = (nuevo: RetazoGuardado[]) => {
    setInventario(nuevo)
    try {
      window.localStorage.setItem(LLAVE_RETAZOS, JSON.stringify(nuevo))
      setFallo(false)
    } catch {
      setFallo(true)
    }
  }
  const guardar = () => {
    escribir(agregarRetazos(leer(), retazos, origen, new Date()))
    setGuardado(firma)
  }
  const yaGuardado = guardado === firma
  const medida = (r: { largo: number; ancho: number }) => `${r.largo} × ${r.ancho} mm`

  return (
    <section className="mt-6 grid gap-5 rounded-[12px] border border-white/10 bg-white/[0.02] p-4 lg:grid-cols-2" aria-label={t("Retazos")}>
      <div>
        <h3 className="m-0 mb-2 text-[10px] font-semibold uppercase tracking-[0.3em] text-white/40">
          <T>Retazos de este trabajo</T>
        </h3>
        {retazos.length ? (
          <>
            <ul className="m-0 flex list-none flex-col gap-1 p-0">
              {retazos.map((r, i) => (
                <li key={i} className="flex items-baseline justify-between gap-3 text-[12.5px]">
                  <span className="truncate text-white/60">
                    <T>{r.material}</T> · <T>Hoja</T> {r.hoja}
                  </span>
                  <span className="shrink-0 font-mono text-[#5FE0A6]">{medida(r)}</span>
                </li>
              ))}
            </ul>
            <p className="m-0 mt-2 text-[11.5px] text-white/45">
              {t("Sobran")} {areaRetazosM2(retazos).toFixed(2)} m² {t("aprovechables (en verde en las hojas).")}
            </p>
            <button type="button" onClick={guardar} disabled={yaGuardado} className="mt-3 min-h-[38px] rounded-[9px] bg-[#19B374] px-3.5 text-[12.5px] font-bold text-[#0B0E13] transition hover:bg-[#2BC98A] disabled:bg-white/10 disabled:text-white/50">
              <T>{yaGuardado ? "Guardados en Mis retazos" : "Guardar en Mis retazos"}</T>
            </button>
          </>
        ) : (
          <p className="m-0 text-[12.5px] text-white/50">
            <T>Este trabajo no deja retazos que valga la pena guardar (menos de 30 cm de lado).</T>
          </p>
        )}
      </div>

      <div>
        <h3 className="m-0 mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.3em] text-white/40">
          <T>Mis retazos</T>
          <span className="font-mono tracking-normal text-white/55">{inventario.length}</span>
        </h3>
        {inventario.length ? (
          <ul className="m-0 flex max-h-[220px] list-none flex-col gap-1 overflow-y-auto p-0 pr-1">
            {inventario.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2 text-[12.5px]">
                <span className="min-w-0 flex-1 truncate text-white/60" title={`${r.origen} · ${r.fecha}`}>
                  <span className="font-mono text-white/90">{medida(r)}</span> · <T>{r.material}</T>
                </span>
                <button type="button" onClick={() => escribir(quitarRetazo(leer(), r.id))} className="min-h-[30px] shrink-0 rounded-[7px] border border-white/15 px-2 text-[11px] text-white/60 transition hover:border-white/45 hover:text-white" aria-label={`${t("Quitar")} ${medida(r)}`}>
                  <T>Quitar</T>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 text-[12.5px] text-white/50">
            <T>Todavía no guardas ninguno.</T>
          </p>
        )}
        <p className={`m-0 mt-2 text-[11px] leading-snug ${fallo ? "text-[#F25C54]" : "text-white/35"}`}>
          <T>{fallo ? "No se pudo guardar: el navegador no deja escribir (¿modo privado?)." : "Se guardan en este navegador. Quita el retazo cuando lo uses."}</T>
        </p>
      </div>
    </section>
  )
}
