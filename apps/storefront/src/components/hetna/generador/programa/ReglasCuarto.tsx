"use client"

// «Reglas de mi taller» en Cuarto completo: el proyecto se arma con las medidas de fábrica o con las
// del taller (holguras, corredera, cazoleta). Quedan guardadas en el proyecto: si después cambian
// las del taller, un cuarto ya hecho no se mueve solo; aquí se actualiza con un toque.
import { type ReglasTaller, reglasDeInicio, reglasValidas } from "@/lib/generador/reglasTaller"

import { SUBTITULO } from "./controles"

const texto = (r: ReglasTaller) => `Frentes ${r.holguraFrentes} mm · corredera ${r.holguraCorredera} mm por lado · cazoleta ${r.orillaCazoleta} mm · repisa movible ${r.holguraRepisa} mm`
const iguales = (a: ReglasTaller, b: ReglasTaller) => (Object.keys(a) as (keyof ReglasTaller)[]).every((k) => a[k] === b[k])

export function ReglasCuarto({ delTaller, delProyecto, cambiar }: { delTaller?: ReglasTaller; delProyecto?: ReglasTaller; cambiar: (r: ReglasTaller | undefined) => void }) {
  const taller = reglasValidas(delTaller)
  const propias = !reglasDeInicio(taller)
  // sin reglas propias no hay nada que escoger
  if (!propias && !delProyecto) return null
  const vieja = !!delProyecto && propias && !iguales(reglasValidas(delProyecto), taller)
  return (
    <div data-testid="reglas-cuarto">
      <span className={SUBTITULO}>Reglas de mi taller</span>
      <label className="flex min-h-[36px] cursor-pointer items-center gap-2 text-[13px] text-[#C9D2E0]">
        <input type="checkbox" checked={!!delProyecto} onChange={(e) => cambiar(e.target.checked ? taller : undefined)} className="h-4 w-4 accent-[#FF6A1A]" />
        Armar este proyecto con ellas
      </label>
      <p className="m-0 text-[11.5px] leading-snug text-[#8A97AB]">{texto(delProyecto ? reglasValidas(delProyecto) : taller)}</p>
      {vieja && (
        <button type="button" onClick={() => cambiar(taller)} className="mt-1.5 min-h-[36px] rounded-[8px] border border-[#FF6A1A] px-3 text-[12.5px] font-semibold text-white">
          Tus reglas cambiaron: usar las de hoy
        </button>
      )}
    </div>
  )
}
