"use client"

// Celular: la fila pegada al 3D de «Un mueble». En el paso 1 escoge qué se ve abajo (el catálogo
// o las medidas); en los dos primeros pasos lleva al que sigue sin tener que bajar hasta el final.
import { T, useT } from "@/components/hetna/i18n/Idioma"

import { PASOS_MUEBLE, type PasoMueble } from "./BarraPasos"

export type Debajo = "muebles" | "medidas"
type Props = { paso: PasoMueble; debajo: Debajo; alDebajo: (d: Debajo) => void; alIr: (paso: PasoMueble) => void }

const PESTANAS: { id: Debajo; nombre: string }[] = [
  { id: "muebles", nombre: "Muebles" },
  { id: "medidas", nombre: "Medidas" },
]

export function FilaCelular({ paso, debajo, alDebajo, alIr }: Props) {
  const t = useT()
  if (paso > 2) return null
  const sigue = PASOS_MUEBLE[paso]
  return (
    <div className="flex items-stretch gap-1 border-t border-white/[0.08] px-3 lg:hidden">
      {paso === 1 ? (
        <div role="tablist" aria-label={t("Qué cambiar")} className="flex flex-1">
          {PESTANAS.map((x) => (
            <button key={x.id} type="button" role="tab" aria-selected={debajo === x.id} onClick={() => alDebajo(x.id)} className={`min-h-[46px] flex-1 border-b-2 text-[13.5px] font-bold ${debajo === x.id ? "border-[#F07A1A] text-white" : "border-transparent text-white/60"}`}>
              <T>{x.nombre}</T>
            </button>
          ))}
        </div>
      ) : (
        <button type="button" onClick={() => alIr(1)} className="min-h-[46px] flex-1 text-left text-[13.5px] font-bold text-white/70">
          ← <T>Diseño</T>
        </button>
      )}
      <button type="button" onClick={() => alIr(sigue.n)} className="my-1.5 shrink-0 rounded-[9px] bg-[#F07A1A] px-4 text-[13px] font-bold text-[#0B0E13]">
        <T>{sigue.corto}</T> →
      </button>
    </div>
  )
}
