"use client"

// Selector de la cama de la máquina, el mismo en todos los visores 2D y 3D: lo que se elige aquí
// vale para los demás (lib/hetna/cama-elegida).
import { T, useT } from "@/components/hetna/i18n/Idioma"
import { type CamaElegida, camasDe, elegirCama } from "@/lib/hetna/cama-elegida"
import type { Cama } from "@/lib/hetna/mesa-3d"

// (la lista que abre el navegador es blanca: el texto oscuro, aunque el visor sea oscuro)
const OPCION = "bg-white text-[#142033]"

export function nombreCama(c: Cama, t: (s: string) => string) {
  return c.id === "propia" ? `${t("Tu máquina")} ${c.x} × ${c.y}` : t(c.nombre)
}

export function SelectorCama({ elegida, auto, className = "", children }: { elegida: CamaElegida; auto?: Cama | null; className?: string; children?: React.ReactNode }) {
  const t = useT()
  return (
    <label className={`flex items-center gap-1.5 ${className}`}>
      <span className="font-semibold"><T>Cama</T></span>
      <select value={elegida.id} onChange={(e) => elegirCama(e.target.value)} className="min-w-[8.5rem] flex-1 truncate bg-transparent text-[12px] outline-none" aria-label={t("Cama de la máquina")}>
        <option value="auto" className={OPCION}>{t("Automática") + (auto ? ` (${auto.x} × ${auto.y})` : "")}</option>
        {camasDe(elegida).map((c) => (
          <option key={c.id} value={c.id} className={OPCION}>
            {nombreCama(c, t)}
          </option>
        ))}
      </select>
      {children}
    </label>
  )
}
