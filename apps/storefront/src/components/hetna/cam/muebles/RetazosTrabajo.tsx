"use client"

// Retazos (Un mueble → Hojas): lo que sobra de cada hoja de este trabajo y el
// inventario «Mis retazos» del taller. Se guarda en este navegador y, con sesión, en su cuenta.
import Link from "next/link"
import { useMemo, useState } from "react"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import { type Retazo, type RetazoGuardado, agregarRetazos, areaRetazosM2, quitarRetazo } from "@/lib/muebles/retazos"

import type { EstadoCuenta } from "./useTallerCuenta"

const VERDE = "#19B374"

const NOTA_CUENTA: Record<EstadoCuenta, string> = {
  leyendo: "Quita el retazo cuando lo uses.",
  "sin-cuenta": "Se guardan en este navegador. Quita el retazo cuando lo uses.",
  guardando: "Guardando en tu cuenta…",
  guardado: "Guardados en tu cuenta: los ves en cualquier equipo donde entres. Quita el retazo cuando lo uses.",
  fallo: "No se pudo llegar a tu cuenta. Quedaron en este navegador y se vuelve a intentar al abrir.",
}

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

type Props = {
  /** sobrantes de las hojas nuevas de este trabajo */
  retazos: Retazo[]
  origen: string
  inventario: RetazoGuardado[]
  cambiar: (hacer: (actual: RetazoGuardado[]) => RetazoGuardado[]) => void
  fallo: boolean
  /** ¿están guardados en la cuenta? */
  cuenta: EstadoCuenta
  locale: string
  /** ids guardados desde este trabajo: aún no existen, no se pueden usar en él */
  recientes: string[]
  /** ¿el acomodo llena primero los retazos guardados? */
  usar: boolean
  alUsar: (usar: boolean) => void
  /** ids de los retazos guardados que este trabajo ocupa */
  usados: string[]
  /** hojas nuevas que se ahorran por usar retazos (0 si ninguna) */
  hojasAhorradas: number
}

export function RetazosTrabajo({ retazos, origen, inventario, cambiar, fallo, cuenta, locale, recientes, usar, alUsar, usados, hojasAhorradas }: Props) {
  const t = useT()
  const [guardado, setGuardado] = useState<string | null>(null)
  // la «firma» del trabajo: si el acomodo cambia, se puede volver a guardar
  const firma = useMemo(() => retazos.map((r) => `${r.material}|${r.hoja}|${r.largo}x${r.ancho}`).join(";"), [retazos])

  const guardar = () => {
    cambiar((actual) => agregarRetazos(actual, retazos, origen, new Date()))
    setGuardado(firma)
  }
  const yaGuardado = guardado === firma
  const medida = (r: { largo: number; ancho: number }) => `${r.largo} × ${r.ancho} mm`

  return (
    <section className="mt-6 grid gap-5 rounded-[12px] border border-white/10 bg-white/[0.02] p-4 lg:grid-cols-2" aria-label={t("Retazos")}>
      <div>
        <h3 className="m-0 mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/55">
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
        <h3 className="m-0 mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/55">
          <T>Mis retazos</T>
          <span className="font-mono tracking-normal text-white/55">{inventario.length}</span>
        </h3>
        {inventario.some((r) => !recientes.includes(r.id)) && (
          <label className="mb-2 flex cursor-pointer items-start gap-2 text-[12.5px] text-white/80">
            <input type="checkbox" checked={usar} onChange={(e) => alUsar(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#19B374]" />
            <span>
              <T>Usar mis retazos primero</T>
              <span className="block text-[11px] text-white/45">
                {!usar ? (
                  <T>Las piezas que quepan se cortan en lo que ya tienes guardado.</T>
                ) : !usados.length ? (
                  <T>Ninguna pieza de este trabajo cabe en tus retazos de este material.</T>
                ) : hojasAhorradas > 0 ? (
                  <>
                    {t("Ahorras")} {hojasAhorradas} {t(hojasAhorradas === 1 ? "hoja nueva" : "hojas nuevas")}.
                  </>
                ) : (
                  <T>Aprovechas tus retazos; las hojas nuevas son las mismas, pero sobra más.</T>
                )}
              </span>
            </span>
          </label>
        )}
        {inventario.length ? (
          <ul className="m-0 flex max-h-[220px] list-none flex-col gap-1 overflow-y-auto p-0 pr-1">
            {inventario.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2 text-[12.5px]">
                <span className="min-w-0 flex-1 truncate text-white/60" title={`${r.origen} · ${r.fecha}`}>
                  <span className="font-mono text-white/90">{medida(r)}</span> · <T>{r.material}</T>
                  {recientes.includes(r.id) && (
                    <span className="ml-1.5 rounded-full bg-white/10 px-1.5 py-px text-[11px] font-semibold text-white/60" title={t("Sale de las hojas de este trabajo: se podrá usar en el siguiente.")}>
                      <T>de este trabajo</T>
                    </span>
                  )}
                  {usados.includes(r.id) && (
                    <span className="ml-1.5 rounded-full bg-[#19B374]/20 px-1.5 py-px text-[11px] font-semibold text-[#5FE0A6]">
                      <T>en uso</T>
                    </span>
                  )}
                </span>
                <button type="button" onClick={() => cambiar((actual) => quitarRetazo(actual, r.id))} className="min-h-[30px] shrink-0 rounded-[7px] border border-white/15 px-2 text-[11px] text-white/60 transition hover:border-white/45 hover:text-white" aria-label={`${t("Quitar")} ${medida(r)}`}>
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
        {/* con cuenta, aunque el navegador no deje escribir, los retazos no se pierden */}
        <p data-testid="retazos-cuenta" aria-live="polite" className={`m-0 mt-2 text-[11px] leading-snug ${fallo && cuenta !== "guardado" ? "text-[#F25C54]" : "text-white/45"}`}>
          <T>{fallo && cuenta !== "guardado" ? "No se pudo guardar: el navegador no deja escribir (¿modo privado?)." : NOTA_CUENTA[cuenta]}</T>
          {cuenta === "sin-cuenta" && (
            <>
              {" "}
              <Link href={`/${locale}/login?volver=${encodeURIComponent(`/${locale}/cam/muebles?modo=guiado`)}`} className="underline">
                <T>Entra a tu cuenta para no perderlos</T>
              </Link>
            </>
          )}
        </p>
      </div>
    </section>
  )
}
