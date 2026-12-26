"use client"

// «Mis tableros» en la pestaña Material del cuarto completo: los tableros que dio de alta el taller
// en Mis materiales, para armar con ellos todo el proyecto, y la puerta a «Mis materiales y precios».
import { useMemo } from "react"

import { abrirMisMateriales, useMisMateriales } from "@/components/hetna/cam/muebles/useMisMateriales"
import { MATERIALES, type MuebleCompleto, esAvisoCajas, esIdPropio, esMaterialQuitado, materialDe } from "@/lib/generador/componentes"
import { basesDePrecio } from "@/lib/generador/presupuestoMueble"

import { SUBTITULO } from "./controles"
import { GROSORES_PROYECTO, grosorPara } from "./docEstudio"
import type { CambiarDoc } from "./panelesTipos"

const volverA = (locale: string) => `/${locale}/cam/muebles`

/** Abre «Mis materiales» sólo para ver y cambiar precios (pestaña Costo). */
export const abrirPreciosCuarto = (m: MuebleCompleto, locale: string) => abrirMisMateriales({ enProyecto: basesDePrecio(m), volver: volverA(locale) })

export function MisTablerosCuarto({ m, material, grosor, cambiarDoc, locale }: { m: MuebleCompleto; material: string; grosor: number; cambiarDoc: CambiarDoc; locale: string }) {
  const { propios } = useMisMateriales()
  const enProyecto = useMemo(() => basesDePrecio(m), [m])
  const actual = materialDe(material)
  const lista = Object.entries(propios)
  // las cajas de los cajones no salen de un tablero propio de otro grosor: el mueble lo avisa
  const avisoCajas = m.avisos.find(esAvisoCajas)
  // La ventana «Mis materiales» se queda con estas dos funciones mientras está abierta, y ahí mismo se
  // dan de alta tableros: por eso preguntan al motor (siempre al día) y no a los `propios` de este dibujo.
  // Todo el proyecto con ese tablero; el cuarto se arma con el grosor cerrado más cercano.
  const usar = (id: string, g: number) => cambiarDoc(() => ({ material: id, grosor: grosorPara(id, g) }))
  // sirven los propios y, de la lista, los que vienen en un grosor de estructura (el fibracel de 3 mm no)
  const puedeUsar = (id: string, g: number) => esIdPropio(id) || (GROSORES_PROYECTO.includes(g) && !!MATERIALES.find((x) => x.id === id)?.grosores.includes(g))
  return (
    <div data-testid="mis-tableros-cuarto">
      <span className={SUBTITULO}>Mis tableros</span>
      {lista.length > 0 && (
        <div className="mb-1.5 flex flex-wrap gap-1.5">
          {lista.map(([id, x]) => (
            <button key={id} type="button" onClick={() => material !== id && usar(id, x.grosor)} aria-pressed={material === id} title={`${x.nombre} · ${x.grosor} mm`} aria-label={`${x.nombre}, ${x.grosor} mm, tu tablero`} className={`h-8 w-8 rounded-[8px] border-2 ${material === id ? "border-[#FF6A1A]" : "border-[#2A3546]"}`} style={{ background: x.color }} data-testid="tablero-propio-cuarto" />
          ))}
        </div>
      )}
      {esMaterialQuitado(actual) ? (
        <p className="mb-1.5 rounded-[8px] bg-[#2A1A0E] px-2 py-1.5 text-[12px] leading-snug text-[#FFCF9E]">El proyecto usa un tablero que ya no está en tus materiales. Escoge otro.</p>
      ) : esIdPropio(material) ? (
        <p className="mb-1.5 text-[11px] leading-snug text-[#8A97AB]">
          {actual.nombre}: tu tablero{actual.grosorReal && actual.grosorReal !== grosor ? `, mide ${actual.grosorReal} mm. El cuarto se arma con ${grosor} mm.` : "."}
        </p>
      ) : null}
      {avisoCajas && <p className="mb-1.5 text-[11px] leading-snug text-[#8A97AB]" data-testid="aviso-cajas-cuarto">{avisoCajas}</p>}
      <button type="button" onClick={() => abrirMisMateriales({ enProyecto, alUsar: usar, puedeUsar, volver: volverA(locale) })} className="min-h-[44px] w-full rounded-[10px] border border-[#2A3546] px-3 text-[13px] font-semibold text-white hover:border-[#FF6A1A]" data-testid="cuarto-mis-materiales">
        Mis materiales y precios
      </button>
      {lista.length === 0 && <p className="mt-1 text-[11px] leading-snug text-[#8A97AB]">Da de alta el tablero que compras (nombre, grosor medido y precio por hoja) y úsalo en todo el proyecto.</p>}
    </div>
  )
}
