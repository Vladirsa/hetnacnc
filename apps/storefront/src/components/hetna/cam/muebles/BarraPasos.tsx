"use client"

// Barra de los 4 pasos de «Un mueble»: Diseño → Herrajes → Despiece y hojas → Corte y cotizar.
// No obliga a ir en orden: se salta a cualquier paso con un toque. En el paso 3 trae el
// cambio entre la lista de corte y las hojas.
import { T, useT } from "@/components/hetna/i18n/Idioma"

export type PasoMueble = 1 | 2 | 3 | 4
export type EspacioMueble = "diseno" | "despiece" | "hojas"

export const PASOS_MUEBLE: { n: PasoMueble; nombre: string; corto: string }[] = [
  { n: 1, nombre: "Diseño", corto: "Diseño" },
  { n: 2, nombre: "Herrajes", corto: "Herrajes" },
  { n: 3, nombre: "Despiece y hojas", corto: "Despiece" },
  { n: 4, nombre: "Corte y cotizar", corto: "Corte" },
]

/** Qué se ve en el centro al entrar a un paso (en el 3 se respeta lo que ya estaba abierto). */
export const espacioDePaso = (paso: PasoMueble, actual: EspacioMueble): EspacioMueble => (paso <= 2 ? "diseno" : paso === 4 ? "hojas" : actual === "diseno" ? "despiece" : actual)

/** En qué paso queda la barra cuando algo abre un espacio (el Revisor, el árbol, tocar una pieza). */
export const pasoDeEspacio = (espacio: EspacioMueble, actual: PasoMueble): PasoMueble => (espacio === "diseno" ? (actual <= 2 ? actual : 1) : espacio === "despiece" ? 3 : actual >= 3 ? actual : 3)

type Props = {
  paso: PasoMueble
  alIr: (paso: PasoMueble) => void
  espacio: EspacioMueble
  alEspacio: (espacio: EspacioMueble) => void
  /** avisos del Revisor que piden atención (se muestran como contador en el paso 3) */
  avisos: number
}

export function BarraPasos({ paso, alIr, espacio, alEspacio, avisos }: Props) {
  const t = useT()
  return (
    <div className="mx-auto flex min-w-0 flex-wrap items-center justify-center gap-x-3 gap-y-1.5">
      <nav aria-label={t("Pasos del mueble")} className="flex items-center gap-1">
        {PASOS_MUEBLE.map((x) => {
          const aqui = paso === x.n
          return (
            <button
              key={x.n}
              type="button"
              aria-current={aqui ? "step" : undefined}
              onClick={() => alIr(x.n)}
              title={t(x.nombre)}
              className={`relative flex min-h-[36px] items-center gap-1.5 rounded-[9px] border px-2 text-[11.5px] font-semibold transition sm:px-2.5 ${aqui ? "border-[#F07A1A] bg-[#F07A1A]/[0.1] text-white" : "border-white/12 text-white/55 hover:border-white/35 hover:text-white"}`}
            >
              <span className={`grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full text-[10.5px] font-bold ${aqui ? "bg-[#F07A1A] text-[#0B0E13]" : paso > x.n ? "bg-white/25 text-white" : "bg-white/10 text-white/60"}`}>{x.n}</span>
              {/* en el celular sólo el paso activo lleva nombre: caben los cuatro en una fila */}
              <span className={aqui ? "" : "hidden sm:inline"}>
                <span className="2xl:hidden"><T>{x.corto}</T></span>
                <span className="hidden 2xl:inline"><T>{x.nombre}</T></span>
              </span>
              {x.n === 3 && avisos > 0 && (
                <span className="rounded-full bg-[#F25C54] px-1.5 py-px text-[10px] font-bold text-white" aria-label={`${avisos} ${t(avisos === 1 ? "aviso del Revisor" : "avisos del Revisor")}`}>
                  {avisos}
                </span>
              )}
            </button>
          )
        })}
      </nav>
      {paso === 3 && (
        <div role="group" aria-label={t("Qué ver")} className="flex items-center gap-1 rounded-[9px] border border-white/12 p-0.5">
          {(["despiece", "hojas"] as const).map((e) => (
            <button key={e} type="button" aria-pressed={espacio === e} onClick={() => alEspacio(e)} className={`min-h-[30px] rounded-[7px] px-2.5 text-[11.5px] font-semibold transition ${espacio === e ? "bg-white/15 text-white" : "text-white/55 hover:text-white"}`}>
              <T>{e === "despiece" ? "Lista de corte" : "Hojas"}</T>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** Al pie del panel derecho, en los pasos 1 a 3: el botón que lleva al paso que sigue. */
export function SiguientePaso({ paso, alIr }: { paso: PasoMueble; alIr: (paso: PasoMueble) => void }) {
  const sigue = PASOS_MUEBLE.find((x) => x.n === paso + 1)
  if (!sigue) return null
  return (
    <div className="border-t border-white/[0.08] p-4">
      <button type="button" onClick={() => alIr(sigue.n)} className="min-h-[46px] w-full rounded-[10px] bg-[#F07A1A] px-4 text-[13px] font-bold text-[#0B0E13] transition hover:bg-[#FF8B2E]">
        <T>Siguiente</T>: {sigue.n}. <T>{sigue.nombre}</T> <span aria-hidden="true">→</span>
      </button>
    </div>
  )
}
