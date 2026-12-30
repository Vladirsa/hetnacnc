"use client"

// Cómo se une la división de en medio con las repisas (Un mueble): con herraje, y cada repisa partida
// en dos, o entrelazada tipo peine, con la repisa entera y una ranura a medio fondo en cada pieza
// (Vlado, 30 dic 2026). La tolerancia es lo que la ranura va más ancha que el tablero.
import { T } from "@/components/hetna/i18n/Idioma"
import { type EstadoMueble, PEINE, divisionesDe, toleranciaPeine } from "@/lib/muebles/estudio"

import { Deslizador, Opcion } from "./PiezasUi"

type Props = { estado: EstadoMueble; cambiar: (parcial: Partial<EstadoMueble>, etiqueta: string) => void; /** mientras se arrastra la tolerancia, sin anotar cada paso */ mover: (v: number) => void }

export function UnionDivision({ estado, cambiar, mover }: Props) {
  if (!(divisionesDe(estado) > 0) || !(estado.repisas > 0)) return null
  const peine = estado.peine
  return (
    <div className="flex flex-col gap-1.5" data-testid="union-division">
      <span className="text-[12.5px] text-white/70"><T>Unión de la división con las repisas</T></span>
      <div className="flex flex-wrap gap-1.5">
        <Opcion activo={peine === undefined} titulo="La división se fija arriba y abajo; cada repisa va en dos partes" onClick={() => cambiar({ peine: undefined }, "División con herraje")}>Con herraje</Opcion>
        <Opcion activo={peine !== undefined} titulo="La repisa va entera; repisa y división se cruzan con una ranura a medio fondo" onClick={() => cambiar({ peine: peine ?? PEINE.inicio }, "División entrelazada")}>Entrelazada (tipo peine)</Opcion>
      </div>
      {peine !== undefined && (
        <>
          <Deslizador etiqueta="Tolerancia de la ranura" valor={peine} limite={{ min: PEINE.min, max: PEINE.max, paso: PEINE.paso }} sufijo="mm" cambiar={(v) => mover(toleranciaPeine(v))} soltar={() => cambiar({}, "Tolerancia de la ranura")} />
          <p className="m-0 text-[11.5px] leading-snug text-white/55">
            <T>La ranura sale así de más ancha que el tablero. Mide tu tablero con vernier y prueba primero en un retazo: 0.2 mm entra apretado, 0.5 mm entra flojo.</T> <T>Las repisas quedan fijas.</T>
          </p>
        </>
      )}
    </div>
  )
}
