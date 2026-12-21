"use client"

// «Espacio en los costados» (Un mueble): el zoclo va metido, pero los costados llegan rectos al
// piso. Aquí se escoge si se recortan hasta el zoclo, adelante (el pie) o atrás (la pared).
import { T } from "@/components/hetna/i18n/Idioma"
import { type EstadoMueble, admiteInterior, plantillaDe } from "@/lib/muebles/estudio"

import { Opcion } from "./PiezasUi"

export function RecorteZoclo({ estado, cambiar }: { estado: EstadoMueble; cambiar: (parcial: Partial<EstadoMueble>, etiqueta: string) => void }) {
  if (!admiteInterior(estado) || !plantillaDe(estado.plantilla).limites.zoclo || !(estado.zoclo > 0)) return null
  const { recorteFrente: frente, recorteAtras: atras } = estado
  return (
    <div className="flex flex-col gap-1.5" data-testid="recorte-zoclo">
      <span className="text-[12.5px] text-white/70">
        <T>Espacio en los costados</T>
      </span>
      <div className="flex flex-wrap gap-1.5">
        <Opcion activo={!!frente} titulo="Recorta los costados adelante para que quepa la punta del pie" onClick={() => cambiar({ recorteFrente: frente ? undefined : true }, frente ? "Sin espacio adelante" : "Espacio adelante")}>
          Adelante (pie)
        </Opcion>
        <Opcion activo={!!atras} titulo="Recorta los costados atrás para arrimar el mueble a una pared con zoclo" onClick={() => cambiar({ recorteAtras: atras ? undefined : true }, atras ? "Sin espacio atrás" : "Espacio atrás")}>
          Atrás (pared)
        </Opcion>
      </div>
      <p className="m-0 text-[11.5px] leading-snug text-white/55">
        <T>{frente || atras ? "Los costados llevan el mismo hueco que el zoclo." : "Los costados bajan rectos hasta el piso."}</T>
      </p>
    </div>
  )
}
