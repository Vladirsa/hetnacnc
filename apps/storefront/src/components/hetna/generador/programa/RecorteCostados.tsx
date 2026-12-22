"use client"

// «Espacio del zoclo en los costados» del mueble elegido (panel Propiedades de Cuarto completo).
import type { ItemEscena } from "@/lib/generador/escenaMuebles"
import { llevaZoclo, recorteEnTodos, todosIguales } from "@/lib/generador/recorteCuarto"

import { Chip, SUBTITULO } from "./controles"
import type { CambiarDoc } from "./panelesTipos"

type Props = { sel: ItemEscena; items: ItemEscena[]; editar: (cambio: Partial<ItemEscena>) => void | null; cambiarDoc: CambiarDoc }

export function RecorteCostados({ sel, items, editar, cambiarDoc }: Props) {
  if (!llevaZoclo(sel)) return null
  return (
    <div data-testid="recorte-costados">
      <span className={SUBTITULO}>Espacio del zoclo en los costados</span>
      <div className="flex flex-wrap gap-1.5">
        <Chip activo={!!sel.recorteFrente} aria-pressed={!!sel.recorteFrente} onClick={() => editar({ recorteFrente: sel.recorteFrente ? undefined : true })}>Adelante (pie)</Chip>
        <Chip activo={!!sel.recorteAtras} aria-pressed={!!sel.recorteAtras} onClick={() => editar({ recorteAtras: sel.recorteAtras ? undefined : true })}>Atrás (pared)</Chip>
      </div>
      <p className="mt-1 text-[11px] leading-snug text-[#8A97AB]">
        {sel.recorteFrente || sel.recorteAtras ? "Los costados llevan el mismo hueco que el zoclo." : "Los costados bajan rectos hasta el piso."}
      </p>
      {!todosIguales(items, sel) && (
        <button type="button" onClick={() => cambiarDoc((d) => ({ items: recorteEnTodos(d.items, sel) }))} className="mt-1 min-h-[36px] text-[12px] font-semibold text-[#FF8A3D] underline lg:min-h-0">
          Poner igual en todos los muebles de piso
        </button>
      )}
    </div>
  )
}
