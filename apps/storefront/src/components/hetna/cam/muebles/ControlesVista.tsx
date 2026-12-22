"use client"

// Botones de la vista 3D de «Un mueble», en su franja debajo del mueble. En la computadora van en
// una pastilla; en el celular, en una fila que se desliza, con botones para el dedo y las flechas
// de deshacer y rehacer (el historial completo no cabe ahí).
import { T, useT } from "@/components/hetna/i18n/Idioma"

type Boton = { nombre: string; activo: boolean; tocar: () => void }
type Props = { explotar: number; alExplotar: (v: number) => void; botones: Boton[]; deshacer: (() => void) | null; rehacer: (() => void) | null }

const FLECHA = "grid h-10 w-10 shrink-0 place-items-center rounded-[9px] border border-white/12 text-[17px] text-white/80 disabled:opacity-30 lg:hidden"

export function ControlesVista({ explotar, alExplotar, botones, deshacer, rehacer }: Props) {
  const t = useT()
  return (
    <div className="flex bg-[#0B0E13] px-3 py-2 lg:justify-center lg:pb-3 lg:pt-1">
      <div className="flex min-w-0 max-w-full flex-1 items-center gap-1.5 overflow-x-auto lg:flex-none lg:flex-wrap lg:justify-center lg:gap-x-4 lg:gap-y-2 border-white/10 lg:rounded-full lg:border lg:px-4 lg:py-2">
        <button type="button" onClick={() => deshacer?.()} disabled={!deshacer} aria-label={t("Deshacer")} className={FLECHA}>↶</button>
        <button type="button" onClick={() => rehacer?.()} disabled={!rehacer} aria-label={t("Rehacer")} className={FLECHA}>↷</button>
        {botones.map((b) => (
          <button
            key={b.nombre}
            type="button"
            aria-pressed={b.activo}
            onClick={b.tocar}
            className={`h-10 shrink-0 whitespace-nowrap rounded-[9px] border px-3 text-[12.5px] font-semibold transition lg:h-auto lg:rounded-none lg:border-0 lg:px-0 lg:py-1 lg:text-[12px] ${b.activo ? "border-[#F07A1A] text-[#F07A1A]" : "border-white/12 text-white/70 hover:text-white"}`}
          >
            <T>{b.nombre}</T>
          </button>
        ))}
        <span className="hidden h-4 w-px bg-white/12 lg:block" />
        <label className="flex h-10 shrink-0 items-center gap-2.5 pl-1 text-[12.5px] font-semibold text-white/70 lg:h-auto lg:text-[12px]">
          <T>Explotar</T>
          <input type="range" min={0} max={1} step={0.01} value={explotar} onChange={(e) => alExplotar(Number(e.target.value))} className="hs-rango w-[110px] lg:w-[130px]" style={{ ["--p" as string]: `${explotar * 100}%` }} aria-label={t("Separar las piezas")} />
        </label>
      </div>
    </div>
  )
}
